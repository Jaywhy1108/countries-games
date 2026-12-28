// Basketball shootout rules. No drawing here. 10 balls each: 4 mid-range (2), 4 threes (3), 2 from the logo (4).
const Hoop = (() => {
  const rnd = (a, b) => a + Math.random() * (b - a), chance = p => Math.random() < p, rad = a => a * Math.PI / 180;
  // Spots in units of half the court width, measured from the basket
  const arc = (r, a) => ({ x: Math.cos(rad(a)) * r, y: Math.sin(rad(a)) * r });
  const SHOTS = [...[158, 115, 65, 22].map(a => ({ ...arc(.46, a), pts: 2, p: .64 })), ...[176, 128, 52, 4].map(a => ({ ...arc(.8, a), pts: 3, p: .45 })), { x: -.3, y: .95, pts: 4, p: .28 }, { x: .3, y: .95, pts: 4, p: .28 }];
  const T = { aim: .42, fly: .55, show: .38 }, LEN = T.aim + T.fly + T.show;
  function newMatch(ids, keep, { rank } = {}) { // rank: a small number is better, for equal scores
    const m = { keep, phase: 'intro', clock: 0, time: 0, ball: 0, turn: 0, t: 0, sudden: 0, teams: ids.map((id, i) => ({ id, court: i % 2, place: 0, pts: 0, marks: [], sd: [], hot: rnd(-.05, .05), luck: rank ? 1 - rank(id) / 212 : Math.random() })) };
    m.one = keep === 1; // the final is on one court, one shooter at a time
    if (m.one) m.teams.forEach(t => { t.court = 0; });
    m.lines = [0, 1].map(c => m.teams.filter(t => t.court === c)); aim(m); return m;
  }
  const cmp = (a, b) => { if (b.pts !== a.pts) return b.pts - a.pts; for (let i = 0; i < Math.max(a.sd.length, b.sd.length); i++) { const d = (b.sd[i] || 0) - (a.sd[i] || 0); if (d) return d; } return 0; };
  const order = m => m.teams.slice().sort((a, b) => cmp(a, b) || b.luck - a.luck);
  function aim(m) { // one shooter on each half court
    const s = m.sudden ? SHOTS[8 + m.sudden % 2] : SHOTS[m.ball]; m.t = 0;
    m.now = m.lines.map(l => l[m.turn]).map(t => t && { t, s, ok: chance(m.sudden ? .35 : s.p + t.hot + (t.marks.slice(-2).every(Boolean) && t.marks.length > 1 ? .04 : 0)), rim: rnd(0, 6.28) });
    m.now.forEach((n, c) => { if (n && c && s.pts === 4) n.s = { ...s, x: -s.x }; });
  }
  function step(m, dt) {
    m.clock += dt; if (m.phase !== 'play') return null;
    m.time += dt; const b = m.t; m.t += dt; let ev = null;
    if (b < T.aim && m.t >= T.aim) ev = 'shoot';
    if (b < T.aim + T.fly && m.t >= T.aim + T.fly) for (const n of m.now) if (n) { n.said = true; if (m.sudden) n.t.sd.push(n.ok ? 1 : 0); else { n.t.marks.push(n.ok); if (n.ok) n.t.pts += n.s.pts; } ev = n.ok ? (n.s.pts === 4 ? 'big' : 'make') : ev === 'make' || ev === 'big' ? ev : 'miss'; }
    if (m.t < LEN) return ev;
    m.turn++;
    if (m.lines.some(l => l[m.turn])) { aim(m); return ev; }
    m.turn = 0;
    if (!m.sudden) { m.ball++;
      if (m.ball < 10) { if (m.ball >= 8) m.lines.forEach(l => l.sort((a, b) => cmp(b, a))); aim(m); return 'round'; } } // lowest score shoots first at the end
    // level on the line between going through and going out?
    const o = order(m), k = m.keep;
    if (cmp(o[k - 1], o[k]) === 0 && m.sudden < 8) { const tied = m.teams.filter(t => cmp(t, o[k]) === 0); m.sudden++; m.lines = [0, 1].map(c => tied.filter(t => t.court === c)); m.tied = tied; aim(m); return 'sudden'; }
    o.forEach((t, i) => { t.place = i < k ? 0 : i + 1; t.outAt = t.pts * 10 + t.luck; }); m.phase = 'end'; m.clock = 0; return ev;
  }
  function finish(m) { if (m.phase === 'intro') m.phase = 'play'; while (m.phase !== 'end') step(m, 1 / 30); }
  return { T, SHOTS, newMatch, step, finish, order };
})();
if (typeof module !== 'undefined') module.exports = Hoop;
