// Paintball rules. No drawing here. Two players per country, one point per hit, 60 seconds.
const Paintball = (() => {
  const { rnd, C } = Park, R = 11, LIMIT = 60, live = Engine.live;
  function newMatch(ids, keep, { rank } = {}) { // rank: a small number is better, for equal scores
    const cols = 20, rows = 22, park = Park.build(cols, rows, { walls: 17, bushes: 0 }), n = ids.length;
    const m = { keep, park, phase: 'intro', clock: 0, time: 0, extra: 0, shots: [], splats: [], F: new Int16Array(cols * rows), teams: ids.map((id, i) => ({ id, i, place: 0, pts: 0, hits: 0, luck: rank ? 1 - rank(id) / 212 : Math.random() })) };
    m.men = m.teams.flatMap((t, i) => [0, 1].map(k => { const a = -Math.PI / 2 + (i + (k - .5) * .34) * Math.PI * 2 / n, s = Math.min(.465 * park.w / Math.abs(Math.cos(a) || 1e-6), .465 * park.h / Math.abs(Math.sin(a) || 1e-6)); return { t, x: park.w / 2 + Math.cos(a) * s, y: park.h / 2 + Math.sin(a) * s, vx: 0, vy: 0, a: a + Math.PI, gun: rnd(.5, 1), wait: rnd(0, .3), out: 0, safe: 0, side: k ? 1 : -1, foe: null }; }));
    m.men = Engine.shuffle(m.men); for (const p of m.men) Park.start(park, p, R); return m;
  }
  const order = m => m.teams.slice().sort((a, b) => b.pts - a.pts || a.hits - b.hits || b.luck - a.luck);
  function back(m, p) { // return at the quietest of a few random places
    let top = -1; for (let k = 0; k < 14; k++) { const [x, y] = Park.mid(m.park, m.park.free[Math.floor(Math.random() * m.park.free.length)]), d = Math.min(...m.men.filter(q => q !== p && !(q.out > 0)).map(q => Math.hypot(q.x - x, q.y - y))); if (d > top) { top = d; p.x = x; p.y = y; } } p.vx = p.vy = 0; p.safe = 1.2; p.foe = null; p.wait = 0;
  }
  function step(m, dt) {
    m.clock += dt; if (m.phase !== 'play') return null;
    m.time += dt; let ev = null; const g = m.park;
    for (const p of m.men) {
      if (p.out > 0) { p.out -= dt; if (p.out <= 0) back(m, p); continue; }
      p.safe -= dt; p.gun -= dt; p.wait -= dt;
      if (p.wait <= 0) { p.wait = rnd(.22, .4); let top = 1e9; p.foe = null; p.see = false;
        for (const q of m.men) { if (q.t === p.t || q.out > 0 || q.safe > 0) continue; const d = Math.hypot(q.x - p.x, q.y - p.y), s = d < 260 && Park.sees(g, p.x, p.y, q.x, q.y); const v = d + (s ? 0 : 320) - (q === p.old ? 30 : 0) + rnd(0, 40); if (v < top) { top = v; p.foe = q; p.see = s; } }
        p.old = p.foe; if (Math.random() < .3) p.side *= -1;
        if (p.foe && !p.see) { Park.field(g, [Park.cellOf(g, p.foe.x, p.foe.y)], m.F); p.to = Park.towards(g, p, m.F); }
        if (!p.foe) p.to = Park.mid(g, g.free[Math.floor(Math.random() * g.free.length)]); }
      let tx = p.to ? p.to[0] : p.x, ty = p.to ? p.to[1] : p.y, v = 74;
      if (p.foe && p.see) { const dx = p.foe.x - p.x, dy = p.foe.y - p.y, d = Math.hypot(dx, dy) || 1, k = d > 150 ? 1 : d < 85 ? -1 : 0; tx = p.x + (dx / d * k - dy / d * p.side) * 40; ty = p.y + (dy / d * k + dx / d * p.side) * 40; v = 62; p.a += Engine.norm(Math.atan2(dy, dx) - p.a) * Math.min(1, dt * 9);
        if (p.gun <= 0) { p.gun = rnd(.42, .75); const lead = d / 330 * .75, a = Math.atan2(p.foe.y + p.foe.vy * lead - p.y, p.foe.x + p.foe.vx * lead - p.x) + rnd(-.13, .13); p.a = a; m.shots.push({ t: p.t, x: p.x + Math.cos(a) * 15, y: p.y + Math.sin(a) * 15, vx: Math.cos(a) * 330, vy: Math.sin(a) * 330, life: 1 }); p.kick = m.time; ev ||= 'shoot'; } }
      else if (Math.hypot(p.vx, p.vy) > 10) p.a += Engine.norm(Math.atan2(p.vy, p.vx) - p.a) * Math.min(1, dt * 7);
      const dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy), k = 1 - Math.exp(-dt * 9); p.vx += ((d > 3 ? dx / d * v : 0) - p.vx) * k; p.vy += ((d > 3 ? dy / d * v : 0) - p.vy) * k; p.x += p.vx * dt; p.y += p.vy * dt;
      for (const q of m.men) if (q !== p && !(q.out > 0)) { const ax = p.x - q.x, ay = p.y - q.y, w = Math.hypot(ax, ay) || 1; if (w < 22) { p.x += ax / w * (22 - w) * dt * 8; p.y += ay / w * (22 - w) * dt * 8; } }
      Park.keepOut(g, p, R);
    }
    for (const s of m.shots) { s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt;
      if (s.x < 2 || s.y < 2 || s.x > g.w - 2 || s.y > g.h - 2 || g.wall[Park.cellOf(g, s.x, s.y)]) { s.life = -1; m.splats.push({ x: s.x, y: s.y, r: rnd(5, 8), c: s.t.i }); continue; }
      const q = m.men.find(q => q.t !== s.t && !(q.out > 0) && q.safe <= 0 && Math.hypot(q.x - s.x, q.y - s.y) < R + 3);
      if (q && m.phase === 'play') { s.life = -1; s.t.pts++; q.t.hits++; q.out = 2; m.splats.push({ x: q.x, y: q.y, r: rnd(13, 19), c: s.t.i }); m.last = s.t; m.hit = { by: s.t, who: q.t, x: q.x, y: q.y, t: m.time }; ev = 'hit'; }
    }
    m.shots = m.shots.filter(s => s.life > 0);
    if (m.time >= LIMIT) { const o = order(m), tie = o[m.keep - 1].pts === o[m.keep].pts; if (tie && m.time < LIMIT + 20) { if (!m.extra) { m.extra = 1; ev = 'extra'; } }
      else { o.forEach((t, i) => { t.place = i < m.keep ? 0 : i + 1; t.outAt = t.pts * 100 - t.hits + t.luck; }); m.phase = 'end'; m.clock = 0; } }
    return ev;
  }
  function finish(m) { if (m.phase === 'intro') m.phase = 'play'; while (m.phase !== 'end') step(m, 1 / 40); }
  return { R, LIMIT, newMatch, step, finish, order };
})();
if (typeof module !== 'undefined') module.exports = Paintball;
