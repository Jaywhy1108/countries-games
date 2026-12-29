// Turns a running match into text and back, so it can go on after a refresh. Things that are used in two places stay one thing.
const Keep = (() => {
  const TYPED = { Int16Array, Uint8Array, Int8Array, Uint16Array, Int32Array, Float32Array, Float64Array, Uint8ClampedArray, Uint32Array };
  function pack(root) {
    const seen = new Map(), out = [];
    const val = v => {
      if (v === undefined) return { u: 1 }; if (typeof v === 'number') return Number.isFinite(v) ? v : { n: String(v) };
      if (v === null || typeof v !== 'object') { if (typeof v === 'function') throw Error('function'); return v; }
      if (seen.has(v)) return { r: seen.get(v) }; const i = out.length; seen.set(v, i); out.push(null);
      const t = Object.keys(TYPED).find(n => v instanceof TYPED[n]);
      if (t) out[i] = [2, t, Array.from(v)]; else if (v instanceof Map) out[i] = [3, [...v].map(([a, b]) => [val(a), val(b)])]; else if (v instanceof Set) out[i] = [4, [...v].map(val)];
      else if (Array.isArray(v)) out[i] = [0, Array.from(v, val)]; else { const o = {}; for (const k in v) o[k] = val(v[k]); out[i] = [1, o]; }
      return { r: i };
    };
    val(root); return JSON.stringify(out);
  }
  function unpack(s) {
    const src = JSON.parse(s), made = src.map(q => q[0] === 0 ? [] : q[0] === 1 ? {} : q[0] === 2 ? TYPED[q[1]].from(q[2]) : q[0] === 3 ? new Map() : new Set());
    const val = v => v === null || typeof v !== 'object' ? v : 'r' in v ? made[v.r] : 'n' in v ? Number(v.n) : undefined;
    src.forEach((q, i) => { const o = made[i]; if (q[0] === 0) q[1].forEach(v => o.push(val(v))); else if (q[0] === 1) for (const k in q[1]) o[k] = val(q[1][k]); else if (q[0] === 3) q[1].forEach(([a, b]) => o.set(val(a), val(b))); else if (q[0] === 4) q[1].forEach(v => o.add(val(v))); });
    return made[0];
  }
  return { pack, unpack };
})();
if (typeof module !== 'undefined') module.exports = Keep;
