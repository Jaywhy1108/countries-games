// Ski jump. No drawing here. One country jumps at a time. Score: metres plus landing points. The final has two jumps.
const Ski = (() => {
  const rnd = (a, b) => a + Math.random() * (b - a), gauss = () => { let u = 0; for (let i = 0; i < 6; i++) u += Math.random(); return (u - 3) * 1.414; }, T = { ramp: 1.35, out: 1, show: 1.45 };
  const live = m => m.teams.filter(t => !t.place), order = m => m.teams.slice().sort((a, b) => b.pts - a.pts || b.best - a.best);
  function newMatch(ids, keep) {
    const m = { keep, phase: 'intro', clock: 0, time: 0, turn: 0, run: 0, runs: keep === 1 ? 2 : 1, wind: rnd(-.6, .6), last: null, flags: [] };
    m.teams = ids.map(id => ({ id, place: 0, pts: 0, best: 0, jumps: [] })); m.line = m.teams.slice(); ready(m); return m;
  }
  function ready(m) { // the wind changes a little before every jump. Wind from the front lifts, wind from behind pushes down
    m.wind = Math.max(-1, Math.min(1, m.wind * .6 + rnd(-.65, .65))); const t = m.line[m.turn], w = m.wind, d = Math.max(64, Math.min(146, 106 + gauss() * 10.5 + w * 11)), fall = Math.random() < .06 + (d > 131 ? .16 : 0) + (w < -.6 ? .05 : 0), wob = !fall && Math.random() < .27;
    const done = m.teams.filter(q => q.jumps.length > m.run).map(q => q.pts).sort((a, b) => b - a), k = m.keep === 1 ? 1 : m.keep; m.beat = done.length >= k ? done[k - 1] - t.pts - 17 : null; // the distance that is needed with a good landing
    m.now = { t, w, d: Math.round(d * 2) / 2, fall, wob, land: Math.round((fall ? rnd(2, 6) : wob ? rnd(9.5, 14) : rnd(15, 20)) * 2) / 2 + Math.random() * .01, fly: .95 + d / 105, said: false, off: false }; m.t = 0;
  }
  function step(m, dt) {
    m.clock += dt; if (m.phase !== 'play') return null;
    m.time += dt; m.t += dt; const n = m.now, a = T.ramp, b = a + n.fly;
    if (!n.off && m.t >= a) { n.off = true; return 'take'; }
    if (!n.said && m.t >= b) { n.said = true; const p = n.d + n.land, t = n.t; t.jumps.push({ d: n.d, land: n.land, fall: n.fall }); t.pts += p; t.best = Math.max(t.best, n.d); m.last = t; n.lead = order(m)[0] === t; m.flags.push({ d: n.d, id: t.id, run: m.run }); return n.fall ? 'fall' : n.lead && m.turn ? 'lead' : 'land'; }
    if (m.t < b + T.show) return null;
    if (++m.turn < 8 && m.turn < m.line.length) { ready(m); return 'next'; }
    if (++m.run < m.runs) { m.turn = 0; m.line = order(m).reverse(); m.flags = []; ready(m); return 'second'; } // the leader jumps last
    order(m).forEach((t, i) => { t.outAt = t.pts; if (i >= m.keep) t.place = i + 1; }); m.phase = 'end'; m.clock = 0; return 'end';
  }
  function finish(m) { if (m.phase === 'intro') m.phase = 'play'; while (m.phase !== 'end') step(m, 1 / 20); }
  return { T, newMatch, step, finish, order };
})();
if (typeof module !== 'undefined') module.exports = Ski;
