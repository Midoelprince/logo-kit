// Small stand-in for Illustrator's object model: enough to run host.jsx outside Illustrator.
const vm = require('vm'), fs = require('fs'), path = require('path');
const col = (typename, o) => ({ typename, ...o });
let app, clip;
class Node { constructor(t, parent) { this.typename = t; this.parent = parent; this.name = ''; this.kids = []; }
  get layer() { let n = this; while (n.typename !== 'Layer') n = n.parent; return n; }
  get pageItems() { return this.kids; }
  get pathItems() { const me = this, a = this.kids.filter(k => k.typename === 'PathItem'), mkPath = (...v) => { const p = exports.mkPath(...v); me.kids.unshift(me.kids.pop()); return p; };   // new items land in front
    a.rectangle = (t, l, w, h) => mkPath(me, [[l, t], [l + w, t], [l + w, t - h], [l, t - h]].map(p => [p, p, p]));
    a.ellipse = (t, l, w, h) => mkPath(me, [[l + w, t - h / 2], [l + w / 2, t], [l, t - h / 2], [l + w / 2, t - h]].map(p => [p, p, p]));
    a.roundedRectangle = (t, l, w, h) => a.rectangle(t, l, w, h);
    a.add = () => { const p = mkPath(me, []); p.setEntirePath = v => { p.pathPoints = v.map(q => ({ anchor: q, leftDirection: q, rightDirection: q })); p.closed = false; }; p.pathPoints = []; return p; };
    return a; }
  get textFrames() { const me = this; const make = at => { const t = new Node('TextFrame', me); t.anchor = at; t.textRange = { characterAttributes: strict({ digitSet: 'D' }), paragraphAttributes: strict({}) }; me.kids.unshift(t); return t; }; return { add: make, pointText: make }; }
  rotate(deg, pos) { if (pos === false) { this.gradientAngle = deg; return; } const b = this.geometricBounds, cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2, c = Math.cos(deg * Math.PI / 180), s = Math.sin(deg * Math.PI / 180); this.map(([x, y]) => [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c]); }
  get groupItems() { const me = this; return { add() { const g = new Node('GroupItem', me); me.kids.unshift(g); return g; } }; }
  remove() { const a = this.parent.kids; a.splice(a.indexOf(this), 1); }
  each(f) { if (this.typename === 'PathItem') f(this); this.kids.forEach(k => k.each(f)); }
  copy(parent) { const n = new Node(this.typename, parent);
    for (const k of Object.keys(this)) if (!['kids', 'parent', 'pathPoints'].includes(k)) n[k] = this[k];
    if (this.pathPoints) n.pathPoints = this.pathPoints.map(p => ({ ...p }));
    n.kids = this.kids.map(k => k.copy(n)); return n; }
  get doc() { return this.layer.parent; }
  duplicate(target = this.parent, place) { if (place === 'AFTER') { const n = this.copy(target.parent), k = target.parent.kids; k.splice(k.indexOf(target) + 1, 0, n); return n; } // like the real one: across documents only onto a layer, and only from the active document
    if (target.doc !== this.doc && (exports.noCross || target.typename !== 'Layer' || app.activeDocument !== this.doc)) throw Error("an Illustrator error occurred: 1346458189 ('PARM')");
    const n = this.copy(target); place === 'END' ? target.kids.push(n) : target.kids.unshift(n); return n; }
  move(target, place) { this.remove(); if (place === 'BEFORE') { this.parent = target.parent; this.parent.kids.splice(this.parent.kids.indexOf(target), 0, this); return; } this.parent = target; place === 'END' ? target.kids.push(this) : target.kids.unshift(this); }
  createOutline() { this.typename = 'GroupItem'; return this; }
  map(f) { this.each(p => p.pathPoints.forEach(q => ['anchor', 'leftDirection', 'rightDirection'].forEach(k => { q[k] = f(q[k]); }))); }
  translate(dx, dy) { this.map(([x, y]) => [x + dx, y + dy]); }
  resize(sx, sy, a, b1, c, d, line) { const b = this.geometricBounds, cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2; this.map(([x, y]) => [cx + (x - cx) * sx / 100, cy + (y - cy) * sy / 100]); if (line) this.each(p => { p.strokeWidth *= line / 100; }); }
  get geometricBounds() { let b = [1e9, -1e9, -1e9, 1e9]; const add = (x, y) => { b = [Math.min(b[0], x), Math.max(b[1], y), Math.max(b[2], x), Math.min(b[3], y)]; };   // curves reach past their anchors
    this.each(p => p.pathPoints.forEach((a, i) => { const e = p.pathPoints[i + 1] || (p.closed && p.pathPoints[0]); add(...a.anchor); if (!e || (a.rightDirection === a.anchor && e.leftDirection === e.anchor)) return;
      const q = [a.anchor, a.rightDirection, e.leftDirection, e.anchor], at = (t, k) => { const u = 1 - t; return u * u * u * q[0][k] + 3 * u * u * t * q[1][k] + 3 * u * t * t * q[2][k] + t * t * t * q[3][k]; };
      [0, 1].forEach(k => { const A = -q[0][k] + 3 * q[1][k] - 3 * q[2][k] + q[3][k], B = 2 * (q[0][k] - 2 * q[1][k] + q[2][k]), C = q[1][k] - q[0][k], D = B * B - 4 * A * C;
        (Math.abs(A) < 1e-9 ? [-C / B] : D < 0 ? [] : [(-B + Math.sqrt(D)) / 2 / A, (-B - Math.sqrt(D)) / 2 / A]).forEach(t => { if (t > 0 && t < 1) add(at(t, 0), at(t, 1)); }); }); })); return b; }
  get visibleBounds() { let v = [1e9, -1e9, -1e9, 1e9]; this.each(p => { const b = p.geometricBounds, w = p.stroked ? p.strokeWidth / 2 : 0; v = [Math.min(v[0], b[0] - w), Math.max(v[1], b[1] + w), Math.max(v[2], b[2] + w), Math.min(v[3], b[3] - w)]; }); return v; } }
