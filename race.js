// Marble race rules and physics. No drawing here. The track is 460 units wide and runs downwards.
const Race = (() => {
  const W = 460, R = 15, G = 620, VIEW = 547, ROW = 100;
  // Tracks are built from a number (the seed), so every group in a round can race on the same one
  let rand = Math.random;
  const seeded = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const newSeed = () => 1 + Math.floor(Math.random() * 1e9);
  const rnd = (a, b) => a + rand() * (b - a), flip = () => rand() < .5;
  const mix = l => { l = l.slice(); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
  const FIRST = ['Crazy', 'Golden', 'Wild', 'Rocky', 'Lucky', 'Windy', 'Royal', 'Hidden', 'Thunder', 'Sleepy', 'Dizzy', 'Rainbow'], SECOND = ['Canyon', 'Slide', 'Garden', 'Tower', 'River', 'Jungle', 'Bridge', 'Valley', 'Harbour', 'Temple', 'Hill', 'Market'];
  const trackName = s => FIRST[s % 12] + ' ' + SECOND[Math.floor(s / 12) % 12];
  const seg = (x1, y1, x2, y2, kind = 'wood') => ({ t: 'seg', x1, y1, x2, y2, h: 5, kind });
  const peg = (x, y, r = 9, kick = 0) => ({ t: 'peg', x, y, r, kick });
  const spin = (x, y, len, arms) => ({ t: 'spin', x, y, len, arms, a: rnd(0, 6), w: rnd(1.4, 2.6) * (flip() ? 1 : -1), h: 6 });
  const zone = (x, y, w, h, kind) => ({ t: 'zone', x, y, w, h, kind });

  // Each piece adds its parts at height y and returns how tall it is
  const PIECES = {
    pegs(o, y) { for (let r = 0; r < 6; r++) for (let x = r % 2 ? 58 : 29; x < W - 10; x += 67) o.push(peg(x + rnd(-4, 4), y + 50 + r * 62)); return 420; },
    ramps(o, y) { let s = flip(); for (let k = 0; k < 3; k++, s = !s) { const a = y + 40 + k * 135; o.push(s ? seg(0, a, W - 88, a + 92) : seg(W, a, 88, a + 92)); } return 460; },
    wheels(o, y) { o.push(spin(115, y + 110, 76, 2), spin(345, y + 110, 76, 2), spin(230, y + 270, 90, 2)); return 400; },
    funnel(o, y) { const c = rnd(150, W - 150); o.push(seg(0, y + 30, c - 46, y + 190), seg(W, y + 30, c + 46, y + 190), spin(c, y + 300, 80, 1)); return 410; },
    bumpers(o, y) { for (const [x, h] of [[95, 80], [365, 80], [230, 165], [80, 260], [380, 260]]) o.push(peg(x + rnd(-14, 14), y + h, 30, 300)); return 350; },
    split(o, y) {
      const m = W / 2, fast = flip(), x0 = fast ? 0 : m; // one side is quick, the other is full of pegs
      o.push(seg(m, y + 40, m, y + 400), zone(x0 + 40, y + 150, m - 80, 90, 'boost'));
      const p0 = fast ? m : 0; for (let r = 0; r < 5; r++) for (let x = r % 2 ? 72 : 38; x < m - 20; x += 72) o.push(peg(p0 + x, y + 90 + r * 62));
      return 440;
    },
    mud(o, y) { let s = flip(); for (let k = 0; k < 3; k++, s = !s) { const a = y + 40 + k * 120; o.push(zone(s ? 0 : W - 270, a, 270, 70, 'mud'), zone(s ? 310 : 50, a, 100, 70, 'boost'), peg(s ? 290 : 170, a + 95, 12)); } return 390; },
    tents(o, y) { for (let k = 0; k < 3; k++) { const p = { ph: rnd(0, 6), sp: rnd(1, 1.7), amp: 125 }, a = y + 80 + k * 115; o.push({ ...seg(W / 2 - 82, a + 34, W / 2, a, 'move'), ...p }, { ...seg(W / 2, a, W / 2 + 82, a + 34, 'move'), ...p }); } return 400; },
  };
  const NAMES = Object.keys(PIECES);

  const C = { x: W / 2, y: 130, r: 112, arm: 42 }; // the turning circle at the start
  function track(seed, first) {
    if (seed) rand = seeded(seed);
    const o = []; let y = first;
    const list = mix(NAMES);
    for (const n of [...list, ...mix(NAMES.filter(n => n !== list[7])).slice(0, 2)]) y += PIECES[n](o, y);
    rand = Math.random;
    const end = y + 60, rows = [];
    for (const p of o) {
      const e = p.t === 'seg' ? [Math.min(p.y1, p.y2), Math.max(p.y1, p.y2)] : p.t === 'zone' ? [p.y, p.y + p.h] : p.t === 'spin' ? [p.y - p.len, p.y + p.len] : [p.y - p.r, p.y + p.r];
      p.top = e[0]; p.bot = e[1];
      for (let k = Math.floor((e[0] - 40) / ROW); k <= Math.floor((e[1] + 40) / ROW); k++) (rows[k] ||= []).push(p);
    }
    return { parts: o, rows, end };
  }

  // seed: the track of this round. With a seed the race starts in the turning circle and all eight finish.
  function newMatch(ids, keep, { seed } = {}) {
    const n = ids.length;
    if (seed) {
      const tr = track(seed, 290); for (const p of tr.parts) { if (p.t === 'spin') p.a = rnd(0, 6); if (p.amp) p.ph = rnd(0, 6); } // same track, moving parts start somewhere else
      return { keep, seed, name: trackName(seed), times: true, intro: 4, ang: rnd(0, 6), dir: flip() ? 1 : -1, track: tr, phase: 'intro', clock: 0, time: 0, cam: 0, done: false, fins: 0,
        teams: ids.map((id, i) => ({ id, place: 0, fin: 0, x: C.x + Math.cos(i * Math.PI * 2 / n) * 70, y: C.y + Math.sin(i * Math.PI * 2 / n) * 70, vx: 0, vy: 0, best: 110, stuck: 0, rot: 0 })) };
    }
    return { keep, track: track(0, 170), phase: 'intro', clock: 0, time: 0, cam: 0, done: false, fins: 0,
      teams: ids.map((id, i) => ({ id, place: 0, fin: 0, x: (i + .5) * W / n, y: 110, vx: 0, vy: 0, best: 110, stuck: 0, rot: 0 })) };
  }
  // Race order right now: finished first, then whoever is furthest down
  const order = m => m.teams.slice().sort((a, b) => (a.fin || 99) - (b.fin || 99) || b.y - a.y);

  function hitSeg(t, x1, y1, x2, y2, h, vx, vy, w, cx, cy, e = .35) {
    const dx = x2 - x1, dy = y2 - y1, u = Math.max(0, Math.min(1, ((t.x - x1) * dx + (t.y - y1) * dy) / (dx * dx + dy * dy)));
    const px = x1 + dx * u, py = y1 + dy * u; let nx = t.x - px, ny = t.y - py; const d = Math.hypot(nx, ny);
    if (d >= R + h || !d) return false;
    nx /= d; ny /= d; t.x = px + nx * (R + h); t.y = py + ny * (R + h);
    const sx = vx - w * (py - cy), sy = vy + w * (px - cx), vn = (t.vx - sx) * nx + (t.vy - sy) * ny;
    if (vn < 0) { t.vx -= (1 + e) * vn * nx; t.vy -= (1 + e) * vn * ny; }
    return vn < -90;
  }

  function sub(m, dt) {
    let hit = null; const l = m.teams, T = m.time;
    for (const t of l) {
      if (t.gone) continue;
      let ay = G, drag = .35;
      const parts = t.fin ? [] : m.track.rows[Math.floor(t.y / ROW)] || [];
      for (const p of parts) if (p.t === 'zone' && t.x > p.x && t.x < p.x + p.w && t.y > p.y && t.y < p.y + p.h) { if (p.kind === 'mud') drag = 5; else ay += 1100; }
      t.vy += ay * dt; const f = Math.exp(-drag * dt); t.vx *= f; t.vy *= f;
      const v = Math.hypot(t.vx, t.vy); if (v > 640) { t.vx *= 640 / v; t.vy *= 640 / v; }
      t.x += t.vx * dt; t.y += t.vy * dt; t.rot += t.vx * dt / R;
      if (t.fin) { if (t.y > m.track.end + 160) t.gone = true; }
      for (const p of parts) {
        if (p.t === 'zone' || t.y < p.top - 25 || t.y > p.bot + 25) continue;
        if (p.t === 'seg') { const o = p.amp ? Math.sin(T * p.sp + p.ph) * p.amp : 0, vx = p.amp ? Math.cos(T * p.sp + p.ph) * p.amp * p.sp : 0;
          if (hitSeg(t, p.x1 + o, p.y1, p.x2 + o, p.y2, p.h, vx, 0, 0, 0, 0)) hit ||= 'wall'; }
        else if (p.t === 'spin') for (let k = 0; k < p.arms; k++) { const a = p.a + p.w * T + k * Math.PI / p.arms, c = Math.cos(a) * p.len, s = Math.sin(a) * p.len;
          if (hitSeg(t, p.x - c, p.y - s, p.x + c, p.y + s, p.h, 0, 0, p.w, p.x, p.y)) hit ||= 'wall'; }
        else { let nx = t.x - p.x, ny = t.y - p.y; const d = Math.hypot(nx, ny) || 1;
          if (d < R + p.r) { nx /= d; ny /= d; t.x = p.x + nx * (R + p.r); t.y = p.y + ny * (R + p.r); const vn = t.vx * nx + t.vy * ny;
            if (vn < 0) { t.vx -= 1.45 * vn * nx; t.vy -= 1.45 * vn * ny; t.vx += rnd(-12, 12); if (vn < -90) hit ||= 'wall'; }
            if (p.kick) { t.vx += nx * p.kick; t.vy += ny * p.kick; p.lit = T; hit = 'save'; } } }
      }
      if (t.x < R) { t.x = R; t.vx = Math.abs(t.vx) * .5; } else if (t.x > W - R) { t.x = W - R; t.vx = -Math.abs(t.vx) * .5; }
    }
    pairs(l);
    return hit;
  }
  function pairs(l) { // marbles against each other
    for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) {
      const a = l[i], b = l[j]; if (a.fin || b.fin) continue;
      let nx = b.x - a.x, ny = b.y - a.y; if (Math.abs(nx) > 2 * R || Math.abs(ny) > 2 * R) continue;
      const d = Math.hypot(nx, ny) || 1; if (d >= 2 * R) continue;
      nx /= d; ny /= d; const o = (2 * R - d) / 2; a.x -= nx * o; a.y -= ny * o; b.x += nx * o; b.y += ny * o;
      const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (vn < 0) { const k = .8 * vn; a.vx += k * nx; a.vy += k * ny; b.vx -= k * nx; b.vy -= k * ny; }
    }
  }
  // Before the start: the circle and its four paddles carry the marbles round
  function drum(m, dt) {
    const w = 3.4 * m.dir; m.ang += w * dt;
    for (const t of m.teams) {
      t.vy += G * dt; t.x += t.vx * dt; t.y += t.vy * dt; t.rot += t.vx * dt / R;
      for (let k = 0; k < 4; k++) { const a = m.ang + k * Math.PI / 2, c = Math.cos(a), s = Math.sin(a), q = C.r - C.arm; hitSeg(t, C.x + c * C.r, C.y + s * C.r, C.x + c * q, C.y + s * q, 4, 0, 0, w, C.x, C.y, .3); }
      const dx = t.x - C.x, dy = t.y - C.y, d = Math.hypot(dx, dy) || 1, lim = C.r - R - 4;
      if (d > lim) {
        const nx = dx / d, ny = dy / d, vn = t.vx * nx + t.vy * ny; t.x = C.x + nx * lim; t.y = C.y + ny * lim;
        if (vn > 0) { t.vx -= 1.5 * vn * nx; t.vy -= 1.5 * vn * ny; }
        const q = (w * C.r - (t.vy * nx - t.vx * ny)) * Math.min(1, dt * 5); t.vx -= ny * q; t.vy += nx * q;
      }
    }
    pairs(m.teams);
  }

  function step(m, dt) {
    m.clock += dt;
    if (m.phase === 'intro' && m.seed) {
      drum(m, dt / 2); drum(m, dt / 2);
      if (m.clock >= m.intro) { m.phase = 'play'; m.clock = 0; for (const t of m.teams) { t.vx *= .35; t.vy *= .35; t.best = t.y; } return 'go'; }
      return null;
    }
    if (m.phase !== 'play') return null;
    let ev = null;
    for (let i = 0; i < 2; i++) { m.time += dt / 2; ev = sub(m, dt / 2) || ev; }
    // The exact moment on the line, so two marbles in the same step still get different times
    const home = m.teams.filter(t => !t.fin && t.y > m.track.end); for (const t of home) t.at = m.time - Math.min(dt, (t.y - m.track.end) / Math.max(60, t.vy));
    for (const t of home.sort((a, b) => a.at - b.at)) { t.fin = ++m.fins; ev = 'fin'; m.last = t; if (t.fin === m.keep) m.closed = m.time; }
    for (const t of m.teams) {
      if (t.fin) continue;
      // A marble that rests too long gets a small push
      if (t.y > t.best + 14) { t.best = t.y; t.stuck = 0; } else if ((t.stuck += dt) > 1.6) { t.vx += rnd(-260, 260); t.vy -= rnd(60, 240); t.stuck = .6; }
    }
    const run = order(m).filter(t => !t.fin), pack = run.slice(0, Math.max(1, 4 - m.fins));
    if (pack.length) { const y = pack.reduce((s, t) => s + t.y, 0) / pack.length;
      const want = Math.max(0, Math.min(m.track.end + 110 - VIEW, y - VIEW * .5)); m.cam += (want - m.cam) * (1 - Math.exp(-dt * 4)); }
    if (m.seed ? m.fins >= m.teams.length || m.time > 150 : m.fins >= 5 || m.fins >= 4 && m.time - (m.four ||= m.time) > 10) {
      if (m.seed) order(m).forEach(t => { if (!t.fin) { t.fin = ++m.fins; t.at = m.time + (m.track.end - t.y) / 100; } }); // never seen in tests, but a race must end
      order(m).forEach((t, i) => { t.place = i < m.keep ? 0 : i + 1; t.outAt = t.fin ? -t.at : -m.time - (m.track.end - t.y) / 100; });
      m.phase = 'end'; m.clock = 0;
    }
    return ev;
  }
  function finish(m) { while (m.phase === 'intro' && m.seed) step(m, 1 / 120); if (m.phase === 'intro') m.phase = 'play'; while (m.phase !== 'end') step(m, 1 / 120); }
  return { W, R, VIEW, C, newSeed, trackName, newMatch, step, finish, order };
})();
if (typeof module !== 'undefined') module.exports = Race;
