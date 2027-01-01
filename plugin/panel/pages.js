// Pure layout of the brand guide pages. Every page is a flat list of drawing steps (rect, line, circle, poly,
// text, logo, gradient) in page points, y down; panel.js previews the list and host.jsx draws the same list.
(function (root) {
  const G = root.Grid || require('./grid.js'), C = root.Colors || require('./colors.js');
  const PW = 842, PH = 595, SIDE = 200;       // A4 landscape; the side column holds number, title and note
  const INK = '#1A1A1A', DIM = '#7A7A7A', FAINT = '#D9D9D6', STAGE = '#F6F6F4', GUIDE = '#C2410C', OK = '#15803D', NO = '#C81E1E';

  // ---- drawing steps
  const R = (x, y, w, h, fill, more) => ({ t: 'rect', x, y, w, h, fill, ...more });
  const L = (x1, y1, x2, y2, stroke = GUIDE, sw = .5, dash) => ({ t: 'line', x1, y1, x2, y2, stroke, sw, dash });
  const O = (x, y, r, fill, stroke) => ({ t: 'circle', x, y, r, fill, stroke, sw: .5 });
  const T = (x, y, s, size = 9, more) => ({ t: 'text', x, y, s: String(s), size, fill: INK, al: 'left', ...more });
  const wrap = (s, n) => s.split(' ').reduce((a, w) => { const l = a[a.length - 1]; if (l && (l + ' ' + w).length <= n) a[a.length - 1] = l + ' ' + w; else a.push(w); return a; }, []);
  // Label in the guide's language; both languages stack, Arabic first.
  function say(lang, x, y, ar, en, size = 9, more) {
    if (lang === 'ar') return [T(x, y, ar, size, more)];
    if (lang === 'en') return [T(x, y, en, size, more)];
    return [T(x, y, ar, size, more), T(x, y + size * 1.25, en, size * .8, { fill: DIM, ...more, b: false })];
  }
  const mark = (x, y, ok) => [O(x, y, 7, ok ? OK : NO), ...(ok ? [L(x - 3, y, x - 1, y + 2.6, '#FFFFFF', 1.3), L(x - 1, y + 2.6, x + 3.4, y - 2.6, '#FFFFFF', 1.3)]
    : [L(x - 2.6, y - 2.6, x + 2.6, y + 2.6, '#FFFFFF', 1.3), L(x - 2.6, y + 2.6, x + 2.6, y - 2.6, '#FFFFFF', 1.3)])];

  const box = (x, y, w, h) => ({ x, y, w, h });
  const inset = (b, dx, dy = dx) => box(b.x + dx, b.y + dy, b.w - 2 * dx, b.h - 2 * dy);
  const fit = (n, b, most = Infinity) => { const k = Math.min(b.w / n.w, b.h / n.h, most); return { k, x: b.x + (b.w - n.w * k) / 2, y: b.y + (b.h - n.h * k) / 2, w: n.w * k, h: n.h * k }; };
  // A lockup (from layout.js) centred in a box. more: ink, paper, op, rot, sx, sy, pts
  const logo = (n, b, more, at) => { const f = at || fit(n, b); return { t: 'logo', cx: f.x + f.w / 2, cy: f.y + f.h / 2, w: f.w, h: f.h, items: n.items.map(i => ({ part: i.part, x: f.x + i.x * f.k, y: f.y + i.y * f.k, s: i.s * f.k })), ...more }; };

  function page(ctx, id, ar, en, noteAr, noteEn, items, plain) {
    const { lang, accent } = ctx, right = lang !== 'en', sx = right ? PW - SIDE : 0, stage = box(right ? 0 : SIDE, 0, PW - SIDE, PH);
    const ax = right ? PW - 24 : 24, al = right ? 'right' : 'left', out = [R(0, 0, PW, PH, '#FFFFFF'), R(stage.x, 0, stage.w, PH, plain ? '#FFFFFF' : STAGE), L(right ? stage.w : SIDE, 0, right ? stage.w : SIDE, PH, FAINT, .75), R(right ? PW - 6 : 0, 0, 6, PH, accent)];
    out.push(...say(lang, ax, 64, ar, en, Math.min(21, lang === 'en' ? 275 / en.length : 350 / ar.length), { b: true, al }), L(sx + 24, 108, sx + SIDE - 24, 108, FAINT, .75));
    let y = 134;
    // Lines never end in a full stop or comma: Illustrator lays them out left to right and would move it to the wrong side.
    if (lang !== 'en') { noteAr.split('. ').forEach(q => { wrap(q, 27).forEach(s => { out.push(T(ax, y, s.replace(/[.،]$/, ''), 10, { al })); y += 17; }); y += 4; }); y += 4; }
    if (lang !== 'ar') wrap(noteEn, 27).forEach(s => { out.push(T(ax, y, s, 9, { al, fill: lang === 'en' ? INK : DIM })); y += 14; });
    return { id, ar, en, items: out.concat(items(inset(stage, 44, 48))), number: { x: ax, y: PH - 32, al } };
  }

  // ---- measuring helpers
  const median = a => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)];
  const runs = p => G.rows(p, 40, .08, .92).flatMap(y => G.spans(p, y).map(r => r[1] - r[0]));
  const stroke = p => median(runs(p).concat(p.h));
  const thinnest = p => { const a = runs(p).concat(runs(G.swap(p)), Math.min(p.w, p.h)).sort((x, y) => x - y); return a[Math.floor(a.length * .1)]; };
  // The line the letters stand on: lower edge of the heaviest band in the lower part of the name.
  function baseline(p) {
    const n = 160, ys = G.rows(p, n, 0, 1), ink = ys.map(y => G.spans(p, y).reduce((s, r) => s + r[1] - r[0], 0));
    let top = Math.round(n * .4); for (let i = top; i < n; i++) if (ink[i] > ink[top]) top = i;
    let i = top; while (i < n && ink[i] > ink[top] * .5) i++;
    return i / n * p.h;
  }
  const holds = (poly, q) => poly.reduce((on, a, i) => { const b = poly[(i + 1) % poly.length]; return (a[1] <= q[1]) !== (b[1] <= q[1]) && q[0] < a[0] + (q[1] - a[1]) / (b[1] - a[1]) * (b[0] - a[0]) ? !on : on; }, false);
  // The Arabic dot: small, about as wide as tall, and not a hole inside a letter.
  function dot(p) {
    const all = p.shapes.filter(s => s.fill && !G.white(s.fill)).flatMap(s => G.contours(s.d));
    const sizes = all.filter(c => {
      const xs = c.map(q => q[0]), ys = c.map(q => q[1]), w = Math.max(...xs) - Math.min(...xs), h = Math.max(...ys) - Math.min(...ys);
      return h > p.h * .05 && h < p.h * .3 && w / h > .65 && w / h < 1.55 && !all.some(o => o !== c && holds(o, c[0]));
    }).map(c => { const ys = c.map(q => q[1]); return Math.max(...ys) - Math.min(...ys); });
    return sizes.length ? median(sizes) : 0;
  }
  function logoColors(parts) {                // the colors in the logo, largest shapes first, near duplicates joined
    const seen = [];
    Object.keys(parts).forEach(k => parts[k].shapes.forEach(s => [s.fill, s.stroke].forEach(c => {
      if (!c || G.white(c)) return;
      const o = seen.find(q => C.far(q.hex, c) < .03), n = s.d.length; if (o) o.n += n; else seen.push({ hex: c.toUpperCase(), n });
    })));
    return seen.sort((a, b) => b.n - a.n).map(o => o.hex);
  }

  const EN = { stacked: 'Vertical, both languages', 'side-left': 'Horizontal, icon left', 'side-right': 'Horizontal, icon right', wide: 'Wide, icon in the middle', 'stacked-1': 'Vertical, Arabic', 'stacked-2': 'Vertical, Latin',
    'side-1': 'Horizontal, Arabic', 'side-2': 'Horizontal, Latin', names: 'Both names', 'name-1': 'Arabic name', 'name-2': 'Latin name', icon: 'Icon' };
  const label = id => EN[id.replace(/-tag$/, '')] + (/-tag$/.test(id) ? ', with tagline' : '');
  const first = (list, ids) => ids.map(id => list.find(l => l.id === id)).find(Boolean);
  const num = (v, unit) => String(Math.round(v * 10) / 10) + (unit || '');

  // Dimension with end ticks; the figure sits beside it
  const across = (x1, x2, y, s) => [L(x1, y, x2, y), L(x1, y - 3, x1, y + 3), L(x2, y - 3, x2, y + 3), T((x1 + x2) / 2, y + 12, s, 8.5, { al: 'center', fill: GUIDE })];
  const down = (y1, y2, x, s) => [L(x, y1, x, y2), L(x - 3, y1, x + 3, y1), L(x - 3, y2, x + 3, y2), T(x + 7, (y1 + y2) / 2 + 3, s, 8.5, { fill: GUIDE })];

  function grid(part, p, b) {
    const c = G.sheet([{ part, w: p.w, h: p.h, grid: G.measure(p) }], 1000).cells[0], f = fit(c, b), X = v => f.x + v * f.k, Y = v => f.y + v * f.k;
    return [logo({ w: p.w, h: p.h, items: [{ part, x: 0, y: 0, s: 1 }] }, b, { op: 22 }, { x: X(c.ax), y: Y(c.ay), w: p.w * c.s * f.k, h: p.h * c.s * f.k, k: c.s * f.k }),
      ...c.lines.map(l => L(X(l.x1), Y(l.y1), X(l.x2), Y(l.y2), l.kind === 'guide' ? '#8A8A86' : GUIDE, .4, l.kind === 'axis' ? [4, 3] : undefined)),
      ...c.circles.map(o => O(X(o.x), Y(o.y), o.r * f.k, null, '#1D4ED8')), ...c.angles.map(a => T(X(a.x) + 3, Y(a.y) + 3, a.deg + '\u00B0', 7, { fill: GUIDE }))].map((s, i) => i ? { ...s, grid: true } : s);
  }
  function measured(n, X, parts, b) {         // lockup with every size counted in X
    const f = fit(n, inset(b, 56, 44)), at = i => ({ x: f.x + i.x * f.k, y: f.y + i.y * f.k, w: parts[i.part].w * i.s * f.k, h: parts[i.part].h * i.s * f.k });
    const out = [logo(n, b, { op: 25 }, f)], u = v => num(v / (X * f.k), 'X'), a = n.items.map(at).sort((p, q) => p.y - q.y), s = n.items.map(at).sort((p, q) => p.x - q.x);
    a.forEach(r => out.push(L(b.x, r.y, b.x + b.w, r.y, FAINT), L(b.x, r.y + r.h, b.x + b.w, r.y + r.h, FAINT)));
    out.push(...across(f.x, f.x + f.w, f.y + f.h + 26, u(f.w)), ...down(f.y, f.y + f.h, f.x + f.w + 40, u(f.h)));
    for (let i = 0; i + 1 < a.length; i++) if (a[i + 1].y - a[i].y - a[i].h > 1) out.push(...down(a[i].y + a[i].h, a[i + 1].y, f.x + f.w + 12, u(a[i + 1].y - a[i].y - a[i].h)));
    for (let i = 0; i + 1 < s.length; i++) if (s[i + 1].x - s[i].x - s[i].w > 1) out.push(...across(s[i].x + s[i].w, s[i + 1].x, f.y + f.h + 8, u(s[i + 1].x - s[i].x - s[i].w)));
    const seen = []; a.forEach(r => { if (a.length < 2) return; const n = seen.filter(o => r.y < o.y + o.h && o.y < r.y + r.h).length; seen.push(r); out.push(...down(r.y, r.y + r.h, f.x - 30 - 26 * n, u(r.h))); });
    return out;
  }
  function scale(part, p, unit, b, round, lang, ar, en) {   // the name counted in its own dots or strokes
    const f = fit(p, inset(b, 50, 90)), k = f.k, u = unit * k, nx = p.w / unit, ny = p.h / unit, out = [logo({ w: p.w, h: p.h, items: [{ part, x: 0, y: 0, s: 1 }] }, b, { op: 30 }, f)];
    const cell = (x, y, w, h) => round ? { t: 'poly', pts: [[x + w / 2, y], [x + w, y + h / 2], [x + w / 2, y + h], [x, y + h / 2]], fill: GUIDE } : R(x + .4, y + .4, w - .8, h - .8, GUIDE);
    for (let i = 0; i < Math.floor(nx); i++) out.push(cell(f.x + i * u, f.y + f.h + 22, u, u));
    for (let i = 0; i < Math.floor(ny); i++) out.push(cell(f.x + f.w + 16, f.y + f.h - (i + 1) * u, u, u));
    out.push(L(f.x, f.y, f.x + f.w + 16 + u, f.y, FAINT), L(f.x, f.y + f.h, f.x + f.w + 16 + u, f.y + f.h, FAINT));
    out.push(T(f.x + f.w / 2, f.y + f.h + 22 + u + 26, num(nx), 17, { b: true, al: 'center' }), ...say(lang, f.x + f.w / 2, f.y + f.h + 22 + u + 42, ar, en, 9, { al: 'center' }));
    out.push(T(f.x + f.w + 16 + u / 2, f.y - 10, num(ny), 13, { b: true, al: 'center' }));
    return out;
  }

  // Smallest safe size: lines stay 0.15 mm / 1 px and the name stays 2 mm / 9 px tall.
  function minimum(n, parts) {
    const names = n.items.filter(i => i.part[0] === 'n'), thin = Math.min(...n.items.map(i => thinnest(parts[i.part]) * i.s)), tall = names.length ? Math.min(...names.map(i => parts[i.part].h * i.s)) : n.h;
    const need = (line, name) => Math.max(line / thin, name / tall) * n.h;
    return { mm: Math.min(60, Math.ceil(need(.15, 2))), px: Math.min(240, Math.ceil(need(1, 9) / 2) * 2) };
  }

  // Every page this logo can have, in order.
  // list: Layout.lockups result. lang: ar | en | both. palette: optional, from colors.js.
  function guide(parts, list, lang) {
    const colors = logoColors(parts), accent = colors.slice().sort((a, b) => C.lch(b).c - C.lch(a).c)[0] || INK, ctx = { lang, accent }, plainList = list.filter(l => !/-tag$/.test(l.id));
    const main = first(plainList, ['side-left', 'side-2', 'side-1', 'names', 'name-1', 'name-2', 'icon']), tall = first(plainList, ['stacked', 'stacked-1', 'stacked-2']), wide = first(plainList, ['side-left', 'side-2', 'side-1']);
    const X = main.pad, out = [], add = (...a) => out.push(page(ctx, ...a)), colored = accent && C.lch(accent).c > .04;
    add('logo', 'الشعار', 'Logo', 'النسخة الأساسية من الشعار. هي الخيار الأول في كل تطبيق.', 'The primary version. Use it first, everywhere it fits.', b => [logo(main, inset(b, 70, 90))], true);
    if (parts.icon) add('icon-grid', 'بناء الأيقونة', 'Icon construction', 'كل خط ودائرة وزاوية هنا مقيسة من رسم الأيقونة نفسها.', 'Every line, circle and angle is measured from the drawing itself.', b => grid('icon', parts.icon, b), true);
    ['n1', 'n2'].filter(k => parts[k]).forEach(k => add('name-grid-' + k[1], 'بناء الاسم', 'Name construction', 'الاسم مضبوط على سطر واحد، وزواياه ودوائره من حروفه.', 'The name stands on one baseline. Angles and circles come from its letters.', b => {
      const p = parts[k], out = grid(k, p, inset(b, 0, 40)), a = out[0], base = a.cy - a.h / 2 + baseline(p) / p.h * a.h;
      return out.concat(L(b.x, base, b.x + b.w, base, GUIDE, 1.2), say(lang, b.x + b.w, base + 13, 'السطر', 'Baseline', 8, { al: 'right', fill: GUIDE }));
    }, true));
    if (tall) add('vertical', 'التكوين الرأسي', 'Vertical lockup', 'وحدة القياس هي ارتفاع الاسم، وكل المقاسات محسوبة بها.', 'The unit X is the height of the name. Every size is counted in it.', b => measured(tall, X, parts, b), true);
    if (wide) add('horizontal', 'التكوين الأفقي', 'Horizontal lockup', 'وحدة القياس نفسها، والأيقونة في وسط ارتفاع النص.', 'The same unit X. The icon is centred on the height of the text.', b => measured(wide, X, parts, b), true);
    if (plainList.length > 1) add('lockups', 'أشكال الشعار', 'Logo lockups', 'اختر الشكل الأنسب للمساحة المتاحة، ولا تركّب شكلًا جديدًا.', 'Pick the version that suits the space. Do not build new ones.', b => {
      const cols = plainList.length > 6 ? 3 : 2, r = Math.ceil(plainList.length / cols), w = (b.w - 14 * (cols - 1)) / cols, h = (b.h - 12 * (r - 1)) / r;
      return plainList.flatMap((l, i) => { const x = b.x + i % cols * (w + 14), y = b.y + Math.floor(i / cols) * (h + 12); return [R(x, y, w, h - 26, '#FFFFFF'), logo(l, inset(box(x, y, w, h - 26), 14, 9)), ...say(lang, x + w / 2, y + h - 14, l.label, EN[l.id], 8, { al: 'center' })]; });
    });
    add('clear', 'المساحة الآمنة', 'Clear space', 'اترك مساحة تساوي ارتفاع الاسم حول الشعار من كل الجهات.', 'Keep a space equal to the height of the name on every side.', b => {
      const set = [...new Set([main, tall].filter(Boolean))], h = (b.h - 24 * (set.length - 1)) / set.length;
      return set.flatMap((n, i) => {
        const f = fit({ w: n.w + 2 * X, h: n.h + 2 * X }, box(b.x, b.y + i * (h + 24), b.w, h)), m = X * f.k, q = [[0, 0], [f.w - m, 0], [0, f.h - m], [f.w - m, f.h - m]];
        return [R(f.x, f.y, f.w, f.h, '#FBE3D6'), R(f.x + m, f.y + m, f.w - 2 * m, f.h - 2 * m, '#FFFFFF'), ...q.flatMap(c => [R(f.x + c[0], f.y + c[1], m, m, '#F3BFA5'), T(f.x + c[0] + m / 2, f.y + c[1] + m / 2 + 3.5, 'X', Math.min(11, m * .5), { al: 'center', fill: GUIDE, b: true })]), logo(n, b, {}, { x: f.x + m, y: f.y + m, w: n.w * f.k, h: n.h * f.k, k: f.k })];
      });
    });
    const d = parts.n1 && dot(parts.n1);
    if (d) add('dots', 'ميزان النقط', 'Dot scale', 'وحدة القياس هنا هي نقطة الاسم نفسه، مثل ميزان الخط العربي.', 'The unit is the dot of the name itself, as in Arabic calligraphy.', b => scale('n1', parts.n1, d, b, true, lang, 'نقطة عرضًا', 'dots wide'), true);
    const latin = parts.n2 ? 'n2' : !d && parts.n1 ? 'n1' : null;
    if (latin) add('strokes', 'ميزان الحروف', 'Letter scale', 'وحدة القياس هي سماكة الحرف نفسه.', 'The unit is the stroke of the letters themselves.', b => scale(latin, parts[latin], stroke(parts[latin]), b, false, lang, 'سماكة عرضًا', 'strokes wide'), true);
    add('minimum', 'أصغر مقاس', 'Minimum size', 'محسوب من أرفع خط وأصغر اسم في الشعار. لا تستعمله أصغر من ذلك.', 'Worked out from the thinnest line and the smallest name. Never go below it.', b => {
      const set = [...new Set([main, tall, plainList.find(l => l.id === 'icon')].filter(Boolean))], w = b.w / set.length;
      return set.flatMap((n, i) => {
        const m = minimum(n, parts), c = box(b.x + i * w, b.y, w, b.h), x = c.x + w / 2, real = Math.min(m.mm * 72 / 25.4, 84, (w - 16) * n.h / n.w), k = real / n.h, y = b.y + 250;
        return [logo(n, inset(box(c.x, b.y, w, 190), 14, 20)), L(c.x + 14, b.y + 205, c.x + w - 14, b.y + 205, FAINT, .75), logo(n, b, {}, { x: x - n.w * k / 2, y: y - real / 2, w: n.w * k, h: real, k }),
          T(x, b.y + 340, m.mm + ' mm', 17, { b: true, al: 'center' }), ...say(lang, x, b.y + 355, 'ارتفاع الطباعة', 'Print height', 8.5, { al: 'center' }), T(x, b.y + 405, m.px + ' px', 17, { b: true, al: 'center' }), ...say(lang, x, b.y + 420, 'ارتفاع الشاشة', 'Screen height', 8.5, { al: 'center' })];
      });
    }, true);
    if (parts.icon) add('small', 'المساحات الصغيرة', 'Small spaces', 'الأيقونة وحدها تكفي حين لا يتسع المكان للاسم.', 'The icon works alone where the name does not fit.', b => {
      const n = plainList.find(l => l.id === 'icon'), s = 180, y = b.y + 40, bg = accent, ink = { ink: C.contrast('#FFFFFF', bg) >= 3 ? '#FFFFFF' : C.on(bg), paper: bg }, x2 = b.x + b.w - s, r = f => { const v = Math.hypot(n.w, n.h); return box(f.x + s / 2 - s * .4 * n.w / v, f.y + s / 2 - s * .4 * n.h / v, s * .8 * n.w / v, s * .8 * n.h / v); };
      const out = [R(b.x + 40, y, s, s, bg, { r: 40 }), logo(n, r({ x: b.x + 40, y }), ink), ...say(lang, b.x + 40 + s / 2, y + s + 22, 'أيقونة التطبيق', 'App icon', 9, { al: 'center' }), O(x2 - 40 + s / 2, y + s / 2, s / 2, bg), logo(n, r({ x: x2 - 40, y }), ink), ...say(lang, x2 - 40 + s / 2, y + s + 22, 'صورة الحساب', 'Profile picture', 9, { al: 'center' })];
      let x = b.x + b.w / 2 - 150; [16, 32, 64, 128].forEach(v => { const z = v * .75; out.push(logo(n, box(x, b.y + 400 - z, z, z)), T(x + z / 2, b.y + 418, v + ' px', 8, { al: 'center', fill: DIM })); x += z + 40; });
      return out.concat(say(lang, b.x + b.w / 2, b.y + 440, 'أيقونة الموقع', 'Favicon', 9, { al: 'center' }));
    });
    add('colors', 'ألوان الشعار', 'Logo colors', 'أكواد ألوان الشعار كما هي في الرسم.', 'The color codes of the logo, as drawn.', b => swatches(colors.slice(0, 6).map(hex => ({ hex, ar: C.name(hex)[0], en: C.name(hex)[1] })), b, lang));
    add('on-colors', 'الشعار فوق الألوان', 'Logo on colors', 'العلامة الخضراء تعني أن التباين 3 أو أكثر، فالشعار واضح.', 'A green mark means a contrast of 3 or more, so the logo reads clearly.', b => {
      const bgs = ['#FFFFFF', '#D4D4D0', ...(colored ? [accent] : []), '#5C5C58', '#0B0B0C'], rows = [...(colored ? [{}] : []), { ink: '#111111' }, { ink: '#FFFFFF' }], w = (b.w - 8 * (bgs.length - 1)) / bgs.length, h = Math.min(150, (b.h - 8 * (rows.length - 1)) / rows.length), y0 = b.y + (b.h - rows.length * h - 8 * (rows.length - 1)) / 2;
      return rows.flatMap((v, r) => bgs.flatMap((bg, i) => { const x = b.x + i * (w + 8), y = y0 + r * (h + 8), low = Math.min(...(v.ink ? [v.ink] : colors).map(c => C.contrast(c, bg)));
        return [R(x, y, w, h, bg), logo(main, inset(box(x, y, w, h), 10, 34), v.ink ? { ink: v.ink, paper: bg } : {}), ...mark(x + 14, y + h - 14, low >= 3), T(x + w - 7, y + h - 10, num(low), 8, { al: 'right', fill: C.on(bg) })]; }));
    });
    add('misuse', 'استخدامات خاطئة', 'Misuse', 'لا تغيّر الشعار بأي من هذه الطرق.', 'Do not change the logo in any of these ways.', b => {
      const w = (b.w - 28) / 3, h = (b.h - 20) / 2, far = X * 1.6, last = main.items[0].x > main.w / 2, pulled = main.items.length > 1 ? { ...main, w: main.w + far, items: main.items.map((it, i) => (i === 0) === last ? { ...it, x: it.x + far } : it) } : null;
      const cases = [['لا تمدّد الشعار', 'Do not stretch', B => [logo(main, B, { sx: 1.1, sy: .55 })]], ['لا تدوّر الشعار', 'Do not rotate', B => [logo(main, B, { rot: 16 })]], ['لا تغيّر الألوان', 'Do not recolor', B => [logo(main, B, { ink: C.lch(accent).h > 320 ? '#2FA84F' : '#E0218A', paper: '#FFFFFF' })]],
        ['لا تضعه على خلفية ضعيفة', 'No weak backgrounds', B => [logo(main, B, { ink: '#5A5A56', paper: '#464643' })], '#464643'], ['لا تضف ظلًا', 'Do not add a shadow', B => { const f = fit(main, B), o = f.h * .1; return [logo(main, B, { ink: '#B4B4B0', paper: '#B4B4B0' }, { ...f, x: f.x + o, y: f.y + o }), logo(main, B, {}, f)]; }],
        pulled ? ['لا تغيّر المسافات', 'Do not change the spacing', B => [logo(pulled, B)]] : ['لا تخفّف الشعار', 'Do not fade', B => [logo(main, B, { op: 25 })]]];
      return cases.flatMap((c, i) => { const x = b.x + i % 3 * (w + 14), y = b.y + Math.floor(i / 3) * (h + 20), t = h - 46; return [R(x, y, w, t, c[3] || '#FFFFFF'), ...c[2](inset(box(x, y, w, t), 26, 40)), ...mark(x + 14, y + t - 14, false), ...say(lang, x + w / 2, y + t + 18, c[0], c[1], 9.5, { al: 'center' })]; });
    });
    return number(out);
  }
  const number = pages => pages.map((p, i) => { const { number: n, ...q } = p; return { ...q, items: q.items.concat(T(n.x, n.y, String(i + 1).padStart(2, '0'), 11, { al: n.al, b: true, fill: DIM })) }; });

  const codes = (hex, x, y, fill, size = 8) => [['HEX', hex], ['RGB', C.rgb(hex).join(' ')], ['CMYK', C.cmyk(hex).join(' ')]].flatMap((r, i) => [T(x, y + i * size * 1.6, r[0], size * .85, { fill }), T(x + size * 3.6, y + i * size * 1.6, r[1], size, { fill, b: true })]);
  function swatches(list, b, lang) {          // equal columns, wrapped to rows of at most four
    const rows = Math.ceil(list.length / 4), per = Math.ceil(list.length / rows), h = (b.h - 10 * (rows - 1)) / rows;
    return list.flatMap((c, i) => {
      const r = Math.floor(i / per), n = Math.min(per, list.length - r * per), w = (b.w - 10 * (n - 1)) / n, x = b.x + i % per * (w + 10), y = b.y + r * (h + 10), ink = C.on(c.hex), small = w < 120;
      return [R(x, y, w, h, c.hex, C.contrast(c.hex, STAGE) < 1.15 ? { stroke: FAINT, sw: .75 } : {}), ...say(lang, x + 12, y + 24, c.ar, c.en, small ? 9 : 13, { fill: ink, b: true }), ...codes(c.hex, x + 12, y + h - 38, ink, small ? 7 : 9)];
    });
  }

  // Page lists side by side, four to a row
  function sheet(pages) {
    const GAP = 50, N = 4, rows = Math.ceil(pages.length / N), cols = Math.min(N, pages.length);
    return { W: cols * (PW + GAP) - GAP, H: rows * (PH + GAP) - GAP, cells: pages.map((p, i) => ({ name: String(i + 1).padStart(2, '0') + '-' + p.id, x: i % N * (PW + GAP), y: Math.floor(i / N) * (PH + GAP), w: PW, h: PH, items: p.items })) };
  }

  const api = { guide, sheet, page, label, number, logoColors, baseline, dot, stroke, minimum, swatches, codes, first, R, L, O, T, say, mark, box, inset, fit, logo, num, PW, PH, INK, DIM, FAINT, STAGE, GUIDE };
  if (typeof module !== 'undefined') module.exports = api; else root.Pages = api;
})(this);