// Setting an undefined constant took the real Illustrator down, so here it throws
const strict = o => new Proxy(o, { set(t, k, v) { if (v === undefined) throw Error('undefined value for ' + String(k)); t[k] = v; return true; } });
exports.mkPath = mkPath;
function mkPath(parent, pts, fill = col('RGBColor', { red: 0, green: 0, blue: 0 })) {
  const p = new Node('PathItem', parent);
  Object.assign(p, { closed: true, filled: true, stroked: false, clipping: false, evenodd: false, fillColor: fill, strokeColor: col('NoColor'), strokeWidth: 1 });
  p.pathPoints = pts.map(([anchor, leftDirection, rightDirection]) => ({ anchor, leftDirection, rightDirection })); parent.kids.push(p); return p; }
function mkDoc(space, w, h) { const d = { name: 'Untitled', documentColorSpace: space, selection: [], closed: false, close() { d.closed = true; } };
  const put = (f, kind, o) => { if (app.activeDocument !== d) throw Error('not the active document'); if (kind !== 'PDF') f = f.replace(/[^\/]*$/, n => n.replace(/[^\w.-]/g, '-'));   // the real one rewrites exported names
    app.saved[f] = { kind, o, rect: d.artboards[0].artboardRect, art: d.layers.flatMap(l => l.kids).filter(k => { const r = d.artboards[0].artboardRect, b = k.visibleBounds; return b[2] > r[0] && b[0] < r[2] && b[1] > r[3] && b[3] < r[1]; }).map(k => k.copy(null)) }; };   // only what touches the artboard
  d.exportFile = (f, kind, o) => put(o.saveMultipleArtboards ? f.fsName.replace(/(\.\w+)$/, '-01$1') : f.fsName, kind, o); d.saveAs = (f, o) => { put(f.fsName, 'PDF', o); d.name = f.fsName.split('/').pop(); };
  d.layers = [new Node('Layer', d)]; d.layers.add = () => { const l = new Node('Layer', d); d.layers.unshift(l); return l; };
  d.artboards = [{ artboardRect: [0, h, w, 0], name: '' }]; d.artboards.add = r => d.artboards.push({ artboardRect: r, name: '' });
  d.gradients = { add: () => ({ gradientStops: [{}, {}] }) }; return d; }
