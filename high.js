// High jump rules. No drawing here. Everyone jumps the same height at the same time. Two tries at every height, then you are out.
const High = (() => {
  const rnd = (a, b) => a + Math.random() * (b - a), START = 200, LEN = 1.75, REST = .95; // centimetres and seconds
  const up = m => m.teams.filter(t => !t.place && !t.fin); // still jumping
  function newMatch(ids, keep, { rank } = {}) { // rank: a small number is better, when everything else is the same
    const m = { keep, phase: 'intro', clock: 0, time: 0, cm: START, tries: 1, t: 0, last: null, teams: ids.map((id, i) => ({ id, seat: i, place: 0, fin: 0, best: 0, misses: 0, power: rnd(-3.4, 3.4), luck: rank ? 1 - rank(id) / 212 : Math.random(), go: true, ok: null, said: false })) };
    set(m, up(m)); return m;
  }
  function set(m, l) { m.t = 0; for (const t of m.teams) { t.go = l.includes(t); if (!t.go) continue; const spare = 227 + t.power + rnd(-11.5, 11.5) - m.cm; t.ok = spare > 0; t.over = Math.max(-9, Math.min(16, spare)); t.said = false; t.late = rnd(0, .16); } }
  const order = m => m.teams.slice().sort((a, b) => (a.fin || 0) - (b.fin || 0) || b.best - a.best || a.misses - b.misses || b.luck - a.luck);
  function step(m, dt) {
    m.clock += dt; if (m.phase !== 'play') return null;
    if (up(m).length <= m.keep && !(m.keep === 1 && up(m).length > 1)) dt *= 1.35; // a little faster once it is clear who goes through
    m.time += dt; m.t += dt; let ev = null;
    for (const t of m.teams) if (t.go && !t.said && m.t >= LEN + t.late) { t.said = true; t.at = m.time; if (t.ok) { t.best = m.cm; ev ||= 'clear'; } else { t.misses++; m.last = t; ev = 'miss'; } }
    if (m.t < LEN + .16 + REST) return ev;
    const again = m.teams.filter(t => t.go && !t.ok);
    if (again.length && m.tries === 1) { m.tries = 2; set(m, again); return 'again'; }
    if (again.length) for (const t of again.sort((a, b) => a.best - b.best || b.misses - a.misses || a.luck - b.luck)) { const n = up(m).length; t.fin = n; t.outAt = t.best * 100 - t.misses + t.luck; if (n > m.keep) t.place = n; m.last = t; }
    if (!up(m).length) { m.phase = 'end'; m.clock = 0; return 'end'; }
    m.cm += m.cm < 215 ? 5 : m.cm < 227 ? 4 : 3; m.tries = 1; set(m, up(m)); return 'raise';
  }
  function finish(m) { if (m.phase === 'intro') m.phase = 'play'; while (m.phase !== 'end') step(m, 1 / 30); }
  return { START, LEN, up, newMatch, step, finish, order };
})();
if (typeof module !== 'undefined') module.exports = High;
