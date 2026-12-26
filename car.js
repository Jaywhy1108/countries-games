// Car race rules. No drawing here. Three laps of a new track every race. Distances are screen units.
const Car = (() => {
  const LAPS = 3, HALF = 58, rnd = (a, b) => a + Math.random() * (b - a), chance = p => Math.random() < p;
  function build() { // a closed curve through random points round a middle
    for (let tries = 0; ; tries++) {
      const n = 8 + Math.floor(Math.random() * 3), P = Array.from({ length: n }, (_, i) => { const a = i * Math.PI * 2 / n + rnd(-.12, .12), r = rnd(.42, 1); return [Math.cos(a) * r * 560, Math.sin(a) * r * 640]; });
      const raw = []; for (let i = 0; i < n; i++) { const [a, b, c, d] = [-1, 0, 1, 2].map(k => P[(i + k + n) % n]); for (let j = 0; j < 40; j++) { const t = j / 40, q = k => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3); raw.push([q(0), q(1)]); } }
      const acc = [0]; for (let i = 1; i <= raw.length; i++) { const p = raw[i % raw.length], o = raw[i - 1]; acc.push(acc[i - 1] + Math.hypot(p[0] - o[0], p[1] - o[1])); }
      const len = acc[raw.length], N = Math.round(len / 10), pts = []; let k = 0;
      for (let i = 0; i < N; i++) { const s = i * len / N; while (acc[k + 1] < s) k++; const u = (s - acc[k]) / (acc[k + 1] - acc[k]), a = raw[k], b = raw[(k + 1) % raw.length]; pts.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]); }
      const at = i => pts[(i + N * 4) % N];
      const bend = pts.map((p, i) => { const a = at(i - 5), b = at(i + 5), h1 = Math.atan2(p[1] - a[1], p[0] - a[0]), h2 = Math.atan2(b[1] - p[1], b[0] - p[0]); return Math.abs(Engine.norm(h2 - h1)) / 50; });
      if (Math.max(...bend) > 1 / 78 && tries < 600) continue;
      // start on the straightest part
      let best = 0, low = 1e9; for (let i = 0; i < N; i++) { let q = 0; for (let j = -22; j < 14; j++) q += bend[(i + j + N) % N]; if (q < low) { low = q; best = i; } }
      const rot = l => [...l.slice(best), ...l.slice(0, best)]; const B = rot(bend);
      return { pts: rot(pts), bend: B.map((_, i) => Math.max(...[-1, 0, 1, 2, 3, 4, 5, 6].map(j => B[(i + j + N) % N]))), N, len, step: len / N };
    }
  }
  const sky = () => { const wet = chance(.35) ? rnd(8, 30) : 1e9; return [wet, wet + rnd(14, 24)]; }, rain = seed => Engine.withSeed(seed, sky)[0] < 1e9;
  // full: all eight finish. seed: the track and the weather of this round
  function newMatch(ids, keep, { full, seed } = {}) {
    const [[wet, dry], track] = Engine.withSeed(seed, () => [sky(), build()]);
    return { keep, times: !!full, seed, track, wet, dry, phase: 'intro', clock: 0, time: 0, fins: 0, cam: 0, safety: 0, used: false, total: track.len * LAPS,
      teams: ids.map((id, i) => ({ id, i, place: 0, fin: 0, d: -28 - (i >> 2) * 38, x: (i % 4 - 1.5) * .72, v: 0, tyre: 1, pitLap: chance(.5) ? 1 : 2, pit: 0, pitDone: false, spin: 0, form: Array.from({ length: 9 }, () => rnd(.9, 1.1)), side: 0, kick: rnd(0, 90) })) };
  }
  const order = m => m.teams.slice().sort((a, b) => (a.fin || 99) - (b.fin || 99) || b.d - a.d);
  const raining = m => m.time > m.wet && m.time < m.dry;
  function step(m, dt) {
    m.clock += dt; if (m.phase !== 'play') return null;
    m.time += dt; let ev = null; const done = [], o = order(m), run = o.filter(t => !t.fin), wet = raining(m), K = m.track; m.safety = Math.max(0, m.safety - dt);
    if (wet && !m.told) { m.told = true; ev = 'rain'; }
    const crash = (t, s) => { t.spin = t.spinFor = s; t.v *= .25; };
    run.forEach((t, r) => {
      if (t.spin > 0) { t.spin -= dt; t.d += t.v * dt; t.v *= Math.exp(-3 * dt); return; }
      if (t.pit > 0) { t.pit -= dt; t.v = 0; if (t.pit <= 0) { t.tyre = 1; t.pitDone = true; t.out = m.time; } return; }
      const i = Math.floor(((t.d % K.len) + K.len) % K.len / K.step) % K.N, kap = K.bend[i], f = Math.max(0, t.d / m.total), g = Math.min(7, Math.floor(f * 8));
      const form = t.form[g] + (t.form[g + 1] - t.form[g]) * (f * 8 - g), grip = (.84 + .16 * t.tyre) * (wet ? .86 : 1);
      let want = Math.min(250, 250 * Math.sqrt(.0021 / Math.max(kap, .0005))) * form * grip;
      const front = run[r - 1]; let gap = front && !front.pit && !front.spin ? front.d - t.d : 1e9;
      if (gap > 30 && gap < 130 && Math.abs(front.x - t.x) < .7) want *= 1.07; // slipstream
      if (run[0] !== t) want *= 1 + Math.min(.09, (run[0].d - t.d) * .0003);
      if (m.safety > 0) want = r === 0 ? 120 : Math.min(want, gap > 46 ? 260 : front.v);
      // pull out to pass, or drift back to the racing line
      for (const c of run) if (c !== t && !c.pit) { const q = c.d - t.d; if (q > 0 && q < 75 && Math.abs(c.x - t.x) < .62 && !t.side) t.side = c.x > 0 ? -1 : 1; if (q > 0 && q < 32 && Math.abs(c.x - t.x) < .4) want = Math.min(want, c.v); }
      const near = run.some(c => c !== t && Math.abs(c.d - t.d) < 80); if (!near) t.side = 0;
      const tx = t.side ? t.side * .55 : Math.sin(t.d * .004 + t.i) * .25; t.x += Math.max(-2.2 * dt, Math.min(2.2 * dt, tx - t.x));
      t.v += Math.max(-330 * dt, Math.min((m.time < 4 ? 60 + t.kick : 150) * dt, want - t.v)); t.d += t.v * dt; t.tyre = Math.max(0, t.tyre - t.v * dt / K.len * .42);
      if (kap > .004 && m.safety <= 0) {
        const mate = run.find(c => c !== t && !c.spin && !c.pit && Math.abs(c.d - t.d) < 30 && Math.abs(c.x - t.x) < 1.2);
        if (mate && chance(dt * .05)) { crash(t, 1.5); crash(mate, 1.5); m.last = t; m.other = mate; ev = 'crash'; if (!m.used && f < .85 && f > .05 && chance(.55)) { m.used = true; m.safety = 7; ev = 'safety'; } }
        else if (chance(dt * (wet ? .035 : .01) * (1.6 - t.tyre))) { crash(t, 1.3); m.last = t; m.other = null; ev ||= 'spin'; }
      }
      if (!t.pitDone && t.d >= t.pitLap * K.len) { t.pit = t.pitFor = rnd(1.9, 3); t.d = t.pitLap * K.len + 1; ev ||= 'pit'; }
      if (t.d >= m.total) { t.at = m.time - (t.d - m.total) / t.v; done.push(t); }
    });
    for (const t of done.sort((a, b) => a.at - b.at)) { t.fin = ++m.fins; m.last = t; ev = 'fin'; }
    for (let i = 0; i < m.teams.length; i++) for (let j = i + 1; j < m.teams.length; j++) { // cars never share the same piece of road
      const a = m.teams[i], b = m.teams[j]; if (a.pit > 0 || b.pit > 0) continue;
      const q = b.d - a.d, dx = b.x - a.x || (i % 2 ? .01 : -.01); if (Math.abs(q) > 50 || Math.abs(dx) > .66) continue;
      const push = (.66 - Math.abs(dx)) * Math.min(1, dt * 14) * Math.sign(dx) / 2; a.x = Math.max(-1.2, Math.min(1.2, a.x - push)); b.x = Math.max(-1.2, Math.min(1.2, b.x + push));
      if (Math.abs(q) < 46 && Math.abs(dx) < .45) { const back = q > 0 ? a : b; back.d -= (46 - Math.abs(q)) * Math.min(1, dt * 9);  }
    }
    for (const t of m.teams) if (t.fin) { t.v = Math.max(110, t.v - 90 * dt); t.d += t.v * dt; }
    const o2 = order(m), foc = m.fins ? null : o2.slice(0, 4), spread = foc && foc[0].d - foc[3].d;
    const want = !foc ? m.total - 40 : spread < 330 ? (foc[0].d + foc[3].d) / 2 : m.keep === 1 ? foc[0].d - 60 : foc[3].d + 40;
    m.cam += (want - m.cam) * (1 - Math.exp(-dt * 3));
    if (m.fins >= (m.times ? m.teams.length : 5)) { const q = o2; q.forEach((t, i) => { t.place = i < m.keep ? 0 : i + 1; t.outAt = t.fin ? -t.at : -m.time - (m.total - t.d) / 200; }); const a = q[m.keep - 1], b = q[m.keep]; m.photo = b.fin && b.at - a.at < .08 ? Math.max(0, b.at - a.at) : 0; m.phase = 'end'; m.clock = 0; }
    return ev;
  }
  function finish(m) { if (m.phase === 'intro') m.phase = 'play'; while (m.phase !== 'end') step(m, 1 / 60); }
  return { LAPS, HALF, newMatch, step, finish, order, raining, rain };
})();
if (typeof module !== 'undefined') module.exports = Car;
