// Records of all the games. No drawing here. Each record looks at a finished match and gives [value, country] or null.
const Records = (() => {
  const best = (l, f, dir = 1) => { let b = null; for (const t of l) { const v = f(t); if (Number.isFinite(v) && (!b || (v - b[0]) * dir > 0)) b = [v, t.id]; } return b; };
  const champ = m => m.keep === 1 ? m.teams.find(t => !t.place) : null, last = (m, v) => { const t = champ(m); return t ? [v, t.id] : null; }; // only finals
  const duels = m => [...new Set([...(m.past || []), ...m.duels])].filter(d => d.done).map(d => ({ id: d.team[d.win].id, d }));
  const sec = v => v.toFixed(1) + ' s', pts = v => v + ' points', long = label => ({ label, dir: 1, fmt: sec, get: m => last(m, m.time) }), fast = label => ({ label, dir: -1, fmt: v => v.toFixed(2) + ' s', get: m => best(m.teams.filter(t => t.fin === 1), t => t.at, -1) });
  const most = label => ({ label, dir: 1, fmt: pts, get: m => m.one ? null : best(m.teams, t => t.pts) }), score = label => ({ label, dir: 1, fmt: pts, get: m => best(duels(m), q => q.d.s[0] + q.d.s[1]) });
  const LIST = {
    goal: [long('Longest final won'), { label: 'Most goals in one cup', dir: 1, sum: true, fmt: v => v + (v === 1 ? ' goal' : ' goals'), get: m => m.tally ? best(m.teams, t => m.tally[t.id] || NaN) : null }], race: [fast('Fastest race')], sumo: [long('Longest final won')], run: [fast('Fastest 400m')],
    land: [{ label: 'Biggest part of the map', dir: 1, fmt: v => v.toFixed(1) + '%', get: m => best(m.teams.filter(t => !t.place), t => t.tiles / m.total * 100) }],
    pen: [{ label: 'Most goals in a shootout', dir: 1, fmt: v => v + ' goals', get: m => best(duels(m), q => q.d.s[q.d.win]) }],
    bad: [score('Longest match won')], pong: [score('Longest match won')], swim: [fast('Fastest 200m')], car: [fast('Fastest race')],
    hoop: [most('Highest score')], tag: [long('Longest final won')], bow: [most('Highest score')], paint: [most('Highest score')],
    lift: [{ label: 'Heaviest lift', dir: 1, fmt: v => v + ' kg', get: m => best(m.teams, t => t.best || NaN) }],
    light: [{ label: 'Fastest to the line', dir: -1, fmt: sec, get: m => best(m.teams.filter(t => t.fin === 1), t => t.finAt, -1) }],
    floor: [long('Longest final won')],
    ski: [{ label: 'Longest jump', dir: 1, fmt: v => v.toFixed(1) + ' m', get: m => best(m.teams, t => Math.max(...t.jumps.filter(j => !j.fall).map(j => j.d))) }, { label: 'Best final, two jumps', dir: 1, fmt: v => v.toFixed(1) + ' points', get: m => m.keep === 1 ? best(m.teams, t => t.pts) : null }],
    vol: [score('Longest match won')],
    snake: [{ label: 'Fewest turns to win a final', dir: -1, fmt: v => v + ' turns', get: m => last(m, m.laps + 1) }],
    relay: [fast('Fastest relay')], tri: [fast('Fastest triathlon')], jav: [{ label: 'Longest throw', dir: 1, fmt: v => v.toFixed(2) + ' m', get: m => best(m.teams, t => t.best || NaN) }],
    bowl: [{ label: 'Highest score', dir: 1, fmt: pts, get: m => best(m.teams, t => t.pts) }, { label: 'Most strikes in one game', dir: 1, fmt: v => v + ' strikes', get: m => best(m.teams, t => t.strikes) }],
    golf: [{ label: 'Fewest shots for three holes', dir: -1, fmt: v => v + ' shots', get: m => best(m.teams, t => t.pts, -1) }],
    climb: [fast('Fastest climb')], skate: [fast('Fastest race')], cycle: [{ label: 'Fastest final won', dir: -1, fmt: v => v.toFixed(2) + ' s', get: m => last(m, m.time) }], curl: [{ label: 'Closest stone', dir: -1, fmt: v => v.toFixed(1) + ' cm', get: m => best(m.teams, t => t.near == null ? NaN : t.near * Curl.CM, -1) }],
    derby: [{ label: 'Most home runs', dir: 1, fmt: v => v + ' home runs', get: m => best(m.teams, t => t.pts) }, { label: 'Longest home run', dir: 1, fmt: v => v.toFixed(1) + ' m', get: m => best(m.teams, t => t.far || NaN) }], horse: [{ label: 'Fastest round without faults', dir: -1, fmt: v => v.toFixed(2) + ' s', get: m => best(m.teams, t => t.pts ? NaN : t.at, -1) }],
    high: [{ label: 'Highest jump', dir: 1, fmt: v => (v / 100).toFixed(2) + ' m', get: m => best(m.teams, t => t.best || NaN) }], dive: [{ label: 'Best dive', dir: 1, fmt: v => v.toFixed(1) + ' points', get: m => best(m.teams, t => t.top) }, { label: 'Best total, two dives', dir: 1, fmt: v => v.toFixed(1) + ' points', get: m => best(m.teams, t => t.pts) }],
    tug: [{ label: 'Longest match won', dir: 1, fmt: sec, get: m => best(duels(m), q => q.d.tie) }], box: [{ label: 'Most points in a fight', dir: 1, fmt: pts, get: m => best(duels(m), q => q.d.s[q.d.win]) }],
  };
  function check(k, m, book, code, at) { // writes new records in the book and returns the ones that beat an old record
    const out = []; LIST[k].forEach((r, i) => { const q = r.get(m), key = k + i, o = book[key]; if (!q || !Number.isFinite(q[0])) return; const v = Math.round(q[0] * 100) / 100; if (o && (v - o.v) * r.dir <= 0) return; book[key] = { v, c: code(q[1]), at }; if (o && !(r.sum && o.at === at)) out.push({ id: q[1], text: r.fmt(v), label: r.label }); });
    return out;
  }
  // ---------- save backup: every part of the save in one short text ----------
  const HEAD = 'LKS1:', b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
  const pipe = async (u, s) => new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(s)).arrayBuffer());
  async function pack(all) { const u = new TextEncoder().encode(JSON.stringify(all)); return HEAD + b64(await pipe(u, new CompressionStream('gzip'))); }
  async function unpack(t) { // throws when the text is not a complete save
    t = t.replace(/\s+/g, ''); if (!t.startsWith(HEAD)) throw Error('start'); const s = atob(t.slice(HEAD.length)), u = Uint8Array.from(s, c => c.charCodeAt(0)), all = JSON.parse(new TextDecoder().decode(await pipe(u, new DecompressionStream('gzip')))), keys = Object.keys(all);
    if (!keys.length || !keys.every(k => /^lks[\w-]*$/.test(k) && typeof all[k] === 'string')) throw Error('keys'); for (const k of keys) if (k !== 'lks-game') { const v = JSON.parse(all[k]); if (!v || typeof v !== 'object') throw Error(k); if (v.world && !(v.world.pts && Array.isArray(v.world.hist))) throw Error(k); } return all;
  }
  return { LIST, check, pack, unpack };
})();
if (typeof module !== 'undefined') module.exports = Records;
