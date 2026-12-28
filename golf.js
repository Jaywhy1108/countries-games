// Mini golf rules, holes and balls. No drawing here. Three holes, all eight balls play at the same time on a field of 492 x 547.
const Golf = (() => {
  const rnd = (a, b) => a + Math.random() * (b - a), gauss = () => { let u = 0; for (let i = 0; i < 6; i++) u += Math.random(); return (u - 3) * 1.414; };
  const R = 9.5, CUP = 13, MAX = 7, SLOW = 175, LIMIT = 24, SHOWN = 1.6;
  const box = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
  // out: the edge of the lane. inner: walls inside. mills turn, pads push, sand slows down, water costs one shot, pegs bounce. way: where a player aims, the last one is the hole
  const HOLES = [
    { name: 'Windmill Lane', out: box(146, 24, 200, 499), tee: [246, 486], way: [[246, 84]], mills: [{ x: 246, y: 280, len: 82, w: 1.9, arms: 2 }], inner: [[[146, 280], [160, 280]], [[332, 280], [346, 280]]], pads: [], sand: [], water: [], pegs: [[190, 150, 11], [302, 150, 11]] },
    { name: 'Banana Corner', out: [[60, 523], [60, 60], [440, 60], [440, 220], [220, 220], [220, 523]], tee: [140, 488], way: [[140, 140], [386, 140]], mills: [], inner: [[[60, 118], [118, 60]]], pads: [{ x: 90, y: 300, w: 100, h: 60, fx: 0, fy: -420 }], sand: [[290, 168, 34, 26]], water: [], pegs: [[300, 100, 11]] },
    { name: 'Crazy Stairs', out: box(56, 24, 380, 499), tee: [120, 486], way: [[372, 330], [124, 140], [352, 84]], mills: [], inner: [[[56, 376], [262, 376]], [[436, 204], [246, 204]]], pads: [], sand: [[210, 330, 34, 20]], water: [], pegs: [[220, 440, 12], [250, 130, 11]] },
    { name: 'Big Hill', out: box(116, 24, 260, 499), tee: [246, 486], way: [[246, 82]], mills: [], inner: [], pads: [{ x: 116, y: 170, w: 260, h: 150, fx: 0, fy: 120, hill: true }], sand: [[160, 128, 28, 20], [332, 128, 28, 20]], water: [], pegs: [[180, 390, 12], [312, 390, 12], [246, 134, 11]] },
    { name: 'Duck Pond', out: box(56, 24, 380, 499), tee: [246, 486], way: [[246, 76]], mills: [], inner: [], pads: [], sand: [[120, 100, 34, 24]], water: [box(56, 210, 150, 140), box(286, 210, 150, 140)], pegs: [[246, 156, 11]] },
    { name: 'Pinball Park', out: box(56, 24, 380, 499), tee: [246, 486], way: [[246, 78]], mills: [], inner: [], pads: [], sand: [], water: [], pegs: [[150, 380, 22, 1], [342, 380, 22, 1], [246, 300, 22, 1], [130, 220, 22, 1], [362, 220, 22, 1], [190, 150, 14, 1], [302, 150, 14, 1]] },
    { name: 'Two Mills', out: box(116, 24, 260, 499), tee: [246, 486], way: [[246, 80]], mills: [{ x: 180, y: 330, len: 52, w: 1.6, arms: 2 }, { x: 312, y: 205, len: 52, w: -1.6, arms: 2 }], inner: [], pads: [], sand: [[150, 90, 26, 34], [342, 90, 26, 34]], water: [], pegs: [[336, 372, 12], [156, 236, 12]] },
    { name: 'Rocket Bay', out: [[50, 523], [50, 50], [442, 50], [442, 523], [292, 523], [292, 200], [200, 200], [200, 523]], tee: [125, 488], way: [[125, 125], [367, 125], [367, 470]], mills: [], inner: [[[50, 108], [108, 50]], [[384, 50], [442, 108]]], pads: [{ x: 70, y: 260, w: 110, h: 70, fx: 0, fy: -420 }, { x: 216, y: 80, w: 70, h: 90, fx: 420, fy: 0 }], sand: [[340, 300, 32, 22], [400, 380, 32, 22]], water: [], pegs: [] },
  ];
  const segs = h => h.segs ||= [...h.out.map((p, i) => [...p, ...h.out[(i + 1) % h.out.length]]), ...h.inner.map(([a, b]) => [...a, ...b])];
  const inBox = (p, w) => p.x > w[0][0] && p.x < w[2][0] && p.y > w[0][1] && p.y < w[2][1], pick = () => Engine.shuffle(HOLES.map((_, i) => i)).slice(0, 3);
  function newMatch(ids, keep, { seed } = {}) { // seed: the three holes of this round
    const m = { keep, phase: 'intro', clock: 0, time: 0, at: 0, last: null, holes: Engine.withSeed(seed, pick), seed, teams: ids.map((id, i) => ({ id, i, place: 0, pts: 0, took: 0, cards: [], n: 0, x: 0, y: 0, vx: 0, vy: 0, done: false, wait: 0, hand: rnd(.88, 1.12), luck: Math.random() })) };
    tee(m); return m;
  }
  const hole = m => HOLES[m.holes[m.at]];
  function tee(m) { const h = hole(m), l = Engine.shuffle(m.teams); m.t = 0; m.shown = 0; l.forEach((t, i) => { Object.assign(t, { x: h.tee[0] + (i % 4 - 1.5) * 27, y: h.tee[1] + (i > 3 ? 14 : -12), vx: 0, vy: 0, n: 0, done: false, wait: .5 + i * .34 + rnd(0, .1), sink: null, at: 0, tag: '' }); t.px = t.x; t.py = t.y; }); }
  function clear(h, x0, y0, x1, y1, r) { // is there no wall between two points
    for (const [a, b, c, d] of segs(h)) { const L = Math.hypot(x1 - x0, y1 - y0) || 1, n = Math.ceil(L / 9); for (let i = 1; i <= n; i++) if (dist(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, a, b, c, d) < r) return false; } return true;
  }
  function dist(x, y, a, b, c, d) { const dx = c - a, dy = d - b, u = Math.max(0, Math.min(1, ((x - a) * dx + (y - b) * dy) / (dx * dx + dy * dy))); return Math.hypot(x - a - dx * u, y - b - dy * u); }
  function shoot(m, t) {
    const h = hole(m), w = h.way; let k = w.length - 1; while (k > 0 && !clear(h, t.x, t.y, ...w[k], R + 1)) k--;
    if (k < w.length - 1 && Math.hypot(w[k][0] - t.x, w[k][1] - t.y) < 26) k++;
    const cup = k === w.length - 1, dx = w[k][0] - t.x, dy = w[k][1] - t.y, d = Math.hypot(dx, dy), near = cup && d < 90;
    const a = Math.atan2(dy, dx) + gauss() * (near ? .075 : .07) * t.hand; let far = (d + (cup ? near ? 22 : 34 : 8)) * (1 + gauss() * (near ? .12 : .1) * t.hand);
    let v2 = 2 * SLOW * Math.max(26, far); // enough power for the hill or the pads on the way
    for (const p of h.pads) { let s = 0; for (let i = 0; i < 40; i++) { const x = t.x + dx * i / 40, y = t.y + dy * i / 40; if (x > p.x && x < p.x + p.w && y > p.y && y < p.y + p.h) s += d / 40; } if (s) v2 -= 2 * s * (p.fx * dx + p.fy * dy) / d * (p.hill ? 1 : .75); }
    const v = Math.min(620, Math.sqrt(Math.max(6000, v2))); t.px = t.x; t.py = t.y; t.vx = Math.cos(a) * v; t.vy = Math.sin(a) * v; t.n++; t.moving = true; t.still = 0; t.aim = null;
  }
  function wall(t, a, b, c, d, r, vx = 0, vy = 0, e = .78) { const dx = c - a, dy = d - b, u = Math.max(0, Math.min(1, ((t.x - a) * dx + (t.y - b) * dy) / (dx * dx + dy * dy))), nx0 = t.x - a - dx * u, ny0 = t.y - b - dy * u, q = Math.hypot(nx0, ny0); if (q >= r || !q) return false; const nx = nx0 / q, ny = ny0 / q; t.x += nx * (r - q); t.y += ny * (r - q); const v = (t.vx - vx) * nx + (t.vy - vy) * ny; if (v < 0) { t.vx -= (1 + e) * v * nx; t.vy -= (1 + e) * v * ny; return -v > 40; } return false; }
  function move(m, t, dt) {
    const h = hole(m); let ev = null, sp = Math.hypot(t.vx, t.vy), slow = SLOW;
    for (const s of h.sand) if (((t.x - s[0]) / s[2]) ** 2 + ((t.y - s[1]) / s[3]) ** 2 < 1) slow = 620;
    const f = Math.max(0, sp - slow * dt) / (sp || 1); t.vx *= f; t.vy *= f; let push = false;
    for (const p of h.pads) if (t.x > p.x && t.x < p.x + p.w && t.y > p.y && t.y < p.y + p.h) { t.vx += p.fx * dt; t.vy += p.fy * dt; push = Math.hypot(p.fx, p.fy) > SLOW; if (!p.hill) p.lit = m.time; }
    t.x += t.vx * dt; t.y += t.vy * dt;
    for (const s of segs(h)) if (wall(t, ...s, R + 2.5)) ev = 'wall';
    for (const [x, y, r, kick] of h.pegs) { const dx = t.x - x, dy = t.y - y, d = Math.hypot(dx, dy); if (d < r + R && d) { const nx = dx / d, ny = dy / d, v = t.vx * nx + t.vy * ny; t.x = x + nx * (r + R); t.y = y + ny * (r + R); if (v < 0) { const e = kick ? 1.05 : .75; t.vx -= (1 + e) * v * nx; t.vy -= (1 + e) * v * ny; if (kick) { t.vx += nx * 46; t.vy += ny * 46; (m.lit ||= {})[x + ',' + y] = m.time; } ev = kick ? 'kick' : 'wall'; } } }
    for (const q of h.mills) for (let k = 0; k < q.arms; k++) { const a = q.w * m.time + k * Math.PI / q.arms, c = Math.cos(a) * q.len, s = Math.sin(a) * q.len; if (wall(t, q.x - c, q.y - s, q.x + c, q.y + s, R + 5, -(t.y - q.y) * q.w, (t.x - q.x) * q.w, .6)) ev = 'mill'; }
    sp = Math.hypot(t.vx, t.vy); if (sp > 700) { t.vx *= 700 / sp; t.vy *= 700 / sp; }
    for (const w of h.water) if (inBox(t, w)) { t.wet = { x: t.x, y: t.y, at: m.time }; t.x = t.px; t.y = t.py; t.vx = t.vy = 0; t.n++; t.moving = false; t.wait = .7; t.tag = 'Splash, +1'; t.tagAt = m.time; m.last = t; return 'water'; }
    const [cx, cy] = h.way.at(-1), d = Math.hypot(t.x - cx, t.y - cy);
    if (d < CUP + 1 && sp < 330 || d < CUP - 6 && sp < 420) { t.done = true; t.sink = m.time; t.fx = t.x; t.fy = t.y; t.x = cx; t.y = cy; t.vx = t.vy = 0; t.moving = false; t.at = m.t; t.tag = t.n === 1 ? 'Hole in one!' : ''; t.tagAt = m.time; m.last = t; return t.n === 1 ? 'ace' : 'in'; }
    if (sp < 7 && !push) { t.moving = false; t.vx = t.vy = 0; t.wait = rnd(.3, .7); }
    return ev;
  }
  const total = t => t.pts + (t.closed ? 0 : t.n), order = m => m.teams.slice().sort((a, b) => a.pts - b.pts || a.took - b.took || (b.done - a.done) || a.n - b.n || a.luck - b.luck);
  function step(m, dt) {
    m.clock += dt; if (m.phase !== 'play') return null;
    m.time += dt; let ev = null; const up = e => { if (e && !['ace', 'water', 'in'].includes(ev)) ev = e; };
    if (!m.shown) { m.t += dt;
      for (const t of m.teams) { if (t.done) continue; if (t.moving) up(move(m, t, dt)); else if (t.n >= MAX) { t.done = true; t.n = MAX + 1; t.at = m.t; t.tag = 'Too many shots'; t.tagAt = m.time; t.out = true; } else if ((t.wait -= dt) <= 0) { shoot(m, t); up('shot'); } }
      const l = m.teams.filter(t => !t.done && (t.n || t.moving)); // balls push each other away
      for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) { const a = l[i], b = l[j], dx = b.x - a.x, dy = b.y - a.y; if (Math.abs(dx) > R * 2 || Math.abs(dy) > R * 2) continue; const d = Math.hypot(dx, dy) || 1; if (d >= R * 2) continue; const nx = dx / d, ny = dy / d, v = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny, o = (R * 2 - d) / 2; a.x -= nx * o; a.y -= ny * o; b.x += nx * o; b.y += ny * o; if (v < 0) { const s = .92 * v; a.vx += s * nx; a.vy += s * ny; b.vx -= s * nx; b.vy -= s * ny; for (const q of [a, b]) if (Math.hypot(q.vx, q.vy) > 14) q.moving = true; up('ball'); } }
      for (const t of m.teams) if (!t.done && m.t > LIMIT) { t.done = true; t.n = MAX + 1; t.at = LIMIT; t.tag = 'Out of time'; t.tagAt = m.time; t.out = true; }
      if (m.teams.every(t => t.done)) { m.shown = dt; for (const t of m.teams) { t.cards.push(t.n); t.pts += t.n; t.took += t.at; } return 'hole'; }
      return ev;
    }
    if ((m.shown += dt) < SHOWN) return null;
    if (++m.at < 3) { for (const t of m.teams) t.out = false; tee(m); return 'tee'; }
    m.at = 2; order(m).forEach((t, i) => { t.place = i < m.keep ? 0 : i + 1; t.outAt = -t.pts * 1000 - t.took; }); m.phase = 'end'; m.clock = 0; return 'end';
  }
  function finish(m) { if (m.phase === 'intro') m.phase = 'play'; while (m.phase !== 'end') step(m, 1 / 120); }
  return { R, CUP, HOLES, hole, newMatch, step, finish, order };
})();
if (typeof module !== 'undefined') module.exports = Golf;
