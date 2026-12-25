// Sumo rules and physics. No drawing here. The ring starts 100 units in radius and breaks away in steps.
const Sumo = (() => {
  const R = 13, RINGS = [100, 88, 76, 65, 55, 46, 38, 31, 26], EVERY = 6, WARN = 1.6;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const norm = Engine.norm, live = Engine.live;

  function newMatch(ids, keep) {
    const n = ids.length;
    return { keep, phase: 'intro', clock: 0, time: 0, ring: 100, level: 0, fx: [], last: null,
      teams: ids.map((id, i) => { const a = -Math.PI / 2 + i * Math.PI * 2 / n;
        return { id, place: 0, x: Math.cos(a) * 70, y: Math.sin(a) * 70, vx: 0, vy: 0, a: a + Math.PI, wait: rnd(.2, 1.3), dash: 0, foe: null }; }) };
  }
  // Seconds until the next piece of the ring breaks, or null when it is at its smallest
  const nextBreak = m => m.level >= RINGS.length - 1 ? null : (m.level + 1) * EVERY - m.time;
  const warn = m => { const n = nextBreak(m); return n != null && n < WARN ? RINGS[m.level + 1] : null; };

  function step(m, dt) {
    m.clock += dt;
    if (m.phase !== 'play') return null;
    m.time += dt; let ev = null;
    if (m.time >= (m.level + 1) * EVERY && m.level < RINGS.length - 1) { m.level++; m.broke = m.time; ev = 'break'; }
    m.ring = RINGS[m.level];
    const l = live(m), safe = warn(m) || m.ring;

    for (const t of l) {
      const r = Math.hypot(t.x, t.y);
      t.wait -= dt; t.dash -= dt;
      if (!t.foe || t.foe.place || Math.random() < dt * .4) { // pick on someone: usually the nearest
        const o = l.filter(o => o !== t).sort((p, q) => Math.hypot(p.x - t.x, p.y - t.y) - Math.hypot(q.x - t.x, q.y - t.y));
        t.foe = o[Math.random() < .65 ? 0 : Math.floor(Math.random() * o.length)];
      }
      if (t.dash <= 0) { // walk: back to safety near the edge, otherwise towards the opponent
        const edge = r > safe - 22, gx = edge ? -t.x : t.foe.x - t.x, gy = edge ? -t.y : t.foe.y - t.y, d = Math.hypot(gx, gy) || 1;
        const push = edge ? 150 : 60; t.vx += gx / d * push * dt; t.vy += gy / d * push * dt;
        t.a += norm(Math.atan2(t.foe.y - t.y, t.foe.x - t.x) - t.a) * Math.min(1, dt * 7);
        if (t.wait <= 0) { // charge, harder and harder in a very long match
          const a = Math.atan2(t.foe.y - t.y, t.foe.x - t.x) + rnd(-.22, .22), v = rnd(75, 142) * (1 + Math.max(0, m.time - 40) * .03);
          t.vx += Math.cos(a) * v; t.vy += Math.sin(a) * v; t.a = a; t.dash = .45; t.wait = rnd(.9, 2.3);
        }
      }
      const f = Math.exp(-2.9 * dt); t.vx *= f; t.vy *= f; t.x += t.vx * dt; t.y += t.vy * dt;
    }
    for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) {
      const a = l[i], b = l[j]; let nx = b.x - a.x, ny = b.y - a.y; const d = Math.hypot(nx, ny) || 1;
      if (d >= 2 * R) continue;
      nx /= d; ny /= d; const o = (2 * R - d) / 2; a.x -= nx * o; a.y -= ny * o; b.x += nx * o; b.y += ny * o;
      const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (vn < 0) { const k = .85 * vn; a.vx += k * nx; a.vy += k * ny; b.vx -= k * nx; b.vy -= k * ny; // bouncy, with extra shove on big hits
        if (vn < -60) { const s = rnd(0, 20); a.vx -= nx * s; a.vy -= ny * s; b.vx += nx * s; b.vy += ny * s;
          m.fx.push({ x: a.x + nx * R, y: a.y + ny * R, t: m.time, s: Math.min(1, -vn / 200) }); if (m.fx.length > 12) m.fx.shift(); ev ||= 'hit'; } }
    }
    for (const t of l.filter(t => Math.hypot(t.x, t.y) > m.ring + 2).sort((p, q) => Math.hypot(q.x, q.y) - Math.hypot(p.x, p.y))) {
      const n = live(m).length; if (n <= m.keep) break;
      t.place = n; t.outAt = m.time; m.last = t; ev = 'out';
    }
    if (live(m).length <= m.keep) { m.phase = 'end'; m.clock = 0; }
    return ev;
  }
  function finish(m) { if (m.phase === 'intro') m.phase = 'play'; while (m.phase !== 'end') step(m, 1 / 120); }
  return { R, RINGS, newMatch, step, finish, warn, nextBreak };
})();
if (typeof module !== 'undefined') module.exports = Sumo;
