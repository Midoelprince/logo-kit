const assert = require('assert'), { lockups, sheet } = require('../plugin/panel/layout.js');
const s = { icon: { w: 120, h: 120 }, n1: { w: 130, h: 40 }, n2: { w: 132, h: 32 }, t1: { w: 130, h: 12 }, t2: { w: 120, h: 9 } };
const pick = (...k) => Object.fromEntries(k.map(x => [x, s[x]])), count = (...k) => lockups(pick(...k)).length * 4;
assert.equal(count('icon', 'n1', 'n2'), 48); assert.equal(count('icon', 'n1', 'n2', 't1', 't2'), 92);
assert.equal(count('icon', 'n1'), 16); assert.equal(count('icon', 'n2'), 16); assert.equal(count('n1'), 4);
for (const l of lockups(s)) { // inside the box, and no two parts overlap
  const r = l.items.map(i => [i.x, i.y, i.x + s[i.part].w * i.s, i.y + s[i.part].h * i.s]);
  r.forEach((a, i) => { assert(a[0] > -1e-6 && a[1] > -1e-6 && a[2] < l.w + 1e-6 && a[3] < l.h + 1e-6, l.id);
    r.slice(i + 1).forEach(b => assert(a[2] <= b[0] + 1e-6 || b[2] <= a[0] + 1e-6 || a[3] <= b[1] + 1e-6 || b[3] <= a[1] + 1e-6, 'overlap ' + l.id)); });
}
assert(sheet(lockups(s)).H <= 12000);
const tall = { icon: { w: 5, h: 900 }, n1: { w: 4, h: 300 }, n2: { w: 4, h: 300 }, t1: { w: 4, h: 200 }, t2: { w: 4, h: 200 } };
const big = sheet(lockups(tall)); assert(big.H <= 12001 && big.W <= 12001);

const fake = require('./fake-ai'), ai = fake.create(), logo = require('./sample')(ai), dims = {};
const call = c => { const r = JSON.parse(ai.evalScript(c)); assert(r.ok, r.error); return r.data; };
assert.equal(JSON.parse(ai.evalScript('slkCapture("icon")')).ok, false);           // nothing selected
const before = JSON.stringify(logo.doc.layers[0].kids.map(k => k.geometricBounds));
for (const k of ['icon', 'n1', 'n2', 't1', 't2']) { logo.doc.selection = [logo[k]]; dims[k] = call(`slkCapture("${k}")`); }
assert.equal(dims.icon.shapes[0].fill, '#148c82');                                   // back shape first
const job = sheet(lockups(dims)); assert.equal(call(`slkBuild(${JSON.stringify(job)})`).count, 92);
const out = ai.app.activeDocument; assert.notEqual(out, logo.doc); assert.equal(out.artboards.length, 92);
const art = out.layers.find(l => l.name === 'Lockups').kids; assert.equal(art.length, 92); // masters removed
for (const g of art) { const a = out.artboards.find(x => x.name === g.name).artboardRect, b = g.geometricBounds;
  assert(Math.abs((a[0] + a[2]) - (b[0] + b[2])) < .1 && Math.abs((a[1] + a[3]) - (b[1] + b[3])) < .1, 'not centered ' + g.name); }
const wob = []; art.find(g => g.name.startsWith('01-') && g.name.endsWith('white-on-black')).kids[0].each(p => wob.push(p));
assert.deepEqual(wob.map(p => p.fillColor.red), [0, 255]);                           // hole stays open
assert.equal(JSON.stringify(logo.doc.layers[0].kids.map(k => k.geometricBounds)), before); // original intact

// ---- grid
const Grid = require('../plugin/panel/grid.js'), marsa = require('./marsa.json');
const near = (a, b, t) => assert(Math.abs(a - b) <= t, a + ' is not ' + b);
const K = 50 * .5523, ring = { w: 100, h: 100, shapes: [{ fill: '#000000', d: `M100 50C100 ${50 + K} ${50 + K} 100 50 100C${50 - K} 100 0 ${50 + K} 0 50C0 ${50 - K} ${50 - K} 0 50 0C${50 + K} 0 100 ${50 - K} 100 50Z` }] };
const rg = Grid.measure(ring); assert.equal(rg.circles.length, 1); near(rg.circles[0].r, 50, .1); near(rg.circles[0].x, 50, .1); assert.equal(rg.angles.length, 0);
const poly = p => 'M' + p[0].join(' ') + p.map((a, i) => { const b = p[(i + 1) % p.length]; return 'C' + [...a, ...b, ...b].join(' '); }).join('') + 'Z';
const tri = Grid.measure({ w: 100, h: 100, shapes: [{ fill: '#000000', d: poly([[0, 100], [100, 100], [100, 0]]) }] });
assert.deepEqual(tri.angles.map(a => a.deg), [45]); assert.equal(tri.circles.length, 0);
assert.equal(Grid.measure({ w: 10, h: 10, shapes: [] }).circles.length, 0);          // pictures only: edges and axes, no crash
for (const k in marsa) { const p = marsa[k], g = Grid.measure(p), U = Math.min(p.w, p.h);  // an invented logo with letters
  if (k[0] === 'n') assert(g.circles.length >= 5 && g.angles.length >= 4, k); if (k === 'icon') assert(g.circles.length >= 3 && !g.angles.length, k);
  const pts = p.shapes.flatMap(s => s.d.split(/[MCZ]/).filter(Boolean).map(c => c.split(' ').slice(-2).map(Number)));
  for (const c of g.circles) assert(pts.filter(q => Math.abs(Math.hypot(q[0] - c.x, q[1] - c.y) - c.r) < U * .01).length >= 2, 'circle off the drawing in ' + k);
  for (const n of [...g.lines.flatMap(l => [l.x1, l.y1, l.x2, l.y2]), ...g.angles.flatMap(a => [a.x, a.y])]) assert(isFinite(n)); }
