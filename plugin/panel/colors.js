// Pure color maths: palettes, names, contrast. No Illustrator calls here.
(function (root) {
  const rgb = hex => [1, 3, 5].map(i => parseInt(hex.substr(i, 2), 16));
  const hexOf = v => '#' + v.map(x => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, '0')).join('').toUpperCase();
  const lin = v => { v /= 255; return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); };
  const gam = v => 255 * (v <= .0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - .055);
  const cmyk = hex => { const v = rgb(hex).map(x => x / 255), k = 1 - Math.max(...v); return [...v.map(x => k === 1 ? 0 : (1 - x - k) / (1 - k)), k].map(x => Math.round(x * 100)); };
  const lum = hex => { const v = rgb(hex).map(lin); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; };
  const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };   // WCAG 2
  const on = hex => contrast(hex, '#FFFFFF') >= contrast(hex, '#111111') ? '#FFFFFF' : '#111111';
  const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return hexOf(x.map((v, i) => v + (y[i] - v) * t)); };

  // OKLCH: equal steps look equal, so harmonies keep their balance
  function lab(hex) {
    const [r, g, b] = rgb(hex).map(lin);
    const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
    return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s];
  }
  const lch = hex => { const [L, a, b] = lab(hex); return { l: L, c: Math.hypot(a, b), h: (Math.atan2(b, a) * 180 / Math.PI + 360) % 360 }; };
  function hex(l, c, h) {                    // chroma drops until the color exists on screen
    for (;; c -= .005) {
      const a = Math.cos(h * Math.PI / 180) * Math.max(c, 0), b = Math.sin(h * Math.PI / 180) * Math.max(c, 0);
      const L = Math.pow(l + .3963377774 * a + .2158037573 * b, 3), M = Math.pow(l - .1055613458 * a - .0638541728 * b, 3), S = Math.pow(l - .0894841775 * a - 1.291485548 * b, 3);
      const v = [4.0767416621 * L - 3.3077115913 * M + .2309699292 * S, -1.2684380046 * L + 2.6097574011 * M - .3413193965 * S, -.0041960863 * L - .7034186147 * M + 1.707614701 * S];
      if (c <= 0 || v.every(x => x > -.0005 && x < 1.0005)) return hexOf(v.map(x => gam(Math.max(0, x))));
    }
  }
  const far = (a, b) => { const x = lab(a), y = lab(b); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); };

  const HUES = [[12, 'وردي', 'Rose'], [40, 'أحمر', 'Red'], [68, 'برتقالي', 'Orange'], [88, 'عنبري', 'Amber'], [112, 'أصفر', 'Yellow'], [135, 'ليموني', 'Lime'], [165, 'أخضر', 'Green'],
    [200, 'فيروزي', 'Teal'], [235, 'سماوي', 'Sky'], [270, 'أزرق', 'Blue'], [292, 'نيلي', 'Indigo'], [320, 'بنفسجي', 'Violet'], [345, 'أرجواني', 'Magenta'], [361, 'وردي', 'Rose']];
  function name(x) {
    const { l, c, h } = lch(x);
    if (c < .035) return l > .985 ? ['أبيض', 'White'] : l > .9 ? ['ورقي', 'Paper'] : l > .7 ? ['رمادي فاتح', 'Light Grey'] : l > .42 ? ['رمادي', 'Grey'] : l > .24 ? ['فحمي', 'Charcoal'] : ['أسود', 'Black'];
    const n = HUES.find(q => h < q[0]);
    return l > .8 ? [n[1] + ' فاتح', 'Light ' + n[2]] : l < .42 ? [n[1] + ' داكن', 'Dark ' + n[2]] : [n[1], n[2]];
  }

  const RULES = { mono: [[0], 'لون واحد بدرجاته', 'Monochromatic'], analog: [[0, 32, -32], 'ألوان متجاورة', 'Analogous'], comp: [[0, 180], 'لونان متقابلان', 'Complementary'],
    split: [[0, 150, 210], 'متقابلة منقسمة', 'Split complementary'], tri: [[0, 120, 240], 'ثلاثية', 'Triadic'], tetra: [[0, 90, 180, 270], 'رباعية', 'Tetradic'] };
  const random = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

  // base: hex. First five: primary, paper, secondary, accent, ink. More colors walk the same hues.
  function palette(base, rule, count, seed) {
    const rnd = random(seed), b = lch(base), grey = b.c < .035, turns = RULES[rule][0], h0 = grey ? rnd() * 360 : b.h, c0 = grey ? .15 : Math.max(b.c, .07);
    const at = i => h0 + turns[i % turns.length] + (i && !(i % turns.length) ? 0 : (rnd() - .5) * 8), list = [];
    const add = (role, l, c, h) => {         // never two colors that look alike
      let x = hex(l, c, h);
      for (let k = 1; k < 200 && list.some(o => far(o.hex, x) < .045); k++) {   // first another lightness, then a quieter or stronger tone
        const step = k % 20, lap = Math.floor(k / 20);
        x = hex(Math.max(.16, Math.min(.97, l + (step % 2 ? 1 : -1) * Math.ceil(step / 2) * .045)), Math.max(0, c + (lap % 2 ? -1 : 1) * Math.ceil(lap / 2) * .05), h);
      }
      list.push({ hex: x, role });
    };
    list.push({ hex: base.toUpperCase(), role: 'primary' });
    add('primary', .965, .012, h0);
    add('secondary', b.l > .6 ? .45 : .62 + rnd() * .12, c0 * (grey ? 1 : .85), at(1));
    add('secondary', .74 + rnd() * .1, Math.max(c0, .13), at(turns.length > 2 ? 2 : turns.length - 1));
    add('neutral', b.l < .3 ? .5 : .23, .015, h0);
    for (let i = 5; i < count; i++) i % 5 === 0 ? add('neutral', .85 - i * .025, .012, h0) : add('secondary', .4 + rnd() * .45, c0 * (.6 + rnd() * .5), at(i));
    const seen = {};
    list.forEach(o => { const n = name(o.hex), k = seen[n[1]] = (seen[n[1]] || 0) + 1; o.ar = n[0]; o.en = n[1]; if (k > 1) { o.ar += ' ' + k; o.en += ' ' + k; } });
    return { rule, colors: list };
  }
  const ORDER = ['analog', 'comp', 'split', 'tri', 'tetra', 'mono'];
  const three = (base, rule, count, seed) => [0, 1, 2].map(i => palette(base, rule === 'auto' ? ORDER[(seed + i) % ORDER.length] : rule, count, seed * 31 + i * 7 + 1));

  // Surface shares. Five colors: 62/15/9/9/5; other counts shrink by the golden ratio.
  function shares(n) {
    if (n === 5) return [62, 15, 9, 9, 5];
    const w = Array.from({ length: n }, (_, i) => Math.pow(1.618, -Math.min(i, 7))), sum = w.reduce((a, b) => a + b, 0), out = w.map(x => Math.max(1, Math.round(x / sum * 100)));
    out[0] += 100 - out.reduce((a, b) => a + b, 0);
    return out;
  }

  // 20 fields, 5 ready sets each: lightness, chroma, hue, rule
  const F = (ar, en, sets) => ({ ar, en, sets: sets.split(' ').map(s => { const [l, c, h, r] = s.split(','); return { base: hex(l / 100, c / 100, +h), rule: r }; }) });
  const FIELDS = [
    F('تقنية', 'Technology', '52,20,262,comp 45,22,285,analog 60,14,220,split 35,12,265,mono 62,17,155,tri'),
    F('صحة وطب', 'Healthcare', '58,11,195,analog 55,14,240,comp 62,13,160,mono 48,10,215,split 65,12,20,analog'),
    F('مطاعم', 'Restaurants', '55,20,30,comp 65,18,50,analog 45,13,25,mono 72,16,75,split 48,11,140,comp'),
    F('مقاهي', 'Coffee', '38,6,50,mono 48,8,60,analog 55,10,70,comp 35,5,30,split 45,7,130,analog'),
    F('أزياء', 'Fashion', '22,2,20,comp 45,13,10,analog 70,7,30,mono 38,9,320,split 55,5,80,tri'),
    F('تجميل', 'Beauty', '68,13,5,analog 60,12,345,mono 75,8,40,comp 45,10,350,split 62,10,310,analog'),
    F('عقارات', 'Real estate', '35,8,250,comp 42,6,200,analog 50,8,75,mono 30,4,260,split 45,8,155,comp'),
    F('تعليم', 'Education', '55,17,255,split 70,17,70,comp 55,15,150,analog 48,18,290,tri 60,17,35,tetra'),
    F('أطفال', 'Kids', '72,16,85,tetra 65,19,20,tri 68,14,225,split 70,17,145,tetra 65,17,340,tri'),
    F('رياضة', 'Sports', '55,22,28,comp 50,22,265,split 75,19,125,analog 25,3,260,comp 68,19,48,tri'),
    F('مالية وبنوك', 'Finance', '35,10,255,comp 42,10,165,analog 30,7,275,split 50,12,240,mono 45,8,85,comp'),
    F('محاماة', 'Law', '28,6,260,comp 35,8,20,mono 40,6,80,analog 25,3,150,split 38,7,235,comp'),
    F('سياحة وسفر', 'Travel', '62,14,225,comp 70,16,60,split 60,12,190,analog 65,18,35,comp 55,13,245,tri'),
    F('سيارات', 'Automotive', '50,21,27,mono 25,2,250,comp 45,17,260,split 70,16,65,comp 40,3,230,analog'),
    F('زراعة', 'Agriculture', '50,13,142,analog 42,10,130,comp 65,15,120,split 48,8,70,analog 58,14,150,tri'),
    F('مقاولات', 'Construction', '75,17,80,comp 62,18,50,mono 40,5,250,comp 50,10,40,split 35,4,220,analog'),
    F('إعلام', 'Media', '52,24,300,analog 58,23,15,comp 48,20,275,tri 65,17,200,split 30,4,300,comp'),
    F('تسوق', 'Retail', '62,20,40,split 55,21,5,comp 52,17,165,analog 60,20,330,tri 50,19,258,comp'),
    F('عطور ومجوهرات', 'Perfume and jewelry', '68,10,82,comp 32,8,325,mono 28,5,160,split 60,8,60,analog 24,3,290,comp'),
    F('خيرية', 'Non-profit', '58,13,175,comp 62,17,42,analog 52,13,230,split 55,15,145,tri 58,17,15,mono')
  ];
  const ready = (field, count) => FIELDS[field].sets.map((s, i) => palette(s.base, s.rule, count, field * 17 + i + 1));

  const api = { rgb, cmyk, contrast, on, mix, lch, hex, far, name, palette, three, shares, ready, RULES, FIELDS };
  if (typeof module !== 'undefined') module.exports = api; else root.Colors = api;
})(this);
