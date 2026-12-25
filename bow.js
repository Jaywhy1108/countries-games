// Archery rules. No drawing here. Six arrows each, up to 10 points an arrow, and a wind that keeps changing.
const Bow = (() => {
  const rnd = (a, b) => a + Math.random() * (b - a), gauss = () => { let u = 0; for (let i = 0; i < 6; i++) u += Math.random(); return (u - 3) * 1.414; };
  const ENDS = 6, T = { aim: .42, fly: .24, show: .34 }, LEN = T.aim + T.fly + T.show;
  function newMatch(ids, keep) {
    const m = { keep, phase: 'intro', clock: 0, time: 0, end: 0, turn: 0, t: 0, shoot: 0, wind: { a: rnd(0, 6.28), v: rnd(.1, .6) }, teams: ids.map((id, i) => ({ id, seat: i, place: 0, pts: 0, arrows: [], off: [], hand: rnd(.9, 1.1) })) };
    m.line = m.teams.slice(); aim(m); return m;
  }
  // more points first, then the shoot-off arrow closest to the middle
  const cmp = (a, b) => b.pts - a.pts || (a.off.length && b.off.length ? a.off.at(-1).d - b.off.at(-1).d : 0) || a.sum - b.sum;
  const order = m => { for (const t of m.teams) t.sum = t.arrows.reduce((s, a) => s + a.d, 0); return m.teams.slice().sort(cmp); };
  function aim(m) {
    const t = m.line[m.turn], w = m.wind; w.a += rnd(-.9, .9); w.v = Math.max(0, Math.min(1, w.v + rnd(-.3, .3)));
    const s = .2 * t.hand, miss = w.v * rnd(-.12, .34), x = gauss() * s + Math.cos(w.a) * miss, y = gauss() * s + Math.sin(w.a) * miss, d = Math.hypot(x, y);
    m.t = 0; m.now = { t, x, y, d, pts: d >= 1 ? 0 : 10 - Math.floor(d * 10) };
  }
  function step(m, dt) {
    m.clock += dt; if (m.phase !== 'play') return null;
    const b = m.t, n = m.now; m.time += dt; m.t += dt; let ev = null;
    if (b < T.aim && m.t >= T.aim) ev = 'shoot';
    if (b < T.aim + T.fly && m.t >= T.aim + T.fly) { n.said = true; const a = { x: n.x, y: n.y, d: n.d, pts: n.pts }; if (m.shoot) n.t.off.push(a); else { n.t.arrows.push(a); n.t.pts += n.pts; } ev = n.pts >= 10 ? 'ten' : n.pts ? 'hit' : 'miss'; }
    if (m.t < LEN) return ev;
    if (++m.turn < m.line.length) { aim(m); return ev; }
    m.turn = 0; const o = order(m), k = m.keep;
    if (++m.end < ENDS) { if (m.end === ENDS - 1) m.line = o.slice().reverse(); aim(m); return ev; } // the lowest score shoots first at the end
    if (!m.shoot && o[k - 1].pts === o[k].pts) { m.shoot = 1; m.line = m.teams.filter(t => t.pts === o[k].pts); m.tied = m.line; aim(m); return 'sudden'; }
    o.forEach((t, i) => { t.place = i < k ? 0 : i + 1; t.outAt = t.pts * 10 - t.sum; }); m.phase = 'end'; m.clock = 0; return ev;
  }
  function finish(m) { if (m.phase === 'intro') m.phase = 'play'; while (m.phase !== 'end') step(m, 1 / 30); }
  return { ENDS, T, newMatch, step, finish, order };
})();
if (typeof module !== 'undefined') module.exports = Bow;
