// Weightlifting rules. No drawing here. Everyone lifts the same weight together. Drop it and you are out.
const Lift = (() => {
  const rnd = (a, b) => a + Math.random() * (b - a), live = Engine.live, UP = 2.6, HOLD = 1.1, REST = 1.3;
  // full: they lift until everybody has dropped, so every country gets a place and its heaviest lift
  const standing = m => m.teams.filter(t => !t.place && !t.fin), safe = m => m.full && standing(m).length <= m.keep;
  function newMatch(ids, keep, { full } = {}) { const m = { keep, full: !!full, phase: 'intro', clock: 0, time: 0, set: 0, kg: 90, t: 0, last: null, teams: ids.map((id, i) => ({ id, seat: i, place: 0, power: rnd(-9, 9), best: 0 })) }; load(m); return m; }
  function load(m) { // decide this lift: spare is how much strength is left over, negative means a drop
    m.set++; m.kg += m.set === 1 ? 10 : m.set < 4 ? 10 : 5; m.t = 0;
    for (const t of standing(m)) { t.spare = t.power + rnd(-15, 15) + 24 - (m.kg - 100) * .52; t.ok = t.spare > 0; t.done = t.saved = false; t.down = null; t.fail = Math.max(.28, Math.min(.97, 1 + t.spare / 26)); }
    if (m.full) return;
    const l = live(m).sort((a, b) => b.spare - a.spare); for (const t of l.slice(0, m.keep)) if (!t.ok) t.saved = true; // held longest when too many drop
  }
  const LEN = UP + HOLD;
  function step(m, dt) {
    m.clock += dt; if (m.phase !== 'play') return null;
    if (safe(m)) dt *= 1.5; // a little faster once it is clear who goes through
    m.time += dt; m.t += dt; let ev = null;
    for (const t of standing(m)) {
      if (!t.done && !t.ok && m.t >= t.fail * LEN) { t.done = true; t.down = m.time; t.dropAt = m.time; ev = 'drop'; m.last = t; }
      if (!t.done && t.ok && m.t >= LEN) { t.done = true; t.best = m.kg; ev ||= 'good'; }
    }
    if (m.t < LEN + REST) return ev;
    if (m.full) { // everyone who dropped is finished. Same weight: who held the bar longer is better
      for (const t of standing(m).filter(t => !t.ok).sort((a, b) => a.spare - b.spare)) { const n = standing(m).length; t.fin = n; t.held = t.spare; t.outAt = t.best * 100 + t.spare; if (n > m.keep) t.place = n; }
      if (standing(m).length) load(m); else { m.phase = 'end'; m.clock = 0; } return ev;
    }
    const l = live(m).sort((a, b) => a.spare - b.spare); // weakest first
    for (const t of l) { if (t.ok || live(m).length <= m.keep) continue; t.place = live(m).length; t.outAt = m.set * 1000 + t.spare; }
    if (live(m).length <= m.keep) { m.phase = 'end'; m.clock = 0; } else load(m);
    return ev;
  }
  function finish(m) { if (m.phase === 'intro') m.phase = 'play'; while (m.phase !== 'end') step(m, 1 / 20); }
  return { UP, HOLD, REST, LEN, standing, newMatch, step, finish };
})();
if (typeof module !== 'undefined') module.exports = Lift;
