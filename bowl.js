// Bowling rules and pins. No drawing here. Eight lanes, five frames. The lane is 100 wide, y goes from 0 (the player) to LEN (the pins).
const Bowl = (() => {
  const rnd = (a, b) => a + Math.random() * (b - a), gauss = () => { let u = 0; for (let i = 0; i < 6; i++) u += Math.random(); return (u - 3) * 1.414; };
  const LEN = 300, FRAMES = 5, SP = 21, PR = 5.6, BR = 10, FAST = 235, SHOW = .75, REST = .8;
  const SPOTS = []; for (let r = 0; r < 4; r++) for (let i = 0; i <= r; i++) SPOTS.push([(i - r / 2) * SP, LEN - 8 + r * SP * .866]);
  const rack = () => SPOTS.map(([x, y]) => ({ x, y, vx: 0, vy: 0, down: false, a: 0 }));
  function newMatch(ids, keep, { rank } = {}) { // rank: a small number is better, for equal scores
    const m = { keep, phase: 'intro', clock: 0, time: 0, frame: 0, sudden: 0, last: null, teams: ids.map((id, i) => ({ id, seat: i, place: 0, pts: 0, strikes: 0, rolls: [], frames: Array.from({ length: FRAMES }, () => []), sd: [], hand: rnd(.86, 1.14), luck: rank ? 1 - rank(id) / 212 : Math.random(), pins: rack(), ball: null, wait: 0, word: '', busy: false })) };
    start(m, m.teams); return m;
  }
  function start(m, l) { for (const t of l) { t.busy = true; t.pins = rack(); t.word = ''; roll(t, rnd(.1, .7)); } }
  function roll(t, wait) { // aim at the pocket, or at the pins that are left
    const up = t.pins.filter(p => !p.down), full = up.length === 10, side = full ? (t.side ||= Math.random() < .5 ? -1 : 1) : 0;
    const x1 = full ? side * 7.5 : up.sort((a, b) => a.y - b.y)[0].x + (up.length > 1 ? (up.reduce((s, p) => s + p.x, 0) / up.length - up[0].x) * .45 : 0), miss = gauss() * (full ? 13 : 14) * t.hand;
    const from = full ? side * rnd(14, 26) : -Math.sign(x1 || 1) * rnd(0, 16), aim = x1 + miss; t.before = up.length; t.ball = { x: from, y: -14, x0: from, x1: aim, hook: -side * rnd(2, 7), v: FAST * rnd(.93, 1.07), hit: false, gutter: false }; t.wait = wait; t.t = 0; t.quiet = 0; t.said = false;
  }
  function physics(t, h) { // one small step of the ball and the pins
    const b = t.ball; let hit = false;
    if (!b.hit && !b.gutter) { b.y += b.v * h; const u = Math.min(1, (b.y + 14) / (LEN - 8)); b.x = b.x0 + (b.x1 - b.x0) * u + b.hook * 4 * u * (1 - u); if (Math.abs(b.x) > 50) { b.gutter = true; b.x = Math.sign(b.x) * 57; hit = 'gutter'; } b.vx = (b.x1 - b.x0) / (LEN + 6) * b.v - b.hook * 4 / (LEN + 6) * b.v; b.vy = b.v; }
    else if (b.gutter) b.y += b.v * h; else { b.x += b.vx * h; b.y += b.vy * h; b.vx *= 1 - .1 * h; b.vy *= 1 - .25 * h; if (Math.abs(b.x) > 53) { b.x = Math.sign(b.x) * 53; b.vx = 0; } }
    const l = t.pins;
    if (!b.gutter) for (const p of l) { if (p.gone) continue; const dx = p.x - b.x, dy = p.y - b.y, d = Math.hypot(dx, dy); if (d < BR + PR && d > 0) { const nx = dx / d, ny = dy / d, rel = (p.vx - b.vx) * nx + (p.vy - b.vy) * ny; b.hit = true; p.x = b.x + nx * (BR + PR); p.y = b.y + ny * (BR + PR); if (rel < 0) { const j = -1.72 * rel / (1 + 1 / 5.5); p.vx += j * nx; p.vy += j * ny; b.vx -= j / 5.5 * nx; b.vy -= j / 5.5 * ny; p.down = true; p.spin = rnd(-9, 9); hit = hit || 'pins'; } } }
    for (let i = 0; i < l.length; i++) { const p = l[i]; if (p.gone) continue; if (p.down) { p.x += p.vx * h; p.y += p.vy * h; const k = 1 - 3 * h; p.vx *= k; p.vy *= k; p.a += (p.spin || 0) * h; if (Math.abs(p.x) > 62 && Math.abs(p.x) < 200) { p.x = Math.sign(p.x) * 62; p.vx *= -.45; } if (p.y > LEN + 74) p.gone = true; }
      for (let j = i + 1; j < l.length; j++) { const q = l[j]; if (q.gone || !p.down && !q.down) continue; const R = p.down && q.down ? PR * 1.7 : PR * 2, dx = q.x - p.x, dy = q.y - p.y; if (Math.abs(dx) > R || Math.abs(dy) > R) continue; const d = Math.hypot(dx, dy) || 1; if (d >= R) continue; const nx = dx / d, ny = dy / d, rel = (q.vx - p.vx) * nx + (q.vy - p.vy) * ny; if (rel < -9) { const s = -.6 * rel; p.vx -= s * nx; p.vy -= s * ny; q.vx += s * nx; q.vy += s * ny; for (const z of [p, q]) if (!z.down) { z.down = true; z.spin = rnd(-9, 9); } } } }
    return hit;
  }
  // points so far, with the extra balls for strikes and spares
  function score(t) { let s = 0, k = 0; const r = t.frames.flat(); for (let f = 0; f < FRAMES; f++) { const q = t.frames[f]; if (!q.length) break; if (f === FRAMES - 1) { s += q.reduce((a, b) => a + b, 0); break; } const add = q[0] === 10 ? 3 : q[0] + (q[1] ?? 0) === 10 ? 3 : 2; for (let i = 0; i < add; i++) s += r[k + i] || 0; k += q.length; } return s; }
  function rolled(m, t) { // the pins are quiet: write the ball and decide what is next
    const left = t.pins.filter(p => !p.down).length, n = t.before - left; let more = false, fresh = false; t.hits = n;
    if (m.sudden) { t.sd.push(n); t.word = n === 10 ? 'Strike!' : String(n); t.busy = false; return n === 10 ? 'strike' : 'score'; }
    const f = t.frames[m.frame], first = f.length === 0 || t.before === 10; f.push(n); const strike = first && n === 10, spare = !first && left === 0; t.word = strike ? 'Strike!' : spare ? 'Spare!' : t.ball.gutter ? 'Gutter' : String(n); if (strike) t.strikes++;
    if (m.frame < FRAMES - 1) more = f.length === 1 && !strike; else { more = f.length === 1 || f.length === 2 && f[0] + f[1] >= 10; fresh = left === 0; }
    t.pts = score(t); m.last = t; t.next = more ? (fresh ? 'rack' : 'same') : null; if (!more) t.busy = false; return strike ? 'strike' : spare ? 'spare' : 'score';
  }
  const cmp = (a, b) => { if (b.pts !== a.pts) return b.pts - a.pts; for (let i = 0; i < Math.max(a.sd.length, b.sd.length); i++) { const d = (b.sd[i] || 0) - (a.sd[i] || 0); if (d) return d; } return 0; };
  const order = m => m.teams.slice().sort((a, b) => cmp(a, b) || b.strikes - a.strikes || b.luck - a.luck);
  function step(m, dt) {
    m.clock += dt; if (m.phase !== 'play') return null;
    m.time += dt; let ev = null; const n = Math.max(1, Math.ceil(dt * 240)), h = dt / n;
    for (const t of m.teams) {
      if (!t.ball) continue; if (t.wait > 0) { t.wait -= dt; if (t.wait <= 0) ev ||= 'roll'; continue; }
      if (!t.said) { let e = null; for (let i = 0; i < n; i++) e = physics(t, h) || e; if (e && ev !== 'strike') ev = e; const b = t.ball; if (b.y > LEN + 40) { t.quiet += dt; if (t.quiet > .55 || b.gutter) { t.said = true; t.t = 0; ev = rolled(m, t); } } }
      else if ((t.t += dt) > SHOW && t.next) { if (t.next === 'rack') t.pins = rack(); else t.pins = t.pins.filter(p => !p.down); t.next = null; t.word = ''; roll(t, rnd(.05, .4)); }
    }
    if (m.teams.some(t => t.busy || t.next)) return ev;
    if ((m.rest = (m.rest || 0) + dt) < REST) return ev; m.rest = 0;
    if (!m.sudden && ++m.frame < FRAMES) { start(m, m.teams); return 'frame'; }
    const o = order(m), k = m.keep;
    if (cmp(o[k - 1], o[k]) === 0 && m.sudden < 8) { m.sudden++; m.tied = m.teams.filter(t => cmp(t, o[k]) === 0); for (const t of m.teams) { t.ball = null; t.word = ''; } start(m, m.tied); return 'sudden'; }
    o.forEach((t, i) => { t.place = i < k ? 0 : i + 1; t.outAt = t.pts * 10 + t.strikes + t.luck; }); m.phase = 'end'; m.clock = 0; return ev;
  }
  function finish(m) { if (m.phase === 'intro') m.phase = 'play'; while (m.phase !== 'end') step(m, 1 / 60); }
  return { LEN, FRAMES, PR, BR, newMatch, step, finish, order };
})();
if (typeof module !== 'undefined') module.exports = Bowl;