const gjob = Grid.sheet(['icon', 'n1'].map(k => ({ part: k, w: dims[k].w, h: dims[k].h, grid: Grid.measure(dims[k]) })));
ai.app.activeDocument = out;                                                         // another file in front
assert.equal(call(`slkGrid(${JSON.stringify(gjob)})`).count, 2);
const gd = ai.app.activeDocument; assert.deepEqual(gd.layers.map(l => l.name), ['Grid', 'Logo', 'Backgrounds']);
assert.deepEqual(gd.artboards.map(a => a.name), ['grid-icon', 'grid-n1']); assert.equal(gd.layers[1].kids.length, 2);  // masters removed
{ const a = gd.artboards[0].artboardRect, b = gd.layers[1].kids.find(k => k.name === 'icon').geometricBounds, d = gd.layers[0].kids.find(k => k.name === 'grid-icon').kids.find(k => k.name === 'Circles').kids.slice(-1)[0].geometricBounds;
  near(a[0] + a[2], b[0] + b[2], .1); b.forEach((v, i) => near(v, d[i], 1)); }         // the round icon and its measured circle coincide
assert.equal(JSON.stringify(logo.doc.layers[0].kids.map(k => k.geometricBounds)), before);

assert(!require('fs').readFileSync(__dirname + '/../plugin/host/host.jsx', 'utf8').split('\n').some(l => /\?[^:?;,]*:[^;,]*\?[^:?;,]*:/.test(l.replace(/'[^']*'/g, ''))), 'ExtendScript misreads a chained ?:');

// ---- colors
const Colors = require('../plugin/panel/colors.js'), Pages = require('../plugin/panel/pages.js'), ColorPages = require('../plugin/panel/color-pages.js'), Tune = require('../plugin/panel/tune.js'), Preview = require('../plugin/panel/preview.js');
near(Colors.contrast('#000000', '#FFFFFF'), 21, .01); assert.deepEqual(Colors.cmyk('#FF0000'), [0, 100, 100, 0]); assert.deepEqual(Colors.cmyk('#000000'), [0, 0, 0, 100]);
assert.equal(Colors.FIELDS.length, 20); assert(Colors.FIELDS.every(f => f.sets.length === 5));
const sets = []; for (let f = 0; f < 20; f++) for (const n of [5, 20]) sets.push(...Colors.ready(f, n));
assert.equal(sets.length, 200); assert.equal(new Set(sets.filter(p => p.colors.length === 5).map(p => p.colors.map(c => c.hex).join())).size, 100);
for (const base of ['#000000', '#FFFFFF', '#FF0000', '#0F4C81']) for (const n of [5, 13, 20]) sets.push(...Colors.three(base, 'auto', n, 3));
for (const p of sets) { assert(p.colors.every(c => /^#[0-9A-F]{6}$/.test(c.hex) && c.ar && c.en)); p.colors.forEach((a, i) => p.colors.slice(i + 1).forEach(b => assert(Colors.far(a.hex, b.hex) > .04, a.hex + b.hex))); }
assert.deepEqual(Colors.shares(5), [62, 15, 9, 9, 5]); for (let n = 5; n <= 20; n++) assert.equal(Colors.shares(n).reduce((a, b) => a + b), 100);

// ---- pages
const bar = (x, y, w, h) => ({ fill: '#000000', d: poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]]) });
const dotted = { w: 200, h: 80, shapes: [bar(0, 40, 200, 20), bar(180, 60, 20, 20), bar(60, 0, 10, 10), bar(80, 0, 10, 10)] };
near(Pages.dot(dotted), 10, .01); near(Pages.baseline(dotted), 60, 1); assert.equal(Pages.dot(marsa.n2), 0); near(Pages.baseline(marsa.n2), marsa.n2.h, 3); near(Pages.stroke({ w: 120, h: 100, shapes: [bar(0, 0, 20, 100), bar(50, 0, 20, 100), bar(100, 0, 20, 100)] }), 20, .01);
const full = { icon: marsa.icon, n1: dotted, n2: marsa.n2 }, ids = (p, lang) => Pages.guide(p, lockups(p), lang).map(q => q.id);
assert.equal(ids(full, 'both').length, 15); assert(ids(full, 'ar').includes('dots') && ids(full, 'en').includes('strokes'));
assert.equal(ids({ icon: marsa.icon, n2: marsa.n2 }, 'ar').length, 13); assert(ids({ n1: marsa.n2 }, 'en').length >= 8); assert(ids({ icon: marsa.icon }, 'both').length >= 6);
const onPage = p => p.items.forEach(i => { for (const k in i) if (typeof i[k] === 'number') assert(isFinite(i[k]), p.id + ' ' + k);
  if (i.t === 'rect') assert(i.w > 0 && i.h > 0 && i.x > -.01 && i.y > -.01 && i.x + i.w < Pages.PW + .01 && i.y + i.h < Pages.PH + .01, 'outside ' + p.id);
  if (i.t === 'text') { assert(i.s && i.size > 0 && i.x >= 0 && i.x <= Pages.PW && i.y >= 0 && i.y <= Pages.PH, 'text outside ' + p.id + ' ' + i.s);
    assert(!/[\u0600-\u06FF].*[.،]$/.test(i.s) && !/[\u0600-\u06FF].*[A-Za-z]|[A-Za-z].*[\u0600-\u06FF]/.test(i.s), 'mixed direction: ' + i.s); } });
for (const lang of ['ar', 'en', 'both']) {
  const g = Pages.guide(full, lockups(full), lang), cp = [5, 12, 20].map(n => ColorPages.guide(Colors.three('#0F4C81', 'auto', n, 2)[0], lockups(full), lang)); cp.forEach(p => assert.equal(p.length, 10));
  [g, ...cp].flat().forEach(onPage);
  if (lang === 'en') assert(!g.concat(...cp).some(p => p.items.some(i => i.t === 'text' && /[\u0600-\u06FF]/.test(i.s)))); if (lang === 'ar') assert(!g.some(p => p.items.some(i => i.t === 'text' && /[a-z]{3}/.test(i.s)))); }
assert(!/NaN|undefined/.test(Preview.svg(Pages.guide(full, lockups(full), 'both')[1], full)));

// ---- tuned icon
const wonky = { w: 100, h: 100, shapes: [bar(0, 0, 21, 100), bar(40, 0, 19, 100), bar(80, 0, 20, 100), { fill: '#000000', d: poly([[21, 80], [40, 58], [40, 66], [21, 88]]) }] };
assert.equal(Tune.write(Tune.read(wonky.shapes[3].d)), wonky.shapes[3].d);
for (const p of [wonky, marsa.icon, marsa.n1, ring, tri && { w: 100, h: 100, shapes: [{ fill: '#000000', d: poly([[0, 100], [100, 100], [100, 0]]) }] }]) for (const v of Tune.versions(p)) {
  assert(v.shift < .08, v.kind + ' moved ' + v.shift); ['angles', 'gaps', 'widths'].forEach(k => assert(v.after[k] <= v.before[k], v.kind + ' ' + k + ' ' + JSON.stringify([v.before, v.after])));
  assert.deepEqual(v.pts.map(q => q.length), p.shapes.flatMap(s => Tune.read(s.d)).map(q => q.pts.length)); v.pts.flat(2).forEach(n => assert(isFinite(n))); }
// shapes that stood apart still stand apart
{ const apart = p => { const c = p.shapes.flatMap(s => Tune.read(s.d)); let m = Infinity; c.forEach((a, i) => c.slice(0, i).forEach(b => a.pts.forEach(q => b.pts.forEach(r => { m = Math.min(m, Math.hypot(q.a[0] - r.a[0], q.a[1] - r.a[1])); })))); return m; };
  const thin = { w: 100, h: 100, shapes: [bar(0, 0, 48.8, 100), bar(51.2, 0, 48.8, 100)] };
  for (const p of [marsa.icon, marsa.n1, thin]) for (const v of Tune.versions(p)) { assert(apart(v) >= apart(p) * .6, v.kind + ' closed a gap ' + apart(p) + ' ' + apart(v)); assert(v.bend < .16, v.kind + ' stretched a shape ' + v.bend); } }
// line icons: a perfectly level or upright line has no size on one axis (it used to give NaN, or never finish)
{ const pen = (d, sw) => ({ d, fill: null, stroke: '#000000', sw, eo: false }), icon = { w: 106, h: 106, other: 0, shapes: [pen('M3 3C3 3 103 3 103 3', 6), pen('M3 40C3 40 103 40 103 40', 6), pen('M3 3C3 3 3 103 3 103', 8), pen('M52 40C52 40 52 103 52 103', 6)] };
  for (const v of Tune.versions(icon)) { v.pts.flat(2).forEach(n => assert(isFinite(n))); assert(isFinite(v.shift)); assert.equal(v.before.widths, 2, 'stroke widths not counted'); } }
{ const v = Tune.version(wonky, 'square'); assert(v.after.widths < v.before.widths, 'strokes not evened'); }

// ---- the pages in the (fake) document
const live = {}; ['icon', 'n1', 'n2'].forEach(k => { live[k] = dims[k]; });
const book = [...Pages.guide(live, lockups(live), 'both'), ...ColorPages.guide(Colors.three('#148C82', 'comp', 6, 1)[0], lockups(live), 'both'), ...Tune.pages(live.icon, Tune.versions(live.icon), 'both')], pjob = Pages.sheet(book);
assert(pjob.W < 16000 && pjob.H < 16000);
for (const space of ['RGB', 'CMYK']) {
  logo.doc.documentColorSpace = space; assert.equal(call(`slkPages(${JSON.stringify(pjob)})`).count, book.length);
  const pd = ai.app.activeDocument, pages = pd.layers.find(l => l.name === 'Pages').kids; assert.equal(pd.artboards.length, book.length); assert.equal(pages.length, book.length);
  assert.deepEqual(pd.layers.map(l => l.name), ['Grid', 'Pages', 'Backgrounds']);
  book.forEach((p, i) => { const g = pages.find(q => q.name === pjob.cells[i].name), want = p.items.filter(s => !s.grid), a = pd.artboards[i].artboardRect; assert.equal(g.kids.length, want.length, p.id);
    want.forEach((s, j) => { const it = g.kids[want.length - 1 - j]; if (s.t !== 'logo' || s.rot || s.sx) return;      // same order, and every logo where the preview shows it
      const b = it.geometricBounds; near(b[0] - a[0], s.cx - s.w / 2, .2); near(a[1] - b[1], s.cy - s.h / 2, .2); near(b[2] - b[0], s.w, .3); }); });
  const texts = []; const walk = n => { if (n.typename === 'TextFrame') texts.push(n); n.kids.forEach(walk); }; pages.forEach(walk);
  assert(texts.every(t => !/[0-9]/.test(t.contents) || t.textRange.characterAttributes.digitSet === 'A')); }
// An icon that really changes: bars, a compound letter with a hole, an unpainted and an empty path, nested groups
{ const d = ai.app.documents.add('RGB', 400, 400), g = d.layers[0].groupItems.add(), inner = g.groupItems.add(), c = (x, y, w, h) => [[x, 300 - y], [x + w, 300 - y], [x + w, 300 - y - h], [x, 300 - y - h]].map(q => [q, q, q]);
  fake.mkPath(inner, c(0, 0, 21, 100)); fake.mkPath(inner, c(40, 0, 19, 100)); fake.mkPath(g, []); fake.mkPath(g, c(3, 3, 5, 5)).filled = false;
  const k = g.groupItems.add(); k.typename = 'CompoundPathItem'; fake.mkPath(k, c(80, 0, 40, 100)); fake.mkPath(k, c(101, 22, 9, 50));
  Object.assign(fake.mkPath(g, c(-20, -14, 160, 131)), { filled: false, stroked: true, strokeWidth: 8, strokeColor: ai.col('RGBColor', { red: 0, green: 0, blue: 0 }) });
  d.selection = [g]; const icon = call('slkCapture("icon")'), was = JSON.stringify(g.kids.map(q => q.geometricBounds)), vs = Tune.versions(icon); assert(vs.some(v => v.shift > .002), 'nothing moved');
  const job2 = Pages.sheet(Tune.pages(icon, vs, 'en')); assert.equal(call(`slkPages(${JSON.stringify(job2, (q, v) => q === 'shapes' ? undefined : v)})`).count, 3);
  const out = ai.app.activeDocument, pages = out.layers.find(l => l.name === 'Pages').kids, anchors = n => { const r = []; const walk = i => { if (i.typename === 'GroupItem') { i.kids.slice().reverse().forEach(walk); return; } if (i.typename === 'CompoundPathItem') { i.kids.forEach(q => r.push(q.pathPoints.map(z => z.anchor))); return; } if (i.pathPoints && i.pathPoints.length && (i.filled || i.stroked)) r.push(i.pathPoints.map(z => z.anchor)); }; walk(n); return r; };
  vs.forEach((v, i) => { const page = pages.find(q => q.name === job2.cells[i].name), logos = job2.cells[i].items.filter(q => q.t === 'logo'), drawn = page.kids.filter(q => q.name === 'Logo').reverse(), at = out.artboards[i].artboardRect; assert.equal(drawn.length, 3);
    [Tune.read(icon.shapes.filter(q => q.fill || q.stroke).map(q => q.d).join('')).map(q => q.pts.map(z => z.a)), v.pts, v.pts].forEach((want, n) => { const got = anchors(drawn[n]), L = logos[n]; assert.equal(got.length, want.length);
      got.forEach((path, a) => { assert.equal(path.length, want[a].length); path.forEach((q, b) => { near(q[0] - at[0], L.items[0].x + want[a][b][0] * L.items[0].s, .05); near(at[1] - q[1], L.items[0].y + want[a][b][1] * L.items[0].s, .05); }); }); }); });
  assert.equal(JSON.stringify(g.kids.map(q => q.geometricBounds)), was); }
logo.doc.documentColorSpace = 'RGB';
assert.equal(JSON.stringify(logo.doc.layers[0].kids.map(k => k.geometricBounds)), before);

// ---- automatic slots
{ const Assign = require('../plugin/panel/assign.js'), names = require('./names.json'), J = a => a.reduce((p, q) => [Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[2], q[2]), Math.max(p[3], q[3])]);
  const part = (g, h) => { const b = J(g.flat()), k = h / (b[3] - b[1]); return { w: (b[2] - b[0]) * k, h, g: g.map(s => s.map(q => [(q[0] - b[0]) * k, (q[1] - b[1]) * k, (q[2] - b[0]) * k, (q[3] - b[1]) * k])) }; };
  const leaf = marsa.icon.shapes.flatMap(s => Tune.read(s.d)).map(c => [J(c.pts.map(q => [...q.a, ...q.a]))]), icons = [leaf, [[[0, 0, 100, 100]]], [[[0, 0, 100, 100], [20, 20, 80, 80]], [[40, 40, 60, 60]]]];
  for (const [k, want] of [['ar', true], ['at', true], ['la', false], ['lt', false]]) for (const x of names[k]) assert.equal(Assign.arabic(x.g.map(s => ({ b: J(s), s }))) > .42, want, x.f + ' ' + x.w);
  let ok = 0, all = 0; const key = r => r && JSON.stringify(Object.keys(r).sort().map(k => [k, r[k]]));
  names.ar.forEach((a, i) => names.la.forEach((l, j) => icons.forEach(ic => { const p = { icon: part(ic, 85), n1: part(a.g, 52), n2: part(l.g, 48), t1: part(names.at[i % 2].g, 15), t2: part(names.lt[j % 2].g, 13) };
    for (const u of lockups(p).filter(u => u.id !== 'names' && !/^(name|icon)/.test(u.id))) { const leaves = [], truth = {};
      for (const it of u.items) for (const s of p[it.part].g) { const m = s.map(q => [it.x + q[0] * it.s, it.y + q[1] * it.s, it.x + q[2] * it.s, it.y + q[3] * it.s]); (truth[it.part] = truth[it.part] || []).push(leaves.length); leaves.push({ b: J(m), s: m }); }
      all++; if (key(Assign.assign(leaves)) === key(truth)) ok++;
      const b = J(leaves.map(q => q.b)), back = leaves.concat({ b: [b[0] - 30, b[1] - 30, b[2] + 30, b[3] + 30], s: [], rect: true }); assert.equal(key(Assign.assign(back)), key(Assign.assign(leaves)), 'background changed the result'); } })));
  console.log('automatic slots:', ok, 'of', all); assert(ok / all > .95, 'automatic slots ' + ok + '/' + all);
  assert.equal(Assign.assign([]), null);
  // wide, short icons: the drawing tells them from a line of text, and tight or colored letters stay a name
  { const bx = (x, y, w, h, c, p) => ({ b: [x, y, x + w, y + h], s: [[x, y, x + w, y + h]], c, p }), K = '#111111';
    const text = (g, h, y, c, tight) => { let end = null; return part(g, h).g.map((s, i) => { const b = J(s), dx = tight ? (end === null ? 0 : end - b[0]) : 0, m = s.map(q => [q[0] + dx, q[1] + y, q[2] + dx, q[3] + y]); end = J(m)[2]; return { b: J(m), s: m, c: c[i % c.length] }; }); };
    const check = (label, ic, want, c = [K], tight = false) => { const a = text(names.ar[0].g, 60, 80, [K]), l = text(names.la[0].g, 54, 160, c, tight), all = [...ic, ...a, ...l], map = Assign.assign(all), n = ic.length;
      const truth = { n1: a.map((_, i) => i + n), n2: l.map((_, i) => i + n + a.length) }; if (n) truth.icon = ic.map((_, i) => i); assert.equal(key(map), want ? key(truth) : key(null), label + ' ' + key(map)); };
    const ring = (x, c) => bx(x, 0, 50, 50, c), wave = c => [bx(0, 0, 130, 40, c, [[0, 12], [26, 0], [60, 16], [90, 2], [130, 12], [130, 40], [52, 34]])];
    check('chain', [ring(0, K), ring(33, K), ring(66, K)], true);
    check('two colors', [ring(0, '#1d4ed8'), bx(40, 10, 70, 40, '#22aa66')], true);
    check('mirrored shape', [bx(0, 0, 100, 34, K, [[50, 0], [100, 20], [50, 34], [0, 20]])], true);
    check('another color', wave('#1d4ed8'), true);
    check('mirrored, 40% of the name', [bx(0, 0, 110, 24, K, [[55, 0], [110, 14], [55, 24], [0, 14]])], true);
    check('same color, could be a word', wave(K), false);   // the user picks
    check('three squares', [0, 1, 2].map(i => bx(i * 60, 0, 50, 50, ['#1d4ed8', '#22aa66', '#f79e1b'][i])), true);
    check('no icon', [], true); check('colored letters', [], true, ['#1d4ed8', '#22aa66']); check('touching colored letters', [], true, ['#1d4ed8', '#22aa66'], true); }
  // through the host: nested groups, a background, a hidden piece and live text
  const d = ai.app.documents.add('RGB', 900, 900), root = d.layers[0].groupItems.add(), L = require('./sample')(ai); ai.app.activeDocument = d;
  for (const k of ['icon', 'n1', 'n2', 't1', 't2']) root.kids.push(L[k].copy(root));
  const live = root.kids[3], hid = fake.mkPath(root, [[0, 0], [5, 0], [5, -5]].map(q => [q, q, q])); live.typename = 'TextFrame'; live.contents = '\u0634\u0639\u0627\u0631'; hid.hidden = true;
  fake.mkPath(root, [[100, 700], [500, 700], [500, 100], [100, 100]].map(q => [q, q, q])); const was = JSON.stringify(root.kids.map(k => k.geometricBounds)), n = root.kids.length;
  d.selection = []; assert.equal(JSON.parse(ai.evalScript('slkScan()')).ok, false); d.selection = [root];
  const seen = call('slkScan()'), map = Assign.assign(seen); assert.deepEqual(Object.keys(map).sort(), ['icon', 'n1', 'n2', 't1', 't2']); assert.equal(seen.find(q => q.txt).txt, '\u0634\u0639\u0627\u0631');
  assert(seen.every(q => q.txt || /^#[0-9a-f]{6}$/.test(q.c)), 'the scan gives colors'); assert(seen.some(q => q.p) && seen.every(q => !q.p || q.p.every(p => p[0] > q.b[0] - 1 && p[0] < q.b[2] + 1 && p[1] > q.b[1] - 1 && p[1] < q.b[3] + 1)), 'points lie in the box');
  const got = call(`slkAssign(${JSON.stringify(map)})`); for (const k in got) { near(got[k].w, dims[k].w, .01); near(got[k].h, dims[k].h, .01); assert.equal(got[k].shapes.length, dims[k].shapes.length, k); }
  assert.equal(got.icon.shapes[0].fill, '#148c82');                                   // stacking order kept
  assert.equal(root.kids.length, n); assert.equal(JSON.stringify(root.kids.map(k => k.geometricBounds)), was); assert.equal(d.selection[0], root);
  assert.equal(call(`slkBuild(${JSON.stringify(job)})`).count, 92);
  for (const k of ['icon', 'n1', 'n2', 't1', 't2']) { ai.app.activeDocument = logo.doc; logo.doc.selection = [logo[k]]; call(`slkCapture("${k}")`); } }
// every message has its English
{ const h = require('fs').readFileSync(__dirname + '/../plugin/host/host.jsx', 'utf8'); for (const m of h.match(/SLK\.fail\('[^\n]*/g)) assert(!/[\u0600-\u06FF]/.test(m) || /[A-Za-z]{4}.*\);/.test(m.replace(/^.*?', '/, '')), m);
  for (const l of lockups(s)) assert(!/undefined/.test(Pages.label(l.id)), l.id); }

// ---- found by running 50 logos, from one disc to 1300 tiles, through every tab
{ const only = (name, f) => { try { f(); } catch (e) { e.message = name + ': ' + e.message; throw e; } };
  const circle = (x, y, r) => { const k = r * .5523, c = q => q.map(v => Math.round(v * 100) / 100).join(' '); return `M${c([x + r, y])}C${c([x + r, y + k, x + k, y + r, x, y + r])} ${c([x - k, y + r, x - r, y + k, x - r, y])} ${c([x - r, y - k, x - k, y - r, x, y - r])} ${c([x + k, y - r, x + r, y - k, x + r, y])}Z`; };
  only('fine pattern', () => {              // 72 circles around a centre: moving each to its own guide broke the pattern
    const p = { w: 200, h: 200, shapes: Array.from({ length: 72 }, (_, i) => ({ d: circle(100 + 50 * Math.cos(i * Math.PI / 36), 100 + 50 * Math.sin(i * Math.PI / 36), 50), fill: null, stroke: '#000000', sw: .75 })) }, old = p.shapes.flatMap(q => Tune.read(q.d));
    for (const v of Tune.versions(p)) { const now = v.shapes.flatMap(q => Tune.read(q.d)); now.forEach((q, i) => { const j = (i + 1) % 72, d = (l, k) => l[j].pts[0].a[k] - l[i].pts[0].a[k]; near(d(now, 0), d(old, 0), 3.2); near(d(now, 1), d(old, 1), 3.2); }); } });
  only('thin ring', () => { const p = { w: 200, h: 200, shapes: [{ d: circle(100, 100, 100) + circle(100, 100, 94), fill: '#000000', eo: true }, { d: circle(100, 100, 62) + circle(100, 100, 59), fill: '#000000', eo: true }, bar(70, 80, 60, 40)] };
    for (const v of Tune.versions(p)) { const [o, i] = Tune.read(v.shapes[0].d).map(q => q.pts[0].a[0]); assert(o - i > 3 && o - i < 9.1, v.kind + ' ring ' + (o - i)); } });
  only('leaning edge', () => { const v = Tune.version({ w: 100, h: 100, shapes: [{ d: poly([[0, 7], [100, 0], [100, 93], [0, 100]]), fill: '#000000' }] }, 'square'), q = Tune.read(v.shapes[0].d)[0].pts; assert(Math.abs(q[0].a[1] - q[1].a[1]) > 4, 'a 4 degree slant was flattened'); });
  only('speed', () => { const t = Date.now(); Tune.versions({ w: 300, h: 300, shapes: Array.from({ length: 900 }, (_, i) => ({ d: circle(5 + i % 30 * 10, 5 + Math.floor(i / 30) * 10, 2 + i % 3), fill: '#000000' })) }); assert(Date.now() - t < 15000, 'slow: ' + (Date.now() - t)); });
  only('stripes', () => { const m = require('../plugin/panel/assign.js').assign(require('./stripes.json')); assert(m && m.icon.join() === '0,1,2,3,4' && m.n1.join() === '5,6,7,8' && m.n2.join() === '9', JSON.stringify(m)); });   // five touching bands are one icon, not three names
  only('smallest size', () => { const wide = { icon: marsa.icon, n2: { w: 4000, h: 80, shapes: Array.from({ length: 40 }, (_, i) => bar(i * 100, 0, .5, 80)) } }; for (const p of Pages.guide(wide, lockups(wide), 'both')) p.items.forEach(i => { if (i.t === 'logo' && !i.rot) assert(i.cx - i.w / 2 > -1 && i.cx + i.w / 2 < Pages.PW + 1 && i.cy - i.h / 2 > -1 && i.cy + i.h / 2 < Pages.PH + 1, 'logo off page ' + p.id); }); });
  only('white logo', () => {               // drawn for a dark page: every lockup used to come out empty
    const d = ai.app.documents.add('RGB', 600, 600), white = ai.col('RGBColor', { red: 255, green: 255, blue: 255 }), it = ai.mkPath(d.layers[0], [[100, 200], [200, 200], [200, 100], [100, 100]].map(q => [q, q, q]), white);
    ['n1', 'n2', 't1', 't2', 'icon'].forEach(k => call(`slkClear("${k}")`)); d.selection = [it]; const p = call('slkCapture("icon")'); assert.equal(p.shapes[0].fill, '#000000');
    call(`slkBuild(${JSON.stringify(sheet(lockups({ icon: p })))})`); const seen = ai.app.activeDocument.layers.find(l => l.name === 'Lockups').kids.map(g => { let q = g; while (q.kids && q.kids.length) q = q.kids[0]; return q.fillColor.red; });
    assert.equal(seen.filter(v => v === 0).length, 2, seen.join()); assert.equal(seen.filter(v => v === 255).length, 2); assert.equal(it.fillColor.red, 255, 'source changed'); });
  only('mask', () => { const d = ai.app.documents.add('RGB', 600, 600), g = new ai.Node('GroupItem', d.layers[0]), sq = (x, y, w, h) => ai.mkPath(g, [[x, y], [x + w, y], [x + w, y - h], [x, y - h]].map(q => [q, q, q]), ai.col('RGBColor', { red: 200, green: 0, blue: 0 })); d.layers[0].kids.push(g);
    const m = sq(100, 200, 50, 50); m.clipping = true; m.filled = false; sq(0, 180, 300, 10); g.clipped = true; d.selection = [g]; const p = call('slkCapture("icon")'); assert.equal(p.w, 50); assert.equal(p.shapes[0].clip.length, 1); assert(/clip-path/.test(Preview.paths(p.shapes))); });
  // ---- one-ink versions: a face on a shield used to vanish into one black block
  const Mono = require('../plugin/panel/mono.js'), f = (d, fill, more) => ({ d, fill, stroke: null, sw: 0, eo: false, ...more }), sq = (x, y, w, h) => poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]]);
  const ink = (want, ...shapes) => only('one ink ' + want, () => assert.equal(Mono.plan({ w: 100, h: 100, shapes }), want));
  ink('0101', f(sq(0, 0, 100, 100), '#7f1d1d'), f(circle(50, 50, 35), '#ffd21e'), f(circle(38, 42, 5), '#222222'), f(circle(38, 42, 2), '#ffffff'));   // shield, face, eye, glint
  ink('04', f(circle(35, 50, 35), '#eb001b'), f(circle(65, 50, 35), '#1b5eeb'));                                    // sticks out: opening it would eat the outline, so a gap parts them
  ink('00', f(sq(0, 0, 100, 100), '#991b1b'), f(circle(50, 50, 30), '#7f1d1d'));                                     // nearly one color stays one
  ink('04', f(sq(0, 0, 100, 100), '#c1121f'), f(sq(0, 0, 100, 50), '#12355b'));                                      // half a flag
  ink('04', f(sq(0, 0, 50, 100), '#c1121f'), f(sq(50, 0, 50, 100), '#12355b'));                                      // side by side
  ink('00', f(sq(0, 0, 50, 100), '#c1121f'), f(sq(50, 0, 50, 100), '#c4161f'));                                      // one color: no gap
  ink('00', f(sq(0, 0, 45, 100), '#c1121f'), f(sq(55, 0, 45, 100), '#12355b'));                                      // apart already
  ink('00', f(sq(0, 0, 2, 100), '#c1121f'), f(sq(2, 0, 98, 100), '#12355b'));                                        // the gap would eat the thin one
  ink('015', f(circle(50, 50, 50), '#101820'), f(sq(25, 30, 25, 40), '#ffd21e'), f(sq(50, 30, 25, 40), '#ff6b6b'));  // two open ones are parted by ink
  ink('04', f(sq(0, 46, 100, 8), null, { stroke: '#c1121f', sw: 6 }), f(circle(50, 50, 20), '#12355b'));
  only('one ink, fine mosaic', () => assert(!/[4-7]/.test(Mono.plan({ w: 100, h: 100, shapes: Array.from({ length: 400 }, (_, i) => f(sq(i % 20 * 5, Math.floor(i / 20) * 5, 5, 5), ['#c1121f', '#12355b', '#ffd21e'][(i + Math.floor(i / 20)) % 3])) }))));
  only('gap on the page', () => {           // behind the front shape, in the opposite color, as wide as the preview draws it
    const d = ai.app.documents.add('RGB', 600, 600), L = d.layers[0], root = new ai.Node('GroupItem', L), put = (x, c) => ai.mkPath(root, [[x, 200], [x + 50, 200], [x + 50, 100], [x, 100]].map(v => [v, v, v]), ai.col('RGBColor', c)); L.kids.push(root);
    put(150, { red: 18, green: 53, blue: 91 }).name = 'front'; put(100, { red: 193, green: 18, blue: 31 }).name = 'back';
    ['n1', 'n2', 't1', 't2', 'icon'].forEach(k => call(`slkClear("${k}")`)); d.selection = [root]; const p = call('slkCapture("icon")'); assert.equal(Mono.of(p), '04');
    const j = sheet(lockups({ icon: p })); j.mono = { icon: '04' }; call(`slkBuild(${JSON.stringify(j)})`);
    const art = ai.app.activeDocument.layers.find(l => l.name === 'Lockups').kids.filter(g => !/color$/.test(g.name)); assert.equal(art.length, 3);
    art.forEach(a => { const k = []; const w = n => n.pathPoints ? k.push(n) : n.kids.forEach(w); w(a); assert.equal(k.map(n => n.name).join(), 'front,gap,back'); const H = k[2].geometricBounds;
      assert.equal(k[0].fillColor.red, k[2].fillColor.red); assert.notEqual(k[1].strokeColor.red, k[0].fillColor.red); assert(!k[1].filled); assert(Math.abs(k[1].strokeWidth - 2 * Mono.GAP * (H[1] - H[3])) < .001); });
    const svg = Preview.svg({ items: [{ t: 'logo', ink: '#FFFFFF', paper: '#000000', cx: 50, cy: 50, items: [{ part: 'icon', x: 0, y: 0, s: 1 }] }] }, { icon: p });
    assert.equal(svg.match(/<path/g).length, 3); assert(svg.includes(`stroke="#000000" stroke-width="${2 * Mono.GAP * 100}"`)); });
  ink('001', f(circle(50, 50, 50), '#222222'), f(circle(50, 50, 50), '#e0862b'), f(circle(50, 50, 20), '#12355b'));  // drawn twice in one place
  ink('00', f(circle(50, 50, 50), '#c1121f'), f(circle(50, 50, 49.5), '#ffd21e'));                                   // a hair is no outline
  ink('01', f(circle(50, 50, 50), '#e0862b'), f(circle(50, 50, 46), '#ffd21e'));
  ink('0100', f(circle(50, 50, 50), '#e0862b'), f(circle(50, 50, 46), '#ffd21e'), f(circle(50, 65, 14), '#ff323d'), f(circle(50, 65, 13) + circle(35, 35, 4) + circle(65, 35, 4), '#222222'));   // eyes and mouth in one path: the eyes decide
  ink('02', f(sq(0, 0, 100, 100), '#1c5eb9'), f('M20 50C20 50 80 50 80 50', null, { stroke: '#ffd21e', sw: 8 }));
  ink('2', f(sq(5, 5, 90, 90), '#b91c1c', { stroke: '#ffffff', sw: 10 }));
  ink('01', f(sq(0, 0, 100, 100), '#111111'), f(circle(50, 50, 30), '#ffffff'));                                     // as before: white opens
  only('one ink, long path', () => assert.equal(Mono.plan({ w: 100, h: 100, shapes: [f(poly(Array.from({ length: 20000 }, (_, i) => { const a = i * Math.PI / 1e4, r = 50 - i % 2; return [50 + r * Math.cos(a), 50 + r * Math.sin(a)]; })), '#111111')] }), '0'));
  only('one ink on the page', () => {       // the host walks the art itself: masks, compound paths and unpainted paths must not shift the digits
    const d = ai.app.documents.add('RGB', 600, 600), L = d.layers[0], rgb = (r, g, b) => ai.col('RGBColor', { red: r, green: g, blue: b }), put = (to, x, y, w, h, c, name) => { const q = ai.mkPath(to, [[x, y], [x + w, y], [x + w, y - h], [x, y - h]].map(v => [v, v, v]), c); q.name = name; return q; };
    const root = new ai.Node('GroupItem', L); L.kids.push(root);                                                      // front to back
    put(root, 140, 160, 20, 20, rgb(200, 30, 30), 'ink-top'); const none = put(root, 100, 200, 100, 100, rgb(0, 0, 0), 'none'); none.filled = false;
    const two = new ai.Node('CompoundPathItem', root); root.kids.push(two); put(two, 130, 170, 40, 40, rgb(255, 210, 30), 'paper-a'); put(two, 110, 190, 8, 8, rgb(255, 210, 30), 'paper-b');
    const g = new ai.Node('GroupItem', root); root.kids.push(g); g.clipped = true; const m = put(g, 100, 200, 100, 100, rgb(0, 0, 0), 'mask'); m.clipping = true; m.filled = false; put(g, 50, 250, 200, 200, rgb(127, 29, 29), 'ink-base');
    ['n1', 'n2', 't1', 't2', 'icon'].forEach(k => call(`slkClear("${k}")`)); d.selection = [root]; const p = call('slkCapture("icon")'); assert.equal(Mono.of(p), '0100');
    const j = sheet(lockups({ icon: p })); j.mono = { icon: Mono.of(p) }; call(`slkBuild(${JSON.stringify(j)})`);
    const art = ai.app.activeDocument.layers.find(l => l.name === 'Lockups').kids, tone = {}; art.forEach(a => { const o = tone[a.name.split('-').slice(1).join('-') || a.name] = []; const w = n => { if (/^(ink|paper)/.test(n.name)) o.push(n.name.split('-')[0] + n.fillColor.red); n.kids.forEach(w); }; w(a); });
    const all = Object.values(tone).map(o => [...new Set(o)].sort().join()); assert.equal(all.length, 4);
    assert(all.includes('ink0,paper255'), 'black: ' + all); assert(all.includes('ink255,paper0'), 'white on black: ' + all); assert(all.some(v => /^ink255,paper(99|100)$/.test(v)), 'white on gray: ' + all);
    const page = { items: [{ t: 'logo', ink: '#FFFFFF', paper: '#000000', cx: 50, cy: 50, items: [{ part: 'icon', x: 0, y: 0, s: 1 }] }] };
    assert.equal(Preview.svg(page, { icon: p }).match(/fill="(#\w+|none)"/g).map(v => v.slice(6, -1)).join(), '#FFFFFF,#000000,none,#FFFFFF'); });
  for (const k of ['icon', 'n1', 'n2', 't1', 't2']) { ai.app.activeDocument = logo.doc; logo.doc.selection = [logo[k]]; call(`slkCapture("${k}")`); } }

{ // files for the client: 3 inks x 3 formats for each lockup, each holding its own art only
  const { files } = require('../plugin/panel/layout.js'), A = ai.app, docs = A.documents.length, cells = files(lockups(dims)), mono = { icon: '01' };
  const open = () => call(`slkExportOpen(${JSON.stringify({ W: 500, H: 500, mono, ask: '?' })})`);
  logo.doc.name = 'شعار 50%.ai'; A.activeDocument = logo.doc;
  assert.equal(open().cancelled, true); assert.equal(A.documents.length, docs); assert.deepEqual(A.folders, {});
  A.pick = '/out'; assert.equal(open().folder, '/out/شعار 50- Logo Kit'); cells.forEach(c => assert.equal(call(`slkExport(${JSON.stringify(c)})`).files, 3)); call('slkExportClose()');
  const made = Object.entries(A.saved); assert.equal(cells.length, 69); assert.equal(made.length, 207);
  assert(A.saved['/out/شعار 50- Logo Kit/white/PNG/logo-50-side-arabic-tagline-white.png']);
  assert(A.documents.slice(docs).every(d => d.closed)); assert.equal(A.activeDocument, logo.doc); assert.equal(A.userInteractionLevel, 2);
  made.forEach(([f, v]) => { assert.equal(v.art.length, 1, f); const b = v.art[0].geometricBounds; b.forEach((x, i) => assert(Math.abs(x - v.rect[i]) < .01, f)); assert(Math.abs(Math.max(b[2] - b[0], b[1] - b[3]) - 500) < .01, f); });
  const tones = (id, ink) => { const o = []; A.saved[`/out/شعار 50- Logo Kit/${ink}/SVG/logo-50-${id}-${ink}.svg`].art[0].each(p => o.push(p.fillColor.red)); return o.join(); };   // front to back: the hole, then the disc
  assert.equal(tones('icon', 'black'), '0'); assert.equal(tones('icon', 'white'), '255'); assert(A.menu.includes('Live Pathfinder Merge'));   // the hole is open, not painted
  assert.equal(tones('icon', 'color'), '255,20');
  logo.doc.name = 'Marsa 2.ai'; assert.equal(open().folder, '/out/Marsa 2 Logo Kit'); assert.equal(open().folder, '/out/Marsa 2 Logo Kit 2');   // a second one never lands on the first
  call(`slkExport(${JSON.stringify(cells[0])})`); assert(A.saved['/out/Marsa 2 Logo Kit 2/color/PDF/marsa-2-stacked-color.pdf']);
  const bad = JSON.parse(ai.evalScript(`slkExport(${JSON.stringify({ ...cells[0], items: [{ part: 'gone', x: 0, y: 0, s: 1 }] })})`));   // a failure closes both documents
  assert.equal(bad.ok, false); assert(A.documents.slice(docs).every(d => d.closed)); assert.equal(A.userInteractionLevel, 2); assert.equal(JSON.parse(ai.evalScript(`slkExport(${JSON.stringify(cells[0])})`)).ok, false);
  logo.doc.name = 'sample.ai'; assert.equal(JSON.stringify(logo.doc.layers[0].kids.map(k => k.geometricBounds)), before);
}

fake.noCross = true;                                                                 // clipboard route
assert.equal(call(`slkBuild(${JSON.stringify(job)})`).count, 92);
const o2 = ai.app.activeDocument; assert.notEqual(o2, out); assert.equal(o2.layers.find(l => l.name === 'Lockups').kids.length, 92);
assert.equal(JSON.stringify(logo.doc.layers[0].kids.map(k => k.geometricBounds)), before);
console.log('all checks passed');
