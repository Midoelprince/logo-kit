// Pure maths: three regularised versions of the icon. Points move; no point is added or removed, so the host can
// apply the result to a copy of the real paths and keep their appearance.
(function (root) {
  const G = root.Grid || require('./grid.js');
  const PHI = (1 + Math.sqrt(5)) / 2, len = v => Math.hypot(v[0], v[1]), sub = (a, b) => [a[0] - b[0], a[1] - b[1]], add = (a, b) => [a[0] + b[0], a[1] + b[1]];
  const fold = d => { d = ((d % 180) + 180) % 180; return d > 90 ? 180 - d : d; };         // mirrored edges count as one direction
  const degOf = (a, b) => ((Math.atan2(-(b[1] - a[1]), b[0] - a[0]) * 180 / Math.PI) + 180) % 180;

  // path data <-> points {a: anchor, l: handle in, r: handle out}
  const read = d => d.split('M').slice(1).map(s => {
    const n = s.match(/-?[\d.]+/g).map(Number), closed = /Z/.test(s), pts = [{ a: [n[0], n[1]], l: [n[0], n[1]], r: [n[0], n[1]] }];
    for (let i = 2; i + 5 < n.length; i += 6) {
      pts[pts.length - 1].r = [n[i], n[i + 1]];
      if (closed && i + 6 >= n.length) pts[0].l = [n[i + 2], n[i + 3]]; else pts.push({ a: [n[i + 4], n[i + 5]], l: [n[i + 2], n[i + 3]], r: [n[i + 4], n[i + 5]] });
    }
    return { closed, pts };
  });
  const r2 = v => Math.round(v * 100) / 100, xy = q => r2(q[0]) + ' ' + r2(q[1]);
  const write = paths => paths.map(({ closed, pts }) => { let d = 'M' + xy(pts[0].a); for (let i = 1; i < pts.length + (closed ? 1 : 0); i++) { const a = pts[i - 1], b = pts[i % pts.length]; d += 'C' + xy(a.r) + ' ' + xy(b.l) + ' ' + xy(b.a); } return d + (closed ? 'Z' : ''); }).join('');
  const pairs = p => p.pts.map((a, i) => [a, p.pts[(i + 1) % p.pts.length]]).slice(0, p.closed ? undefined : -1);
  const bow = (a, b) => { const c = sub(b.a, a.a), n = len(c) || 1; return Math.max(...[a.r, b.l].map(q => Math.abs(c[0] * (q[1] - a.a[1]) - c[1] * (q[0] - a.a[0])) / n)) * .75; };

  const flatten = p => {                      // the outline as points, twelve per piece
    const out = [p.pts[0].a.slice()];
    pairs(p).forEach(([a, b]) => { if (Math.max(len(sub(a.r, a.a)), len(sub(b.l, a.a)), len(sub(b.a, a.a))) < .02) return; for (let k = 1; k <= 12; k++) { const t = k / 12, u = 1 - t, f = c => u * u * u * a.a[c] + 3 * u * u * t * a.r[c] + 3 * u * t * t * b.l[c] + t * t * t * b.a[c]; out.push([f(0), f(1)]); } });
    return out;
  };
  const span = (list, k) => { let lo = Infinity, hi = -Infinity; list.forEach(f => f.forEach(q => { lo = Math.min(lo, q[k]); hi = Math.max(hi, q[k]); })); return [lo, hi]; };

  function soft(q) {                          // the curve passes through this point without a corner
    const i = sub(q.a, q.l), o = sub(q.r, q.a), a = len(i), b = len(o);
    return a > .01 && b > .01 && (i[0] * o[0] + i[1] * o[1]) / a / b > .996;
  }

  function group(list, tol, val = x => x) {   // sorted values, a new group starts where the spread passes tol
    const out = []; list.slice().sort((a, b) => val(a) - val(b)).forEach(x => { const g = out[out.length - 1]; if (g && val(x) - val(g[0]) <= tol) g.push(x); else out.push([x]); }); return out;
  }
  const mean = (g, val, w) => g.reduce((s, x) => s + val(x) * w(x), 0) / g.reduce((s, x) => s + w(x), 0);

  // Straight edges, and the guide positions on both axes with the point each one was read from
  function features(part) {
    const U = Math.min(part.w, part.h), paths = part.shapes.filter(s => s.fill || s.stroke).flatMap(s => read(s.d)), edges = [], g = [[], []], views = [part, G.swap(part)];
    // Does ink start (-1) or end (1) at this place? Two edges that face each other across a gap never share a guide.
    const side = (k, at, mid, or) => { for (const nudge of [1e-4, -1e-4, .01, -.01]) { const run = G.spans(views[k], mid + U * nudge).find(r => Math.min(Math.abs(r[0] - at), Math.abs(r[1] - at)) < U * .012); if (run) return Math.abs(run[0] - at) < Math.abs(run[1] - at) ? -1 : 1; } return or; };
    paths.forEach(p => {                    // a level line has no size on one axis, and a guide without weight has no mean
      const flat = p.flat = flatten(p), size = [0, 1].map(k => { const s = span([flat], k); return s[1] - s[0]; });
      if (Math.max(...size) > U * .1) [0, 1].forEach(k => [Math.min, Math.max].forEach((f, end) => { const at = f(...flat.map(q => q[k])), q = flat.find(v => v[k] === at); g[k].push({ at, w: size[1 - k] / 2 || U * .01, mid: q[1 - k], p, side: side(k, at, q[1 - k], end ? 1 : -1) }); }));
      pairs(p).forEach(([a, b]) => {
        const n = len(sub(b.a, a.a)); if (n < U * .1 || bow(a, b) > n * .02 || ((soft(a) || soft(b)) && bow(a, b) > n * .002)) return;   // a piece of a curve is not an edge
        const deg = degOf(a.a, b.a), f = fold(deg), k = f < 2.5 ? 1 : f > 87.5 ? 0 : -1;
        edges.push({ a, b, n, deg, f, k, p }); if (k >= 0) { const at = (a.a[k] + b.a[k]) / 2, mid = (a.a[1 - k] + b.a[1 - k]) / 2; g[k].push({ at, w: n, mid, p, e: edges[edges.length - 1], side: side(k, at, mid, 1) }); }
      });
    });
    const guides = g.map(list => [-1, 1].flatMap(s => group(list.filter(x => x.side === s), U * .03, x => x.at)).map(q => ({ at: mean(q, x => x.at, x => x.w), from: q })).sort((a, b) => a.at - b.at));
    return { U, paths, edges, guides };
  }
  // What the table counts: different directions of straight edges, different distances between neighbouring guides, different stroke widths.
  function measure(part) {
    const { U, edges, guides } = features(part), kinds = (list, tol) => group(list, tol).length, flip = G.swap(part), thick = [];
    guides.forEach((list, k) => list.forEach(g => g.from.forEach(q => {
      const run = G.spans(k ? flip : part, q.mid + U * 1e-4).find(r => Math.min(Math.abs(r[0] - q.at), Math.abs(r[1] - q.at)) < U * .01);
      if (run && list.some(o => o !== g && Math.min(Math.abs(o.at - run[0]), Math.abs(o.at - run[1])) < U * .02)) thick.push(run[1] - run[0]);
    })));
    part.shapes.forEach(s => { if (s.stroke) thick.push(s.sw); });
    return { angles: kinds(edges.map(e => e.f), .75), gaps: kinds(guides.flatMap(l => l.slice(1).map((g, i) => g.at - l[i].at)), U * .01), widths: kinds(thick, U * .01) };
  }

  // An edge leaning by more than 2.5 degrees leans on purpose, so 0 and 90 are not here.
  const FIXED = { square: [15, 30, 45, 60, 75], golden: [18, 31.72, 36, 54, 58.28, 72], optical: null };
  const goldenPoints = (a, b, n) => n ? [[a, a + (b - a) / PHI / PHI], [a + (b - a) / PHI / PHI, a + (b - a) / PHI], [a + (b - a) / PHI, b]].flatMap(q => goldenPoints(q[0], q[1], n - 1)) : [a, b];

  function targets(kind, guides, U, n) {           // new guide positions, same order, never touching
    if (kind === 'optical') return guides.map(l => {          // nearly equal distances become equal, the total stays
      const gaps = l.slice(1).map((g, i) => ({ i, v: g.at - l[i].at })), out = [];
      let rest = gaps.slice().sort((a, b) => a.v - b.v); while (rest.length) { const q = rest.filter(x => x.v <= rest[0].v * n), m = mean(q, x => x.v, () => 1); q.forEach(x => { out[x.i] = m; }); rest = rest.slice(q.length); }
      let at = l.length ? l[0].at : 0; return [at, ...out.map(v => at += v)].slice(0, l.length);
    });
    if (kind === 'golden' && n >= 10) {       // every distance becomes a step of one golden scale: half steps of 1.618 apart
      const u = U * .1 * Math.pow(PHI, (n - 10) / 12);
      return guides.map(l => { let at = l.length ? l[0].at : 0; return l.map((g, i) => i ? at += u * Math.pow(PHI, Math.round(Math.log((g.at - l[i - 1].at) / u) / Math.log(PHI) * 2) / 2) : at); });
    }
    const step = U / n;
    return guides.map(l => {
      if (!l.length) return [];
      const a = l[0].at, b = l[l.length - 1].at, spots = kind === 'square' ? Array.from({ length: Math.round((b - a) / step) + 1 }, (_, i) => a + i * step) : [...new Set(goldenPoints(a, b, n).map(v => Math.round(v * 1e4) / 1e4))].sort((x, y) => x - y);
      let from = 0, last = 0; const near = kind === 'square' ? step * .6 : U * .045, tight = (i) => i > 0 && l[i].at - l[i - 1].at < near;   // very close guides travel together
      return l.map((g, i) => {                // nearest free spot, leaving one for every guide still to come
        if (tight(i)) return last += g.at - l[i - 1].at;
        while (from < spots.length - 1 && i && spots[from] <= last) from++;
        let best = from; for (let s = from; s <= spots.length - l.filter((_, j) => j >= i && !tight(j)).length; s++) if (Math.abs(spots[s] - g.at) < Math.abs(spots[best] - g.at)) best = s;
        from = best + 1; return last = best < spots.length ? spots[best] : last + near;
      });
    });
  }
  const warp = (l, t) => v => {               // straight between guides, so nothing can fold over
    if (l.length < 2) return v;
    let i = 0; while (i < l.length - 2 && v > l[i + 1].at) i++;
    if (v <= l[0].at) return v + t[0] - l[0].at; if (v >= l[l.length - 1].at) return v + t[t.length - 1] - l[l.length - 1].at;
    return t[i] + (v - l[i].at) / (l[i + 1].at - l[i].at) * (t[i + 1] - t[i]);
  };

  // Every shape is stretched as a whole between its own guides, so a curve never gets a kink where some other shape's
  // guide crosses it. Shapes that touch share one map, so they still touch afterwards.
  function teams({ U, paths, guides }) {      // the same for every try, so it is worked out once
    const team = paths.map((_, i) => i), size = paths.map(p => [span([p.flat], 0), span([p.flat], 1)]), apart = (i, j) => [0, 1].some(k => size[i][k][0] > size[j][k][1] + U * .005 || size[j][k][0] > size[i][k][1] + U * .005), done = {};
    paths.forEach((p, i) => paths.slice(0, i).forEach((o, j) => {
      if (team[i] !== team[j] && !apart(i, j) && p.pts.filter(a => o.pts.some(b => len(sub(a.a, b.a)) < U * .005)).length > 1) { const from = team[i], to = team[j]; team.forEach((v, n) => { if (v === from) team[n] = to; }); }
    }));
    return paths.map((_, i) => done[team[i]] || (done[team[i]] = [0, 1].map(k => {
      const mine = new Set(paths.filter((_, n) => team[n] === team[i])), [lo, hi] = span([...mine].map(p => p.flat), k), l = [];
      guides[k].forEach((g, n) => {
        const own = g.from.filter(x => mine.has(x.p)); if (!own.length) return;
        const at = mean(own, x => x.at, x => x.w), last = l[l.length - 1];
        if (last && at - last.at < U * .01) last.n.push(n); else l.push({ at, n: [n] });   // two guides in one place move as one, or the shape would tear between them
      });
      return { l, mid: (lo + hi) / 2 };
    })));
  }
  const perShape = (plan, guides, t) => plan.map(q => q.map(({ l, mid }, k) => {
    const to = l.map(g => g.n.reduce((s, n) => s + t[k][n], 0) / g.n.length);
    if (l.length < 2) { const d = l.length ? to[0] - l[0].at : warp(guides[k], t[k])(mid) - mid; return { at: v => v + d, bend: 0 }; }
    const bend = Math.max(...l.slice(1).map((g, n) => Math.abs((to[n + 1] - to[n]) / (g.at - l[n].at) - 1)));
    if (bend > .25) { const d = mean(l.map((g, n) => to[n] - g.at), v => v, () => 1); return { at: v => v + d, bend: .15 }; }   // a small shape between far guides would be squashed: it moves whole
    return { at: warp(l, to), bend };
  }));

  // n: squares along the short side, golden subdivisions (from 10 up: sizes of a golden scale), or how unequal two distances may be to become one
  const TRY = { square: Array.from({ length: 25 }, (_, i) => 12 + i), golden: [2, 3].concat(Array.from({ length: 12 }, (_, i) => 10 + i)), optical: [1.05, 1.1, 1.15, 1.2, 1.3] };
  function version(part, kind) {              // the most regular result that never gets worse than the original
    const worse = v => ['angles', 'gaps', 'widths'].reduce((s, k) => s + v.after[k] + 20 * Math.max(0, v.after[k] - v.before[k]), 0) + v.shift * 100 + 25 * v.bend + 200 * Math.max(0, v.bend - .15) + 2000 * v.strain;   // bend: the largest change of one shape's width or height
    const f = features(part); f.plan = teams(f); f.before = measure(part); f.size = f.paths.map(p => [span([p.flat], 0), span([p.flat], 1)]);
    f.pairs = f.size.flatMap((a, i) => f.size.slice(0, i).map((b, j) => [i, j]).filter(([, j]) => [0, 1].every(k => a[k][0] < f.size[j][k][1] && f.size[j][k][0] < a[k][1]))); f.was = [0, 1].map(k => span(f.paths.map(p => p.flat), k)); f.paths.forEach(p => p.pts.forEach(q => { q.first = [q.a, q.l, q.r]; }));
    const big = f.paths.length > 100 || f.paths.reduce((s, p) => s + p.pts.length, 0) > 2000;   // shortcut: a very heavy icon gets a quarter of the tries, or the panel stands still for seconds
    const best = TRY[kind].filter((_, i) => !big || i % 4 === 0).map(n => attempt(part, kind, n, f)).sort((a, b) => worse(a) - worse(b));
    const good = v => v.strain < .001 && ['angles', 'gaps', 'widths'].every(k => v.after[k] <= v.before[k]);
    return best.find(good) || [0, -1].map(n => attempt(part, kind, n, f)).find(good) || best[0];   // 0: the guides stay and only the angles settle, -1: nothing moves
  }
  function attempt(part, kind, n, f) {
    const { U, paths, edges, guides } = f, t = n > 0 ? targets(kind, guides, U, n) : guides.map(l => l.map(g => g.at)), still = { at: v => v, bend: 0 }, maps = n > 0 ? perShape(f.plan, guides, t) : paths.map(() => [still, still]); let bend = 0;
    paths.forEach(p => p.pts.forEach(q => { [q.a, q.l, q.r] = q.first; }));
    paths.forEach((p, n) => p.pts.forEach(q => {
      const move = v => [0, 1].map(k => maps[n][k].at(v[k])); bend = Math.max(bend, maps[n][0].bend, maps[n][1].bend);
      const i = sub(q.a, q.l), o = sub(q.r, q.a); q.old = q.a;
      q.soft = soft(q); q.level = q.soft ? [0, 1].find(k => Math.abs(i[k]) < len(i) * .03 && Math.abs(o[k]) < len(o) * .03) : undefined;
      q.a = move(q.a); q.l = move(q.l); q.r = move(q.r); q.home = q.a.slice();
    }));
    // Directions: close ones (mirrored ones too) share a value, then take the version's own angle when it is near
    const slopes = edges.filter(e => e.k < 0), now = e => fold(degOf(e.a.a, e.b.a));
    group(slopes, 5, now).forEach(g => {
      let m = mean(g, now, e => e.n); const near = (FIXED[kind] || []).slice().sort((a, b) => Math.abs(a - m) - Math.abs(b - m))[0];
      if (near !== undefined && Math.abs(near - m) <= 5) m = near; else m = Math.round(m);
      g.forEach(e => { e.to = m; });
    });
    const flat = edges.filter(e => n > 0 && e.k >= 0).map(e => ({ e, v: t[e.k][guides[e.k].findIndex(g => g.from.some(x => x.e === e))] }));
    const live = n < 0 ? [] : [...new Set(edges.map(e => e.p))];   // only outlines with a straight edge have anything to settle
    const tiny = live.flatMap(p => pairs(p)).filter(([a, b]) => len(sub(b.old, a.old)) < U * .03).map(([a, b]) => ({ a, b, v: sub(b.a, a.a) }));
    const ROUNDS = 400;
    for (let i = 0; i < ROUNDS && live.length; i++) {        // small steps until every edge agrees with its direction and its guide
      tiny.forEach(s => { const a = s.a.a, b = s.b.a, x = (b[0] - a[0] - s.v[0]) / 2, y = (b[1] - a[1] - s.v[1]) / 2; a[0] += x; a[1] += y; b[0] -= x; b[1] -= y; });
      flat.forEach(({ e, v }) => [e.a, e.b].forEach(q => { q.a[e.k] = v; }));
      slopes.forEach(e => {
        const c = [(e.a.a[0] + e.b.a[0]) / 2, (e.a.a[1] + e.b.a[1]) / 2], h = sub(e.b.a, c), n = len(h), r = e.to * Math.PI / 180, u = [Math.sign(h[0] || 1) * Math.cos(r) * n, Math.sign(h[1] || 1) * Math.sin(r) * n];
        e.a.a = sub(c, u); e.b.a = add(c, u);
      });
      if (i < ROUNDS / 2) live.forEach(p => p.pts.forEach(q => { q.a[0] += (q.home[0] - q.a[0]) * .04; q.a[1] += (q.home[1] - q.a[1]) * .04; }));
    }
    paths.forEach(p => p.pts.forEach(q => { const d = sub(q.a, q.home); q.l = add(q.l, d); q.r = add(q.r, d); }));
    if (n >= 0) edges.forEach(({ a, b }) => {             // handles of a straight edge turn with it
      const o = sub(b.home, a.home), c = sub(b.a, a.a), n = o[0] * o[0] + o[1] * o[1]; if (!n) return;
      const re = (c[0] * o[0] + c[1] * o[1]) / n, im = (c[1] * o[0] - c[0] * o[1]) / n, turn = v => [v[0] * re - v[1] * im, v[0] * im + v[1] * re];
      a.r = add(a.a, turn(sub(a.r, a.a))); b.l = add(b.a, turn(sub(b.l, b.a)));
    });
    if (n >= 0) paths.forEach(p => p.pts.forEach(q => {   // smooth points stay smooth, level ones stay level
      if (!q.soft) return;
      const i = sub(q.a, q.l), o = sub(q.r, q.a), li = len(i), lo = len(o); let v = add(i, o); if (q.level !== undefined) v[q.level] = 0;
      const n = len(v); if (!n) return; v = [v[0] / n, v[1] / n]; q.l = [q.a[0] - v[0] * li, q.a[1] - v[1] * li]; q.r = [q.a[0] + v[0] * lo, q.a[1] + v[1] * lo];
    }));
    const turns = p => group(edges.map(e => fold(degOf(e.a[p], e.b[p]))), .75).length, angles = [turns('old'), turns('a')];   // the same edges, before and after
    const ends = paths.map(p => { const q = flatten(p); return [span([q], 0), span([q], 1)]; }); let strain = 0;   // how far shapes that lie on each other drifted apart: a ring gets thick on one side, a fine pattern breaks up
    f.pairs.forEach(([i, j]) => [0, 1].forEach(k => [0, 1].forEach(s => {
      const d = f.size[i][k][s] - f.size[j][k][s]; strain = Math.max(strain, (Math.abs(ends[i][k][s] - ends[j][k][s] - d) - Math.max(U * .015, Math.min(Math.abs(d) * .25, U * .03))) / U);
    })));
    if (kind === 'optical' && n > 0) overshoot(paths, U);

    const box = [0, 1].map(k => { const now = span(paths.map(flatten), k), was = f.was[k]; return [now[0] - was[0], now[1] + (k ? part.h : part.w) - was[1]]; });   // room around the points (half a stroke) stays as it was
    const zero = q => [q[0] - box[0][0], q[1] - box[1][0]]; let shift = 0;
    paths.forEach(p => p.pts.forEach(q => { shift = Math.max(shift, len(sub(q.a, q.old))); q.a = zero(q.a); q.l = zero(q.l); q.r = zero(q.r); }));
    let at = 0; const shapes = part.shapes.map(s => { if (!(s.fill || s.stroke)) return { ...s, flat: undefined }; const n = read(s.d).length, d = write(paths.slice(at, at + n)); at += n; return { ...s, d, flat: undefined }; });
    const w = box[0][1] - box[0][0], h = box[1][1] - box[1][0], after = { w, h, shapes };
    return { kind, w, h, shapes, xs: t[0].map(v => v - box[0][0]), ys: t[1].map(v => v - box[1][0]), pts: shapes.filter(s => s.fill || s.stroke).flatMap(s => read(s.d)).map(p => p.pts.map(q => [...q.a, ...q.l, ...q.r].map(r2))), bend, strain, shift: shift / Math.max(part.w, part.h), before: { ...f.before, angles: angles[0] }, after: n < 0 ? { ...f.before, angles: angles[0] } : { ...measure(after), angles: angles[1] } };
  }
  // Round shapes look smaller than flat ones of the same size, so their extremes pass the shared guide by a hair.
  function overshoot(paths, U) {
    const ends = paths.map(p => { const f = [flatten(p)]; return [span(f, 0), span(f, 1)]; });
    const isFlat = (p, k, v) => pairs(p).some(([a, b]) => Math.abs(a.a[k] - v) < U * .01 && Math.abs(b.a[k] - v) < U * .01 && Math.abs(a.a[1 - k] - b.a[1 - k]) > U * .06);
    paths.forEach((p, n) => [0, 1].forEach(k => [0, 1].forEach(s => {
      const v = ends[n][k][s]; if (isFlat(p, k, v) || !paths.some((o, m) => m !== n && Math.abs(ends[m][k][s] - v) < U * .015 && isFlat(o, k, v))) return;
      p.pts.filter(q => q.level === k && Math.abs(q.a[k] - v) < U * .01).forEach(q => { const d = (s ? 1 : -1) * (ends[n][k][1] - ends[n][k][0]) * .012; [q.a, q.l, q.r].forEach(z => { z[k] += d; }); });
    })));
  }

  const NAMES = { square: ['شبكة مربعة', 'Square grid'], golden: ['نسبة ذهبية', 'Golden ratio'], optical: ['تصحيح بصري', 'Optical correction'] };
  const versions = part => Object.keys(NAMES).map(k => version(part, k));

  // One page per version: before, after, after with its grid, and the counts
  function pages(part, list, lang) {
    const P = root.Pages || require('./pages.js'), { R, L, T, say, box, fit, logo } = P, accent = P.logoColors({ icon: part })[0] || P.INK;
    return P.number(list.map(v => P.page({ lang, accent }, 'tune-' + v.kind, NAMES[v.kind][0], NAMES[v.kind][1], 'الشكل نفسه على أدلة أكثر انتظامًا. الجدول يبيّن ما تغيّر.', 'The same drawing on more regular guides. The table shows what changed.', b => {
      const w = (b.w - 40) / 3, k = Math.min((w - 20) / Math.max(part.w, v.w), 230 / Math.max(part.h, v.h)), out = [];
      const put = (i, p, more, ar, en) => { const x = b.x + i * (w + 20) + (w - p.w * k) / 2, y = b.y + 130 - p.h * k / 2; out.push(logo({ w: p.w, h: p.h, items: [{ part: 'icon', x: 0, y: 0, s: 1 }] }, b, more, { x, y, w: p.w * k, h: p.h * k, k }), ...say(lang, b.x + i * (w + 20) + w / 2, b.y + 285, ar, en, 10, { al: 'center' })); return { x, y }; };
      put(0, part, {}, 'قبل', 'Before'); put(1, v, { pts: v.pts, shapes: v.shapes }, 'بعد', 'After');
      const o = put(2, v, { pts: v.pts, shapes: v.shapes, op: 30 }, 'بعد مع الشبكة', 'After, with grid'), g = 8;
      const seen = (l, end) => l.filter(q => q > -1 && q < end + 1);   // no guides for edges a mask hides
      seen(v.xs, v.w).forEach(x => out.push({ ...L(o.x + x * k, o.y - g, o.x + x * k, o.y + v.h * k + g), grid: true })); seen(v.ys, v.h).forEach(y => out.push({ ...L(o.x - g, o.y + y * k, o.x + v.w * k + g, o.y + y * k), grid: true }));
      const cols = [b.x + b.w * .4, b.x + b.w * .68, b.x + b.w * .95], y0 = b.y + 345; out.push(...say(lang, cols[1], y0, 'قبل', 'Before', 9, { al: 'right', b: true }), ...say(lang, cols[2], y0, 'بعد', 'After', 9, { al: 'right', b: true }));
      [['angles', 'عدد الاتجاهات', 'Directions'], ['gaps', 'عدد المسافات', 'Distances'], ['widths', 'عدد السماكات', 'Strokes']].forEach((r, i) => { const y = y0 + 36 + i * 30; out.push(L(b.x, y - 16, b.x + b.w, y - 16, P.FAINT, .75), ...say(lang, b.x, y, r[1], r[2], 9), T(cols[1], y + 3, v.before[r[0]], 13, { al: 'right' }), T(cols[2], y + 3, v.after[r[0]], 13, { al: 'right', b: true })); });
      return out;
    }, true)));
  }

  const api = { version, versions, measure, pages, read, write, NAMES };
  if (typeof module !== 'undefined') module.exports = api; else root.Tune = api;
})(this);
