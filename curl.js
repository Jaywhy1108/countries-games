// Curling rules. No drawing here. Two stones each, all countries use the same target. x: -50 to 50 across, y: 0 is the middle of the target, stones come from y = 175.
const Curl = (() => {
  const rnd = (a, b) => a + Math.random() * (b - a), gauss = () => { let u = 0; for (let i = 0; i < 6; i++) u += Math.random(); return (u - 3) * 1.414; };
  const R = 5.2, HOUSE = 38, BACK = -48, START = 175, SLOW = 44, CM = 183 / HOUSE, STONES = 2; // CM: centimetres in one unit
  function newMatch(ids, keep) {
    const m = { keep, phase: 'intro', clock: 0, time: 0, turn: 0, set: 0, last: null, stones: [], teams: ids.map((id, i) => ({ id, i, place: 0, near: null, second: null, hand: rnd(.88, 1.12), luck: Math.random(), pts: 0 })) };
    m.line = m.teams.slice(); aim(m); return m;
  }
  const dist = s => Math.hypot(s.x, s.y), live = m => m.stones.filter(s => !s.gone);
  function rank(m) { for (const t of m.teams) { const l = live(m).filter(s => s.t === t).map(dist).sort((a, b) => a - b); t.near = l[0] ?? null; t.second = l[1] ?? null; } }
  const order = m => { rank(m); return m.teams.slice().sort((a, b) => (a.near ?? 999) - (b.near ?? 999) || (a.second ?? 999) - (b.second ?? 999) || a.luck - b.luck); };
  function aim(m) { // draw to the middle, or hit the best stone of somebody else
    const t = m.line[m.turn], best = live(m).sort((a, b) => dist(a) - dist(b))[0], hit = best && best.t !== t && dist(best) < 17 && Math.random() < .5, h = t.hand;
    const tx = hit ? best.x + rnd(-1.5, 1.5) : 0, ty = hit ? best.y : 0, far = hit ? rnd(28, 60) : 0, curl = rnd(5, 11) * (Math.random() < .5 ? -1 : 1), x1 = tx + gauss() * (hit ? 3.4 : 5.4) * h, y1 = ty - far + gauss() * (hit ? 5 : 8.5) * h;
    const L = START - y1; m.now = { t, hit, x: 0, y: START, vy: -Math.sqrt(2 * SLOW * L), curl, x1, y1, ty, on: false }; m.t = 0; m.quiet = 0; m.said = false; m.sweep = !hit && Math.random() < .6;
  }
  function step(m, dt) {
    m.clock += dt; if (m.phase !== 'play') return null;
    m.time += dt; m.t += dt; let ev = null; const n = m.now;
    if (!n.on && m.t > .25) { n.on = true; const T = Math.sqrt(2 * (START - n.y1) / SLOW); n.stone = { t: n.t, x: 0, y: START, vx: 0, vy: n.vy, spin: Math.sign(n.curl), a: 0, new: true, x1: n.x1, L: START - n.y1, curl: n.curl }; m.stones.push(n.stone); ev = 'slide'; }
    const l = live(m), k = Math.max(1, Math.ceil(dt * 240)), h = dt / k; let moving = !n.on;
    for (let i = 0; i < k; i++) {
      for (const s of l) { if (s.gone) continue; const v = Math.hypot(s.vx, s.vy); if (v < .5) { s.vx = s.vy = 0; continue; } moving = true; const f = Math.max(0, v - SLOW * h) / v;
        if (s.new && !s.hit) { s.vy *= f; s.y += s.vy * h; const u = Math.min(1, (START - s.y) / s.L); const x = s.x1 * u + s.curl * Math.sin(u * Math.PI) * .9; s.vx = (x - s.x) / h; s.x = x; } else { s.vx *= f; s.vy *= f; s.x += s.vx * h; s.y += s.vy * h; } s.a += s.spin * v * h * .02; }
      for (let a = 0; a < l.length; a++) for (let b = a + 1; b < l.length; b++) { const p = l[a], q = l[b]; if (p.gone || q.gone) continue; const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy); if (d >= R * 2 || !d) continue; const nx = dx / d, ny = dy / d; for (const s of [p, q]) if (s.new && !s.hit) { s.hit = true; s.vx = Math.max(-30, Math.min(30, s.vx)); } const rel = (q.vx - p.vx) * nx + (q.vy - p.vy) * ny, o = (R * 2 - d) / 2; p.x -= nx * o; p.y -= ny * o; q.x += nx * o; q.y += ny * o; if (rel < 0) { const j = -.96 * rel; p.vx -= j * nx; p.vy -= j * ny; q.vx += j * nx; q.vy += j * ny; if (-rel > 6) { ev = 'clack'; m.hitAt = m.time; } } }
      for (const s of l) if (!s.gone && (Math.abs(s.x) > 50 + R * .4 || s.y < BACK - R)) { s.gone = true; s.goneAt = m.time; ev ||= 'gone'; }
    }
    if (moving) return ev;
    if (!m.said) { m.said = true; const was = m.best; const o = order(m); m.best = o[0].near != null ? o[0] : null; m.last = n.t; m.lead = m.best && m.best !== was; m.quiet = 0; return m.lead ? 'lead' : 'rest'; }
    if ((m.quiet += dt) < .5) return null;
    if (++m.turn < m.line.length) { aim(m); return 'next'; }
    if (++m.set < STONES) { m.turn = 0; m.line.reverse(); aim(m); return 'set'; } // who was first now goes last
    order(m).forEach((t, i) => { t.outAt = -(t.near ?? 999); t.place = i < m.keep ? 0 : i + 1; }); m.phase = 'end'; m.clock = 0; return 'end';
  }
  function finish(m) { if (m.phase === 'intro') m.phase = 'play'; while (m.phase !== 'end') step(m, 1 / 30); }
  return { R, HOUSE, BACK, START, CM, STONES, newMatch, step, finish, order };
})();
if (typeof module !== 'undefined') module.exports = Curl;
