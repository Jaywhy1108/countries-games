// Diving rules. No drawing here. Two dives each from the 10 metre platform, five judges. The best and the worst mark do not count, the other three are added and multiplied by the difficulty.
const Dive = (() => {
  const rnd = (a, b) => a + Math.random() * (b - a), gauss = () => { let u = 0; for (let i = 0; i < 6; i++) u += Math.random(); return (u - 3) * 1.414; }, T = { up: .75, fall: 1.35, wait: .4, show: 1.15 }, DIVES = 2;
  const MOVES = [['Straight dive', 1.8, .5], ['Forward 1½ somersaults', 2.2, 1.5], ['Back 1½ somersaults', 2.4, -1.5], ['Forward 2½ somersaults', 2.8, 2.5], ['Back 2½ somersaults', 3, -2.5], ['Forward 3½ somersaults', 3.3, 3.5], ['Back 3½ somersaults', 3.6, -3.5], ['Forward 4½ somersaults', 3.8, 4.5]];
  const cmp = (a, b) => b.pts - a.pts || b.top - a.top, order = m => m.teams.slice().sort((a, b) => cmp(a, b) || b.luck - a.luck);
  function newMatch(ids, keep, { rank } = {}) {
    const m = { keep, phase: 'intro', clock: 0, time: 0, turn: 0, set: 0, last: null, teams: ids.map((id, i) => ({ id, i, place: 0, pts: 0, top: 0, dives: [], skill: rnd(-.35, .35), luck: rank ? 1 - rank(id) / 212 : Math.random() })) };
    m.line = m.teams.slice(); ready(m); return m;
  }
  function ready(m) {
    const t = m.line[m.turn], brave = m.set && m.turn < 4 ? 2 : 0, v = MOVES[Math.min(MOVES.length - 1, Math.floor(rnd(0, 6)) + brave)], flop = Math.random() < .035 + (v[1] - 1.8) * .035;
    const q = flop ? rnd(.6, 2.4) : Math.max(3, Math.min(9.9, 7.9 + t.skill - (v[1] - 2.8) * .55 + gauss() * 1.05)), marks = Array.from({ length: 5 }, () => Math.max(0, Math.min(10, Math.round((q + gauss() * .42) * 2) / 2)));
    const s = marks.slice().sort((a, b) => a - b), sum = s[1] + s[2] + s[3]; m.now = { t, name: v[0], diff: v[1], turns: v[2], flop, q, marks, low: marks.indexOf(s[0]), high: marks.lastIndexOf(s[4]), pts: Math.round(sum * v[1] * 10) / 10, off: false, in: false, said: false }; if (m.now.low === m.now.high) m.now.high = (m.now.low + 1) % 5; m.t = 0;
  }
  function step(m, dt) {
    m.clock += dt; if (m.phase !== 'play') return null;
    m.time += dt; m.t += dt; const n = m.now, t = n.t, a = T.up, b = a + T.fall, c = b + T.wait;
    if (!n.off && m.t >= a) { n.off = true; return 'jump'; }
    if (!n.in && m.t >= b) { n.in = true; m.last = t; return n.flop ? 'flop' : n.q > 8.6 ? 'clean' : 'splash'; }
    if (!n.said && m.t >= c) { n.said = true; const was = order(m)[0]; t.dives.push(n.pts); t.pts = Math.round((t.pts + n.pts) * 10) / 10; t.top = Math.max(t.top, n.pts); n.lead = order(m)[0] === t; return n.lead && (was !== t || m.turn) ? 'lead' : 'marks'; }
    if (m.t < c + T.show) return null;
    if (++m.turn < m.line.length) { ready(m); return 'next'; }
    if (++m.set < DIVES) { m.turn = 0; m.line = order(m).reverse(); ready(m); return 'set'; } // the leader dives last
    order(m).forEach((q, i) => { q.outAt = q.pts + q.top / 1000; q.place = i < m.keep ? 0 : i + 1; }); m.phase = 'end'; m.clock = 0; return 'end';
  }
  function finish(m) { if (m.phase === 'intro') m.phase = 'play'; while (m.phase !== 'end') step(m, 1 / 20); }
  return { T, DIVES, MOVES, newMatch, step, finish, order };
})();
if (typeof module !== 'undefined') module.exports = Dive;
