// Home run derby rules. No drawing here. Eight small fields, everyone gets eight swings.
const Derby = (() => {
  const rnd = (a, b) => a + Math.random() * (b - a), gauss = () => { let u = 0; for (let i = 0; i < 6; i++) u += Math.random(); return (u - 3) * 1.414; }, SWINGS = 8, FENCE = 115, T = { pitch: .75, show: .62 };
  const order = m => m.teams.slice().sort((a, b) => b.pts - a.pts || b.far - a.far || a.luck - b.luck);
  function newMatch(ids, keep) {
    const m = { keep, phase: 'intro', clock: 0, time: 0, last: null, teams: ids.map((id, i) => ({ id, seat: i, place: 0, pts: 0, far: 0, marks: [], power: rnd(-4, 4), luck: Math.random(), done: false })) };
    for (const t of m.teams) swing(t, rnd(.05, .5)); return m;
  }
  function swing(t, wait) {
    const r = Math.random(), miss = r < .13, foul = !miss && r < .24, d = Math.max(28, Math.min(168, 103 + t.power + gauss() * 19)); t.b = { miss, foul, d: miss ? 0 : Math.round(d * 10) / 10, a: foul ? (Math.random() < .5 ? -1 : 1) * rnd(.92, 1.15) : rnd(-.68, .68), hr: !miss && !foul && d > FENCE, fly: miss ? .3 : .75 + d / 170, said: false, hit: false }; t.t = -wait;
  }
  function step(m, dt) {
    m.clock += dt; if (m.phase !== 'play') return null;
    m.time += dt; let ev = null;
    for (const t of m.teams) { if (t.done) continue; const b = t.b; t.t += dt;
      if (!b.hit && t.t >= T.pitch) { b.hit = true; ev ||= b.miss ? 'miss' : 'bat'; }
      if (!b.said && t.t >= T.pitch + b.fly) { b.said = true; t.marks.push(b.hr ? 1 : 0); if (b.hr) { t.pts++; m.last = t; ev = 'homer'; } if (b.hr) t.far = Math.max(t.far, b.d); }
      if (t.t >= T.pitch + b.fly + T.show) { if (t.marks.length < SWINGS) swing(t, rnd(0, .15)); else t.done = true; } }
    if (m.teams.every(t => t.done) && (m.rest = (m.rest || 0) + dt) > .7) { order(m).forEach((t, i) => { t.place = i < m.keep ? 0 : i + 1; t.outAt = t.pts * 1000 + t.far; }); m.phase = 'end'; m.clock = 0; }
    return ev;
  }
  function finish(m) { if (m.phase === 'intro') m.phase = 'play'; while (m.phase !== 'end') step(m, 1 / 30); }
  return { SWINGS, FENCE, T, newMatch, step, finish, order };
})();
if (typeof module !== 'undefined') module.exports = Derby;
