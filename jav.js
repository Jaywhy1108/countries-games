// Javelin rules. No drawing here. Three throws each, one country at a time. Only the longest throw counts.
const Jav = (() => {
  const rnd = (a, b) => a + Math.random() * (b - a), gauss = () => { let u = 0; for (let i = 0; i < 6; i++) u += Math.random(); return (u - 3) * 1.414; }, T = { run: .62, show: .6 }, THROWS = 3;
  // longest throw first, then the second longest
  const cmp = (a, b) => b.best - a.best || b.second - a.second, order = m => m.teams.slice().sort((a, b) => cmp(a, b) || a.luck - b.luck);
  function newMatch(ids, keep) {
    const m = { keep, phase: 'intro', clock: 0, time: 0, turn: 0, set: 0, wind: rnd(-.6, .6), last: null, marks: [] };
    m.teams = ids.map((id, i) => ({ id, i, place: 0, best: 0, second: 0, pts: 0, throws: [], arm: rnd(-2.2, 2.2), luck: Math.random() })); m.line = m.teams.slice(); ready(m); return m;
  }
  function ready(m) {
    m.wind = Math.max(-1, Math.min(1, m.wind * .7 + rnd(-.5, .5))); const t = m.line[m.turn], d = Math.max(48, Math.min(104, 77 + t.arm + gauss() * 6.6 + m.wind * 4)), foul = Math.random() < .1;
    const l = m.teams.map(q => q.best).sort((a, b) => b - a), k = m.keep === 1 ? 1 : m.keep; m.beat = l[k - 1] > t.best ? l[k - 1] : t.best;
    m.now = { t, d: Math.round(d * 100) / 100, foul, lat: Math.max(-.86, Math.min(.86, gauss() * .36)), fly: .75 + d / 190, off: false, said: false }; m.t = 0;
  }
  function step(m, dt) {
    m.clock += dt; if (m.phase !== 'play') return null;
    m.time += dt; m.t += dt; const n = m.now, t = n.t, b = T.run + n.fly;
    if (!n.off && m.t >= T.run) { n.off = true; if (n.foul) { m.last = t; return 'foul'; } return 'throw'; }
    if (!n.said && m.t >= b) { n.said = true; m.last = t; const was = order(m)[0]; t.throws.push(n.foul ? 0 : n.d); n.pb = !n.foul && n.d > t.best; const s = t.throws.slice().sort((a, b) => b - a); t.best = t.pts = s[0]; t.second = s[1] || 0;
      if (!n.foul) m.marks.push({ d: n.d, lat: n.lat, t }); n.lead = !n.foul && n.pb && order(m)[0] === t; return n.foul ? null : n.lead && (was !== t || m.turn) ? 'lead' : 'land'; }
    if (m.t < b + T.show) return null;
    if (++m.turn < m.line.length) { ready(m); return 'next'; }
    if (++m.set < THROWS) { m.turn = 0; if (m.set === THROWS - 1) m.line = order(m).reverse(); ready(m); return 'set'; } // in the last round the leader throws last
    order(m).forEach((q, i) => { q.outAt = q.best + q.second / 1000; q.place = i < m.keep ? 0 : i + 1; }); m.phase = 'end'; m.clock = 0; return 'end';
  }
  function finish(m) { if (m.phase === 'intro') m.phase = 'play'; while (m.phase !== 'end') step(m, 1 / 20); }
  return { T, THROWS, newMatch, step, finish, order };
})();
if (typeof module !== 'undefined') module.exports = Jav;
