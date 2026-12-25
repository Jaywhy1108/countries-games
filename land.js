// Territory war rules. No drawing here. The map is a circle 100 units in radius made of small square tiles.
const Land = (() => {
  const N = 50, C = 4, rnd = (a, b) => a + Math.random() * (b - a), live = Engine.live;
  const KINDS = ['fast', 'big', 'extra', 'bomb'], MIN = 80; // fewer tiles than MIN and a country is out
  const cx = i => (i % N + .5) * C - 100, cy = i => (Math.floor(i / N) + .5) * C - 100;
  const TILES = Array.from({ length: N * N }, (_, i) => i).filter(i => Math.hypot(cx(i), cy(i)) < 98);
  const ball = (t, x, y, a) => ({ t, x, y, dx: Math.cos(a), dy: Math.sin(a), life: 1e9 });

  function newMatch(ids, keep) {
    const n = ids.length, own = new Int8Array(N * N).fill(-1), S = Math.PI * 2 / n, base = rnd(0, 6.28); // the map is turned at random so no seat is better
    const teams = ids.map((id, i) => ({ id, i, place: 0, tiles: 0, fast: 0, big: 0, luck: Math.random() }));
    for (const c of TILES) { const k = Math.floor(((Math.atan2(cy(c), cx(c)) - base + S / 2 + Math.PI * 6) % (Math.PI * 2)) / S) % n; own[c] = k; teams[k].tiles++; }
    const balls = teams.map((t, i) => { const a = base + i * S; return ball(t, Math.cos(a) * 64, Math.sin(a) * 64, rnd(0, 6.28)); });
    return { keep, phase: 'intro', clock: 0, time: 0, limit: keep === 1 ? 60 : 40, own, teams, balls, items: [], nextItem: 4, booms: [], last: null, total: TILES.length };
  }
  const order = m => m.teams.slice().sort((a, b) => (a.place || 0) - (b.place || 0) || b.tiles - a.tiles || b.luck - a.luck);

  function take(m, c, t) { const o = m.own[c]; if (o === t.i) return; if (o >= 0) { m.teams[o].tiles--; m.teams[o].by = t; } m.own[c] = t.i; t.tiles++; }
  function near(x, y, r, f) {
    const x0 = Math.max(0, Math.floor((x - r + 100) / C)), x1 = Math.min(N - 1, Math.floor((x + r + 100) / C)), y0 = Math.max(0, Math.floor((y - r + 100) / C)), y1 = Math.min(N - 1, Math.floor((y + r + 100) / C));
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) { const c = j * N + i; if (Math.hypot(cx(c), cy(c)) < 98 && Math.hypot(cx(c) - x, cy(c) - y) < r + 1) f(c); }
  }
  // Bigger countries move faster, so a lead can grow
  function step(m, dt) {
    m.clock += dt; if (m.phase !== 'play') return null;
    m.time += dt; let ev = null;
    if (m.time > m.nextItem && m.time < m.limit - 3) { // everyone gets the same power-up at the same time, inside their own land
      m.nextItem += 6.5; const kind = KINDS[Math.floor(Math.random() * 4)]; m.items = [];
      for (const t of live(m)) { const b = m.balls.find(b => b.t === t), mine = TILES.filter(c => m.own[c] === t.i);
        const c = Engine.shuffle(mine).slice(0, 40).sort((p, q) => Math.abs(Math.hypot(cx(p) - b.x, cy(p) - b.y) - 38) - Math.abs(Math.hypot(cx(q) - b.x, cy(q) - b.y) - 38))[0];
        m.items.push({ kind, x: cx(c), y: cy(c), t: m.time }); }
    }
    for (const t of m.teams) { t.fast -= dt; t.big -= dt; }
    for (const b of m.balls) {
      const t = b.t, v = (125 + m.time * 1.5) * Math.max(.35, Math.min(2.6, (t.tiles * m.teams.length / m.total) ** .9)) * (t.fast > 0 ? 1.8 : 1), r = t.big > 0 ? 9.5 : 5; b.life -= dt;
      b.x += b.dx * v * dt; b.y += b.dy * v * dt;
      let nx = 0, ny = 0, hit = 0;
      near(b.x, b.y, r, c => { if (m.own[c] !== t.i) { nx += b.x - cx(c); ny += b.y - cy(c); hit++; take(m, c, t); } });
      if (hit) { const d = Math.hypot(nx, ny) || 1; turn(b, nx / d, ny / d); ev ||= 'hit'; }
      const d = Math.hypot(b.x, b.y); if (d > 98 - r) { b.x *= (98 - r) / d; b.y *= (98 - r) / d; turn(b, -b.x / (98 - r), -b.y / (98 - r)); }
      for (const o of m.items) if (!o.got && Math.hypot(o.x - b.x, o.y - b.y) < r + 7) {
        o.got = true; ev = 'power'; t.note = { kind: o.kind, t: m.time };
        if (o.kind === 'fast') t.fast = 6; if (o.kind === 'big') t.big = 6;
        if (o.kind === 'extra') m.add = Object.assign(ball(t, b.x, b.y, rnd(0, 6.28)), { life: 12 });
        if (o.kind === 'bomb') { near(o.x, o.y, 21, c => take(m, c, t)); m.booms.push({ x: o.x, y: o.y, t: m.time }); ev = 'bomb'; }
      }
    }
    if (m.add) { m.balls.push(m.add); m.add = null; }
    m.items = m.items.filter(o => !o.got); m.booms = m.booms.filter(o => m.time - o.t < .6);
    for (const t of m.teams) if (!t.place && t.tiles < MIN && live(m).length > m.keep) {
      t.place = live(m).length; t.outAt = m.time; m.last = t; ev = 'out'; const heir = t.by && !t.by.place ? t.by : order(m)[0];
      for (const c of TILES) if (m.own[c] === t.i) take(m, c, heir);
    }
    m.balls = m.balls.filter(b => !b.t.place && b.life > 0);
    if (m.time >= m.limit || live(m).length <= m.keep) {
      order(m).forEach((t, i) => { if (!t.outAt) t.outAt = 1000 + t.tiles + t.luck; t.place = i < m.keep ? 0 : i + 1; });
      m.teams.sort((a, b) => b.tiles - a.tiles); m.phase = 'end'; m.clock = 0;
    }
    return ev;
  }
  function turn(b, nx, ny) { const d = b.dx * nx + b.dy * ny; if (d < 0) { b.dx -= 2 * d * nx; b.dy -= 2 * d * ny; } const a = Math.atan2(b.dy, b.dx) + rnd(-.22, .22); b.dx = Math.cos(a); b.dy = Math.sin(a); }
  function finish(m) { if (m.phase === 'intro') m.phase = 'play'; while (m.phase !== 'end') step(m, 1 / 120); }
  return { N, C, TILES, newMatch, step, finish, order };
})();
if (typeof module !== 'undefined') module.exports = Land;
