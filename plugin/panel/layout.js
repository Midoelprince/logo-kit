// Pure geometry: which lockups exist for a logo, and where each part goes.
// Units are the logo's own points; y grows downward. No Illustrator calls here.
(function (root) {
  const COLORS = ['color', 'black', 'white-on-gray', 'white-on-black'];

  const leaf = (part, size, s = 1) =>
    ({ w: size.w * s, h: size.h * s, items: [{ part, x: 0, y: 0, s }] });
  const move = (n, dx, dy) => n.items.map(i => ({ ...i, x: i.x + dx, y: i.y + dy }));

  function vstack(nodes, gap, align) {
    const w = Math.max(...nodes.map(n => n.w));
    let y = 0; const items = [];
    nodes.forEach((n, i) => {
      if (i) y += gap;
      const dx = align === 'left' ? 0 : align === 'right' ? w - n.w : (w - n.w) / 2;
      items.push(...move(n, dx, y)); y += n.h;
    });
    return { w, h: y, items };
  }
  function hstack(nodes, gap) {
    const h = Math.max(...nodes.map(n => n.h));
    let x = 0; const items = [];
    nodes.forEach((n, i) => {
      if (i) x += gap;
      items.push(...move(n, x, (h - n.h) / 2)); x += n.w;
    });
    return { w: x, h, items };
  }

  // p: { icon?, n1?, n2?, t1?, t2? } each {w,h}. n1/t1 = first language, n2/t2 = second.
  function lockups(p, spacing = 1) {
    const X = (p.n1 || p.n2 || p.icon || { h: 1 }).h;   // the unit: height of the name
    const lineGap = X * 0.32 * spacing, iconGap = X * 0.6 * spacing;
    const out = [];
    const add = (id, label, node) => out.push({ id, label, w: node.w, h: node.h, pad: X, items: node.items });

    const text = (langs, tag, align) => vstack(
      [...langs.map(l => 'n' + l), ...(tag ? langs.map(l => 't' + l) : [])]
        .filter(k => p[k]).map(k => leaf(k, p[k])), lineGap, align);
    // Beside text, the icon matches the block height but never drops under 1.7 names.
    const iconBeside = (h, langs) =>
      leaf('icon', p.icon, Math.max(h, 1.7 * Math.max(...langs.map(l => p['n' + l].h))) / p.icon.h);

    // Each entry is drawn without, then with, its tagline.
    const both = (id, label, langs, make) => {
      add(id, label, make(false));
      if (langs.some(l => p['t' + l])) add(id + '-tag', label + '، مع التاج لاين', make(true));
    };
    const stacked = langs => tag => vstack([leaf('icon', p.icon), text(langs, tag, 'center')], iconGap, 'center');
    const side = (langs, where) => tag => {
      const t = text(langs, tag, where), i = iconBeside(t.h, langs);
      return hstack(where === 'left' ? [i, t] : [t, i], iconGap);
    };

    const two = p.n1 && p.n2, L = [1, 2];
    if (p.icon && two) {
      both('stacked', 'رأسي، اللغتان', L, stacked(L));
      both('side-left', 'أفقي، الأيقونة يسارًا', L, side(L, 'left'));
      both('side-right', 'أفقي، الأيقونة يمينًا', L, side(L, 'right'));
      both('wide', 'عريض، الأيقونة في الوسط', L, tag => {
        const a = text([1], tag, 'center'), b = text([2], tag, 'center');
        return hstack([b, iconBeside(Math.max(a.h, b.h), L), a], iconGap);
      });
    }
    L.filter(l => p['n' + l]).forEach(l => {
      if (!p.icon) return;
      const n = l === 1 ? 'بالعربي' : 'باللاتيني';
      both('stacked-' + l, 'رأسي، ' + n, [l], stacked([l]));
      both('side-' + l, 'أفقي، ' + n, [l], side([l], l === 1 ? 'right' : 'left'));
    });
    if (two) both('names', 'الاسمان', L, tag => text(L, tag, 'center'));
    L.filter(l => p['n' + l]).forEach(l =>
      both('name-' + l, l === 1 ? 'الاسم بالعربي' : 'الاسم باللاتيني', [l], tag => text([l], tag, 'center')));
    if (p.icon) add('icon', 'الأيقونة', leaf('icon', p.icon));
    return out;
  }

  // One row per lockup, one column per coloring. Scaled to stay inside Illustrator's canvas.
  function sheet(list, target = 420, limit = 12000) {
    const GAP = 24, n = COLORS.length;
    let k = target / Math.max(...list.map(l => Math.max(l.w, l.h)));
    const artH = list.reduce((s, l) => s + l.h + 2 * l.pad, 0);
    const artW = Math.max(...list.map(l => l.w + 2 * l.pad)) * n;
    k = Math.min(k, (limit - GAP * list.length) / artH, (limit - GAP * n) / artW);
    let y = 0, W = 0; const cells = [];
    list.forEach((l, r) => {
      const w = (l.w + 2 * l.pad) * k, h = (l.h + 2 * l.pad) * k;
      COLORS.forEach((color, c) => {
        const x = c * (w + GAP);
        cells.push({
          name: String(r + 1).padStart(2, '0') + '-' + l.id + '-' + color, color, x, y, w, h,
          items: l.items.map(i => ({ part: i.part, x: x + (l.pad + i.x) * k, y: y + (l.pad + i.y) * k, s: i.s * k }))
        });
        W = Math.max(W, x + w);
      });
      y += h + GAP;
    });
    return { W, H: y - GAP, cells };
  }

  // One file per lockup and ink, its long side 500 pt. No backgrounds, so white is one version here.
  function files(list) {
    return [].concat(...list.map(l => {
      const k = 500 / Math.max(l.w, l.h), id = l.id.replace('-1', '-arabic').replace('-2', '-latin').replace('-tag', '-tagline');
      return ['color', 'black', 'white'].map(color => ({ name: id + '-' + color, color, items: l.items.map(i => ({ part: i.part, x: i.x * k, y: i.y * k, s: i.s * k })) }));
    }));
  }

  const api = { lockups, sheet, files, COLORS };
  if (typeof module !== 'undefined') module.exports = api; else root.Layout = api;
})(this);
