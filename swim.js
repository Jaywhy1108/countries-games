// 200m medley rules. No drawing here. Four lengths of a 50m pool, a different stroke each length.
const Swim = (() => {
  const TOTAL = 200, STROKES = ['Butterfly', 'Backstroke', 'Breaststroke', 'Freestyle'], PACE = [4.9, 4.6, 4.2, 5.2];
  const rnd = (a, b) => a + Math.random() * (b - a), chance = p => Math.random() < p;
  function newMatch(ids, keep, { full } = {}) { // full: all eight finish
    return { keep, times: !!full, phase: 'intro', clock: 0, time: 0, fins: 0, teams: ids.map((id, lane) => ({ id, lane, place: 0, fin: 0, d: 0, v: 0, leg: 0, stroke: rnd(0, 6),
      skill: Engine.shuffle([-.055, -.02, .02, .055]).map(v => 1 + v + rnd(-.015, .015)), form: Array.from({ length: 10 }, () => rnd(.95, 1.05)), style: rnd(-1, 1), day: rnd(.972, 1.028), react: rnd(.05, .3), under: 0, turn: 0 })) };
  }
  const order = m => m.teams.slice().sort((a, b) => (a.fin || 99) - (b.fin || 99) || b.d - a.d);
  function step(m, dt) {
    m.clock += dt; if (m.phase !== 'play') return null;
    m.time += dt; let ev = null; const lead = Math.max(...m.teams.map(t => t.d)), done = [];
    for (const t of m.teams) {
      if (t.fin) continue;
      if (t.react > 0) { t.react -= dt; if (t.react <= 0) { t.v = rnd(8.6, 9.8); t.under = 1; ev ||= 'splash'; } continue; }
      if (t.turn > 0) { t.turn -= dt; if (t.turn <= 0) { t.v = rnd(6.6, 8); t.under = 1; } continue; }
      const f = t.d / TOTAL, i = Math.min(8, Math.floor(f * 9));
      let want = t.day * PACE[t.leg] * t.skill[t.leg] * (t.form[i] + (t.form[i + 1] - t.form[i]) * (f * 9 - i)) * (1 + t.style * .05 * (1 - 2 * f));
      if (f > .75) want *= 1 - (f - .75) * .25; want *= 1 + Math.min(.04, (lead - t.d) * .003);
      t.v += (want - t.v) * (1 - Math.exp(-dt * 1.9)); t.under = Math.max(0, t.under - dt * .9);
      t.d += t.v * dt; t.stroke += dt * (t.leg === 2 ? 5 : t.leg === 0 ? 5.5 : 8);
      if (t.d >= TOTAL) { t.at = m.time - (t.d - TOTAL) / t.v; t.d = TOTAL; done.push(t); }
      else if (t.d >= (t.leg + 1) * 50) { t.leg++; t.d = t.leg * 50; const bad = chance(.12); t.turn = bad ? rnd(.75, 1.1) : rnd(.12, .42); t.oops = bad ? m.time : t.oops; t.v = 0; if (bad) m.bad = t; ev = bad ? 'slip' : ev || 'turn'; }
    }
    for (const t of done.sort((a, b) => a.at - b.at)) { t.fin = ++m.fins; m.last = t; ev = 'fin'; }
    if (m.fins >= (m.times ? m.teams.length : 5)) {
      const o = order(m); o.forEach((t, i) => { t.place = i < m.keep ? 0 : i + 1; t.outAt = t.fin ? -t.at : -m.time - (TOTAL - t.d) / 5; });
      const a = o[m.keep - 1], b = o[m.keep]; m.photo = b.fin && b.at - a.at < .08 ? b.at - a.at : 0; m.phase = 'end'; m.clock = 0;
    }
    return ev;
  }
  function finish(m) { if (m.phase === 'intro') m.phase = 'play'; while (m.phase !== 'end') step(m, 1 / 120); }
  return { TOTAL, STROKES, newMatch, step, finish, order };
})();
if (typeof module !== 'undefined') module.exports = Swim;
