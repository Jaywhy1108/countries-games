// Speed climbing rules. No drawing here. Eight walls side by side, everyone climbs from hold to hold.
const Climb = (() => {
  const rnd = (a, b) => a + Math.random() * (b - a), HOLDS = 26; // the button is above the last hold
  const wall = () => Array.from({ length: HOLDS + 1 }, (_, i) => ({ x: (i % 2 ? .2 : -.2) + rnd(-.16, .16), c: Math.floor(rnd(0, 5)), s: rnd(.8, 1.25) }));
  function newMatch(ids, keep, { seed } = {}) { // seed: the holds of this round, the same on every wall
    const m = { keep, times: true, seed, phase: 'intro', clock: 0, time: 0, fins: 0, last: null, holds: Engine.withSeed(seed, wall) };
    m.teams = ids.map((id, lane) => { const t = { id, lane, place: 0, fin: 0, at: 0, h: 0, from: 0, to: 0, t: 0, dur: 1, form: rnd(.955, 1.045), slip: 0, slips: 0, note: '', noteAt: -9 }; next(m, t, rnd(.05, .3)); return t; });
    return m;
  }
  function next(m, t, wait = 0) { // choose the next move: a normal one, a jump over one hold or a bad grip
    const r = Math.random(), tired = 1 + t.h / HOLDS * .16; t.from = t.h; t.t = -wait; t.kind = 'move'; t.to = Math.min(HOLDS, t.h + 1); t.dur = rnd(.72, 1.02) * t.form * tired;
    if (t.h > 0 && r < .055) { t.kind = 'slip'; t.dur = .42; t.to = t.h; }
    else if (r > .9 && t.h < HOLDS - 2) { t.kind = 'jump'; t.to = t.h + 2; t.dur *= 1.18; }
  }
  const height = t => t.kind === 'fall' ? t.from + (t.to - t.from) * Math.min(1, Math.max(0, t.t / t.dur)) ** 2 : t.from + (t.to - t.from) * (u => u * u * (3 - 2 * u))(Math.min(1, Math.max(0, t.t / t.dur)));
  const order = m => m.teams.slice().sort((a, b) => (a.fin || 99) - (b.fin || 99) || height(b) - height(a));
  function step(m, dt) {
    m.clock += dt; if (m.phase !== 'play') return null;
    m.time += dt; let ev = null; const done = [];
    for (const t of m.teams) {
      if (t.fin) continue; t.t += dt; if (t.t < t.dur) continue;
      const over = t.t - t.dur;
      if (t.kind === 'slip') { t.kind = 'fall'; t.from = t.h; t.to = Math.max(0, t.h - (Math.random() < .25 ? 3 : 2)); t.t = 0; t.dur = .5; t.slips++; t.note = 'Slip!'; t.noteAt = m.time; m.last = t; ev = 'slip'; continue; }
      t.h = t.to; if (t.kind === 'jump') ev ||= 'jump'; else if (t.kind !== 'fall') ev ||= 'grab';
      if (t.h >= HOLDS) { t.at = m.time - over; done.push(t); continue; }
      const fell = t.kind === 'fall'; next(m, t, fell ? rnd(.25, .5) : 0); t.t += over;
    }
    for (const t of done.sort((a, b) => a.at - b.at)) { t.fin = ++m.fins; m.last = t; ev = 'fin'; }
    if (m.fins >= m.teams.length) { order(m).forEach((t, i) => { t.place = i < m.keep ? 0 : i + 1; t.outAt = -t.at; }); m.phase = 'end'; m.clock = 0; }
    return ev;
  }
  function finish(m) { if (m.phase === 'intro') m.phase = 'play'; while (m.phase !== 'end') step(m, 1 / 60); }
  return { HOLDS, height, newMatch, step, finish, order };
})();
if (typeof module !== 'undefined') module.exports = Climb;