exports.create = () => { const docs = []; docs.add = (s, w, h) => { const d = mkDoc(s, w, h); docs.push(d); app.activeDocument = d; return d; };
  app = { menu: [], redraw() {}, executeMenuCommand(c) { this.menu.push(c); const q = this.activeDocument.selection; if (!q || !q.length || q[0].doc !== this.activeDocument) throw Error('nothing selected in the active document');
      if (c === 'Live Outline Stroke') q[0].each(p => { if (!p.filled && (p.name === 'gap' || p.parent.name === 'gap')) { p.filled = true; p.fillColor = p.strokeColor; p.stroked = false; } }); },   // the cutting itself is only tried on the real Illustrator
    saved: {}, folders: {}, pick: null, userInteractionLevel: 2, documents: docs, textFonts: { getByName(n) { if (!/^SegoeUI/.test(n)) throw Error('no such font'); return { name: n }; } }, copy() { clip = app.activeDocument.selection.map(i => i.copy(null)); },
    paste() { const d = app.activeDocument; d.selection = clip.map(i => { const n = i.copy(d.activeLayer); d.activeLayer.kids.unshift(n); return n; }); } };
  function File(p) { this.fsName = p; this.name = p.split('/').pop(); this.rename = n => { const q = p.replace(/[^\/]*$/, n); if (q in app.saved) return false; app.saved[q] = app.saved[p]; delete app.saved[p]; return true; }; Object.defineProperty(this, 'exists', { get: () => p in app.saved }); }
  function Folder(p) { this.fsName = p; this.create = () => { const up = p.replace(/\/[^\/]*$/, ''); if (up !== app.pick && !app.folders[up]) return false; return app.folders[p] = true; }; Object.defineProperty(this, 'exists', { get: () => !!app.folders[p] }); }
  Folder.selectDialog = () => app.pick ? new Folder(app.pick) : null;
  const opts = function () { return strict({}); };
  const ctx = vm.createContext({ app, $: { sleep() {} }, File, Folder, ExportOptionsSVG: opts, ExportOptionsPNG24: opts, PDFSaveOptions: opts, ExportType: { SVG: 'SVG', PNG24: 'PNG' }, SVGCSSPropertyLocation: { PRESENTATIONATTRIBUTES: 4 }, SVGDocumentEncoding: { UTF8: 2 }, PDFCompatibility: { ACROBAT7: 7 }, UserInteractionLevel: { DONTDISPLAYALERTS: -1 }, CoordinateSystem: {}, ElementPlacement: { PLACEATEND: 'END', PLACEATBEGINNING: 'BEGIN', PLACEBEFORE: 'BEFORE', PLACEAFTER: 'AFTER' }, StrokeJoin: { ROUNDENDJOIN: 2 }, DocumentColorSpace: { RGB: 'RGB', CMYK: 'CMYK' }, Transformation: {}, SaveOptions: {}, GradientType: { LINEAR: 1 }, Justification: { LEFT: 1, RIGHT: 2, CENTER: 3 }, DigitSetType: { ARABIC_DIGITS: 'A' }, GradientColor: function () { this.typename = 'GradientColor'; },
    RGBColor: function () { this.typename = 'RGBColor'; }, CMYKColor: function () { this.typename = 'CMYKColor'; } });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../plugin/host/host.jsx'), 'utf8'), ctx);
  return { app, Node, mkPath, col, evalScript: c => vm.runInContext(c, ctx) }; };
