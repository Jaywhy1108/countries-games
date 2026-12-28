// 4x100m relay rules. No drawing here. One lap, four runners per country, each country in its own lane.
const Relay = (() => {
  const LAP = 400, rnd = (a, b) => a + Math.random() * (b - a), WAIT = 8, GO = 7.5; // the next runner waits WAIT metres before the line and starts when the baton is GO metres away
  function newMatch(ids, keep) {
    return { keep, times: true, phase: 'intro', clock: 0, time: 0, fins: 0, course: [], cam: 0,
      teams: ids.map((id, lane) => { const day = rnd(-.018, .018); return { id, lane, place: 0, fin: 0, d: 0, v: 0, leg: 0, legs: Array.from({ length: 4 }, () => 1 + day + rnd(-.055, .055)), out: null, old: [], stop: 0, note: '', stride: rnd(0, 6), jump: 0, down: 0, slow: 0 }; }) };
  }
  const order = m => m.teams.slice().sort((a, b) => (a.fin || 99) - (b.fin || 99) || b.d - a.d);
  function pass(m, t) { // the baton changes hands
    const r = Math.random(), o = t.out; t.old.push({ d: t.d, v: t.v, leg: t.leg, stride: t.stride }); t.leg++; t.out = null; t.stride = o.stride; t.d = Math.max(t.d, o.d); t.at0 = m.time;
    if (r < .05) { t.v = 0; t.stop = rnd(1.5, 2.1); t.note = 'Dropped!'; m.last = t; return 'drop'; }
    if (r < .22) { t.v = o.v * .45; t.note = 'Bad pass'; m.last = t; return 'bad'; }
    if (r < .5) { t.v = Math.min(9.8, o.v * 1.12); t.note = 'Perfect!'; return 'good'; }
    t.v = o.v; t.note = ''; return 'pass';
  }
  function step(m, dt) {
    m.clock += dt; if (m.phase !== 'play') return null;
    m.time += dt; let ev = null; const lead = Math.max(...m.teams.map(t => t.d)), done = [];
    for (const t of m.teams) {
      for (const o of t.old) { o.v = Math.max(0, o.v - dt * 7); o.d += o.v * dt; o.stride += o.v * dt * 1.5; }
      if (t.fin) { t.v = Math.max(0, t.v - dt * 7); t.d += t.v * dt; t.stride += t.v * dt * 1.5; continue; }
      if (t.stop > 0) { t.stop -= dt; continue; } // picks the baton up again
      const u = Math.max(0, t.d - t.leg * 100) / 100, want = 10 * t.legs[t.leg] * (1.02 - Math.max(0, u - .55) * .16) * (1 + Math.min(.05, (lead - t.d) * .002)); // tired at the end of the leg
      t.v += Math.max(-22 * dt, Math.min((t.leg ? 5 : 6.5) * dt, want - t.v)); t.d += t.v * dt; t.stride += t.v * dt * 1.5;
      if (t.leg < 3) {
        const w = (t.leg + 1) * 100 - WAIT; if (!t.out && t.d > w - GO) t.out = { d: w, v: 0, stride: 0 };
        if (t.out) { const o = t.out; o.v = Math.min(8.6, o.v + 5.4 * dt); o.d += o.v * dt; o.stride += o.v * dt * 1.5; if (t.d >= o.d - 1.1) { const e = pass(m, t); if (e !== 'pass' || !ev) ev = e; } }
      }
      if (t.d >= LAP) { t.at = m.time - (t.d - LAP) / t.v; done.push(t); }
    }
    for (const t of done.sort((a, b) => a.at - b.at)) { t.fin = ++m.fins; m.last = t; ev = 'fin'; }
    const o = order(m), pack = m.fins ? null : o.slice(0, 5), want = pack ? pack.reduce((s, t) => s + t.d, 0) / pack.length + 3 : LAP - 4;
    m.cam += (want - m.cam) * (1 - Math.exp(-dt * 2.5));
    if (m.fins >= m.teams.length) { o.forEach((t, i) => { t.place = i < m.keep ? 0 : i + 1; t.outAt = -t.at; }); m.phase = 'end'; m.clock = 0; }
    return ev;
  }
  function finish(m) { if (m.phase === 'intro') m.phase = 'play'; while (m.phase !== 'end') step(m, 1 / 120); }
  return { LAP, WAIT, newMatch, step, finish, order };
})();
if (typeof module !== 'undefined') module.exports = Relay;
