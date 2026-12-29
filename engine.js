// Match rules and physics. No drawing here. Pitch radius is 100 units.
const Engine = (() => {
  const TAU = Math.PI * 2;
  const R = 100, BALL = 5.5, DISC = 13, KEEP_R = 83;
  const norm = a => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
  const gauss = () => (Math.random() + Math.random() + Math.random() + Math.random() - 2) * 1.0;
  const shuffle = l => { l = l.slice(); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
  const live = m => m.teams.filter(t => !t.place);
  // Makes something random that is the same every time for the same number, like the track of a round
  function withSeed(s, f) {
    if (!s) return f(); const old = Math.random; Math.random = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    try { return f(); } finally { Math.random = old; }
  }

  // ids: teams in this match, keep: how many go through
  function newMatch(ids, keep) {
    const m = { keep, teams: ids.map(id => ({ id, a: 0, ta: 0, g: 0, k: 0, err: 0, place: 0 })), ball: null, since: 0, time: 0, bounces: 0, phase: 'intro', clock: 0, last: null };
    layout(m, -Math.PI / 2, true);
    serve(m);
    for (const t of m.teams) t.g = goalHalf(m);
    return m;
  }

  // Share the circle equally between the teams still in
  function layout(m, base, snap) {
    const l = live(m), n = l.length;
    l.forEach((t, i) => { t.ta = base + i * TAU / n; if (snap) t.a = t.ta; else t.a = t.ta + norm(t.a - t.ta); });
  }

  function serve(m) {
    const a = Math.random() * TAU;
    m.ball = { x: 0, y: 0, dx: Math.cos(a), dy: Math.sin(a) };
    m.since = 0; m.touch = null;
    aim(m);
  }

  // Half-width of each goal. It opens up the longer nobody scores.
  function goalHalf(m) {
    const n = live(m).length, sector = Math.PI / Math.max(n, 3);
    return Math.min(0.8, sector * (0.48 + 0.44 * Math.min(1, m.since / 7)));
  }
  const speed = m => Math.min(360, 205 + m.since * 12);

  // Each keeper guesses where the ball will arrive, with a human-like error
  function aim(m) { for (const t of m.teams) t.err = gauss() * (0.15 + 0.02 * Math.min(10, m.since)); }

  function arrival(b) {
    const p = b.x * b.dx + b.y * b.dy, c = b.x * b.x + b.y * b.y - KEEP_R * KEEP_R;
    const d = p * p - c, s = d > 0 ? -p + Math.sqrt(d) : 0;
    return Math.atan2(b.y + b.dy * s, b.x + b.dx * s);
  }

  // Bounce off a surface with normal (nx, ny), then keep the ball heading into the pitch
  function bounce(m, nx, ny) {
    const b = m.ball, d = b.dx * nx + b.dy * ny;
    let a = Math.atan2(b.dy - 2 * d * ny, b.dx - 2 * d * nx);
    const inward = Math.atan2(-b.y, -b.x);
    const off = Math.max(-1, Math.min(1, norm(a - inward) + (Math.random() - 0.5) * 0.35));
    b.dx = Math.cos(inward + off); b.dy = Math.sin(inward + off);
    m.bounces++;
    aim(m);
  }

  // Advance by dt seconds. Returns 'save', 'wall', 'goal' or null.
  function step(m, dt) {
    m.clock += dt;
    const l = live(m), ease = 1 - Math.exp(-dt * 5), half = goalHalf(m);
    for (const t of l) { t.a += (t.ta - t.a) * ease; t.g += (half - t.g) * ease; }
    if (m.phase !== 'play') return null;
    m.since += dt; m.time += dt;

    const b = m.ball, v = speed(m), hit = arrival(b);
    for (const t of l) {
      const rel = norm(hit - t.a), mine = Math.abs(rel) < t.g + 0.12;
      const lim = Math.max(0, t.g - 0.05);
      const want = Math.max(-lim, Math.min(lim, mine ? rel + t.err : Math.sin(m.time * 1.3 + t.id) * t.g * 0.25));
      const max = (mine ? 1.35 : 0.5) * dt;
      t.k += Math.max(-max, Math.min(max, want - t.k));
    }
    b.x += b.dx * v * dt; b.y += b.dy * v * dt;

    for (const t of l) {
      const kx = Math.cos(t.a + t.k) * KEEP_R, ky = Math.sin(t.a + t.k) * KEEP_R;
      const nx = b.x - kx, ny = b.y - ky, d = Math.hypot(nx, ny);
      if (d < DISC + BALL && d > 0 && b.dx * nx + b.dy * ny < 0 && Math.hypot(b.x, b.y) < R) {
        bounce(m, nx / d, ny / d); t.saved = m.clock; m.touch = t.id; return 'save';
      }
    }
    const r = Math.hypot(b.x, b.y);
    if (r > R - BALL && b.dx * b.x + b.dy * b.y > 0) {
      const a = Math.atan2(b.y, b.x);
      const t = l.find(t => Math.abs(norm(a - t.a)) < t.g);
      if (!t) { b.x *= (R - BALL) / r; b.y *= (R - BALL) / r; bounce(m, -b.x / (R - BALL), -b.y / (R - BALL)); return 'wall'; }
      if (r > R + BALL + 3) { concede(m, t); return 'goal'; }
    }
    return null;
  }

  function concede(m, t) {
    t.place = live(m).length; t.outAt = m.time; t.by = m.touch; // the last country on the ball scored. null: nobody, the same country: own goal
    m.last = t; m.phase = 'goal'; m.clock = 0;
  }
  // Call after the goal pause: either closes the gap and plays on, or ends the match
  function resume(m) {
    m.clock = 0;
    if (live(m).length <= m.keep) { m.phase = 'end'; return; }
    layout(m, live(m)[0].a, false); serve(m); m.phase = 'play';
  }
  function finish(m) { // play the rest with no drawing
    if (m.phase === 'intro') m.phase = 'play';
    while (m.phase !== 'end') { if (m.phase === 'goal') resume(m); else step(m, 1 / 120); }
  }

  // Tournament: groups of 8, best 4 go on, the last 8 play down to one winner.
  // 208 goes 104, 56, 32, 16, 8. Where 4 per group is not enough (104 to 56, 56 to 32),
  // the fifth-placed teams that lasted longest fill the gap.
  // Olympic qualifying: 200, 112 (the best 12 of the others too), then 56 places.
  const next = n => ({ 104: 56, 56: 32, 200: 112, 112: 56 })[n] || n / 2;
  const path = n => { const p = [n]; while (n > 8) p.push(n = next(n)); return p; };
  // seed: every team in the tournament, best ranked first
  // Tag starts with groups of 16: 8 go on, places 9 to 11 get a second chance in the revival, then 128 play in groups of 8.
  // Red light, green light puts everyone in one race: 211, 128, 64, 32, then the final eight.
  const BIG = { 211: 128, 128: 64, 64: 32, 32: 8 }, bigPath = n => { const p = [n]; while (BIG[n]) p.push(n = BIG[n]); return p; };
  function one(c, ids) { addRound(c, ids, ids.length); if (BIG[ids.length]) Object.assign(round(c), { keep: BIG[ids.length], drawn: true }); }
  function newCup(seed, tag, big) { const c = { v: 3, rule: 4, seed, rounds: [], champion: null, tag: !!tag, big: !!big && !!BIG[seed.length] }; if (c.big) { one(c, seed); return c; } addRound(c, seed, tag ? 16 : 8); if (tag) round(c).keep = 8; return c; }
  function addRound(c, ids, per = 8, late = []) { // late: teams that go behind everyone else in the pots
    // Eight pots by ranking. Each group gets one team from every pot, in pot order.
    const at = new Map(c.seed.map((id, i) => [id, i + (late.includes(id) ? 1000 : 0)])), n = ids.length / per;
    ids = ids.slice().sort((a, b) => at.get(a) - at.get(b));
    const groups = Array.from({ length: n }, () => ({ ids: [], through: null }));
    for (let p = 0; p < per; p++) shuffle(ids.slice(p * n, p * n + n)).forEach((id, i) => groups[i].ids.push(id));
    c.rounds.push({ size: ids.length, groups });
  }
  const round = c => c.rounds[c.rounds.length - 1];
  const group = c => round(c).groups.find(g => !g.through);
  // how and tie: see places(). They decide who gets an extra spot
  function record(c, m, how, tie) {
    const r = round(c), g = group(c);
    if (m.res || m.times) g.res = m.res || result(m);
    g.through = live(m).map(t => t.id);
    if (r.size === 8) { c.champion = g.through[0]; c.places = m.teams.slice().sort((a, b) => a.place - b.place).map(t => t.id); return; }
    if (c.big) { one(c, g.through); return; }
    if (r.revival) { addRound(c, [...c.safe, ...g.through], 8, g.through); return; }
    if (r.keep === 8) { // first round of tag
      g.again = m.teams.filter(t => t.place >= 9 && t.place <= 11).map(t => t.id);
      if (!r.groups.every(g => g.through)) return;
      c.safe = r.groups.flatMap(g => g.through); r.lucky = r.groups.flatMap(g => g.again);
      addRound(c, r.lucky, r.lucky.length); Object.assign(round(c), { keep: 24, revival: true, drawn: true }); return;
    }
    const f = m.teams.find(t => t.place === 5);
    g.fifth = { id: f.id, t: f.outAt };
    if (!r.groups.every(g => g.through)) return;
    const on = r.groups.flatMap(g => g.through);
    // One extra spot at most for every group: its fifth place. The best result first, then the second number, then tie(a, b)
    const l = r.groups.map(g => { const q = g.res?.find(q => q[0] === g.fifth.id); return { ...g.fifth, ok: !!q, v: q?.[1] ?? 0, w: q?.[2] || 0 }; });
    l.sort(how && l.every(f => f.ok) ? (a, b) => (a.v - b.v) * how.dir || b.w - a.w || tie(a.id, b.id) : (a, b) => b.t - a.t);
    r.lucky = l.slice(0, next(r.size) - on.length).map(f => f.id);
    addRound(c, [...on, ...r.lucky]);
  }
  // Races with times: everybody in finishing order, [team, seconds]
  const result = m => m.teams.slice().sort((a, b) => a.fin - b.fin).map(t => [t.id, Math.round(t.at * 1000) / 1000]);
  // Every place that is decided so far, best first: [place, team, round size, place in the group, result].
  // Later rounds first. Inside a round the best result comes first, then a second number, then the place in the group, then tie(a, b).
  // how.dir: 1 a small result is better, -1 a big one. how.group: the place in the group comes first. The final always goes by its own places.
  function places(c, how, tie) {
    let end = 211; const out = [], cmp = (a, b) => ((a.v ?? 0) - (b.v ?? 0)) * how.dir || (b.w || 0) - (a.w || 0);
    const add = (groups, size, on) => {
      const l = groups.flatMap(g => g.res.map(([id, v, w], i) => ({ id, p: i + 1, v, w }))).filter(q => !on.has(q.id)).sort((a, b) => (size === 8 || how.group ? a.p - b.p || cmp(a, b) : cmp(a, b) || a.p - b.p) || tie(a.id, b.id));
      out.unshift(...l.map((q, i) => [end - l.length + 1 + i, q.id, size, q.p, q.v])); end -= l.length;
    };
    if (c.q?.through) { if (!c.q.res) return out; add([c.q], 211, new Set(c.q.through)); }
    for (const r of c.rounds) { if (!r.groups.every(g => g.through && g.res)) break; add(r.groups, r.size, new Set(r.size === 8 ? [] : [...r.groups.flatMap(g => g.through), ...(r.lucky || [])])); }
    return out;
  }
  // Points for every team once the tournament is over
  const FINAL = [100, 75, 60, 50, 40, 40, 40, 40], OUT = [1, 4, 8, 15, 25], OUT_TAG = [1, 2, 4, 8, 15, 25];
  function award(c) {
    const pts = {};
    c.rounds.forEach((r, i) => r.groups.forEach(g => g.ids.forEach(id => { pts[id] = (c.tag ? OUT_TAG : OUT)[i]; })));
    c.places.forEach((id, i) => { pts[id] = FINAL[i]; });
    return pts;
  }
  return { R, BALL, DISC, KEEP_R, TAU, norm, shuffle, withSeed, live, newMatch, step, resume, finish, newCup, path, bigPath, next, round, group, record, result, places, award };
})();
if (typeof module !== 'undefined') module.exports = Engine;
