// Red light, green light. No drawing here. Everyone runs at the same time, and whoever still moves on red is out.
const Light = (() => {
  const rnd = (a, b) => a + Math.random() * (b - a), LEN = 540, BACK = 55;
  const live = m => m.teams.filter(t => !t.place), sort = l => l.sort((a, b) => b.d - a.d);
  function newMatch(ids, keep) {
    const n = ids.length, cols = n > 100 ? 43 : n > 40 ? 32 : n > 16 ? 16 : n, m = { keep, phase: 'intro', clock: 0, time: 0, light: 'green', t: 0, len: rnd(1.6, 2.6), turns: 0, fins: 0, last: null, news: [], cols };
    // off: how far behind the line a row starts. It shrinks while they run, so every row runs the same distance
    m.teams = ids.map((id, i) => ({ id, place: 0, d: 0, v: 0, x: ((i % cols) + .5 + (cols > 20 && Math.floor(i / cols) % 2 ? .25 : -.25) * (cols > 20 ? 1 : 0)) / cols, off: Math.floor(i / cols) * (n > 100 ? 11 : 15), go: rnd(.05, .3), pace: rnd(24, 58), stop: 0, fin: 0, hit: null }));
    m.each = Math.max(1, Math.round(n * .09)); m.room = Math.floor((n - keep) * .65); // the most that can go out in one red light, and in all of them. So the line always fills up
    return m;
  }
  function out(m, t, how) { t.place = live(m).length; t.outAt = m.time + t.d / 1e4; if (how) { t.hit = m.time; m.news.unshift(t); m.last = t; } }
  function end(m) { for (const t of sort(live(m).filter(t => !t.fin)).reverse()) if (live(m).length > m.keep) out(m, t); m.phase = 'end'; m.clock = 0; return 'end'; }
  function green(m) { m.light = 'green'; m.t = 0; m.len = rnd(1.4, 2.9); for (const t of m.teams) { t.go = m.time + rnd(.05, .32); t.pace = rnd(24, 58); t.stop = 0; } }
  function step(m, dt) {
    m.clock += dt; if (m.phase !== 'play') return null;
    m.time += dt; m.t += dt; let ev = null; const T = m.time;
    if (m.light === 'green' && m.t > m.len) { m.light = 'yellow'; m.t = 0; m.len = rnd(.5, 1.05); m.fake = Math.random() < .2; m.turns++;
      const late = (.11 - .08 * (m.len - .5) / .55) * (m.teams.length > 32 ? 1 : 1.7); // a short yellow light catches more
      for (const t of m.teams) t.stop = T + (Math.random() < late ? m.len + rnd(.02, .3) : rnd(.15, .92) * m.len); ev = 'yellow'; }
    else if (m.light === 'yellow' && m.t > m.len) {
      if (m.fake) { green(m); ev = 'fake'; }
      else { m.light = 'red'; m.t = 0; m.len = rnd(1.1, 1.6); ev = 'red'; m.n = 0; m.saved = 0;
        // the slowest to stop are out, the others who still moved only go back a few steps
        for (const t of live(m).filter(t => !t.fin && t.stop > T && t.v > 0).sort((a, b) => b.stop - a.stop)) { if (m.n < m.each && m.room > 0) { out(m, t, true); m.n++; m.room--; } else { t.back = T; m.saved++; } }
        if (m.n) ev = 'caught'; for (const t of m.teams) if (!t.fin) t.v = 0; }
    } else if (m.light === 'red' && m.t > m.len) { green(m); ev = 'green'; }
    if (m.light === 'red') { for (const t of m.teams) if (t.back != null && T - t.back < .6 && !t.place) t.d = Math.max(0, t.d - BACK * dt / .6); }
    else for (const t of m.teams) if (!t.place && !t.fin) {
      const run = m.light === 'green' ? T > t.go : T < t.stop && t.v > 0; t.v = run ? t.pace : 0; t.d += t.v * dt;
      if (t.d >= LEN && m.fins < m.keep) { t.d = LEN; t.fin = ++m.fins; t.v = 0; t.finAt = T; m.last = t; ev ||= 'fin'; if (m.fins === m.keep) return end(m); }
    }
    return ev;
  }
  function finish(m) { if (m.phase === 'intro') m.phase = 'play'; while (m.phase !== 'end') step(m, 1 / 30); }
  return { LEN, newMatch, step, finish };
})();
if (typeof module !== 'undefined') module.exports = Light;
