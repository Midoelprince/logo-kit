// Pure layout of the ten color pages. Same drawing steps as pages.js.
(function (root) {
  const C = root.Colors || require('./colors.js'), P = root.Pages || require('./pages.js');
  const { R, L, O, T, say, box, inset, logo, num, FAINT, DIM, INK, STAGE } = P;
  const edge = hex => C.contrast(hex, STAGE) < 1.15 ? { stroke: FAINT, sw: .75 } : {};
  const title = (c, lang, x, y, size, ink, al = 'left') => say(lang, x, y, c.ar, c.en, size, { fill: ink, b: true, al });
  const cut = (list, b, cols, gap) => { const r = Math.ceil(list.length / cols), h = (b.h - gap * (r - 1)) / r; return list.map((_, i) => { const row = Math.floor(i / cols), n = Math.min(cols, list.length - row * cols), w = (b.w - gap * (n - 1)) / n; return box(b.x + i % cols * (w + gap), b.y + row * (h + gap), w, h); }); };   // a short last row fills the width
  const columns = n => n > 12 ? 5 : n > 9 ? 4 : n > 4 ? 3 : 2;

  function guide(palette, list, lang) {       // list: Layout.lockups result
    const all = palette.colors, by = r => all.filter(c => c.role === r), ctx = { lang, accent: all[0].hex }, out = [], add = (...a) => out.push(P.page(ctx, ...a));
    const main = P.first(list, ['side-left', 'side-2', 'side-1', 'names', 'name-1', 'name-2', 'icon']), lively = all.filter(c => C.lch(c.hex).c > .04);
    add('palette', 'لوحة الألوان', 'Color palette', 'كل ألوان الهوية في مكان واحد.', 'All the brand colors in one place.', b => cut(all, b, columns(all.length), 8).flatMap((q, i) => {
      const c = all[i], ink = C.on(c.hex), tiny = q.h < 110;
      return [R(q.x, q.y, q.w, q.h, c.hex, edge(c.hex)), ...title(c, lang, q.x + 10, q.y + (tiny ? 16 : 22), tiny ? 8.5 : 12, ink), ...(q.h > 70 ? P.codes(c.hex, q.x + 10, q.y + q.h - (tiny ? 26 : 32), ink, tiny ? 6 : 8) : [T(q.x + 10, q.y + q.h - 8, c.hex, 7, { fill: ink })])];
    }));
    add('primary', 'الألوان الأساسية', 'Primary colors', 'الألوان التي تُعرف بها الهوية.', 'The colors people know the brand by.', b => P.swatches(by('primary'), b, lang));
    add('secondary', 'الألوان الثانوية', 'Secondary colors', 'تدعم الألوان الأساسية ولا تنافسها.', 'They support the primary colors and never compete with them.', b => P.swatches(by('secondary'), b, lang));
    add('neutral', 'الألوان المحايدة', 'Neutral colors', 'للنصوص والخلفيات والفواصل.', 'For text, backgrounds and dividers.', b => P.swatches(by('neutral').concat({ hex: '#FFFFFF', ar: 'أبيض', en: 'White' }), b, lang));
    add('tints', 'درجات الألوان', 'Tints and shades', 'كل لون ممزوج بالأبيض أو الأسود بنسب ثابتة.', 'Each color mixed with white or black in fixed steps.', b => {
      const rows = (lively.length ? lively : all).slice(0, 7), h = Math.min(90, (b.h - 6 * (rows.length - 1)) / rows.length), w = b.w / 9, y0 = b.y + (b.h - rows.length * h - 6 * (rows.length - 1)) / 2;
      return rows.flatMap((c, r) => [[1, .6], [1, .4], [1, .2], [0, 0], [2, .2], [2, .4], [2, .6], [2, .8]].reduce((acc, [m, t], i) => {
        const hex = m === 1 ? C.mix(c.hex, '#000000', t) : m === 2 ? C.mix(c.hex, '#FFFFFF', t) : c.hex, x = b.x + (i < 4 ? i : i + 1) * w, wide = i === 3 ? 2 * w : w, y = y0 + r * (h + 6), ink = C.on(hex);
        return acc.concat(R(x, y, wide, h, hex), i === 3 ? title(c, lang, x + 8, y + 17, 9, ink) : T(x + 6, y + 15, (m === 1 ? '+' : '') + Math.round((m === 1 ? t : 1 - t) * 100) + '%', 7, { fill: ink }), T(x + 6, y + h - 8, hex, 6.5, { fill: ink }));
      }, []));
    });
    add('gradients', 'التدرجات', 'Gradients', 'تدرجات مبنية من ألوان الهوية، مع أكوادها وزواياها.', 'Built from the brand colors, with codes and angles.', b => {
      const s = lively.length > 1 ? lively : all, pairs = [[s[0], s[1], 0], [s[1], s[2] || all[1], 90], [all[4], s[0], 45]];
      return cut(pairs, box(b.x, b.y + 60, b.w, 300), 3, 14).flatMap((q, i) => { const [f, t, a] = pairs[i];
        return [{ t: 'grad', x: q.x, y: q.y, w: q.w, h: q.h, from: f.hex, to: t.hex, angle: a }, O(q.x + 5, q.y + q.h + 18, 4, f.hex), T(q.x + 14, q.y + q.h + 21, f.hex, 8), O(q.x + 75, q.y + q.h + 18, 4, t.hex), T(q.x + 84, q.y + q.h + 21, t.hex, 8), T(q.x + q.w, q.y + q.h + 21, a + '\u00B0', 8, { al: 'right', fill: DIM })]; });
    });
    add('shares', 'نسب الألوان', 'Color proportions', 'مساحة كل لون في التصميم الواحد.', 'How much of a design each color takes.', b => {
      const v = C.shares(all.length); let q = { ...b }, left = 100; const o = [];
      all.forEach((c, i) => {                 // slice the free rectangle along its longer side
        const t = i === all.length - 1 ? 1 : v[i] / left, s = q.w > q.h ? box(q.x, q.y, q.w * t, q.h) : box(q.x, q.y, q.w, q.h * t), ink = C.on(c.hex), z = Math.min(44, s.w * .3, s.h * .42);
        o.push(R(s.x, s.y, s.w, s.h, c.hex, edge(c.hex))); if (z > 5) o.push(T(s.x + z * .25, s.y + z * 1.05, v[i] + '%', z, { fill: ink, b: true }));
        if (s.w > 70 && s.h > 60) o.push(...say(lang, s.x + 10, s.y + s.h - 20, c.ar, c.en, 8.5, { fill: ink }));
        q = q.w > q.h ? box(q.x + s.w, q.y, q.w - s.w, q.h) : box(q.x, q.y + s.h, q.w, q.h - s.h); left -= v[i];
      });
      return o;
    });
    add('harmony', 'علاقة الألوان', 'Color harmony', 'موضع كل لون على دائرة الألوان.', 'Where each color sits on the color wheel.', b => {
      const cx = b.x + 190, cy = b.y + b.h / 2, r1 = 180, r0 = 135, o = [], at = (r, h) => [cx + r * Math.cos(h * Math.PI / 180), cy - r * Math.sin(h * Math.PI / 180)];
      for (let i = 0; i < 36; i++) o.push({ t: 'poly', pts: [at(r0, i * 10 - 5), at(r1, i * 10 - 5), at(r1 + .7, i * 10), at(r1, i * 10 + 5), at(r0, i * 10 + 5), at(r0 + .5, i * 10)], fill: C.hex(.8, .11, i * 10) });
      lively.slice(0, 12).forEach(c => { const h = C.lch(c.hex).h, p = at((r0 + r1) / 2, h); o.push(L(cx, cy, p[0], p[1], INK, .75), O(p[0], p[1], 15, '#FFFFFF'), O(p[0], p[1], 12.5, c.hex)); });
      o.push(O(cx, cy, 3, INK), ...say(lang, b.x + 400, b.y + 70, C.RULES[palette.rule][1], C.RULES[palette.rule][2], 13, { b: true }));
      lively.slice(0, 12).forEach((c, i) => o.push(R(b.x + 400, b.y + 108 + i * 28, 14, 14, c.hex), ...say(lang, b.x + 422, b.y + 116 + i * 28, c.ar, c.en, 8.5), T(b.x + b.w, b.y + 119 + i * 28, Math.round(C.lch(c.hex).h) + '\u00B0', 8.5, { al: 'right', fill: DIM })));
      return o;
    });
    add('text', 'النص فوق الألوان', 'Text on colors', 'التباين المطلوب 4.5 للنص و3 للعناوين.', 'Contrast needed: 4.5 for text and 3 for headlines.', b => cut(all, b, columns(all.length), 8).flatMap((q, i) => {
      const c = all[i], tiny = q.h < 110, half = q.w / 2, o = [R(q.x, q.y, q.w, q.h, c.hex, edge(c.hex))];
      ['#FFFFFF', '#111111'].forEach((ink, j) => { const v = C.contrast(ink, c.hex), x = q.x + half * (j + .5), y = q.y + q.h / 2, sign = C.on(c.hex);
        o.push(T(x, y - (tiny ? 4 : 10), lang === 'ar' ? 'أبجد' : 'Aa', tiny ? 14 : 24, { fill: ink, b: true, al: 'center' }), T(x, y + (tiny ? 9 : 10), num(Math.floor(v * 10) / 10), tiny ? 7 : 10, { fill: sign, al: 'center', b: true }));
        const w = v >= 4.5 ? ['للنص والعناوين', 'Text and headlines'] : v >= 3 ? ['للعناوين فقط', 'Headlines only'] : ['لا يصلح', 'Not readable'];
        o.push(...say(lang, x, y + (tiny ? 19 : 25), w[0], w[1], tiny ? 5.5 : 7.5, { fill: sign, al: 'center' })); });
      return o;
    }));
    add('logo-on-brand', 'الشعار فوق ألوان الهوية', 'Logo on brand colors', 'النسخة الأوضح من الشعار فوق كل لون.', 'The clearest version of the logo on each color.', b => cut(all, b, columns(all.length), 12).flatMap((q, i) => {
      const c = all[i], h = q.h - 28; return [R(q.x, q.y, q.w, h, c.hex, edge(c.hex)), logo(main, inset(box(q.x, q.y, q.w, h), q.w * .16, h * .2), { ink: C.on(c.hex), paper: c.hex }), ...say(lang, q.x, q.y + h + 12, c.ar, c.en, 7.5)];
    }));
    return P.number(out);
  }

  const api = { guide };
  if (typeof module !== 'undefined') module.exports = api; else root.ColorPages = api;
})(this);
