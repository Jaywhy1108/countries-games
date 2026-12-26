// Falling floor. No drawing here. Two floors of tiles. The first step cracks a tile, the second one makes it fall.
const Floor = (() => {
  const rnd = (a, b) => a + Math.random() * (b - a), NX = 12, NY = 13, CW = 41, CH = 42, W = NX * CW, H = NY * CH, R = 15.5, V = 64, HOP = .44;
  const live = m => m.teams.filter(t => !t.place && !t.fin); // still standing
  const tile = (m, f, x, y) => x < 0 || y < 0 || x >= W || y >= H ? null : m.floors[f][Math.floor(y / CH) * NX + Math.floor(x / CW)];
  const good = q => !q || q.h <= 0 ? -2.4 : q.s != null ? -1.6 : q.h === 1 ? .45 : 1;
  function newMatch(ids, keep, { full } = {}) { // full: they play on until one is left, so everybody gets a place
    const m = { keep, times: !!full, phase: 'intro', clock: 0, time: 0, last: null, floors: [0, 1].map(() => Array.from({ length: NX * NY }, () => ({ h: 2, s: null, gone: null }))), drip: [0, 0] };
    m.teams = ids.map((id, i) => { const a = i * Math.PI * 2 / ids.length + .3; return { id, place: 0, f: 0, x: W / 2 + Math.cos(a) * 165, y: H / 2 + Math.sin(a) * 185, a: a + Math.PI, vx: 0, vy: 0, air: 0, wait: 0, cool: rnd(.3, 1), on: null, stay: 0, drop: 0 }; });
    return m;
  }
  function hurt(q) { if (!q || q.h <= 0 || q.s != null) return false; if (q.h === 2) { q.h = 1; return true; } q.s = .6; return true; }
  function think(m, t) { // look around in 14 directions and take the one with the safest tiles, plus a bit of luck
    let best = -1e9, a0 = t.a; for (let i = 0; i < 14; i++) { const a = t.a + i * Math.PI / 7, c = Math.cos(a), s = Math.sin(a); let v = Math.random() * 1.3 + Math.cos(a - t.a) * .55;
      [34, 72, 112, 150].forEach((d, k) => { const q = tile(m, t.f, t.x + c * d, t.y + s * d); v += good(q) * [1.5, 1.1, .8, .5][k]; });
      for (const o of live(m)) if (o !== t && o.f === t.f) { const dx = o.x - t.x, dy = o.y - t.y, l = Math.hypot(dx, dy); if (l < 90) v -= (dx * c + dy * s) / l * .7; }
      if (v > best) { best = v; a0 = a; } }
    t.a = a0; t.wait = rnd(.16, .36);
  }
  function step(m, dt) {
    m.clock += dt; if (m.phase !== 'play') return null;
    m.time += dt; let ev = null; const T = m.time;
    m.floors.forEach((F, f) => { // after a while tiles fall by themselves
      const late = T - (f ? 40 : 21); if (late > 0) { m.drip[f] += dt * Math.min(14, 1.5 + late * .55); while (m.drip[f] > 1) { m.drip[f]--; const l = F.filter(q => q.h > 0 && q.s == null); if (l.length) { const q = l[Math.floor(Math.random() * l.length)]; q.h = 1; q.s = .8; } } }
      for (const q of F) if (q.s != null && q.h > 0 && (q.s -= dt) <= 0) { q.h = 0; q.gone = T; ev ||= 'tile'; } });
    for (const t of live(m)) {
      if (t.drop > 0) { t.drop -= dt; continue; }
      t.cool -= dt; if (t.air > 0) t.air -= dt; else if ((t.wait -= dt) <= 0) think(m, t);
      const c = Math.cos(t.a), s = Math.sin(t.a), jump = t.air > 0;
      if (!jump && t.cool <= 0) { const a = tile(m, t.f, t.x + c * 27, t.y + s * 27), b = tile(m, t.f, t.x + c * 78, t.y + s * 78); if (a && (a.h <= 0 || a.s != null) && b && b.h > 0 && b.s == null) { t.air = HOP; t.cool = rnd(.7, 1.3); ev ||= 'jump'; } }
      const v = jump ? V * 1.75 : V, k = Math.min(1, dt * 9); t.vx += (c * v - t.vx) * k; t.vy += (s * v - t.vy) * k; t.x += t.vx * dt; t.y += t.vy * dt;
      if (t.x < R || t.x > W - R) { t.x = Math.max(R, Math.min(W - R, t.x)); t.a = Math.PI - t.a; t.vx *= -.5; } if (t.y < R || t.y > H - R) { t.y = Math.max(R, Math.min(H - R, t.y)); t.a = -t.a; t.vy *= -.5; }
      if (t.air > 0) { t.on = null; continue; }
      const q = tile(m, t.f, t.x, t.y); if (!q || q.h <= 0) { fall(m, t); ev = t.place || t.fin ? 'out' : 'drop'; if (live(m).length <= (m.times ? 1 : m.keep)) { if (m.times) for (const w of live(m)) { w.fin = 1; w.at = m.time; } m.phase = 'end'; m.clock = 0; return ev; } continue; }
      if (q !== t.on) { t.on = q; t.stay = 0; if (hurt(q)) ev ||= 'step'; } else if ((t.stay += dt) > .8) { t.stay = 0; hurt(q); }
    }
    const l = live(m); for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) { const p = l[i], q = l[j]; if (p.f !== q.f || p.air > 0 || q.air > 0 || p.drop > 0 || q.drop > 0) continue; const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy) || 1; if (d >= R * 2) continue; const X = dx / d, Y = dy / d, o = (R * 2 - d) / 2; p.x -= X * o; p.y -= Y * o; q.x += X * o; q.y += Y * o; const u = Math.random(), e = 210; p.vx -= X * e * u; p.vy -= Y * e * u; q.vx += X * e * (1 - u); q.vy += Y * e * (1 - u); ev ||= 'bump'; }
    return ev;
  }
  function fall(m, t) { m.last = t; if (t.f === 0) { t.f = 1; t.drop = .45; t.on = null; t.wait = 0; t.air = 0; t.fell = m.time; m.down = { t, at: m.time }; } else { const n = live(m).length; t.outAt = m.time; if (m.times) { t.fin = n; t.at = m.time; } if (!m.times || n > m.keep) t.place = n; } }
  function finish(m) { if (m.phase === 'intro') m.phase = 'play'; while (m.phase !== 'end') step(m, 1 / 60); }
  return { NX, NY, CW, CH, W, H, R, HOP, newMatch, step, finish };
})();
if (typeof module !== 'undefined') module.exports = Floor;
