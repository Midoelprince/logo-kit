// Which pieces of a selected logo are the icon, the names and the taglines. Works on boxes only: [left, top, right, bottom], y down.
// A leaf is { b: box, s: [box of each closed outline], txt: its text if it is live type, rect: true for a plain rectangle,
//             c: its color, p: the points of a wide piece }.
(function (root) {
  const join = a => a.reduce((p, q) => [Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[2], q[2]), Math.max(p[3], q[3])]);
  const box = leaves => join(leaves.map(l => l.b)), W = b => b[2] - b[0], H = b => b[3] - b[1];
  const holds = (a, b, t = 0) => a[0] <= b[0] + t && a[1] <= b[1] + t && a[2] >= b[2] - t && a[3] >= b[3] - t;
  const outer = leaves => { const all = [].concat(...leaves.map(l => l.s.length ? l.s : [l.b])); return all.filter((b, i) => !all.some((a, j) => j !== i && holds(a, b) && (!holds(b, a) || j < i))); };

  // Groups of boxes that do not touch along an axis (0: x, 1: y), in order, with the empty space before each
  function runs(list, axis, of) {
    const out = [], touch = .002 * list.reduce((m, l) => Math.max(m, of(l)[axis + 2]), -Infinity) - .002 * list.reduce((m, l) => Math.min(m, of(l)[axis]), Infinity);   // rounding must not part pieces that touch
    list.slice().sort((a, b) => of(a)[axis] - of(b)[axis]).forEach(l => {
      const b = of(l), r = out[out.length - 1];
      if (r && b[axis] <= r.end + touch) { r.list.push(l); r.end = Math.max(r.end, b[axis + 2]); } else out.push({ list: [l], end: b[axis + 2], gap: r ? b[axis] - r.end : 0 });
    });
    return out;
  }
  const widest = leaves => Math.max(0, ...runs(outer(leaves), 0, b => b).map(r => r.gap));

  // Dots over or under a word are a row of their own when no letter is tall enough to meet them
  function marks(r, n) {
    const a = box(r.list), b = box(n.list), at = outer(r.list), gap = Math.max(a[1] - b[3], b[1] - a[3]);
    return H(a) < .45 * H(b) && gap < .4 * H(b) && a[0] > b[0] - .1 * W(b) && a[2] < b[2] + .1 * W(b) &&
      at.every(q => W(q) < .5 * H(b)) && at.reduce((s, q) => s + W(q), 0) < .4 * W(b) && (at.length < 4 || widest(r.list) > 1.5 * H(a));
  }
  function lines(leaves) {
    const rows = runs(leaves, 1, l => l.b);
    for (let i = 0; i < rows.length; i++) for (const j of [i + 1, i - 1]) if (rows[j] && marks(rows[i], rows[j])) {
      rows[j].list = rows[j].list.concat(rows[i].list); rows.splice(i, 1); i = -1; break;
    }
    return rows.map(r => ({ list: r.list, b: box(r.list) }));
  }

  // Above .42 or so the line reads as Arabic: joined letters, dots, and bottoms that do not share one baseline
  function arabic(list) {
    const txt = list.map(l => l.txt || '').join('');
    if (/[\u0600-\u06FF]/.test(txt)) return 9; if (/[A-Za-z]/.test(txt)) return -9;
    const all = outer(list), h = H(join(all)), big = all.filter(b => H(b) > .33 * h || W(b) > .5 * h).sort((a, b) => a[0] - b[0]), small = all.filter(b => !big.includes(b));
    if (!big.length) return 0;
    const n = big.length, level = k => Math.max(...big.map(f => big.filter(g => Math.abs(g[k] - f[k]) < .05 * h).length)) / n;
    const stem = d => big.some(b => b[1] > d[1] && W(b) < 2.4 * W(d) && Math.abs(b[0] + b[2] - d[0] - d[2]) < W(d));   // the dot of an i or a j
    const dots = small.filter(d => !stem(d)).length;
    const met = big.slice(1).filter((b, i) => b[0] < big[i][2] - .01 * h).length / Math.max(1, n - 1), wide = big.filter(b => W(b) > 1.25 * H(b)).length / n;
    return Math.min(1, dots / n) * .6 + (1 - Math.max(level(3), level(1) - .1)) + met * .6 + wide * .6;
  }

  const thin = l => W(l.b) < (outer(l.list).length > 2 || l.list.some(q => q.txt) ? 1.05 : 2.3) * H(l.b);   // too narrow for a line of text
  const inside = leaves => Math.max(...[0, 1].map(a => Math.max(...runs(leaves, a, l => l.b).map(r => r.gap))));

  // One connected drawing. Letters of a line stand apart, and so do the dots of an Arabic word.
  function connected(leaves) {
    const all = outer(leaves), t = .01 * H(join(all)), seen = [all.pop()];
    for (let i = 0; i < seen.length; i++) for (let j = all.length; j--;) {
      const a = seen[i], b = all[j]; if (a[0] <= b[2] + t && b[0] <= a[2] + t && a[1] <= b[3] + t && b[1] <= a[3] + t) seen.push(...all.splice(j, 1));
    }
    return !all.length;
  }
  function mirrored(leaves) {
    const b = box(leaves), x = b[0] + b[2], t = .02 * W(b), near = (p, q) => p.every((v, i) => Math.abs(v - q[i]) < t), flip = q => [x - q[2], q[1], x - q[0], q[3]];
    return leaves.every(l => leaves.some(o => near(flip(l.b), o.b))) &&
      leaves.every(l => !l.p || !near(flip(l.b), l.b) || l.p.filter(p => l.p.some(q => near([x - p[0], p[1]], q))).length >= .9 * l.p.length);
  }
  // Letters set so tight that they touch: tall pieces side by side, hardly one over another
  function letters(leaves) {
    const all = outer(leaves), h = H(join(all)), big = all.filter(b => H(b) > .45 * h).sort((a, b) => a[0] - b[0]);
    return big.length > 2 && big.length >= .7 * all.length && big.slice(1).every((b, i) => big[i][2] - b[0] < .1 * h);
  }
  // A wide, short icon has the box of a line of text, so the drawing itself must show that it is not one
  function drawn(ic, all, tall, beside) {
    if (ic.some(l => l.txt)) return false;
    const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), same = (c, d) => rgb(c).every((v, i) => Math.abs(v - rgb(d)[i]) < 40);   // two blacks are one color
    const colors = a => a.reduce((o, l) => l.c && !o.some(c => same(c, l.c)) ? o.concat(l.c) : o, []), own = colors(ic), rest = colors([].concat(...all.map(l => l.list))), T = Math.max(...all.map(l => H(l.b)));
    if (!connected(ic)) return own.length > 1 && ic.length > 2 && mirrored(ic) && ic.every(l => Math.abs(W(l.b) - W(ic[0].b)) + Math.abs(H(l.b) - H(ic[0].b)) < .04 * H(l.b));   // a row of equal pieces in several colors
    if (mirrored(ic)) return true; if (tall < .5 || letters(ic)) return false;   // no word is the mirror of itself
    return own.length > 1 || (tall < 2.2 && own.length && rest.length && !rest.some(c => same(c, own[0]))) || (beside && all.filter(l => H(l.b) >= .58 * T).length === 2);
  }

  // Every way to cut one icon off along the empty spaces, judged by shape, size and space
  function icon(leaves) {
    let best = null;
    const flat = a => [].concat(...a.map(r => r.list));
    const test = (ic, sides, gap, axis) => {
      const b = box(ic), a = W(b) / H(b), rows = sides.map(lines), all = [].concat(...rows), T = Math.max(...all.map(l => H(l.b))), tall = H(b) / T, R = box([].concat(...sides));
      const art = a > 1.3 && a < 6 && tall > .25 && drawn(ic, all, tall, !axis);
      if (a < .4 || (!art && a > (axis ? (outer(ic).length > 2 ? 1.9 : 2.4) : tall > 1.6 ? 2.4 : 1.5)) || gap < (axis ? .08 : .25) * T || inside(ic) >= gap || all.some(thin) || all.filter(l => H(l.b) >= .58 * T).length > 2) return;   // more than two names: those are the stripes of an icon
      if (axis && all.length === 1 && connected(all[0].list) && !connected(ic) && lines(ic).filter(l => outer(l.list).length > 2 && !connected(l.list)).length > 1) return;   // lines of letters around one drawing: the user picks
      const inner = Math.max(...all.map(l => widest(l.list))) || .05 * T;
      if (axis ? !art && (tall < 1.12 || (all.length === 1 && tall > 2.2 && a > 1.05)) : Math.abs(b[1] + b[3] - R[1] - R[3]) > .6 * H(b)) return;
      if (!axis && !art && (tall > 1.15 ? gap < inner * (tall > 1.4 ? .6 : 1.2) : sides.length > 1 || gap < .45 * T || gap < inner * 2.2)) return;
      const score = gap + (axis ? 0 : T * Math.min(tall, 2) / 4) + (art ? T : 0);
      if (!best || score > best.score) best = { icon: ic, sides: rows, score };
    };
    for (const axis of [1, 0]) {
      const r = runs(leaves, axis, l => l.b);
      for (let i = 1; i < r.length; i++) {
        test(flat(r.slice(0, i)), [flat(r.slice(i))], r[i].gap, axis); test(flat(r.slice(i)), [flat(r.slice(0, i))], r[i].gap, axis);
        if (!axis) for (let j = i + 1; j < r.length; j++) test(flat(r.slice(i, j)), [flat(r.slice(0, i)), flat(r.slice(j))], Math.min(r[i].gap, r[j].gap), 0);
      }
    }
    return best;
  }

  // -> { icon: [index], n1: [...], ... } or null when the parts cannot be told apart
  function assign(leaves) {
    let use = leaves.map((l, i) => ({ ...l, i }));
    const back = use.filter(l => l.rect && use.length > 1 && use.every(o => o === l || holds(l.b, o.b, .01 * W(l.b)))); use = use.filter(l => !back.includes(l));
    if (!use.length) return null;
    const cut = icon(use), out = {}, put = (slot, l) => { out[slot] = (out[slot] || []).concat(l.map(q => q.i)).sort((a, b) => a - b); };
    let sides = cut ? cut.sides : [lines(use)];
    if (cut) put('icon', cut.icon);
    else if (sides[0].some(thin)) {   // one lone shape is an icon; anything else is a guess, so the user picks
      if (W(box(use)) > 1.9 * H(box(use)) || !sides[0].every(thin)) return null;
      put('icon', use); return out;
    }
    const all = [].concat(...sides), top = Math.max(...all.map(l => H(l.b))), names = all.filter(l => H(l.b) >= .58 * top), tags = all.filter(l => !names.includes(l));
    if (names.length > 2) return null;
    all.forEach(l => { l.ar = arabic(l.list); });
    if (names.length === 2) { const [a, b] = names; a.slot = b.ar > a.ar ? 2 : 1; b.slot = 3 - a.slot; } else names[0].slot = names[0].ar > .42 ? 1 : 2;
    names.forEach(l => put('n' + l.slot, l.list));
    if (names.length === 1 || !tags.length) tags.forEach(l => put('t' + names[0].slot, l.list));
    else if (sides.length === 2 && names.every(n => sides.some(s => s.includes(n) && s.filter(l => names.includes(l)).length === 1))) tags.forEach(l => put('t' + sides.find(s => s.includes(l)).find(q => names.includes(q)).slot, l.list));
    else if (tags.length === 1) put('t' + (tags[0].ar > .42 ? 1 : 2), tags[0].list);
    else { const order = tags.slice().sort((a, b) => b.ar - a.ar), first = order[0]; tags.forEach(l => put(l === first ? 't1' : 't2', l.list)); }
    return out;
  }

  const api = { assign, arabic, lines };
  if (typeof module !== 'undefined') module.exports = api; else root.Assign = api;
})(this);
