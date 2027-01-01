// One-ink versions: which shapes are drawn in ink and which open to the background, so details inside a mark stay visible.
// The host (SLK.paint) and the preview apply the same list. Input is what slkCapture returns.
(function (root) {
  const node = typeof module !== 'undefined', G = node ? require('./grid.js') : root.Grid, C = node ? require('./colors.js') : root.Colors;
  const SIZE = 240, NEAR = .07, EDGE = 20, HAIR = 5, TOUCH = 6;   // cells on the long side; colors closer than this stay one; what sticking out costs; a rim thinner than this is no outline; a shorter contact needs no gap

  const GAP = .016, BITE = .4, ALL = .22;   // width of a gap as a share of the long side (SLK.GAP in the host is the same number); the most the gaps may take from one shape, and from the whole mark

  // Stretches [from, to] inside the outlines along the horizontal line at y
  function row(flat, y, evenOdd) {
    const xs = [], out = []; let wind = 0;
    flat.forEach(p => { if (y < p.lo || y > p.hi) return; for (let i = 0; i < p.length; i++) {
      const a = p[i], b = p[(i + 1) % p.length];
      if ((a[1] <= y) !== (b[1] <= y)) xs.push([a[0] + (y - a[1]) / (b[1] - a[1]) * (b[0] - a[0]), a[1] <= y ? 1 : -1]);
    } });
    xs.sort((a, b) => a[0] - b[0]).forEach((x, i) => { const was = wind; wind = evenOdd ? 1 - wind : wind + x[1]; if (!was) out.push([x[0], x[0]]); else if (!wind) out[out.length - 1][1] = x[0]; });
    return out;
  }

  // One digit per shape, back to front: 0 all ink, 1 the fill opens, 2 the stroke opens, 3 both. Plus 4: a gap around it.
  function plan(part) {
    const k = SIZE / Math.max(part.w, part.h), W = Math.ceil(part.w * k) + 1, H = Math.ceil(part.h * k) + 1;
    const top = new Int32Array(W * H).fill(-1), layers = [], flats = {};   // top: the layer seen in each cell so far
    const flat = d => flats[d] || (flats[d] = G.contours(d).map(p => { const f = p.map(q => [q[0] * k, q[1] * k]); f.lo = f.reduce((m, q) => Math.min(m, q[1]), Infinity); f.hi = f.reduce((m, q) => Math.max(m, q[1]), -Infinity); return f; }));
    const cell = (x, y) => Math.min(H - 1, Math.max(0, Math.floor(y))) * W + Math.min(W - 1, Math.max(0, Math.floor(x)));
    const like = {}, near = (a, b) => { const q = a + b; return q in like ? like[q] : (like[q] = C.far(a, b) < NEAR); };

    // Share of a shape's edge that has nothing beyond it, or only a hair of what lies under it
    function rim(cells) {
      const mine = new Set(cells), out = (x, y) => x < 0 || y < 0 || x >= W || y >= H; let edge = 0, bare = 0;
      cells.forEach(c => {
        const x = c % W, y = (c - x) / W, beyond = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(d => out(x + d[0], y + d[1]) || !mine.has(c + d[0] + d[1] * W)); if (!beyond.length) return;
        edge++; if (beyond.some(d => out(x + HAIR * d[0], y + HAIR * d[1]) || top[c + HAIR * (d[0] + d[1] * W)] < 0)) bare++;
      });
      return edge ? bare / edge : 0;
    }

    // The separate pieces of one shape (two eyes and a mouth): they share one ink, so each has its say, however small.
    function pieces(at, cells) {
      const name = new Map(), out = []; cells.forEach(c => name.set(c, -1));
      name.forEach((v, c) => {
        if (name.get(c) >= 0) return; const todo = [c]; name.set(c, out.length);
        while (todo.length) { const q = todo.pop(); [1, W - 1, W, W + 1].forEach(d => { [q - d, q + d].forEach(e => { if (name.get(e) === -1) { name.set(e, out.length); todo.push(e); } }); }); }
        out.push([]);
      });
      at.forEach((j, i) => out[name.get(cells[i])].push(j));
      return out;
    }

    // groups: the layers under each piece, cells: cells the shape covers. own: the fill under a stroke of the same shape
    function add(color, groups, cells, own) {
      const white = G.white(color), cover = {}, l = { color, paper: false, seen: 0 }; let ink = 0, paper = 0;   // cost of each choice
      cells = Array.from(new Set(cells)); cells.forEach(c => { cover[top[c]] = (cover[top[c]] || 0) + 1; });
      const judge = (j, w) => {
        const q = layers[j]; if (!q) { if (white) ink += EDGE * w; else paper += EDGE * w; return; }
        const same = near(color, q.color) || cover[j] > q.seen * .97;   // a layer hidden completely is replaced, not drawn upon
        if (same === q.paper) ink += w; else paper += w;
      };
      const most = Math.max(...groups.map(g => g.length));
      groups.forEach(g => { const w = Math.min(1, g.length / most * 10) / g.length; g.forEach(j => { judge(j, w); if (own >= 0) judge(own, w); }); });
      if (!white && rim(cells) > 1 / 3) paper = Infinity;   // opening it would eat the outline of the mark
      l.paper = paper < ink || (paper === ink && white);
      cells.forEach(c => { if (top[c] >= 0) layers[top[c]].seen--; top[c] = layers.length; l.seen++; });
      l.cells = cells; layers.push(l); return l.paper;
    }

    const drawn = part.shapes.map(s => {
      const f = flat(s.d), masks = (s.clip || []).map(flat); let code = 0, own = -1;
      const open = (x, y) => masks.every(m => row(m, y, true).some(r => x >= r[0] && x <= r[1]));
      const line = [], band = [], from = layers.length;
      if (s.stroke && f.length) {
        const r = s.sw * k / 2, long = f.reduce((t, p) => t + p.reduce((u, q, i) => i ? u + Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0, 0), 0), step = Math.max(.02, Math.min(1, long / 24));
        f.forEach(p => { const under = []; line.push(under); for (let i = 1; i < p.length; i++) {
          const a = p[i - 1], b = p[i], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step);
          for (let j = 0; j < n; j++) {
            const x = a[0] + (b[0] - a[0]) * j / n, y = a[1] + (b[1] - a[1]) * j / n; if (!open(x, y)) continue;
            under.push(top[cell(x, y)]);
            for (let v = -Math.floor(r); v <= r; v++) { const u = Math.sqrt(r * r - v * v); for (let q = -Math.floor(u); q <= u; q++) band.push(cell(x + q, y + v)); }
          }
        } });
      }
      if (s.fill && f.length) {
        const lo = Math.min(...f.map(p => p.lo)), hi = Math.max(...f.map(p => p.hi)), step = Math.min(1, (hi - lo) / 12), at = [], cells = [];
        if (step > 0) for (let y = lo + step / 2; y < hi; y += step) {
          const m = masks.map(q => row(q, y, true));
          row(f, y, s.eo).forEach(r => { const n = Math.max(1, Math.round(r[1] - r[0])); for (let i = 0; i < n; i++) {
            const x = r[0] + (r[1] - r[0]) * (i + .5) / n; if (!m.every(q => q.some(z => x >= z[0] && x <= z[1]))) continue;
            const c = cell(x, y); at.push(top[c]); cells.push(c);
          } });
        }
        own = layers.length; if (add(s.fill, pieces(at, cells), cells, -1)) code = 1;
      }
      if (s.stroke && add(s.stroke, line, band, own)) code += 2;
      return { code, from, to: layers.length, open };
    });

    // Two colors side by side, or one partly over the other, would run together: a gap behind the front one parts them.
    const gone = new Set(), R = GAP * SIZE, disc = [];
    for (let y = -Math.floor(R); y <= R; y++) for (let x = -Math.floor(R); x <= R; x++) if (x * x + y * y <= R * R) disc.push([x, y]);
    const whole = layers.map(l => l.seen); let cut = 0, left = 0;
    drawn.forEach(a => {
      const o = a.to - 1; if (o < a.from) return;                            // nothing painted
      const me = layers[o], mine = new Set(), edge = [], bite = {}; let other = 0, same = 0;
      for (let i = a.from; i < a.to; i++) layers[i].cells.forEach(c => mine.add(c));
      mine.forEach(c => {
        const x = c % W, y = (c - x) / W, at = (d, n) => { const u = x + d[0] * n, v = y + d[1] * n; return u < 0 || v < 0 || u >= W || v >= H ? -1 : v * W + u; };
        const beyond = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(d => !mine.has(at(d, 1))); if (!beyond.length) return;
        edge.push(c); if (top[c] !== o) return;
        beyond.forEach(d => {
          if ([-1, -2].some(n => mine.has(at(d, n)) && top[at(d, n)] !== o)) return;   // only a sliver of it shows here
          const e = [1, 2].map(n => top[at(d, n)]).find(b => b >= 0);                 // shapes that share a side can leave one empty cell between them
          if (e === undefined || e >= a.from || layers[e].paper !== me.paper) return; if (near(me.color, layers[e].color)) same++; else other++;
        });
      });
      if (other < TOUCH) return;
      if (same * 3 > other) { left++; return; }                               // the gap would also cut it from its own color
      const take = new Set(); let spill = false;
      edge.forEach(c => { const x = c % W, y = (c - x) / W; disc.forEach(d => {
        const u = x + d[0], v = y + d[1], e = v * W + u; if (u < 0 || v < 0 || u >= W || v >= H) { spill = true; return; }
        if (mine.has(e) || take.has(e) || top[e] >= a.from || !a.open(u + .5, v + .5)) return;
        if (top[e] < 0) { if (!(top[e - 1] >= 0 && top[e + 1] >= 0) && !(top[e - W] >= 0 && top[e + W] >= 0)) spill = true; } else if (layers[top[e]].paper === me.paper && !gone.has(e)) { take.add(e); bite[top[e]] = (bite[top[e]] || 0) + 1; }
      }); });
      if (me.paper && spill) return;                                         // an ink line would show outside the mark
      if (Object.keys(bite).some(b => whole[b] - layers[b].seen + bite[b] > whole[b] * BITE)) { left++; return; }   // too thin to cut
      Object.keys(bite).forEach(b => { layers[b].seen -= bite[b]; }); take.forEach(e => gone.add(e)); a.code += 4; cut++;
    });
    if ((cut + left > 12 && left * 4 > cut) || gone.size > ALL * top.reduce((n, l) => n + (l >= 0), 0)) drawn.forEach(a => { a.code &= 3; });   // a mosaic would turn into a net of lines, or a broken one
    return drawn.map(a => a.code).join('');
  }
  const of = part => part.mono || (part.mono = plan(part));
  const api = { plan, of, GAP };
  if (node) module.exports = api; else root.Mono = api;
})(this);
