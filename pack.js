// Speed skating and track cycling. No drawing here. Eight countries on one oval without lanes: d is the distance, side goes from 0 (inside) to 1 (outside).
const Pack = (() => {
  const rnd = (a, b) => a + Math.random() * (b - a), RULES = { skate: { lap: 110, laps: 5, v: 14.2, gap: 2.5, acc: 6, luck: .085 }, cycle: { lap: 96, laps: 8, v: 17.6, gap: 2.6, acc: 5.5, luck: .1 } };
  const bend = f => { f = (f % 1 + 1) % 1; return f < .25 || f > .5 && f < .75; }; // the first and third quarter of a lap are bends
  function newMatch(sport, ids, keep) {
    const R = RULES[sport], m = { sport, keep, times: true, phase: 'intro', clock: 0, time: 0, fins: 0, lap: 0, last: null, other: null, R, total: R.lap * R.laps };
    m.teams = ids.map((id, i) => ({ id, i, place: 0, fin: 0, at: 0, d: -Math.floor(i / 4) * 2.7, side: (i % 4) / 3, want: (i % 4) / 3, v: 0, form: rnd(.985, 1.015), mood: 0, legs: 1, kick: rnd(.55, 1), down: 0, stride: rnd(0, 6), wait: rnd(.02, .22), note: '', noteAt: -9 }));
    return m;
  }
  const order = m => m.teams.slice().sort((a, b) => (a.fin || (m.sport === 'cycle' ? 0 : 99)) - (b.fin || (m.sport === 'cycle' ? 0 : 99)) || b.d - a.d);
  function ride(m, dt) { // everybody who is still racing moves on
    const R = m.R, l = m.teams.filter(t => !t.fin), lead = Math.max(...l.map(t => t.d)); let ev = null;
    const hurry = t => m.sport === 'cycle' ? t.d > R.lap * m.lap + R.lap * .58 && l.length > 1 && l.filter(q => q.d < t.d).length < 3 : m.total - t.d < R.lap * 1.1;
    for (const t of l) {
      if (t.wait > 0) { t.wait -= dt; continue; }
      if (t.down > 0) { t.down -= dt; t.v = Math.max(0, t.v - dt * 11); t.d += t.v * dt * .5; t.side += (1.35 - t.side) * Math.min(1, dt * 3.5); if (t.down <= 0) { t.v = 3; t.want = .6; } continue; }
      t.mood += (-t.mood * .5) * dt + rnd(-1, 1) * Math.sqrt(dt) * R.luck; t.mood = Math.max(-.11, Math.min(.11, t.mood)); const ahead = l.filter(q => q !== t && !(q.down > 0) && q.d > t.d && q.d - t.d < 9), draft = ahead.some(q => Math.abs(q.side - t.side) < .3);
      const sprint = hurry(t) && t.legs > 0; t.legs = Math.max(0, Math.min(1, t.legs + (sprint ? -dt / 3.2 : draft ? dt / 9 : dt / 16)));
      let want = R.v * t.form * (1 + t.mood) * (draft ? 1.016 : 1) * (sprint ? 1 + .06 * t.kick : 1) * (1 + Math.min(.06, (lead - t.d) * .004)) * (bend(t.d / R.lap) ? 1 - t.side * .022 : 1);
      // somebody in the way: go round on the outside, or wait behind
      const block = ahead.filter(q => q.d - t.d < R.gap + 1.6 && Math.abs(q.side - t.side) < .3).sort((a, b) => a.d - b.d)[0];
      if (block) { const free = [t.side + .36, t.side - .36, t.side + .7].filter(s => s > -.01 && s < 1.01 && !l.some(q => q !== t && q !== block && Math.abs(q.side - s) < .28 && Math.abs(q.d - t.d) < R.gap)); if (free.length && want > block.v * .995) t.want = free[0]; if (block.d - t.d < R.gap) want = Math.min(want, Math.max(block.v * .985, R.v * .87)); }
      else if (t.side > .02 && !l.some(q => q !== t && Math.abs(q.d - t.d) < R.gap + .8 && q.side < t.side && t.side - q.side < .4)) t.want = Math.max(0, t.side - .4);
      t.side += Math.max(-dt * .8, Math.min(dt * 1.5, t.want - t.side)); t.v += Math.max(-9 * dt, Math.min(R.acc * dt, want - t.v)); t.d += t.v * dt; t.stride += dt * (m.sport === 'cycle' ? t.v * .7 : 5.2);
    }
    if (m.sport === 'skate' && m.time > 3) for (const a of l) { // two skaters touch
      if (a.down > 0 || a.fin) continue; const b = l.find(q => q !== a && !(q.down > 0) && q.d >= a.d && q.d - a.d < R.gap + .3 && Math.abs(q.side - a.side) < .42);
      if (b && Math.random() < dt * (bend(a.d / R.lap) ? .034 : .01)) { const hit = [a, ...(Math.random() < .45 ? [b] : []), ...l.filter(q => q !== a && q !== b && !(q.down > 0) && a.d - q.d > 0 && a.d - q.d < 4.5 && Math.random() < .34)]; for (const t of hit) { t.down = rnd(1.7, 2.7); t.spin = rnd(5, 9) * (Math.random() < .5 ? -1 : 1); t.note = 'Crash!'; t.noteAt = m.time; } m.last = a; m.other = hit[1] || null; m.hit = hit.length; ev = 'crash'; break; }
    }
    return ev;
  }
  function end(m) { m.phase = 'end'; m.clock = 0; }
  function step(m, dt) {
    m.clock += dt; if (m.phase !== 'play') return null;
    m.time += dt; let ev = ride(m, dt); const R = m.R, l = m.teams.filter(t => !t.fin);
    for (const t of m.teams) if (t.fin && (m.sport === 'skate' || t.fin === 1)) { t.v = Math.max(m.sport === 'skate' ? 4 : 8, t.v - dt * 4); t.d += t.v * dt; t.stride += dt * 3; }
    if (m.sport === 'skate') {
      const done = l.filter(t => t.d >= m.total); for (const t of done) t.at = m.time - (t.d - m.total) / Math.max(1, t.v);
      for (const t of done.sort((a, b) => a.at - b.at)) { t.fin = ++m.fins; m.last = t; ev = 'fin'; }
      const lap = Math.min(R.laps - 1, Math.floor(Math.max(0, ...m.teams.map(t => t.d)) / R.lap)); if (lap > m.lap) { m.lap = lap; if (lap === R.laps - 1) ev ||= 'bell'; }
      if (m.fins >= m.teams.length) { order(m).forEach((t, i) => { t.place = i < m.keep ? 0 : i + 1; t.outAt = -t.at; }); end(m); }
      return ev;
    }
    // cycling: when only one rider has not finished the lap, that rider is out. The first lap is only to warm up
    const line = R.lap * (m.lap + 1), over = l.filter(t => t.d >= line); for (const t of over) if (t.lapAt?.[0] !== m.lap) { t.lapAt = [m.lap, m.time - (t.d - line) / Math.max(1, t.v)]; }
    if (m.lap === 0 ? over.length === l.length : over.length >= l.length - 1) {
      if (m.lap > 0) { const t = l.find(q => q.d < line) || l.slice().sort((a, b) => b.lapAt[1] - a.lapAt[1])[0], n = l.length, before = Math.max(...over.filter(q => q !== t).map(q => q.lapAt[1])); t.gap = Math.max(.001, (line - t.d) / Math.max(4, t.v) + m.time - before); t.fin = n; t.at = m.time; t.outAt = m.time - t.gap; t.offAt = m.time; if (n > m.keep) t.place = n; m.last = t; m.fins++; ev = 'out';
        if (n === 2) { const w = l.find(q => q !== t); w.fin = 1; w.at = m.time; end(m); return ev; } }
      m.lap++; if (l.length === 3) ev ||= 'bell';
    }
    return ev;
  }
  function finish(m) { if (m.phase === 'intro') m.phase = 'play'; while (m.phase !== 'end') step(m, 1 / 60); }
  const game = sport => ({ newMatch: (ids, keep) => newMatch(sport, ids, keep), step, finish });
  return { skate: game('skate'), cycle: game('cycle'), order };
})();
if (typeof module !== 'undefined') module.exports = Pack;
