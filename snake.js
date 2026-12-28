// Snakes and ladders. No drawing here. Eight countries on one board, squares 1 to 100, a new board for every round.
const Snake = (() => {
  const int = (a, b) => a + Math.floor(Math.random() * (b - a + 1)), live = m => m.teams.filter(t => !t.place), LAST = 100, BACK = 5;
  const xy = n => { const r = Math.floor((n - 1) / 10), c = (n - 1) % 10; return [r % 2 ? 9 - c : c, 9 - r]; }; // column and row on the board
  function board() {
    for (;;) { const used = new Set([1, LAST]), ladders = [], snakes = [], free = (a, b) => !used.has(a) && !used.has(b), add = (l, a, b) => { used.add(a); used.add(b); l.push([a, b]); };
      const far = (a, b, l) => l.every(([c, d]) => { const p = xy(a), q = xy(c), u = xy(b), v = xy(d); return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1.5 && Math.hypot(u[0] - v[0], u[1] - v[1]) > 1.5; });
      const side = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])), clear = (a, b, l) => l.every(([c, d]) => { const p = xy(a), q = xy(b), u = xy(c), v = xy(d); return side(p, q, u) === side(p, q, v) || side(u, v, p) === side(u, v, q); }); // ladders never cross each other, and neither do snakes
      add(snakes, int(96, 98), int(38, 62)); // one big snake near the end
      for (let k = 0; k < 1500 && ladders.length < 9; k++) { const a = int(3, 78), b = a + int(12, 38), p = xy(a), q = xy(b); if (b < 95 && free(a, b) && Math.abs(p[0] - q[0]) < 6 && p[1] - q[1] > 0 && far(a, b, [...ladders, ...snakes]) && clear(a, b, ladders)) add(ladders, a, b); }
      for (let k = 0; k < 900 && snakes.length < 5; k++) { const a = int(18, 93), b = a - int(10, 34), p = xy(a), q = xy(b); if (b > 2 && free(a, b) && Math.abs(p[0] - q[0]) < 6 && q[1] - p[1] > 0 && far(a, b, [...ladders, ...snakes]) && clear(a, b, snakes)) add(snakes, a, b); }
      if (ladders.length === 9 && snakes.length === 5) return { ladders, snakes, jump: new Map([...ladders, ...snakes]) }; }
  }
  function newMatch(ids, keep, { seed } = {}) { // seed: the board of this round
    const m = { keep, phase: 'intro', clock: 0, time: 0, turn: -1, round: 0, laps: 0, last: null, fins: 0, board: Engine.withSeed(seed, board), msg: '' };
    delete m.round; m.teams = ids.map((id, i) => ({ id, i, place: 0, at: 0, from: 0, path: [], fin: 0 })); m.hold = .3; m.wait = 0; return m;
  }
  function roll(m) { // decide the whole turn, the drawing follows it
    if (!m.again) { do { m.turn++; if (m.turn >= m.teams.length) { m.turn = 0; m.laps++; } } while (m.teams[m.turn].place || m.teams[m.turn].fin); }
    const t = m.teams[m.turn], die = int(1, 6), n = { t, die, t0: 0, from: t.at, walk: [], slide: null, bump: null, stay: false }; m.now = n; m.t = 0; m.again = die === 6; m.sixes = m.again ? (m.sixes || 0) + 1 : 0; if (m.sixes > 2) m.again = false;
    let to = t.at + die; if (to > LAST) { if (m.laps >= 15) to = LAST; else { n.stay = true; to = t.at; } }
    for (let q = t.at + 1; q <= to; q++) n.walk.push(q); const j = m.board.jump.get(to); if (j && !n.stay) { n.slide = [to, j]; to = j; } n.to = to;
    const o = !n.stay && to < LAST && m.teams.find(q => q !== t && !q.place && !q.fin && q.at === to); if (o) n.bump = { t: o, from: o.at, to: Math.max(0, o.at - BACK) };
    const k = m.keep === 1 ? 1.45 : 1; n.k = k; n.a = .17 * k; n.b = n.a + n.walk.length * .034 * k; n.c = n.b + (n.slide ? .32 * k : 0); n.d = n.c + (n.bump ? .3 : .05) * k; // the final is slower
  }
  function step(m, dt) {
    m.clock += dt; if (m.phase !== 'play') return null;
    m.time += dt; if (m.hold > 0) { m.hold -= dt; return null; }
    if (!m.now) { roll(m); return 'roll'; }
    const n = m.now, was = m.t; m.t += dt; const at = v => was < v && m.t >= v;
    if (at(n.b) && n.slide) return n.slide[1] > n.slide[0] ? 'ladder' : 'snake';
    if (at(n.c)) { n.t.at = n.to; n.t.when = m.time; if (n.bump) { n.bump.t.at = n.bump.to; m.last = n.bump.t; return 'bump'; } if (n.to === LAST) { n.t.fin = ++m.fins; m.last = n.t; m.again = false; if (m.fins === m.keep) { live(m).filter(t => !t.fin).sort((a, b) => b.at - a.at || a.when - b.when).forEach((t, i) => { t.place = m.keep + 1 + i; t.outAt = t.at - i / 100; }); m.phase = 'end'; m.clock = 0; return 'end'; } return 'home'; } return 'step'; }
    if (m.t >= n.d) m.now = null; return null;
  }
  function finish(m) { if (m.phase === 'intro') m.phase = 'play'; while (m.phase !== 'end') step(m, 1 / 30); }
  return { LAST, xy, newMatch, step, finish };
})();
if (typeof module !== 'undefined') module.exports = Snake;
