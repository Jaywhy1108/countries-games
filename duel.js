// One against one games: penalties, badminton, ping pong, beach volleyball, tug of war and boxing. No drawing here.
// A group of 8 plays 4 duels side by side. The last 8 play a knockout, one duel at a time.
const Duel = (() => {
  const rnd = (a, b) => a + Math.random() * (b - a), chance = p => Math.random() < p;
  const pick = o => { let r = Math.random() * Object.values(o).reduce((a, b) => a + b, 0); for (const k in o) if ((r -= o[k]) <= 0) return k; return Object.keys(o)[0]; };
  function won(d, i) { d.done = true; d.win = i; return 'win'; }

  // From the quarter-finals on: who needs just one more point. mp 0 or 1: match point for that team, 2: deuce, so somebody needs a lead of two
  const TOP = { bad: [5, 7], pong: [5, 11], vol: [5, 11] }, top = d => TOP[d.sport][d.final ? 1 : 0];
  const wins = (s, d) => Math.max(...s) >= top(d) && Math.abs(s[0] - s[1]) >= 2;
  function stake(d) { // before every serve
    if (!d.big) return null; const [a, b] = d.s, was = d.mp; d.mp = wins([a + 1, b], d) ? 0 : wins([a, b + 1], d) ? 1 : a === b && a >= top(d) - 1 ? 2 : null;
    d.ann = d.mp != null && d.mp !== was; if (!d.ann) return null; d.hold += 1.1; return d.mp === 2 ? 'deuce' : 'mp'; // a short stop with a big sign, only when it is new
  }

  // ----- badminton and ping pong share the rally. x: -1 to 1 across, y: 0 at the net to 1 at the back line
  const RULES = {
    bad: { move: 2.05, reach: .27, deep: 1.7, home: .55,
      shots: { clear: { y: [.76, .96], dur: .92, bad: .06 }, drop: { y: [.12, .28], dur: .72, bad: .1 }, drive: { y: [.45, .8], dur: .58, bad: .08 }, smash: { y: [.5, .92], dur: .37, bad: .13 } },
      next: d => d.kind === 'clear' ? { smash: 4, clear: 3, drop: 2, drive: 1 } : d.kind === 'drop' ? { clear: 4, drop: 3, drive: 1 } : { clear: 4, drive: 3, drop: 2, smash: .5 },
      over: (s, d) => d.big ? wins(s, d) : Math.max(...s) >= 7 },
    pong: { move: 2.2, reach: .29, deep: 0, home: 1.15,
      shots: { drive: { y: [.35, .88], dur: .68, bad: .08 }, spin: { y: [.5, .85], dur: .8, bad: .06 }, smash: { y: [.5, .9], dur: .34, bad: .17 } },
      next: d => ({ drive: 6, spin: 3, smash: d.kind === 'spin' ? 3 : 1 }),
      over: (s, d) => d.big ? wins(s, d) : Math.max(...s) >= 5 },
  };
  function serve(d, i) {
    d.p = [0, 1].map(() => ({ x: 0, y: RULES[d.sport].home })); d.legs = [1, 1]; d.rally = 0; d.hold = .42; d.msg = ''; d.kind = ''; d.from = i; d.t = 0; d.x1 = 0; d.y1 = RULES[d.sport].home; shot(d, i, d.sport === 'bad' ? 'clear' : 'drive');
  }
  function shot(d, i, kind) {
    const R = RULES[d.sport], S = R.shots[kind || pick(R.next(d))]; d.kind = Object.keys(R.shots).find(k => R.shots[k] === S);
    d.from = i; d.x0 = d.p[i].x; d.y0 = d.p[i].y; d.t = 0; d.tap = false;
    d.x1 = rnd(-.88, .88); d.y1 = rnd(...S.y); d.dur = Math.max(S.dur * .6, S.dur * (1 - d.rally * .015));
    d.fault = chance(S.bad + .015 + d.rally * .008) ? (chance(.4) ? 'Net!' : 'Out!') : '';
    if (d.fault === 'Out!') { if (chance(.5)) d.x1 = Math.sign(d.x1 || 1) * 1.2; else d.y1 = 1.17; }
    // where the other player has to be
    if (d.sport === 'pong') { const k = (R.home + d.y0) / (d.y1 + d.y0); d.gx = Math.max(-1.25, Math.min(1.25, d.x0 + (d.x1 - d.x0) * k)); d.gy = R.home; } else { d.gx = d.x1; d.gy = d.y1; }
  }
  const rally = {
    init(d) { d.home = RULES[d.sport].home; serve(d, chance(.5) ? 0 : 1); d.hold = rnd(.2, .7); },
    step(d, dt) {
      dt *= d.sport === 'bad' ? 1.3 : 1.15; // overall tempo
      if (d.over > 0) { d.over -= dt; if (d.over > 0) return null; if (RULES[d.sport].over(d.s, d)) return won(d, d.s[0] > d.s[1] ? 0 : 1); serve(d, d.lastWin); return stake(d); }
      if (d.hold > 0) { d.hold -= dt; return d.hold <= 0 ? 'tap' : null; }
      const R = RULES[d.sport], o = 1 - d.from, me = d.p[d.from], you = d.p[o]; d.t += dt / d.dur;
      const go = (p, x, y, v) => { const dx = x - p.x, dy = (y - p.y) * (R.deep || 1), q = Math.hypot(dx, dy); if (q < .001) return; const s = Math.min(1, v * dt / q); p.x += dx * s; p.y += (y - p.y) * s; };
      go(me, 0, R.home, R.move * .6);
      if (d.t * d.dur > .13 && d.fault !== 'Out!') go(you, d.gx, d.gy, R.move * (.62 + .38 * d.legs[o]));
      let ev = null;
      if (d.sport === 'pong' && !d.tap && d.t > (d.y0 + d.y1) / (d.y0 + R.home) && d.fault !== 'Out!') { d.tap = true; ev = 'bounce'; }
      const give = (i, msg) => { d.s[i]++; d.lastWin = i; d.msg = msg; d.msgFor = i; d.over = d.big ? 1 : .85; return 'point'; };
      if (d.fault === 'Net!' && d.t > d.y0 / (d.y0 + d.y1)) { d.t = d.y0 / (d.y0 + d.y1); return give(o, 'Net!'); }
      if (d.t < 1) return ev;
      if (d.fault) return give(o, d.fault);
      if (Math.hypot(you.x - d.gx, (you.y - d.gy) * (R.deep || 1)) > R.reach) return give(d.from, d.kind === 'smash' ? 'Smash!' : 'Winner!');
      d.rally++; d.legs[o] = Math.max(0, d.legs[o] - .05); shot(d, o); return d.kind === 'smash' ? 'smash' : 'tap';
    },
  };

  // ----- penalties: 5 kicks each, then sudden death
  function kick(d) {
    const sd = d.n >= 10, side = [-1, 0, 1][Math.floor(Math.random() * 3)], wide = chance(sd ? .15 : .1);
    const dive = chance(.42) ? side : [-1, 0, 1].filter(v => v !== side)[Math.floor(Math.random() * 2)];
    d.side = d.n % 2 ^ d.first; d.kt = 0; d.said = false; d.dive = dive; d.high = rnd(.1, .9);
    d.res = wide ? (chance(.45) ? 'Post!' : 'Over!') : side === dive && chance(.66) ? 'Saved!' : 'Goal!';
    d.aim = d.res === 'Post!' ? (chance(.5) ? -1.2 : 1.2) : side * .8 + rnd(-.14, .14); if (d.res === 'Over!') d.high = 1.6;
  }
  const pen = {
    init(d) { d.marks = [[], []]; d.n = 0; d.first = chance(.5) ? 1 : 0; kick(d); d.kt = -rnd(.1, .7); },
    step(d, dt) {
      const b = d.kt; d.kt += dt;
      if (b < .75 && d.kt >= .75) return 'tap';
      if (d.kt >= 1.15 && !d.said) { d.said = true; const ok = d.res === 'Goal!'; d.marks[d.side].push(ok); if (ok) d.s[d.side]++; return ok ? 'point' : 'miss'; }
      if (d.kt < 2.1) return null;
      d.n++; const [a, c] = d.s, l = d.marks.map(m => Math.max(0, 5 - m.length));
      if (d.n < 10 ? a > c + l[1] || c > a + l[0] : d.n % 2 === 0 && a !== c) return won(d, a > c ? 0 : 1);
      kick(d); return null;
    },
  };
  // ----- beach volleyball, seen from the side. x: -1 to 1 with the net at 0, z: height. Team 0 plays left, team 1 right
  const SIDE = [-1, 1];
  function toss(d, kind, side, x, z, dur, by) { // the ball flies to the next point. side: whose half it lands in, by: who touches it there
    d.b = { kind, side, x0: d.bx, z0: d.bz, x1: x, z1: z, dur, t: 0, by, top: { serve: .75, pass: .75, set: .62, spike: 0, tip: .3, free: .8, block: .12, cover: .5 }[kind] };
    d.men.forEach((q, i) => q.forEach((p, k) => { const s = SIDE[i]; if (i === side) p.tx = by === k ? x : kind === 'serve' || kind === 'spike' || kind === 'tip' || kind === 'free' ? p.tx : kind === 'pass' ? s * .55 : p.tx; else p.tx = s * (kind === 'set' || kind === 'pass' ? (k === d.blocker[i] ? .17 : .62) : k ? .72 : .38); })); }
  function vserve(d, i) { d.men = [0, 1].map(s => [0, 1].map(k => ({ x: SIDE[s] * (k ? .72 : .38), tx: SIDE[s] * (k ? .72 : .38), j: 0, dive: 0 }))); d.blocker = [0, 0]; d.from = i; d.touch = 0; d.rally = 0; d.msg = ''; d.men[i][1].x = SIDE[i] * .97; d.men[i][1].tx = SIDE[i] * .6; d.bx = SIDE[i] * .97; d.bz = .42; d.fault = chance(.08) ? (chance(.4) ? 'Net!' : 'Out!') : ''; const o = 1 - i, x = d.fault === 'Net!' ? 0 : d.fault ? SIDE[o] * 1.1 : SIDE[o] * rnd(.28, .95); toss(d, 'serve', o, x, d.fault === 'Net!' ? .4 : .16, d.fault === 'Net!' ? .5 : .95, near(d, o, x)); d.hold = .5; }
  const near = (d, i, x) => Math.abs(d.men[i][0].x - x) < Math.abs(d.men[i][1].x - x) ? 0 : 1;
  const vol = {
    init(d) { d.last2 = chance(.5) ? 0 : 1; vserve(d, d.last2); d.hold = rnd(.2, .8); },
    step(d, dt) {
      dt *= 1.2; for (const q of d.men) for (const p of q) { p.x += (p.tx - p.x) * Math.min(1, dt * 6.5); p.j = Math.max(0, p.j - dt); } d.men.forEach((q, i) => { for (const p of q) p.x = SIDE[i] * Math.max(.16, SIDE[i] * p.x); const [a, c] = q, gap = c.x - a.x; if (Math.abs(gap) < .2) { const o = (.2 - Math.abs(gap)) / 2 * (Math.sign(gap) || 1); a.x -= o * .3; c.x += o * .3; } });
      if (d.over > 0) { d.over -= dt; if (d.over > 0) return null; if (d.big ? wins(d.s, d) : Math.max(...d.s) >= 7) return won(d, d.s[0] > d.s[1] ? 0 : 1); vserve(d, d.lastWin); return stake(d); }
      if (d.hold > 0) { d.hold -= dt; return d.hold <= 0 ? 'tap' : null; }
      const b = d.b; b.t += dt / b.dur; const u = Math.min(1, b.t); d.bx = b.x0 + (b.x1 - b.x0) * u; d.bz = b.z0 + (b.z1 - b.z0) * u + Math.sin(u * Math.PI) * b.top;
      if (b.kind === 'set' && b.t > .55 && !d.up) { d.up = true; d.men[b.side][b.by].j = .5; if (chance(.8)) d.men[1 - b.side][d.blocker[1 - b.side]].j = .62; }
      if (b.t < 1) return null;
      const i = b.side, o = 1 - i, give = (w, msg) => { d.s[w]++; d.lastWin = w; d.msg = msg; d.msgFor = w; d.over = d.big ? 1.05 : .85; d.bz = Math.min(d.bz, .05); return 'point'; }, me = d.men[i][b.by], s = SIDE[i];
      if (d.fault) return give(i, d.fault);
      if (b.kind === 'serve' || b.kind === 'spike' || b.kind === 'tip' || b.kind === 'free') { // defend it
        const p = b.kind === 'serve' ? .93 : b.kind === 'free' ? .97 : b.kind === 'tip' ? .66 : .57; if (!chance(p - d.rally * .02)) { me.dive = 1; return give(o, { serve: 'Ace!', spike: 'Spike!', tip: 'Tip!', free: 'Winner!' }[b.kind]); }
        if (b.kind === 'spike') me.dive = 1; d.rally++; d.mate = 1 - b.by; toss(d, 'pass', i, s * rnd(.2, .32), .34, .8, d.mate); return 'tap'; }
      if (b.kind === 'block') { if (!chance(.35)) return give(o, 'Block!'); d.mate = 1 - b.by; toss(d, 'pass', i, s * rnd(.2, .35), .34, .7, d.mate); return 'tap'; }
      if (b.kind === 'pass') { d.up = false; for (const p of d.men[i]) p.dive = 0; toss(d, 'set', i, s * rnd(.2, .34), .86, .82, 1 - b.by); return 'tap'; }
      // the attack
      const r = Math.random(), wall = d.men[o][d.blocker[o]].j > 0; d.up = false;
      if (r < .06) { d.fault = 'Net!'; toss(d, 'tip', o, s * .02, .4, .22, 0); return 'smash'; }
      if (r < .13) { d.fault = 'Out!'; toss(d, 'spike', o, SIDE[o] * 1.12, .04, .42, 0); return 'smash'; }
      if (wall && r < .29) { const x = s * rnd(.18, .4); toss(d, 'block', i, x, .05, .3, near(d, i, x)); return 'smash'; }
      const tip = r > .85, x = SIDE[o] * (tip ? rnd(.18, .4) : rnd(.3, .97)); toss(d, tip ? 'tip' : 'spike', o, x, tip ? .06 : .1, tip ? .6 : .34, near(d, o, x)); return tip ? 'tap' : 'smash';
    },
  };
  // ----- tug of war: best of 3 pulls. x: where the rope is, -1 is won by team 0, 1 by team 1
  function pull(d) { d.x = 0; d.vx = 0; d.pt = 0; d.hold = .8; d.msg = ''; d.slip = [0, 0]; d.heave = [0, 0]; d.push = [rnd(-.05, .05), rnd(-.05, .05)]; d.beat = [rnd(.5, 1.1), rnd(.5, 1.1)]; }
  const tug = {
    init(d) { d.tie = 0; d.str = [rnd(-.045, .045), rnd(-.045, .045)]; pull(d); d.hold = rnd(.5, 1); },
    step(d, dt) {
      if (d.over > 0) { d.over -= dt; if (d.over > 0) return null; if (Math.max(...d.s) >= 2) return won(d, d.s[0] > d.s[1] ? 0 : 1); pull(d); return null; }
      if (d.hold > 0) { d.hold -= dt; return d.hold <= 0 ? 'go' : null; }
      d.pt += dt; d.tie += dt; let ev = null; const F = [0, 0];
      for (const i of [0, 1]) { d.slip[i] = Math.max(0, d.slip[i] - dt); d.heave[i] = Math.max(0, d.heave[i] - dt);
        if ((d.beat[i] -= dt) <= 0) { d.beat[i] = rnd(.7, 1.35); if (chance(.085)) { d.slip[i] = rnd(.6, 1); ev = 'slip'; d.slipper = i; } else { d.heave[i] = .45; d.push[i] = rnd(-.16, .2); ev ||= 'tap'; } }
        F[i] = 1 + d.str[i] + (d.heave[i] > 0 ? .22 + d.push[i] : 0) - (d.slip[i] > 0 ? .62 : 0); }
      const tired = 1 + d.pt * .16; d.vx += ((F[1] - F[0]) * 3.6 * tired - d.vx * 1.9) * dt; d.x += d.vx * dt;
      if (Math.abs(d.x) >= 1) { const w = d.x < 0 ? 0 : 1; d.x = Math.sign(d.x); d.s[w]++; d.lastWin = w; d.msg = d.s[w] === 2 ? 'Winner!' : 'Pull won!'; d.msgFor = w; d.over = d.big ? 1.2 : 1; return 'point'; }
      return ev;
    },
  };
  // ----- boxing: 3 short rounds. Points for every punch that lands, 3 more for a knockdown, and sometimes a knockout
  const PUNCH = { jab: [1, .52, .3], hook: [2, .4, .42], upper: [3, .3, .5] };
  function bell(d) { d.round = (d.round || 0) + 1; d.rt = 0; d.men = [{ x: -.55, y: .1 }, { x: .55, y: -.1 }].map(p => ({ ...p, hit: 0, arm: 0, side: 1, kind: '', dodge: 0, down: 0 })); d.turn = rnd(.35, .7); d.hold = d.round === 1 ? rnd(.3, .7) : .7; d.msg = ''; d.a = rnd(0, 6.28); }
  const box = {
    init(d) { d.len = d.final ? 8 : d.big ? 6.2 : 7; d.life = [1, 1]; d.downs = [0, 0]; d.round = 0; bell(d); },
    step(d, dt) {
      if (d.over > 0) { d.over -= dt; if (d.over > 0) return null; if (d.ko != null) return won(d, d.ko); if (d.round >= 3 && d.s[0] !== d.s[1]) return won(d, d.s[0] > d.s[1] ? 0 : 1); bell(d); return 'bell'; }
      if (d.hold > 0) { d.hold -= dt; return d.hold <= 0 ? 'bell' : null; }
      for (const p of d.men) { p.arm = Math.max(0, p.arm - dt); p.hit = Math.max(0, p.hit - dt); p.dodge = Math.max(0, p.dodge - dt); }
      if (d.count > 0) { const i = d.fallen, p = d.men[i]; d.count += dt * 5; p.down = 1; if (d.count >= d.getUp) { d.count = 0; if (d.out) { d.ko = 1 - i; d.msg = 'Knockout!'; d.msgFor = 1 - i; d.over = 1.3; return 'ko'; } p.down = 0; d.turn = .6; d.men[1 - i].x *= .6; return 'up'; } return null; }
      d.rt += dt; d.a += dt * .55; const c = Math.cos(d.a), s = Math.sin(d.a), gap = .24 + .05 * Math.sin(d.rt * 5); d.men.forEach((p, i) => { const k = i ? 1 : -1, lean = p.hit > 0 ? 1.5 : p.arm > .12 ? .74 : p.dodge > 0 ? 1.35 : 1; const tx = .22 * Math.cos(d.a * .6) + k * c * gap * lean, ty = .2 * Math.sin(d.a * .8) + k * s * gap * lean; p.x += (tx - p.x) * Math.min(1, dt * 7); p.y += (ty - p.y) * Math.min(1, dt * 7); });
      if (d.rt >= d.len && !(d.round >= 3 && d.s[0] === d.s[1])) { d.msg = d.round < 3 ? 'End of round ' + d.round : 'Time!'; d.msgFor = null; d.over = d.round < 3 ? .9 : 1.1; return 'bell'; }
      if ((d.turn -= dt) > 0) return null;
      const i = chance(.5) ? 0 : 1, o = 1 - i, kind = pick({ jab: 5, hook: 3, upper: 1.4 }), [pts, acc, wait] = PUNCH[kind], me = d.men[i], you = d.men[o]; me.arm = .24; me.kind = kind; me.side *= -1; d.turn = wait * rnd(.75, 1.3); d.say = null;
      if (!chance(acc * (.75 + .25 * d.life[i]))) { you.dodge = .22; return 'miss'; }
      d.s[i] += pts; d.life[o] = Math.max(.1, d.life[o] - pts * .035); you.hit = .2; d.pow = { x: you.x, y: you.y, at: d.rt, big: pts > 1, i };
      if (pts > 1 && chance(.05 + (1 - d.life[o]) * .13)) { d.s[i] += 3; d.downs[o]++; d.fallen = o; d.count = .01; d.out = chance(.16 + (1 - d.life[o]) * .3 + d.downs[o] * .08); d.getUp = d.out ? 10 : rnd(5, 9); d.life[o] = Math.min(1, d.life[o] + .12); return 'down'; }
      return 'punch';
    },
  };
  const SPORT = { pen, bad: rally, pong: rally, vol, tug, box };
  const STAGE = ['Quarter-final 1', 'Quarter-final 2', 'Quarter-final 3', 'Quarter-final 4', 'Semi-final 1', 'Semi-final 2', '3rd place match', 'Grand final'];

  function make(m, a, b, big, final) { const d = { sport: m.sport, team: [a, b], s: [0, 0], done: false, big, final }; SPORT[m.sport].init(d); return d; }
  function open(m) { // next duel of the knockout
    const W = i => m.past[i].team[m.past[i].win], L = i => m.past[i].team[1 - m.past[i].win], k = m.k, T = m.teams;
    const [a, b] = k < 4 ? [T[k * 2], T[k * 2 + 1]] : k === 4 ? [W(0), W(1)] : k === 5 ? [W(2), W(3)] : k === 6 ? [L(4), L(5)] : [W(4), W(5)];
    m.duels = [make(m, a, b, true, k === 7)]; m.stage = STAGE[k]; m.ready = 1.5; m.rest = 0;
  }
  function newMatch(sport, ids, keep, { rank } = {}) { // rank: a small number is better, when two losers came equally close
    const m = { sport, keep, phase: 'intro', clock: 0, time: 0, rest: 0, last: null, teams: ids.map(id => ({ id, place: 0, luck: rank ? 1 - rank(id) / 212 : Math.random() })) };
    if (keep === 1) { m.knock = true; m.k = 0; m.past = []; m.seat = m.teams.slice(); open(m); m.ready = 0; }
    else m.duels = [0, 2, 4, 6].map(i => make(m, m.teams[i], m.teams[i + 1], false));
    return m;
  }
  function close(d) { // how close the loser came
    const l = d.team[1 - d.win]; l.near = -Math.abs(d.s[0] - d.s[1]) * 100 + d.s[1 - d.win] + (d.sport === 'tug' ? Math.min(.499, d.tie / 200) : l.luck * .5); if (d.sport === 'tug') l.tie = d.tie; if (d.ko != null) l.near -= 5000; l.lost = true; return l;
  }
  const rank = (l, from) => l.sort((a, b) => b.near - a.near).forEach((t, i) => { t.place = from + i; t.outAt = t.near; });
  function step(m, dt) {
    m.clock += dt; if (m.phase !== 'play') return null;
    m.time += dt; let ev = null;
    if (m.ready > 0) { m.ready -= dt; return null; }
    for (const d of m.duels) if (!d.done) { const e = SPORT[m.sport].step(d, dt); if (e) { if (e === 'win') { close(d); m.last = d.team[d.win]; m.lastDuel = d; } if (!ev || e === 'win' || e === 'point') ev = e; } }
    if (!m.duels.every(d => d.done)) return ev;
    if ((m.rest += dt) < (m.knock ? 2.2 : 1.1)) return ev;
    if (!m.knock) { rank(m.duels.map(d => d.team[1 - d.win]), 5); for (const t of m.teams) if (t.place && t.place <= m.keep) t.place = 0; return end(m); }
    const d = m.duels[0], l = d.team[1 - d.win]; m.past.push(d);
    if (m.k === 3) rank(m.past.map(d => d.team[1 - d.win]), 5);
    if (m.k === 6) { l.place = 4; d.team[d.win].place = 3; }
    if (m.k === 7) { l.place = 2; return end(m); }
    m.k++; open(m); return ev;
  }
  function end(m) { m.phase = 'end'; m.clock = 0; return null; }
  function finish(m) { if (m.phase === 'intro') m.phase = 'play'; while (m.phase !== 'end') step(m, 1 / 60); }
  function skipOne(m) { if (m.phase === 'intro') m.phase = 'play'; const k = m.k; while (m.phase !== 'end' && m.k === k) step(m, 1 / 60); }
  const game = sport => ({ newMatch: (ids, keep, o) => newMatch(sport, ids, keep, o), step, finish, skipOne });
  return { pen: game('pen'), bad: game('bad'), pong: game('pong'), vol: game('vol'), tug: game('tug'), box: game('box') };
})();
if (typeof module !== 'undefined') module.exports = Duel;
