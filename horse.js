// Horse jumping rules. No drawing here. Eight horses side by side, eight fences. A knocked rail or a stop costs 4 faults. Fewest faults first, then the time.
const Horse = (() => {
  const rnd = (a, b) => a + Math.random() * (b - a), KINDS = ['rail', 'oxer', 'wall', 'water', 'hedge'], END = 300, OFF = 4.6; // horses take off OFF metres before a fence
  const course = () => { let last = ''; return Array.from({ length: 8 }, (_, i) => { let k; do k = KINDS[Math.floor(Math.random() * KINDS.length)]; while (k === last); last = k; return { kind: k, d: 30 + i * 33 + rnd(-4, 4), hard: { rail: .13, oxer: .2, wall: .16, water: .17, hedge: .1 }[k] }; }); };
  function newMatch(ids, keep, { seed } = {}) { // seed: the fences of this round
    return { keep, seed, phase: 'intro', clock: 0, time: 0, fins: 0, last: null, cam: 0, fences: Engine.withSeed(seed, course), teams: ids.map((id, lane) => ({ id, lane, place: 0, fin: 0, at: 0, d: 0, v: 0, pts: 0, next: 0, down: [], air: 0, stop: 0, back: 0, pace: rnd(.95, 1.05), form: Array.from({ length: 10 }, () => rnd(.95, 1.05)), calm: rnd(.82, 1.18), wait: rnd(.05, .4), stride: rnd(0, 6), note: '', noteAt: -9 })) };
  }
  const order = m => m.teams.slice().sort((a, b) => a.pts - b.pts || (a.fin && b.fin ? a.at - b.at : (b.fin ? 1 : 0) - (a.fin ? 1 : 0) || b.d - a.d));
  function step(m, dt) {
    m.clock += dt; if (m.phase !== 'play') return null;
    m.time += dt; let ev = null; const done = [];
    for (const t of m.teams) {
      if (t.fin) { t.v = Math.max(0, t.v - dt * 6); t.d += t.v * dt; t.stride += t.v * dt * .9; continue; }
      if (t.wait > 0) { t.wait -= dt; continue; }
      if (t.stop > 0) { t.stop -= dt; if (t.stop > .7) t.d -= dt * 3.2; t.v = 0; continue; } // turns back and tries again
      const f = m.fences[t.next], k = t.d / END * 9, i = Math.min(8, Math.floor(k)); let want = 10.6 * t.pace * (t.form[i] + (t.form[i + 1] - t.form[i]) * (k - i));
      if (t.air > 0) { t.air -= dt; want = t.v; if (t.air <= 0) { const hit = t.hit; t.hit = null; if (hit) { t.pts += 4; t.down.push(t.next - 1); t.note = '+4'; t.noteAt = m.time; t.v *= .8; m.last = t; ev = 'rail'; } else ev ||= 'land'; } }
      else if (f && t.d >= f.d - OFF) { const bad = f.hard * t.calm * (1 + (t.v - 10.6) * .1), r = Math.random(); if (r < .035 * t.calm && !t.no) { t.no = true; t.stop = 1.7; t.pts += 4; t.note = 'Stop, +4'; t.noteAt = m.time; m.last = t; ev = 'stop'; continue; } t.no = false; t.hit = r > 1 - bad; t.air = OFF * 2 / Math.max(6, t.v); t.airFor = t.air; t.next++; ev ||= 'jump'; }
      t.v += Math.max(-14 * dt, Math.min(6 * dt, want - t.v)); t.d += t.v * dt; t.stride += t.v * dt * .9;
      if (t.d >= END) { t.at = m.time - (t.d - END) / t.v; done.push(t); }
    }
    for (const t of done.sort((a, b) => a.at - b.at)) { t.fin = ++m.fins; m.last = t; ev = 'fin'; }
    const pack = m.teams.filter(t => !t.fin).sort((a, b) => b.d - a.d).slice(0, 5), to = pack.length ? pack.reduce((s, t) => s + t.d, 0) / pack.length + 4 : END - 4; m.cam += (Math.min(to, END - 2) - m.cam) * (1 - Math.exp(-dt * 2.4));
    if (m.fins >= m.teams.length) { order(m).forEach((t, i) => { t.place = i < m.keep ? 0 : i + 1; t.outAt = -t.pts * 1000 - t.at; }); m.phase = 'end'; m.clock = 0; }
    return ev;
  }
  function finish(m) { if (m.phase === 'intro') m.phase = 'play'; while (m.phase !== 'end') step(m, 1 / 60); }
  return { END, OFF, newMatch, step, finish, order };
})();
if (typeof module !== 'undefined') module.exports = Horse;
