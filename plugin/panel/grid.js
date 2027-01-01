// Pure geometry: measures construction guides from a part's own outline. No Illustrator calls here.
// Input is what slkCapture returns; units are the part's points, y grows downward.
(function (root) {
  const TOL = 0.006, CORNER = 20;             // fit tolerance (share of the part's short side), degrees
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const turn = (a, b, c) => {                 // change of direction at b, in degrees
    const d = Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]);
    return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) * 180 / Math.PI;
  };

  // 'M x y C ... Z' (as host.jsx writes it) -> one list of points per contour
  function contours(d) {
    return d.split('M').slice(1).map(s => {
      const n = s.match(/-?[\d.]+/g).map(Number), pts = [[n[0], n[1]]];
      for (let i = 2; i + 5 < n.length; i += 6) {
        const a = pts[pts.length - 1], q = n.slice(i, i + 6);
        if (Math.max(dist(a, q), dist(a, q.slice(2)), dist(a, q.slice(4))) < 0.02) continue;   // zero-length closing piece
        for (let k = 1; k <= 12; k++) {
          const t = k / 12, u = 1 - t, f = c => u * u * u * a[c] + 3 * u * u * t * q[c] + 3 * u * t * t * q[c + 2] + t * t * t * q[c + 4];
          pts.push([f(0), f(1)]);
        }
      }
      return pts;
    });
  }
  function smoothRuns(pts) {                  // cut at corners, so an arc never bends around one
    const runs = []; let from = 0;
    for (let i = 1; i < pts.length - 1; i++) if (turn(pts[i - 1], pts[i], pts[i + 1]) > CORNER) { runs.push(pts.slice(from, i + 1)); from = i; }
    runs.push(pts.slice(from));
    return runs.filter(r => r.length > 2);
  }
  function fitLine(p) {
    const a = p[0], b = p[p.length - 1], len = dist(a, b);
    if (!len) return null;
    return { a, b, err: Math.max(...p.map(q => Math.abs((b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0])) / len)) };
  }
  function fitCircle(p) {                     // least squares (Kasa), centred on the mean
    const n = p.length, mx = p.reduce((s, q) => s + q[0], 0) / n, my = p.reduce((s, q) => s + q[1], 0) / n;
    let uu = 0, vv = 0, uv = 0, uz = 0, vz = 0, zz = 0;
    p.forEach(q => { const u = q[0] - mx, v = q[1] - my, z = u * u + v * v; uu += u * u; vv += v * v; uv += u * v; uz += u * z; vz += v * z; zz += z; });
    const det = uu * vv - uv * uv;
    if (Math.abs(det) < 1e-9) return null;
    const cx = (uz * vv - vz * uv) / det / 2, cy = (vz * uu - uz * uv) / det / 2, r = Math.sqrt(cx * cx + cy * cy + zz / n), c = [mx + cx, my + cy];
    return { x: c[0], y: c[1], r, err: Math.max(...p.map(q => Math.abs(dist(q, c) - r))) };
  }
  // Longest straight pieces and longest circular pieces that stay on the drawing within the tolerance.
  function pieces(run, tol) {
    const out = [], reach = (i, fit) => {
      let best = null;
      for (let j = i + 2; j < run.length; j++) { const f = fit(run.slice(i, j + 1)); if (!f || f.err > tol) { if (j > i + 3) break; continue; } best = { f, j }; }
      return best;
    };
    for (let i = 0; i < run.length - 2;) {
      const l = reach(i, fitLine), c = reach(i, fitCircle), line = l && (!c || l.j >= c.j - 1), b = line ? l : c;
      if (!b) { i++; continue; }
      let len = 0; for (let k = i; k < b.j; k++) len += dist(run[k], run[k + 1]);
      out.push({ ...b.f, line, len }); i = b.j;
    }
    return out;
  }
  // Heaviest first; anything that repeats a kept one only adds its weight to it.
  function merge(list, same, max) {
    const out = [];
    list.sort((a, b) => b.len - a.len).forEach(x => { const m = out.find(o => same(o, x)); if (m) m.len += x.len; else out.push({ ...x }); });
    return out.sort((a, b) => b.len - a.len).slice(0, max);
  }
  function clip(p, dir, x0, y0, x1, y1) {     // endless line -> the piece inside the box
    let lo = -Infinity, hi = Infinity;
    [[p[0], dir[0], x0, x1], [p[1], dir[1], y0, y1]].forEach(([o, d, a, b]) => {
      if (Math.abs(d) < 1e-9) return;
      const s = (a - o) / d, e = (b - o) / d; lo = Math.max(lo, Math.min(s, e)); hi = Math.min(hi, Math.max(s, e));
    });
    return [lo, hi].map(t => [p[0] + dir[0] * t, p[1] + dir[1] * t]);
  }

  // -> { pad, lines: [{kind,x1,y1,x2,y2}], circles: [{x,y,r}], angles: [{x,y,deg}] }
  function measure(part) {
    const { w, h } = part, U = Math.min(w, h), pad = U * 0.25, tol = U * TOL;
    const flat = [], arcs = [], vs = [], hs = [], slopes = [];
    part.shapes.filter(s => s.fill || s.stroke).forEach(s => contours(s.d).forEach(pts => {
      const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      if (Math.max(x1 - x0, y1 - y0) < U * 0.1) return;            // specks
      vs.push({ at: x0, len: (y1 - y0) / 2 }, { at: x1, len: (y1 - y0) / 2 });
      hs.push({ at: y0, len: (x1 - x0) / 2 }, { at: y1, len: (x1 - x0) / 2 });
      smoothRuns(pts).forEach(r => flat.push(...pieces(r, tol)));
    }));
    flat.forEach(p => {
      if (!p.line) { if (p.r > U * 0.04 && p.r < U * 1.1 && p.len / p.r > 0.7) arcs.push(p); return; }   // 0.7 rad: a real arc, not a hint
      const dx = p.b[0] - p.a[0], dy = p.b[1] - p.a[1], deg = (Math.atan2(-dy, dx) * 180 / Math.PI + 180) % 180;
      if (Math.min(deg, 180 - deg) < 1.5) hs.push({ at: (p.a[1] + p.b[1]) / 2, len: p.len });
      else if (Math.abs(deg - 90) < 1.5) vs.push({ at: (p.a[0] + p.b[0]) / 2, len: p.len });
      else if (p.len > U * 0.12) slopes.push({ p: p.a, dir: [dx / dist(p.a, p.b), dy / dist(p.a, p.b)], deg, len: p.len });
    });

    const lines = [], near = (a, b) => Math.abs(a.at - b.at) < U * 0.04;
    const V = (kind, x) => lines.push({ kind, x1: x, y1: -pad, x2: x, y2: h + pad }), H = (kind, y) => lines.push({ kind, x1: -pad, y1: y, x2: w + pad, y2: y });
    const inside = (list, max) => merge(list.filter(g => g.len > U * 0.04 && g.at > U * 0.04 && g.at < max - U * 0.04), near, 12);
    V('edge', 0); V('edge', w); H('edge', 0); H('edge', h); V('axis', w / 2); H('axis', h / 2);
    inside(vs, w).forEach(g => V('guide', g.at)); inside(hs, h).forEach(g => H('guide', g.at));

    const angles = [], size = Math.max(U * 0.07, Math.max(w, h) * 0.022);
    merge(slopes, (a, b) => {
      const d = Math.abs(a.deg - b.deg), off = Math.abs((b.p[0] - a.p[0]) * a.dir[1] - (b.p[1] - a.p[1]) * a.dir[0]);
      return Math.min(d, 180 - d) < 2 && off < U * 0.02;
    }, 8).forEach(s => {
      const [a, b] = clip(s.p, s.dir, -pad, -pad, w + pad, h + pad).sort((p, q) => p[1] - q[1]);
      lines.push({ kind: 'slope', x1: a[0], y1: a[1], x2: b[0], y2: b[1] });
      let t = 0.04, at;                       // label near the top end, slid down until it is clear of the others
      do { at = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; t += 0.04; }
      while (t < 0.96 && (at[1] < size - pad || at[0] > w + pad - size * 3 || angles.some(o => Math.abs(o.x - at[0]) < size * 3 && Math.abs(o.y - at[1]) < size * 1.2)));
      angles.push({ x: at[0], y: at[1], deg: Math.round(s.deg * 10) / 10 });
    });
    const circles = merge(arcs, (a, b) => Math.hypot(a.x - b.x, a.y - b.y) + Math.abs(a.r - b.r) < U * 0.05, 10).map(({ x, y, r }) => ({ x, y, r }));
    return { pad, size, lines, circles, angles };
  }

  // One artboard per part, stacked. The box has room for circles that leave the part, equal on both sides so the part stays centred.
  function sheet(items, target = 600) {
    const GAP = 40; let y = 0, W = 0;
    const cells = items.map(({ part, w, h, grid: g }) => {
      const s = target / Math.max(w, h), ov = f => Math.max(g.pad, ...g.circles.map(f));
      const l = Math.max(ov(c => c.r - c.x), ov(c => c.x + c.r - w)), t = Math.max(ov(c => c.r - c.y), ov(c => c.y + c.r - h)), ox = l * s, oy = y + t * s;
      const X = v => ox + v * s, Y = v => oy + v * s;
      const cell = { name: 'grid-' + part, part, s, x: 0, y, w: (w + 2 * l) * s, h: (h + 2 * t) * s, ax: ox, ay: oy, size: Math.min(g.size * s, 18),
        lines: g.lines.map(n => ({ kind: n.kind, x1: X(n.x1), y1: Y(n.y1), x2: X(n.x2), y2: Y(n.y2) })),
        circles: g.circles.map(c => ({ x: X(c.x), y: Y(c.y), r: c.r * s })), angles: g.angles.map(a => ({ x: X(a.x), y: Y(a.y), deg: a.deg })) };
      y += cell.h + GAP; W = Math.max(W, cell.w);
      return cell;
    });
    return { W, H: y - GAP, cells };
  }

  // ---- reading the ink itself
  const white = hex => !!hex && [1, 3, 5].every(i => parseInt(hex.substr(i, 2), 16) > 240);
  const swap = part => ({ w: part.h, h: part.w, shapes: part.shapes.map(s => ({ ...s, flat: undefined, d: s.d.replace(/(-?[\d.]+) (-?[\d.]+)/g, '$2 $1') })) });
  // Inked stretches [from, to] along the horizontal line at y. Shapes filled with white cut the ink.
  function spans(part, y) {
    let ink = [];
    part.shapes.filter(s => s.fill).forEach(s => {
      const xs = [];
      if (!s.flat) { s.flat = contours(s.d); s.flat.forEach(p => { p.lo = p.reduce((m, q) => Math.min(m, q[1]), Infinity); p.hi = p.reduce((m, q) => Math.max(m, q[1]), -Infinity); }); }
      s.flat.forEach(p => (y < p.lo || y > p.hi ? [] : p).forEach((a, i) => {   // most outlines miss the line: 1000 pieces stay quick
        const b = p[(i + 1) % p.length];
        if ((a[1] <= y) !== (b[1] <= y)) xs.push(a[0] + (y - a[1]) / (b[1] - a[1]) * (b[0] - a[0]));
      }));
      if (!xs.length) return;
      xs.sort((a, b) => a - b);
      const own = []; for (let i = 0; i + 1 < xs.length; i += 2) own.push([xs[i], xs[i + 1]]);
      if (!white(s.fill)) ink.push(...own);
      else own.forEach(c => { ink = ink.flatMap(r => r[1] <= c[0] || r[0] >= c[1] ? [r] : [[r[0], c[0]], [c[1], r[1]]].filter(q => q[1] > q[0])); });
    });
    const out = []; ink.sort((a, b) => a[0] - b[0]).forEach(r => { const l = out[out.length - 1]; if (l && r[0] <= l[1] + 1e-6) l[1] = Math.max(l[1], r[1]); else out.push(r); });
    return out.filter(r => r[1] - r[0] > 1e-6);
  }
  const rows = (part, n, from, to) => Array.from({ length: n }, (_, i) => part.h * (from + (to - from) * (i + .5) / n));

  const api = { measure, sheet, contours, spans, swap, rows, white };
  if (typeof module !== 'undefined') module.exports = api; else root.Grid = api;
})(this);
