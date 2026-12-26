// 400m obstacle race rules. No drawing here. Distances are metres, one lap, everyone in their own lane.
const Run = (() => {
  const LAP = 400, rnd = (a, b) => a + Math.random() * (b - a), chance = p => Math.random() < p;
  const LEN = { water: 7, mud: 13 };

  function course() { // the same obstacles in every lane, a new order every race
    const pool = Engine.shuffle(['hurdle', 'hurdle', 'hurdle', 'water', 'mud', 'gate', 'banana', ['water', 'mud', 'gate', 'banana'][Math.floor(Math.random() * 4)]]);
    for (let i = 1; i < pool.length; i++) if (pool[i] === pool[i - 1]) { const j = pool.findIndex((k, q) => k !== pool[i] && pool[q - 1] !== pool[i] && pool[q + 1] !== pool[i] && k !== pool[i + 1]); if (j >= 0) [pool[i], pool[j]] = [pool[j], pool[i]]; }
    return pool.map((kind, i) => ({ kind, d: 38 + i * 43 + rnd(-6, 6), len: LEN[kind] || 0, ph: Array.from({ length: 8 }, () => rnd(0, 2.6)), hit: [] }));
  }
  // Swinging gate: 1 is fully open, 0 is shut
  const gateOpen = (o, lane, time) => Math.max(0, Math.min(1, Math.sin((time + o.ph[lane]) * Math.PI * 2 / 2.6) * 2.2 + .75));

  // full: all eight finish. seed: the obstacles of this round
  function newMatch(ids, keep, { full, seed } = {}) {
    return { keep, times: !!full, seed, phase: 'intro', clock: 0, time: 0, fins: 0, course: Engine.withSeed(seed, course), cam: 0,
      teams: ids.map((id, lane) => ({ id, lane, place: 0, fin: 0, d: 0, v: 0, next: 0, style: rnd(-1, 1), form: Array.from({ length: 10 }, () => rnd(.95, 1.05)),
        slow: 0, slowBy: 1, down: 0, spin: 0, jump: 0, stride: rnd(0, 6), wait: false })) };
  }
  const order = m => m.teams.slice().sort((a, b) => (a.fin || 99) - (b.fin || 99) || b.d - a.d);

  function reach(m, t, o) { // what happens when a runner gets to an obstacle
    const l = t.lane, fall = s => { t.down = s; t.downFor = s; t.v = 0; };
    if (o.kind === 'hurdle') { t.jump = .5; if (chance(.12)) { o.hit[l] = m.time; fall(1.5); return 'fall'; } if (chance(.24)) { o.hit[l] = m.time; t.v *= .5; return 'hit'; } return 'jump'; }
    if (o.kind === 'water') { t.jump = .6; if (chance(.42)) { t.slow = rnd(1, 2); t.slowBy = .5; o.hit[l] = m.time; return 'splash'; } return 'jump'; }
    if (o.kind === 'mud') { t.mud = o.d + o.len; t.mudBy = rnd(.42, .8); return 'splash'; }
    if (o.kind === 'banana') { if (chance(.2)) { o.hit[l] = m.time; fall(1.7); t.spin = 1; return 'fall'; } t.jump = .3; return null; }
    return null;
  }

  function step(m, dt) {
    m.clock += dt;
    if (m.phase !== 'play') return null;
    m.time += dt; let ev = null;
    const lead = Math.max(...m.teams.map(t => t.d)), done = [];
    for (const t of m.teams) {
      t.jump = Math.max(0, t.jump - dt);
      if (t.fin) { t.v = Math.max(0, t.v - dt * 7); t.d += t.v * dt; t.stride += t.v * dt * 1.5; continue; }
      if (t.down > 0) { t.down -= dt; if (t.down <= 0) t.spin = 0; continue; }
      t.slow = Math.max(0, t.slow - dt);
      const f = t.d / LAP, k = f * 9, i = Math.min(8, Math.floor(k));
      let want = 9.8 * (t.form[i] + (t.form[i + 1] - t.form[i]) * (k - i)) * (1 + t.style * .06 * (1 - 2 * f)); // a fast start means tired legs later
      if (f > .75) want *= 1 - (f - .75) * .3;
      want *= 1 + Math.min(.06, (lead - t.d) * .002); // the crowd helps those behind a little
      if (t.slow) want *= t.slowBy;
      if (t.mud) { if (t.d < t.mud) want *= t.mudBy; else t.mud = 0; }
      t.v += Math.max(-22 * dt, Math.min(6.5 * dt, want - t.v));
      const o = m.course[t.next]; t.wait = false;
      if (o) {
        if (o.kind === 'gate' && t.d > o.d - 2.2 && gateOpen(o, t.lane, m.time) < .55 && t.d < o.d - .6) { t.v = 0; t.wait = true; if (!t.told) { t.told = true; ev ||= 'hit'; } }
        else if (t.d >= o.d - (o.kind === 'gate' ? .6 : 0)) { t.next++; t.told = false; const e = reach(m, t, o); if (e === 'fall' || !ev) ev = e; if (e === 'fall') m.last = t; }
      }
      t.d += t.v * dt; t.stride += t.v * dt * 1.5;
      if (t.d >= LAP) { t.at = m.time - (t.d - LAP) / t.v; done.push(t); }
    }
    for (const t of done.sort((a, b) => a.at - b.at)) { t.fin = ++m.fins; m.last = t; ev = 'fin'; }
    const o = order(m), run = o.filter(t => !t.fin), pack = m.fins ? null : run.slice(0, 5);
    const want = pack ? pack.reduce((s, t) => s + t.d, 0) / pack.length + 3 : LAP - 4;
    m.cam += (want - m.cam) * (1 - Math.exp(-dt * 2.5));
    if (m.times ? m.fins >= m.teams.length : m.fins >= 5 || m.fins >= 4 && m.time - (m.four ||= m.time) > 8) {
      o.forEach((t, i) => { t.place = i < m.keep ? 0 : i + 1; t.outAt = t.fin ? -t.at : -m.time - (LAP - t.d) / 9; });
      const a = o[m.keep - 1], b = o[m.keep]; m.photo = b.fin && b.at - a.at < .08 ? b.at - a.at : 0;
      m.phase = 'end'; m.clock = 0;
    }
    return ev;
  }
  function finish(m) { if (m.phase === 'intro') m.phase = 'play'; while (m.phase !== 'end') step(m, 1 / 120); }
  return { LAP, newMatch, step, finish, order, gateOpen };
})();
if (typeof module !== 'undefined') module.exports = Run;
