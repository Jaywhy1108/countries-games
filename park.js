// Shared by tag and paintball: a random map of walls and bushes on a grid, path finding and line of sight.
const Park = (() => {
  const C = 24.6, rnd = (a, b) => a + Math.random() * (b - a);
  function build(cols, rows, { walls = 26, bushes = 7, base = null } = {}) {
    const g = { cols, rows, w: cols * C, h: rows * C, wall: new Uint8Array(cols * rows), bush: new Uint8Array(cols * rows), blocks: [], greens: [] };
    const at = (x, y) => y * cols + x, busy = new Uint8Array(cols * rows);
    const put = (cells, keepOff) => { if (cells.some(([x, y]) => x < keepOff || y < keepOff || x >= cols - keepOff || y >= rows - keepOff)) return false;
      for (const [x, y] of cells) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if (busy[at(x + i, y + j)]) return false; return true; };
    if (base) { g.base = base; for (let x = base.x; x < base.x + base.w; x++) for (let y = base.y; y < base.y + base.h; y++) { g.wall[at(x, y)] = 1; busy[at(x, y)] = 1; } }
    // blocks never touch each other or the fence, so every place can be reached and there are no dead ends
    const SHAPES = [[[0, 0], [1, 0], [2, 0]], [[0, 0], [0, 1], [0, 2]], [[0, 0], [1, 0], [0, 1]], [[0, 0], [1, 0], [1, 1]], [[0, 0], [1, 0], [0, 1], [1, 1]], [[0, 0], [1, 0]], [[0, 0], [0, 1]], [[0, 0], [0, 1], [0, 2], [1, 2]], [[0, 0], [1, 0], [2, 0], [2, 1]]];
    for (let k = 0, t = 0; k < cols * rows / walls && t < 900; t++) { const x = Math.floor(Math.random() * cols), y = Math.floor(Math.random() * rows), s = SHAPES[Math.floor(Math.random() * SHAPES.length)].map(([a, b]) => [x + a, y + b]);
      if (!put(s, 1)) continue; s.forEach(([a, b]) => { g.wall[at(a, b)] = 1; busy[at(a, b)] = 1; }); g.blocks.push(s); k++; }
    for (let k = 0, t = 0; k < bushes && t < 600; t++) { const x = 1 + Math.floor(Math.random() * (cols - 3)), y = 1 + Math.floor(Math.random() * (rows - 3)), s = [[x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]]; if (s.some(([a, b]) => g.wall[at(a, b)] || g.bush[at(a, b)])) continue; s.forEach(([a, b]) => { g.bush[at(a, b)] = 1; }); g.greens.push([(x + 1) * C, (y + 1) * C]); k++; }
    g.free = []; for (let i = 0; i < cols * rows; i++) if (!g.wall[i]) g.free.push(i);
    g.near = Array.from({ length: cols * rows }, (_, i) => { if (g.wall[i]) return []; const x = i % cols, y = Math.floor(i / cols), o = [], ok = (a, b) => a >= 0 && b >= 0 && a < cols && b < rows && !g.wall[at(a, b)];
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (ok(x + a, y + b)) o.push(at(x + a, y + b));
      for (const [a, b] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) if (ok(x + a, y + b) && ok(x + a, y) && ok(x, y + b)) o.push(at(x + a, y + b)); return o; });
    g.q = new Int32Array(cols * rows); return g;
  }
  const cellOf = (g, x, y) => Math.max(0, Math.min(g.rows - 1, Math.floor(y / C))) * g.cols + Math.max(0, Math.min(g.cols - 1, Math.floor(x / C)));
  const mid = (g, i) => [(i % g.cols + .5) * C, (Math.floor(i / g.cols) + .5) * C];
  function field(g, from, out) { // steps from the closest of these cells
    out.fill(999); let a = 0, b = 0; const q = g.q; for (const i of from) if (out[i]) { out[i] = 0; q[b++] = i; }
    while (a < b) { const i = q[a++], d = out[i] + 1; for (const j of g.near[i]) if (out[j] > d) { out[j] = d; q[b++] = j; } } return out;
  }
  function sees(g, x0, y0, x1, y1, fat = 0) { const d = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(d / 8), px = -(y1 - y0) / (d || 1) * fat, py = (x1 - x0) / (d || 1) * fat;
    for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n; if (g.wall[cellOf(g, x, y)] || fat && (g.wall[cellOf(g, x + px, y + py)] || g.wall[cellOf(g, x - px, y - py)])) return false; } return true; }
  function keepOut(g, p, r) { // push a disc out of walls and the fence
    p.x = Math.max(r, Math.min(g.w - r, p.x)); p.y = Math.max(r, Math.min(g.h - r, p.y)); const cx = Math.floor(p.x / C), cy = Math.floor(p.y / C);
    for (let x = cx - 1; x <= cx + 1; x++) for (let y = cy - 1; y <= cy + 1; y++) { if (x < 0 || y < 0 || x >= g.cols || y >= g.rows || !g.wall[y * g.cols + x]) continue;
      const qx = Math.max(x * C, Math.min((x + 1) * C, p.x)), qy = Math.max(y * C, Math.min((y + 1) * C, p.y)), dx = p.x - qx, dy = p.y - qy, d = Math.hypot(dx, dy); if (d < r && d > 0) { p.x = qx + dx / d * r; p.y = qy + dy / d * r; } }
  }
  function start(g, p, r) { // move a starting place to the closest open square
    if (g.wall[cellOf(g, p.x, p.y)]) { let top = 1e9, to; for (const i of g.free) { const q = mid(g, i), d = Math.hypot(q[0] - p.x, q[1] - p.y); if (d < top) { top = d; to = q; } } [p.x, p.y] = to; }
    for (let k = 0; k < 4; k++) keepOut(g, p, r);
  }
  function towards(g, p, F) { // next point on the way down a distance field, cutting corners when the way is clear
    let i = cellOf(g, p.x, p.y), best = mid(g, i); for (let k = 0; k < 5; k++) { let n = i; for (const j of g.near[i]) if (F[j] < F[n]) n = j; if (n === i) break; i = n; const q = mid(g, i); if (k && !sees(g, p.x, p.y, q[0], q[1], 9)) break; best = q; } return best;
  }
  return { C, rnd, build, cellOf, mid, field, sees, keepOut, start, towards };
})();
if (typeof module !== 'undefined') module.exports = Park;
