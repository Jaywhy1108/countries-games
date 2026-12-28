// Triathlon rules. No drawing here. One straight course: swim, bike and run, with a change zone between them.
const Tri = (() => {
  const rnd = (a, b) => a + Math.random() * (b - a), chance = p => Math.random() < p;
  const A = 72, B = 84, C = 316, D = 328, END = 440; // 0 to A swim, A to B change, B to C bike, C to D change, D to END run
  const PACE = [5, 4.6, 16, 4.6, 8.3], part = d => d < A ? 0 : d < B ? 1 : d < C ? 2 : d < D ? 3 : 4, NAME = ['Swim', 'Change to the bike', 'Bike', 'Change to running shoes', 'Run'];
  function newMatch(ids, keep) {
    return { keep, times: true, phase: 'intro', clock: 0, time: 0, fins: 0, cam: 0, teams: ids.map((id, lane) => { const day = rnd(-.012, .012), sk = Engine.shuffle([-.05, 0, .05]).map(v => 1 + day + v + rnd(-.018, .018));
      return { id, lane, place: 0, fin: 0, d: 0, v: 0, part: 0, skill: [sk[0], 1, sk[1], 1, sk[2]], form: Array.from({ length: 13 }, () => rnd(.95, 1.05)), react: rnd(.05, .3), hold: 0, trouble: rnd(0, 1), stride: rnd(0, 6), note: '', noteAt: -9 }; }) };
  }
  const order = m => m.teams.slice().sort((a, b) => (a.fin || 99) - (b.fin || 99) || b.d - a.d);
  const say = (m, t, s) => { t.note = s; t.noteAt = m.time; m.last = t; };
  function step(m, dt) {
    m.clock += dt; if (m.phase !== 'play') return null;
    m.time += dt; let ev = null; const lead = Math.max(...m.teams.map(t => t.d)), done = [];
    for (const t of m.teams) {
      if (t.fin) { t.v = Math.max(0, t.v - dt * 7); t.d += t.v * dt; t.stride += t.v * dt * 1.5; continue; }
      if (t.react > 0) { t.react -= dt; if (t.react <= 0) { t.v = 8; ev ||= 'splash'; } continue; }
      if (t.hold > 0) { t.hold -= dt; t.v = 0; if (t.hold <= 0 && t.part % 2) { t.go = true; t.d = t.part === 1 ? B : D; t.v = t.part === 1 ? 6 : 4; ev ||= 'go'; } if (t.hold > 0) continue; }
      const p = part(t.d); if (p !== t.part) { t.part = p; t.spot = t.trouble = null; ev ||= p === 1 ? 'land' : p === 3 ? 'land' : null;
        if (p % 2) t.go = false; else if (p === 2 && chance(.07)) t.trouble = rnd(B + 40, C - 40); else if (p === 4 && chance(.14)) t.trouble = rnd(D + 20, END - 25); }
      if (p % 2 && !t.go && t.d > (p === 1 ? A : C) + 6) { const bad = chance(.13); t.hold = bad ? rnd(2.2, 2.9) : rnd(.9, 1.7); t.v = 0; t.d = (p === 1 ? A : C) + 6; if (bad) { say(m, t, p === 1 ? 'Lost helmet' : 'Lost shoe'); ev = 'oops'; } continue; }
      if (t.trouble != null && p !== 0 && t.d > t.trouble) { t.trouble = null; if (p === 2) { t.hold = rnd(1.8, 2.5); t.v = 0; say(m, t, 'Flat tyre'); ev = 'oops'; continue; } t.tired = m.time + rnd(2, 3); say(m, t, 'Tired legs'); ev = 'tired'; }
      const k = t.d / END * 12, i = Math.min(11, Math.floor(k)); let want = PACE[p] * t.skill[p] * (t.form[i] + (t.form[i + 1] - t.form[i]) * (k - i)) * (1 + Math.min(.05, Math.max(0, lead - t.d) * (p === 2 ? .0009 : .003)));
      if (t.tired > m.time) want *= .72; if (p === 4) want *= 1 - (t.d - D) / (END - D) * .08;
      t.v += p === 0 ? (want - t.v) * (1 - Math.exp(-dt * 1.9)) : Math.max(-26 * dt, Math.min((p === 2 ? 7 : 8) * dt, want - t.v)); t.d += t.v * dt; t.stride += p === 0 ? dt * 8 : t.v * dt * (p === 2 ? .8 : 1.5);
      if (t.d >= END) { t.at = m.time - (t.d - END) / t.v; done.push(t); }
    }
    for (const t of done.sort((a, b) => a.at - b.at)) { t.fin = ++m.fins; m.last = t; ev = 'fin'; }
    const o = order(m), pack = m.fins ? null : o.slice(0, 4), want = pack ? pack.reduce((s, t) => s + t.d, 0) / pack.length : END - 6;
    m.cam += (want - m.cam) * (1 - Math.exp(-dt * 2.6));
    if (m.fins >= m.teams.length) { o.forEach((t, i) => { t.place = i < m.keep ? 0 : i + 1; t.outAt = -t.at; }); m.phase = 'end'; m.clock = 0; }
    return ev;
  }
  function finish(m) { if (m.phase === 'intro') m.phase = 'play'; while (m.phase !== 'end') step(m, 1 / 120); }
  return { A, B, C, D, END, NAME, part, newMatch, step, finish, order };
})();
if (typeof module !== 'undefined') module.exports = Tri;
