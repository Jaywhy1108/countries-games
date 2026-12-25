// Tag rules. No drawing here. Hunters chase, countries run. Caught countries go to jail, or in the revival join the hunters.
const Tag = (() => {
  const { rnd, C } = Park, R = 11, live = Engine.live;
  function newMatch(ids, keep, opt = {}) {
    const n = ids.length, rev = !!opt.revival, [cols, rows, hunters] = rev ? [32, 35, 15] : n > 8 ? [20, 22, 6] : [20, 22, 3];
    const base = { x: cols / 2 - 2, y: Math.floor(rows / 2) - 1, w: 4, h: rev ? 2 : 3 }, park = Park.build(cols, rows, { base, bushes: rev ? 16 : 7 });
    const bx = (base.x + 2) * C, by = (base.y + base.h / 2) * C, m = { keep, rev, park, base, phase: 'intro', clock: 0, time: 0, last: null, caught: 0, think: 0, D: new Int16Array(cols * rows), F: new Int16Array(cols * rows), crowd: new Uint8Array(cols * rows) };
    const edge = i => { const a = -Math.PI / 2 + i * Math.PI * 2 / n + .1, k = Math.min(.46 * park.w / Math.abs(Math.cos(a) || 1e-6), .46 * park.h / Math.abs(Math.sin(a) || 1e-6)); return { x: park.w / 2 + Math.cos(a) * k, y: park.h / 2 + Math.sin(a) * k }; };
    m.teams = ids.map((id, i) => ({ id, place: 0, ...edge(i), vx: 0, vy: 0, legs: 1, wait: rnd(0, .15), way: null, warp: 0, boost: 0, skill: rnd(.985, 1.015) }));
    m.hunters = Array.from({ length: hunters }, (_, i) => { const a = i * Math.PI * 2 / hunters; return { x: bx + Math.cos(a) * 78, y: by + Math.sin(a) * 66, vx: 0, vy: 0, wait: rnd(0, .2), rest: 1.8, boost: 0, prey: null, goal: null }; });
    for (const p of [...m.teams, ...m.hunters]) Park.start(park, p, R);
    // tunnels in pairs on opposite sides, and speed pads
    const spot = f => { for (let k = 0; k < 500; k++) { const i = park.free[Math.floor(Math.random() * park.free.length)], [x, y] = Park.mid(park, i); if (!park.bush[i] && f(x, y) && ![...m.tunnels.flat(), ...m.pads].some(q => Math.hypot(q.x - x, q.y - y) < 70)) return { x, y, i }; } return { x: 40, y: 40, i: park.cols + 1 }; };
    m.tunnels = []; m.pads = [];
    for (let k = 0; k < (rev ? 3 : 2); k++) { const a = spot((x, y) => (k % 2 ? x < park.w * .28 : y < park.h * .28)), b = spot((x, y) => (k % 2 ? x > park.w * .72 : y > park.h * .72)); m.tunnels.push([a, b]); }
    for (let k = 0; k < (rev ? 8 : 4); k++) m.pads.push(spot(() => true));
    m.pipe = new Map(); m.tunnels.forEach(([a, b]) => { m.pipe.set(a.i, b); m.pipe.set(b.i, a); });
    return m;
  }
  const hidden = (m, t) => m.park.bush[Park.cellOf(m.park, t.x, t.y)] && !m.hunters.some(h => Math.hypot(h.x - t.x, h.y - t.y) < 52);

  function flee(m, t) { // look at places a few steps away and pick the safest one that a hunter can't reach first
    const g = m.park, D = m.D, s = Park.cellOf(g, t.x, t.y), here = D[s], from = m.from ||= new Int32Array(g.wall.length), step = m.stepOf ||= new Int16Array(g.wall.length), seen = [s]; from[s] = -1; step[s] = 1;
    let best = s, top = -1e9;
    for (let a = 0; a < seen.length && a < 150; a++) { const i = seen[a], d = step[i];
      const cx = i % g.cols, cy = Math.floor(i / g.cols), side = Math.min(cx, g.cols - 1 - cx) < 2, end = Math.min(cy, g.rows - 1 - cy) < 2;
      const far = Math.min(D[i], 11), pipe = m.pipe.get(i), v = (pipe && t.warp <= 0 ? Math.max(far, Math.min(D[pipe.i], 11) - 1) : far) + (g.bush[i] ? 1.4 : 0) + g.near[i].length * .16 + Math.random() * (here > 8 ? 3 : 1.1) - (side ? 1.1 : 0) - (end ? 1.1 : 0) - (side && end ? 2 : 0) - (m.crowd[i] > 1 ? .7 * m.crowd[i] : 0);
      if (v > top) { top = v; best = i; } if (d > 9) continue;
      for (const j of g.near[i]) if (!step[j] && D[j] > d * .92) { step[j] = d + 1; from[j] = i; seen.push(j); } }
    let i = best; const line = [best]; while (from[i] >= 0) { i = from[i]; line.push(i); } for (const j of seen) step[j] = 0;
    line.reverse(); let k = Math.min(1, line.length - 1); while (k < line.length - 1 && k < 4) { const q = Park.mid(g, line[k + 1]); if (!Park.sees(g, t.x, t.y, q[0], q[1], 9)) break; k++; }
    t.way = Park.mid(g, line[k]);
  }
  function go(p, x, y, v, dt) { const dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy); const k = 1 - Math.exp(-dt * 11), wx = d > 3 ? dx / d * v : 0, wy = d > 3 ? dy / d * v : 0; p.vx += (wx - p.vx) * k; p.vy += (wy - p.vy) * k; p.x += p.vx * dt; p.y += p.vy * dt; }

  function step(m, dt) {
    m.clock += dt; if (m.phase !== 'play') return null;
    m.time += dt; let ev = null; const g = m.park, run = live(m);
    const fast = (m.rev ? 48 : m.teams.length > 8 ? 60 : 74) + m.time * .15 + Math.max(0, m.time - 40) * 1.1; // hunters speed up after 40 seconds
    m.think -= dt; if (m.think <= 0) { m.think = .14; m.crowd.fill(0); for (const t of run) { const c = Park.cellOf(g, t.x, t.y); m.crowd[c]++; for (const j of g.near[c]) m.crowd[j]++; } Park.field(g, m.hunters.filter(h => h.rest <= 0 || h.rest < .5).map(h => Park.cellOf(g, h.x, h.y)), m.D); }
    for (const t of run) {
      t.warp -= dt; t.boost -= dt; t.wait -= dt; const c = Park.cellOf(g, t.x, t.y), near = m.D[c];
      if (t.wait <= 0 || !t.way) { t.wait = near < 7 ? .16 : rnd(.4, .9); flee(m, t); }
      const sprint = near < 6 && t.legs > 0 && !t.tired; t.legs = Math.max(0, Math.min(1, t.legs + (sprint ? -dt / 3 : dt / 5))); if (t.legs <= 0) t.tired = true; if (t.legs > .4) t.tired = false;
      const v = (sprint ? 100 : t.tired ? 66 : near > 9 ? 45 : 76) * t.skill * (t.boost > 0 ? 1.45 : 1); go(t, ...t.way, v, dt);
      const pipe = m.pipe.get(c); if (pipe && t.warp <= 0 && near < 7) { t.fromX = t.x; t.fromY = t.y; t.x = pipe.x; t.y = pipe.y; t.warp = 5; t.wait = 0; t.pop = m.time; ev ||= 'warp'; }
    }
    for (const h of m.hunters) {
      h.boost -= dt; h.rest -= dt; h.wait -= dt; if (h.rest > 0) { h.vx = h.vy = 0; continue; }
      if (h.prey && (h.prey.place || hidden(m, h.prey))) { h.goal = h.prey.place ? null : [h.prey.x, h.prey.y]; h.prey = null; h.wait = 0; }
      if (h.wait <= 0 || !h.to) { h.wait = rnd(.2, .32); let top = 1e9, pick = null;
        for (const t of run) { if (hidden(m, t)) continue; const d = Math.hypot(t.x - h.x, t.y - h.y) + m.hunters.filter(o => o !== h && o.prey === t).length * 55 - (t === h.prey ? 25 : 0) - (t.tired ? 30 : 0); if (d < top) { top = d; pick = t; } }
        h.prey = pick; if (pick) h.goal = [Math.max(12, Math.min(g.w - 12, pick.x + pick.vx * .3)), Math.max(12, Math.min(g.h - 12, pick.y + pick.vy * .3))]; else if (!h.goal || Math.hypot(h.goal[0] - h.x, h.goal[1] - h.y) < 30) h.goal = Park.mid(g, g.free[Math.floor(Math.random() * g.free.length)]);
        h.to = h.goal; if (!Park.sees(g, h.x, h.y, ...h.goal, 9)) { let c = Park.cellOf(g, ...h.goal); if (g.wall[c]) c = pick ? Park.cellOf(g, pick.x, pick.y) : g.free[0]; Park.field(g, [c], m.F); h.to = Park.towards(g, h, m.F); } }
      go(h, ...h.to, fast * (h.boost > 0 ? 1.3 : 1), dt);
    }
    const all = [...run, ...m.hunters];
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) { const a = all[i], b = all[j]; if ((i < run.length) !== (j < run.length)) continue; const dx = b.x - a.x, dy = b.y - a.y; if (Math.abs(dx) > 20 || Math.abs(dy) > 20) continue; const d = Math.hypot(dx, dy) || 1; if (d < 20) { const k = (20 - d) / 2 / d * Math.min(1, dt * 12); a.x -= dx * k; a.y -= dy * k; b.x += dx * k; b.y += dy * k; } }
    for (const p of all) { Park.keepOut(g, p, R); if (p.boost <= -1.5) for (const q of m.pads) if (Math.hypot(q.x - p.x, q.y - p.y) < 17) { p.boost = 1.1; q.lit = m.time; } }
    for (const h of m.hunters.slice()) { if (h.rest > 0) continue; const t = run.find(t => !t.place && Math.hypot(t.x - h.x, t.y - h.y) < R * 2 - 1);
      if (!t || live(m).length <= m.keep) continue; t.place = live(m).length; t.outAt = m.time; t.cell = m.caught++; m.last = t; ev = 'caught'; h.rest = m.rev ? 1.3 : 1; h.prey = null;
      if (m.rev) m.hunters.push({ x: t.x, y: t.y, vx: 0, vy: 0, wait: 0, rest: 2, boost: 0, prey: null, goal: null, team: t }); }
    if (live(m).length <= m.keep) { m.phase = 'end'; m.clock = 0; }
    return ev;
  }
  function finish(m) { if (m.phase === 'intro') m.phase = 'play'; while (m.phase !== 'end') step(m, 1 / 40); }
  return { R, newMatch, step, finish, hidden };
})();
if (typeof module !== 'undefined') module.exports = Tag;
