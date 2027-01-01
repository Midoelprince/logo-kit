// Illustrator side (ExtendScript, ES3). Reads the selected parts and draws the sheet.
var SLK = { parts: {}, step: '' };

SLK.str = function (v) {
  if (v === null || v === undefined) return 'null';
  if (typeof v === 'number') return isFinite(v) ? String(Math.round(v * 1000) / 1000) : '0';
  if (typeof v === 'boolean') return String(v);
  var i, a = [];
  if (v instanceof Array) {
    for (i = 0; i < v.length; i++) a.push(SLK.str(v[i]));
    return '[' + a.join(',') + ']';
  }
  if (typeof v === 'object') {
    for (i in v) if (v.hasOwnProperty(i)) a.push(SLK.str(i) + ':' + SLK.str(v[i]));
    return '{' + a.join(',') + '}';
  }
  return '"' + String(v).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/[\r\n\t]/g, ' ') + '"';
};
SLK.run = function (fn) {
  try { return SLK.str({ ok: true, data: fn() }); }
  catch (e) { return SLK.str({ ok: false, error: e.slk || (e.message + ' [' + SLK.step + ', line ' + e.line + ']'), en: e.en }); }
};
SLK.fail = function (msg, en) { var e = new Error(msg); e.slk = msg; e.en = en || msg; throw e; };

SLK.kids = function (g) {           // snapshot: live collections shift while we edit
  var a = []; for (var i = 0; i < g.pageItems.length; i++) a.push(g.pageItems[i]); return a;
};
SLK.isClip = function (it) {
  if (it.typename === 'PathItem') return it.clipping;
  return it.typename === 'CompoundPathItem' && it.pathItems.length > 0 && it.pathItems[0].clipping;
};
SLK.union = function (a, b) {
  if (!a) return b; if (!b) return a;
  return [Math.min(a[0], b[0]), Math.max(a[1], b[1]), Math.max(a[2], b[2]), Math.min(a[3], b[3])];
};
// Visible bounds that respect clipping masks (Illustrator's own include the hidden art).
SLK.bounds = function (it) {
  if (it.typename !== 'GroupItem') return SLK.isClip(it) ? it.geometricBounds : it.visibleBounds;
  var k = SLK.kids(it), i, b = null;
  if (it.clipped) for (i = 0; i < k.length; i++) if (SLK.isClip(k[i])) return k[i].geometricBounds;
  for (i = 0; i < k.length; i++) b = SLK.union(b, SLK.bounds(k[i]));
  return b;
};
SLK.outline = function (g) {
  var k = SLK.kids(g);
  for (var i = 0; i < k.length; i++) {
    if (k[i].typename === 'TextFrame') k[i].createOutline();
    else if (k[i].typename === 'GroupItem') SLK.outline(k[i]);
  }
};

// ---- color -------------------------------------------------------------
SLK.rgb = function (c) {            // any Illustrator color -> [r,g,b] 0..255, or null
  if (!c || c.typename === 'NoColor') return null;
  if (c.typename === 'RGBColor') return [c.red, c.green, c.blue];
  if (c.typename === 'GrayColor') { var g = 255 * (1 - c.gray / 100); return [g, g, g]; }
  if (c.typename === 'CMYKColor') {
    var k = 1 - c.black / 100;
    return [255 * (1 - c.cyan / 100) * k, 255 * (1 - c.magenta / 100) * k, 255 * (1 - c.yellow / 100) * k];
  }
  if (c.typename === 'SpotColor') {
    var s = SLK.rgb(c.spot.color) || [0, 0, 0], t = c.tint / 100;
    return [255 - (255 - s[0]) * t, 255 - (255 - s[1]) * t, 255 - (255 - s[2]) * t];
  }
  if (c.typename === 'GradientColor') return SLK.rgb(c.gradient.gradientStops[0].color);
  return [128, 128, 128];
};
SLK.hex = function (c) {
  var v = SLK.rgb(c), s = '#', h;
  if (!v) return null;
  for (var i = 0; i < 3; i++) { h = Math.round(v[i]).toString(16); s += h.length < 2 ? '0' + h : h; }
  return s;
};
SLK.isWhite = function (c) { var v = SLK.rgb(c); return !!v && Math.min(v[0], v[1], v[2]) > 240; };
SLK.neutral = function (cmyk, k) {  // k: 0 white .. 100 black
  var c;
  if (cmyk) { c = new CMYKColor(); c.cyan = 0; c.magenta = 0; c.yellow = 0; c.black = k; return c; }
  c = new RGBColor(); c.red = c.green = c.blue = Math.round(255 * (1 - k / 100)); return c;
};
// Ink replaces every color; shapes that open take the background, so details stay visible.
// plan: one digit per shape from mono.js (1 the fill opens, 2 the stroke opens, 3 both, plus 4 for a gap around it). Without it only white opens.
SLK.GAP = 0.016;                              // share of the long side, as in mono.js
SLK.paint = function (g, ink, paper, plan) {
  var at = 0, gap = 0, b;
  if (/[4-7]/.test(plan || '')) { b = SLK.bounds(g); gap = SLK.GAP * Math.max(b[2] - b[0], b[1] - b[3]); }
  function part(it, code) {                   // a wider copy behind the shape, in the opposite color, parts it from what it touches
    var h = it.duplicate(it, ElementPlacement.PLACEAFTER), k = h.typename === 'PathItem' ? [h] : h.pathItems, i, w;
    h.name = 'gap';
    for (i = 0; i < k.length; i++) {
      w = k[i].stroked ? k[i].strokeWidth : 0;
      if (w) b = code & 2; else b = code & 1;
      k[i].filled = false; k[i].stroked = true; k[i].strokeWidth = w + 2 * gap; k[i].strokeJoin = StrokeJoin.ROUNDENDJOIN; k[i].strokeColor = b ? ink : paper;
    }
  }
  function opens(code, bit, color) { if (code === null) return SLK.isWhite(color); return (code & bit) !== 0; }
  function one(p, code) {
    if (p.filled) p.fillColor = opens(code, 1, p.fillColor) ? paper : ink;
    if (p.stroked) p.strokeColor = opens(code, 2, p.strokeColor) ? paper : ink;
  }
  function next() { var c = null; if (plan && at < plan.length) c = Number(plan.charAt(at)); at++; return c; }
  function walk(it) {                         // same walk as SLK.shapes, so the digits line up
    var i, k, c;
    if (it.typename === 'GroupItem') { k = SLK.kids(it); for (i = k.length - 1; i >= 0; i--) walk(k[i]); }
    else if (it.typename === 'CompoundPathItem') { k = it.pathItems; if (k.length && !k[0].clipping) { c = next(); if (c & 4) part(it, c); for (i = 0; i < k.length; i++) one(k[i], c); } }
    else if (it.typename === 'PathItem' && !it.clipping) { c = next(); if (c & 4) part(it, c); one(it, c); }
  }
  walk(g);
};

// ---- reading a part ----------------------------------------------------
SLK.pathData = function (p, ox, oy) {
  var pts = p.pathPoints, n = pts.length, i, a, b, d;
  if (!n) return '';
  function xy(q) { return (Math.round((q[0] - ox) * 100) / 100) + ' ' + (Math.round((oy - q[1]) * 100) / 100); }
  d = 'M' + xy(pts[0].anchor);
  for (i = 1; i < n + (p.closed ? 1 : 0); i++) {
    a = pts[i - 1]; b = pts[i % n];
    d += 'C' + xy(a.rightDirection) + ' ' + xy(b.leftDirection) + ' ' + xy(b.anchor);
  }
  return d + (p.closed ? 'Z' : '');
};
SLK.shapes = function (it, ox, oy, out, clip) {   // front-to-back in, back-to-front out. clip: outlines of the masks around it, for the previews
  var i, j, k, d = '', p, q;
  if (it.typename === 'GroupItem') {
    k = SLK.kids(it);
    if (it.clipped) for (i = 0; i < k.length; i++) if (SLK.isClip(k[i])) {
      if (k[i].typename === 'PathItem') d = SLK.pathData(k[i], ox, oy); else { q = k[i].pathItems; for (j = 0; j < q.length; j++) d += SLK.pathData(q[j], ox, oy); }
      clip = (clip || []).concat(d); break;
    }
    for (i = k.length - 1; i >= 0; i--) SLK.shapes(k[i], ox, oy, out, clip);
    return;
  }
  if (it.typename === 'CompoundPathItem') {
    if (!it.pathItems.length) return;
    p = it.pathItems[0]; for (i = 0; i < it.pathItems.length; i++) d += SLK.pathData(it.pathItems[i], ox, oy);
  } else if (it.typename === 'PathItem') { p = it; d = SLK.pathData(it, ox, oy); }
  else { out.other++; return; }
  if (p.clipping) return;
  d = { d: d, fill: p.filled ? SLK.hex(p.fillColor) : null, stroke: p.stroked ? SLK.hex(p.strokeColor) : null,
    sw: p.stroked ? p.strokeWidth : 0, eo: p.evenodd ? true : false };
  if (clip) d.clip = clip;
  if ((p.filled && d.fill && !SLK.isWhite(p.fillColor)) || (p.stroked && d.stroke && !SLK.isWhite(p.strokeColor))) out.color = true;
  out.list.push(d);
};
SLK.group = function (items, parent) {      // copies into one group, same stacking order
  var g = parent.groupItems.add();
  for (var i = 0; i < items.length; i++) items[i].duplicate(g, ElementPlacement.PLACEATEND);
  SLK.outline(g);
  return g;
};

// Brings one part into the new document. Illustrator refuses to duplicate loose items straight into
// a group of another document, so: group them in the source, send that group to the layer, clean up.
SLK.bring = function (part, doc, layer) {
  var g, n = layer.pageItems.length, why = '', s;
  app.activeDocument = part.doc;
  g = SLK.group(part.items, part.items[0].layer);
  try { g.duplicate(layer, ElementPlacement.PLACEATBEGINNING); } catch (e) { why = e.message; }
  try {
    if (layer.pageItems.length === n) {       // refused: go through the clipboard
      app.activeDocument = part.doc;
      part.doc.selection = [g]; app.copy();
      app.activeDocument = doc; doc.activeLayer = layer; doc.selection = null; app.paste();
      s = doc.selection;
      if (!s || !s.length) SLK.fail('duplicate: ' + why + ' / paste: empty');
      s[0].move(layer, ElementPlacement.PLACEATBEGINNING);
    }
  } catch (e2) { app.activeDocument = part.doc; g.remove(); throw e2; }
  app.activeDocument = part.doc; g.remove(); part.doc.selection = null;
  app.activeDocument = doc;
  return layer.pageItems[0];
};

SLK.selected = function (ar, en) {
  app.coordinateSystem = CoordinateSystem.DOCUMENTCOORDINATESYSTEM;
  if (!app.documents.length) SLK.fail('افتح ملف الشعار أولًا.', 'Open the logo file first.');
  var sel = app.activeDocument.selection, items = [], i;
  if (!sel || sel.typename === 'TextRange') SLK.fail('اخرج من تحرير النص، ثم حدّد الجزء بأداة التحديد.', 'Leave text editing, then select the part with the Selection tool.');
  for (i = 0; i < sel.length; i++) items.push(sel[i]);
  if (!items.length) SLK.fail(ar, en);
  return items;
};
SLK.capture = function (slot, items, doc) {
  var b, i, s, dark, out = { list: [], other: 0, color: false }, g = SLK.group(items, items[0].layer);
  try {
    b = SLK.bounds(g);
    if (!b || b[2] - b[0] < 0.01 || b[1] - b[3] < 0.01) SLK.fail('الجزء المحدد فارغ.', 'The selected part is empty.');
    SLK.shapes(g, b[0], b[1], out);
  } catch (e) { g.remove(); throw e; }   // no bare try/finally: unreliable in ExtendScript
  g.remove();
  dark = !out.color && !out.other;              // a part drawn only in white, for a dark page: black here, or every white page would look empty
  if (dark) for (i = 0; i < out.list.length; i++) { s = out.list[i]; if (s.fill) s.fill = '#000000'; if (s.stroke) s.stroke = '#000000'; }
  SLK.parts[slot] = { items: items, doc: doc, dark: dark };
  return { w: b[2] - b[0], h: b[1] - b[3], shapes: out.list, other: out.other, file: doc.name };
};
function slkCapture(slot) {
  return SLK.run(function () {
    var items = SLK.selected('حدّد الجزء على الصفحة أولًا، ثم اضغط مكانه على الورقة.', 'Select the part on the page first, then press its place on the sheet.');
    var doc = app.activeDocument, data = SLK.capture(slot, items, doc);
    doc.selection = items;
    return data;
  });
}

// ---- automatic slots: the panel gets the box of every piece, decides, then names the pieces of each slot
SLK.leaf = function (it) {
  var b, i, p, q, n, side, flat, edge = 0, out = { s: [] };
  function down(r) { return [r[0], -r[1], r[2], -r[3]]; }
  function look(paths) {                    // color, and the points of a wide piece: they tell a wide icon from a word
    var j, k, a, n = 0;
    if (!paths.length) return;
    a = paths[0]; if (a.filled) out.c = SLK.hex(a.fillColor); else if (a.stroked) out.c = SLK.hex(a.strokeColor);
    if (b[2] - b[0] < 1.2 * (b[1] - b[3])) return;
    for (j = 0; j < paths.length; j++) n += paths[j].pathPoints.length;
    if (n > 300) return;
    out.p = [];
    for (j = 0; j < paths.length; j++) for (k = 0; k < paths[j].pathPoints.length; k++) { a = paths[j].pathPoints[k].anchor; out.p.push([a[0], -a[1]]); }
  }
  function outlines(g) {
    var k = SLK.kids(g), j;
    for (j = 0; j < k.length; j++) {
      if (k[j].typename === 'GroupItem') outlines(k[j]);
      else if (k[j].typename === 'CompoundPathItem') for (i = 0; i < k[j].pathItems.length; i++) out.s.push(down(k[j].pathItems[i].geometricBounds));
      else out.s.push(down(k[j].geometricBounds));
    }
  }
  if (it.typename === 'TextFrame') {        // measured on an outlined copy: the frame's own box includes empty space
    if (!/\S/.test(it.contents)) return null;
    p = it.duplicate().createOutline(); b = SLK.bounds(p); outlines(p); p.remove(); out.txt = it.contents;
  } else b = SLK.bounds(it);
  if (!b) return null;
  if (it.typename === 'CompoundPathItem') for (i = 0; i < it.pathItems.length; i++) out.s.push(down(it.pathItems[i].geometricBounds));
  if (it.typename === 'CompoundPathItem') look(it.pathItems); else if (it.typename === 'PathItem') look([it]);
  if (it.typename === 'PathItem') {
    n = it.pathPoints.length; q = it.geometricBounds;
    for (i = 0; i < n; i++) {
      p = it.pathPoints[i].anchor;
      side = Math.min(Math.abs(p[0] - q[0]), Math.abs(p[0] - q[2])) < 0.01; flat = Math.min(Math.abs(p[1] - q[1]), Math.abs(p[1] - q[3])) < 0.01;
      if ((side && flat) || (n === 8 && (side || flat))) edge++;
    }
    out.rect = edge === n && (n === 4 || n === 8);   // plain or rounded: a background when it holds all the rest
  }
  out.b = down(b);
  return out;
};
function slkScan() {
  return SLK.run(function () {
    var items = SLK.selected('حدّد الشعار كله على الصفحة أولًا، ثم اضغط «توزيع تلقائي».', 'Select the whole logo on the page first, then press Auto-fill.'), i, list = [];
    SLK.scan = { doc: app.activeDocument, sel: items, items: [] };
    function walk(it) {
      var k, j, q;
      if (it.hidden || (it.typename === 'PathItem' && (it.guides || (!it.filled && !it.stroked)))) return;
      if (it.typename === 'GroupItem' && !it.clipped) { k = SLK.kids(it); for (j = 0; j < k.length; j++) walk(k[j]); return; }
      if (list.length >= 1500) SLK.fail('التحديد فيه قطع كثيرة جدًا. حدّد كل جزء واضغط مكانه على الورقة.', 'The selection has too many pieces. Select each part and press its place on the sheet.');
      q = SLK.leaf(it); if (q) { list.push(q); SLK.scan.items.push(it); }
    }
    for (i = 0; i < items.length; i++) walk(items[i]);
    SLK.scan.doc.selection = items;
    return list;
  });
}
function slkAssign(map) {                   // { icon: [piece numbers], ... } -> the same data slkCapture gives, for each slot
  return SLK.run(function () {
    var slot, i, a, out = {}, s = SLK.scan, old = SLK.parts;
    SLK.parts = {};
    try {
      for (slot in map) if (map.hasOwnProperty(slot)) {
        a = []; for (i = 0; i < map[slot].length; i++) a.push(s.items[map[slot][i]]);
        out[slot] = SLK.capture(slot, a, s.doc);
      }
    } catch (e) { SLK.parts = old; throw e; }
    s.doc.selection = s.sel;
    return out;
  });
}
function slkClear(slot) { delete SLK.parts[slot]; return SLK.run(function () { return true; }); }

// ---- drawing -----------------------------------------------------------
// New document with one outlined copy (master) of each part; the caller draws, then calls SLK.finish.
SLK.open = function (job, layerName, only) {
  app.coordinateSystem = CoordinateSystem.DOCUMENTCOORDINATESYSTEM;
  var key, first = null, space, e = { masters: {}, mono: job.mono || {} };
  for (key in SLK.parts) if (SLK.parts.hasOwnProperty(key)) first = first || SLK.parts[key];
  if (!first) SLK.fail('حدّد أجزاء الشعار أولًا.', 'Select the logo parts first.');
  try { space = first.doc.documentColorSpace; }
  catch (e1) { SLK.fail('ملف الشعار أُغلق. افتحه وحدّد الأجزاء من جديد.', 'The logo file was closed. Open it and select the parts again.'); }

  e.from = first.doc; e.cmyk = space === DocumentColorSpace.CMYK; e.doc = app.documents.add(space, 800, 600);
  e.bg = e.doc.layers[0]; e.bg.name = 'Backgrounds';
  e.art = e.doc.layers.add(); e.art.name = layerName;
  var ar = e.doc.artboards[0].artboardRect;
  e.X0 = (ar[0] + ar[2] - job.W) / 2; e.Y0 = (ar[1] + ar[3] + job.H) / 2;
  try {
    for (key in SLK.parts) if (SLK.parts.hasOwnProperty(key) && (!only || only[key])) { SLK.step = 'copy ' + key; e.masters[key] = SLK.bring(SLK.parts[key], e.doc, e.art); if (SLK.parts[key].dark) SLK.paint(e.masters[key], SLK.neutral(e.cmyk, 100), SLK.neutral(e.cmyk, 100)); }
  } catch (e2) {
    e.doc.close(SaveOptions.DONOTSAVECHANGES);
    SLK.fail('تعذّر نسخ أجزاء الشعار. ربما تغيّرت أو حُذفت، فحدّدها من جديد. [' + SLK.step + ': ' + e2.message + ']', 'Could not copy the logo parts. They may have changed or been deleted, so select them again. [' + SLK.step + ': ' + e2.message + ']');
  }
  return e;
};
SLK.board = function (e, i, c, paper) {       // artboard i with its background
  var ab = [e.X0 + c.x, e.Y0 - c.y, e.X0 + c.x + c.w, e.Y0 - c.y - c.h], r;
  if (i === 0) e.doc.artboards[0].artboardRect = ab; else e.doc.artboards.add(ab);
  e.doc.artboards[e.doc.artboards.length - 1].name = c.name;
  r = e.bg.pathItems.rectangle(ab[1], ab[0], c.w, c.h);
  r.stroked = false; r.filled = true; r.fillColor = paper;
};
SLK.place = function (e, part, target, x, y, s, pts) {   // scaled copy, its top left corner at x,y of the sheet
  var g = e.masters[part].duplicate(target, ElementPlacement.PLACEATEND), b;
  g.name = part;
  if (pts) SLK.reshape(g, pts);
  g.resize(s * 100, s * 100, true, true, true, true, s * 100, Transformation.CENTER);
  b = SLK.bounds(g);
  g.translate(e.X0 + x - b[0], e.Y0 - y - b[1]);
  return g;
};
SLK.painted = function (p) { return (p.filled && SLK.rgb(p.fillColor)) || (p.stroked && SLK.rgb(p.strokeColor)); };   // what SLK.shapes gives a color
// Moves the points of a copy to the tuned positions. Same walk as SLK.shapes, so the lists line up.
SLK.reshape = function (g, pts) {
  var b = SLK.bounds(g), at = 0;
  function one(p) {
    if (!p.pathPoints.length) return;
    var list = pts[at++], i, q, n;
    if (!list || list.length !== p.pathPoints.length) SLK.fail('تغيّرت الأيقونة بعد تحديدها. حدّدها من جديد.', 'The icon changed after you selected it. Select it again.');
    for (i = 0; i < list.length; i++) {
      q = p.pathPoints[i]; n = list[i];
      q.anchor = [b[0] + n[0], b[1] - n[1]]; q.leftDirection = [b[0] + n[2], b[1] - n[3]]; q.rightDirection = [b[0] + n[4], b[1] - n[5]];
    }
  }
  function walk(it) {
    var i, k;
    if (it.typename === 'GroupItem') { k = SLK.kids(it); for (i = k.length - 1; i >= 0; i--) walk(k[i]); }
    else if (it.typename === 'CompoundPathItem') { k = it.pathItems; if (k.length && !k[0].clipping && SLK.painted(k[0])) for (i = 0; i < k.length; i++) one(k[i]); }
    else if (it.typename === 'PathItem' && !it.clipping && SLK.painted(it)) one(it);
  }
  walk(g);
};
SLK.finish = function (e) {
  for (var key in e.masters) if (e.masters.hasOwnProperty(key)) e.masters[key].remove();
  e.bg.locked = true;
  e.doc.selection = null;
};

function slkBuild(job) {
  return SLK.run(function () {
    var i, j, c, it, art, g, e = SLK.open(job, 'Lockups');
    var white = SLK.neutral(e.cmyk, 0), black = SLK.neutral(e.cmyk, 100), gray = SLK.neutral(e.cmyk, 61);
    var style = {
      'color': { bg: white }, 'black': { bg: white, ink: black },
      'white-on-gray': { bg: gray, ink: white }, 'white-on-black': { bg: black, ink: white }
    };
    for (i = 0; i < job.cells.length; i++) {
      c = job.cells[i]; SLK.step = 'draw ' + c.name;
      SLK.board(e, i, c, style[c.color].bg);
      art = e.art.groupItems.add(); art.name = c.name;
      for (j = 0; j < c.items.length; j++) {
        it = c.items[j]; g = SLK.place(e, it.part, art, it.x, it.y, it.s);
        if (style[c.color].ink) SLK.paint(g, style[c.color].ink, style[c.color].bg, e.mono[it.part]);
      }
    }
    SLK.finish(e);
    return { count: job.cells.length };
  });
}

// ---- files for the client: the panel asks for one lockup at a time, so it can show how far it is.
// The art is put together in one throwaway document and saved from another that holds nothing else, so every file is clean.
SLK.quiet = function (fn) {                   // a question from Illustrator would stop the whole run
  var was = app.userInteractionLevel, r;
  app.userInteractionLevel = UserInteractionLevel.DONTDISPLAYALERTS;
  try { r = fn(); } catch (e) { app.userInteractionLevel = was; throw e; }
  app.userInteractionLevel = was; return r;
};
SLK.endExport = function () {
  var e = SLK.exp; SLK.exp = null;
  if (!e) return;
  try { e.doc.close(SaveOptions.DONOTSAVECHANGES); } catch (e2) {}
  try { app.activeDocument = e.from; } catch (e3) {}
};
SLK.dir = function (path) {
  var d = new Folder(path);
  if (!d.exists && !d.create()) SLK.fail('تعذّر إنشاء مجلد. اختر مكانًا تملك حق الكتابة فيه. ' + path, 'Could not create a folder. Pick a place you can write to. ' + path);
  return d;
};
SLK.save = function (doc, path, ext) {
  var o, f = new File(path);
  function set(k, v) { if (v !== undefined) o[k] = v; }   // an undefined constant can crash Illustrator
  if (ext === 'SVG') {
    o = new ExportOptionsSVG(); o.embedRasterImages = true;
    set('cssProperties', SVGCSSPropertyLocation.PRESENTATIONATTRIBUTES); set('documentEncoding', SVGDocumentEncoding.UTF8);
    o.saveMultipleArtboards = true; o.artboardRange = '1';   // leaves out what lies off the artboard, and adds -01 to the name
    doc.exportFile(f, ExportType.SVG, o);
    o = new File(path.replace(/\.svg$/, '-01.svg')); if (o.exists) o.rename(f.name);
  } else if (ext === 'PNG') {
    o = new ExportOptionsPNG24(); o.transparency = true; o.antiAliasing = true; o.artBoardClipping = true;
    o.horizontalScale = 400; o.verticalScale = 400;      // the long side is 500 pt, so 2000 pixels
    doc.exportFile(f, ExportType.PNG24, o);
  } else {
    o = new PDFSaveOptions(); o.preserveEditability = false; o.generateThumbnails = false; o.viewAfterSaving = false;
    set('compatibility', PDFCompatibility.ACROBAT7); o.artboardRange = '1';
    doc.saveAs(f, o);
  }
  if (!new File(path).exists) SLK.fail('لم يُحفظ الملف: ' + path, 'The file was not saved: ' + path);
};
// Opened details become real holes: Merge cuts what lies under them, then they are taken away. Works on a copy,
// and keeps the painted version when the result leaves the old box or loses half of it.
SLK.punch = function (doc, g, ink) {
  var n = g.duplicate(), was = SLK.bounds(g), now;
  function apply(it, name) { doc.selection = null; doc.selection = [it]; app.executeMenuCommand(name); app.executeMenuCommand('expandStyle'); return doc.selection[0]; }
  function crop(it) {                         // Merge drops clipping masks, so each one cuts its art first
    var k = SLK.kids(it), j, to, top = null;
    for (j = 0; j < k.length; j++) if (k[j].typename === 'GroupItem') crop(k[j]);
    if (!it.clipped) return;
    if (it.pageItems.length < 2) { it.remove(); return; }   // expanding leaves masks with nothing in them
    to = it.parent.groupItems.add(); to.move(it, ElementPlacement.PLACEBEFORE);
    k = SLK.kids(it);                         // a mask of several shapes cannot be released in place, so its art moves to a plain group
    for (j = 0; j < k.length; j++) { if (!top && SLK.isClip(k[j])) top = k[j]; else k[j].move(to, ElementPlacement.PLACEATEND); }
    if (!top) throw new Error('mask');
    top.move(to, ElementPlacement.PLACEATBEGINNING);        // Crop cuts by the front shape, and a mask can sit behind its art
    if (top.typename === 'PathItem') top.clipping = false; else top.pathItems[0].clipping = false;
    apply(to, 'Live Pathfinder Crop');
  }
  function open(p) { return !p.clipping && p.filled && SLK.hex(p.fillColor) !== ink; }
  function walk(it) {
    var k = SLK.kids(it), j, t;
    for (j = 0; j < k.length; j++) {
      t = k[j].typename;
      if (t === 'GroupItem') walk(k[j]);
      else if (t === 'CompoundPathItem' ? k[j].pathItems.length && open(k[j].pathItems[0]) : t === 'PathItem' && open(k[j])) k[j].remove();
    }
  }
  try {
    n = apply(n, 'Live Outline Stroke'); crop(n);
    n = apply(n, 'Live Pathfinder Merge'); walk(n); now = SLK.bounds(n);
    if (now[0] < was[0] - 1 || now[1] > was[1] + 1 || now[2] > was[2] + 1 || now[3] < was[3] - 1 || (now[2] - now[0]) * 2 < was[2] - was[0] || (now[1] - now[3]) * 2 < was[1] - was[3]) throw new Error('box');
  } catch (e) { try { n.remove(); } catch (e1) {} doc.selection = null; return null; }
  g.remove(); doc.selection = null;
  return n;
};
// The parts at 500 pt (about the size of the files, so the cut is as fine as they are), a colour, a black and a white
// copy of each, prepared once and parked right of the artboard. Every lockup is drawn and saved in this one document:
// carrying each one to a second document made Illustrator refuse edits and crash after 30 to 90 lockups.
SLK.inks = function (e) {
  var keys = [], key, i, j, t, m, n, b, was, f, plan, k, ink, colors = ['black', 'white'];
  e.cut = {}; app.activeDocument = e.doc;     // menu commands act on the active document
  for (key in e.masters) if (e.masters.hasOwnProperty(key)) keys.push(key);
  for (i = 0; i < keys.length; i++) {
    m = e.masters[keys[i]]; b = SLK.bounds(m); f = 500 / Math.max(b[2] - b[0], b[1] - b[3]);
    m.resize(f * 100, f * 100, true, true, true, true, f * 100, Transformation.CENTER);
    b = SLK.bounds(m); m.translate(e.X0 + 1000 - b[0], e.Y0 - b[1]); e.cut[keys[i]] = { f: f, dx: 0, dy: 0, solid: 0 };
    plan = e.mono[keys[i]];
    for (j = 0; j < 2; j++) {
      k = j ? 0 : 100; ink = SLK.neutral(e.cmyk, k); key = keys[i] + '-' + colors[j]; SLK.step = 'ink ' + key;
      m = e.masters[keys[i]].duplicate(e.art, ElementPlacement.PLACEATEND);
      was = SLK.bounds(m); SLK.paint(m, ink, SLK.neutral(e.cmyk, 100 - k), plan); n = null;
      if (/[1-7]/.test(plan)) for (t = 0; t < 3 && !n; t++) {
        if (t) { app.redraw(); $.sleep(500); }   // just after Illustrator starts, a menu command can do nothing
        n = SLK.punch(e.doc, m, SLK.hex(ink));
      }
      if (n) m = n;
      b = SLK.bounds(m); e.masters[key] = m;
      e.cut[key] = { f: f, dx: b[0] - was[0], dy: was[1] - b[1], solid: /[1-7]/.test(plan) && !n ? 1 : 0 };   // an opened rim makes the art smaller
    }
  }
};
function slkExportOpen(job) {
  return SLK.run(function () {
    SLK.endExport();                          // left over from a panel that was closed halfway
    var e, name, path, n = 1, at = Folder.selectDialog(job.ask);
    if (!at) return { cancelled: true };
    return SLK.quiet(function () {
      e = SLK.open(job, 'Lockups'); SLK.exp = e;
      try {
        e.bg.name = 'Logo';
        name = e.from.name.replace(/\.[^.]*$/, '');
        e.name = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');   // Illustrator rewrites other letters and spaces in exported names
        if (!/[a-z]/.test(e.name)) e.name = e.name ? 'logo-' + e.name : 'logo';
        path = at.fsName + '/' + name.replace(/[%\\\/:*?"<>|]/g, '-') + ' Logo Kit'; e.path = path;
        while (new Folder(e.path).exists) { n++; e.path = path + ' ' + n; }   // never over an earlier export
        SLK.inks(e);
        return { folder: SLK.dir(e.path).fsName };
      } catch (e1) { SLK.endExport(); throw e1; }
    });
  });
}
function slkExport(c) {
  return SLK.run(function () {
    var e = SLK.exp, i, q, k, z, g, solid = 0, ext = ['SVG', 'PNG', 'PDF'];   // PDF last: saving as PDF renames the document
    if (!e) SLK.fail('توقف التصدير. ابدأه من جديد.', 'The export stopped. Start it again.');
    return SLK.quiet(function () {
      try {
        SLK.step = 'export ' + c.name; app.activeDocument = e.doc;
        g = e.bg.groupItems.add(); g.name = c.name;
        for (i = 0; i < c.items.length; i++) {
          q = c.items[i]; k = q.part + (c.color === 'color' ? '' : '-' + c.color); z = e.cut[k] || { f: 1, dx: 0, dy: 0, solid: 0 };
          SLK.place(e, k, g, q.x + z.dx * q.s / z.f, q.y + z.dy * q.s / z.f, q.s / z.f);
          if (z.solid) solid = 1;
        }
        e.doc.artboards[0].artboardRect = SLK.bounds(g);
        SLK.dir(e.path + '/' + c.color);
        for (i = 0; i < ext.length; i++) {
          SLK.step = 'export ' + c.name + ' ' + ext[i];
          SLK.save(e.doc, SLK.dir(e.path + '/' + c.color + '/' + ext[i]).fsName + '/' + e.name + '-' + c.name + '.' + ext[i].toLowerCase(), ext[i]);
        }
        g.remove();
        return { files: ext.length, solid: solid };
      } catch (e1) { SLK.endExport(); throw e1; }
    });
  });
}
function slkExportClose() { return SLK.run(function () { SLK.quiet(SLK.endExport); return true; }); }

// The measured grid over a faded copy of each part; the grid sits in its own layer.
function slkGrid(job) {
  return SLK.run(function () {
    var i, j, c, q, p, g, lines, circles, angles, only = {}, e;
    for (i = 0; i < job.cells.length; i++) only[job.cells[i].part] = true;
    e = SLK.open(job, 'Logo', only);
    var layer = e.doc.layers.add(); layer.name = 'Grid';
    function ink(rgb, cmyk) {
      var k = e.cmyk ? new CMYKColor() : new RGBColor();
      if (e.cmyk) { k.cyan = cmyk[0]; k.magenta = cmyk[1]; k.yellow = cmyk[2]; k.black = 0; }
      else { k.red = rgb[0]; k.green = rgb[1]; k.blue = rgb[2]; }
      return k;
    }
    var pink = ink([224, 33, 138], [0, 95, 0]), blue = ink([27, 156, 216], [80, 20, 0]),
      orange = ink([240, 138, 0], [0, 50, 100]), green = ink([18, 161, 80], [80, 0, 90]);
    var tone = { edge: pink, axis: pink, guide: blue, slope: orange };
    function pen(path, color) { path.filled = false; path.stroked = true; path.strokeWidth = 0.75; path.strokeColor = color; }

    for (i = 0; i < job.cells.length; i++) {
      c = job.cells[i]; SLK.step = 'draw ' + c.name;
      SLK.board(e, i, c, SLK.neutral(e.cmyk, 0));
      SLK.place(e, c.part, e.art, c.ax, c.ay, c.s).opacity = 30;
      g = layer.groupItems.add(); g.name = c.name;
      lines = g.groupItems.add(); lines.name = 'Lines';
      circles = g.groupItems.add(); circles.name = 'Circles';
      angles = g.groupItems.add(); angles.name = 'Angles';
      for (j = 0; j < c.lines.length; j++) {
        q = c.lines[j]; p = (q.kind === 'slope' ? angles : lines).pathItems.add();
        p.setEntirePath([[e.X0 + q.x1, e.Y0 - q.y1], [e.X0 + q.x2, e.Y0 - q.y2]]);
        pen(p, tone[q.kind]); if (q.kind === 'axis') p.strokeDashes = [6, 4];
      }
      for (j = 0; j < c.circles.length; j++) {
        q = c.circles[j]; pen(circles.pathItems.ellipse(e.Y0 - q.y + q.r, e.X0 + q.x - q.r, 2 * q.r, 2 * q.r), green);
      }
      for (j = 0; j < c.angles.length; j++) {
        q = c.angles[j]; p = angles.textFrames.add(); p.contents = q.deg + '\u00B0';
        p.textRange.characterAttributes.size = c.size; p.textRange.characterAttributes.fillColor = orange;
        p.position = [e.X0 + q.x + 4, e.Y0 - q.y + c.size];
      }
      if (!lines.pageItems.length) lines.remove();
      if (!circles.pageItems.length) circles.remove();
      if (!angles.pageItems.length) angles.remove();
    }
    SLK.finish(e);
    return { count: job.cells.length };
  });
}

// ---- guide pages: draws the steps listed by pages.js, color-pages.js and tune.js
SLK.font = function (names) {
  for (var i = 0; i < names.length; i++) { try { return app.textFonts.getByName(names[i]); } catch (e) {} }
  return null;                                // the document's own font
};
SLK.hexColor = function (e, hex) {
  if (e.inks[hex]) return e.inks[hex];
  var r = parseInt(hex.substr(1, 2), 16), g = parseInt(hex.substr(3, 2), 16), b = parseInt(hex.substr(5, 2), 16), c, k;
  if (e.cmyk) {
    c = new CMYKColor(); k = 1 - Math.max(r, g, b) / 255; c.black = k * 100;
    c.cyan = k === 1 ? 0 : (1 - r / 255 - k) / (1 - k) * 100; c.magenta = k === 1 ? 0 : (1 - g / 255 - k) / (1 - k) * 100; c.yellow = k === 1 ? 0 : (1 - b / 255 - k) / (1 - k) * 100;
  } else { c = new RGBColor(); c.red = r; c.green = g; c.blue = b; }
  e.inks[hex] = c; return c;
};
SLK.drawStep = function (e, to, q, x0, y0) {  // x0,y0: top left corner of the page in the document
  var p, i, a, c;
  function pt(v) { return [x0 + v[0], y0 - v[1]]; }
  function dress(it) {
    if (q.fill) { it.filled = true; it.fillColor = SLK.hexColor(e, q.fill); } else it.filled = false;
    if (q.stroke) { it.stroked = true; it.strokeColor = SLK.hexColor(e, q.stroke); it.strokeWidth = q.sw || 1; } else it.stroked = false;
  }
  if (q.t === 'rect') {
    p = q.r ? to.pathItems.roundedRectangle(y0 - q.y, x0 + q.x, q.w, q.h, q.r, q.r) : to.pathItems.rectangle(y0 - q.y, x0 + q.x, q.w, q.h);
    dress(p);
  } else if (q.t === 'circle') {
    p = to.pathItems.ellipse(y0 - q.y + q.r, x0 + q.x - q.r, 2 * q.r, 2 * q.r); dress(p);
  } else if (q.t === 'line') {
    p = to.pathItems.add(); p.setEntirePath([pt([q.x1, q.y1]), pt([q.x2, q.y2])]); dress(p);
    if (q.dash) p.strokeDashes = q.dash;
  } else if (q.t === 'poly') {
    a = []; for (i = 0; i < q.pts.length; i++) a.push(pt(q.pts[i]));
    p = to.pathItems.add(); p.setEntirePath(a); p.closed = true; dress(p);
  } else if (q.t === 'grad') {
    a = e.doc.gradients.add(); a.type = GradientType.LINEAR;
    a.gradientStops[0].color = SLK.hexColor(e, q.from); a.gradientStops[a.gradientStops.length - 1].color = SLK.hexColor(e, q.to);
    c = new GradientColor(); c.gradient = a;
    p = to.pathItems.rectangle(y0 - q.y, x0 + q.x, q.w, q.h); p.stroked = false; p.filled = true; p.fillColor = c;
    if (q.angle) p.rotate(q.angle, false, false, true, false, Transformation.CENTER);   // turns the gradient only
  } else if (q.t === 'text') {
    p = to.textFrames.pointText(pt([q.x, q.y])); p.contents = q.s;
    a = p.textRange.characterAttributes; c = q.b ? e.bold : e.regular;
    if (c) a.textFont = c;
    a.size = q.size; a.fillColor = SLK.hexColor(e, q.fill);
    // Digits stay 0-9 everywhere, as in the preview: Arabic setups swap them. The constant is checked first: an undefined value here can crash Illustrator.
    if (/[0-9]/.test(q.s) && typeof DigitSetType !== 'undefined' && DigitSetType.ARABIC_DIGITS) a.digitSet = DigitSetType.ARABIC_DIGITS;
    a = Justification.LEFT; if (q.al === 'right') a = Justification.RIGHT; if (q.al === 'center') a = Justification.CENTER;   // ExtendScript misreads chained ?:
    p.textRange.paragraphAttributes.justification = a;
  } else if (q.t === 'logo') {
    p = to.groupItems.add(); p.name = 'Logo';
    for (i = 0; i < q.items.length; i++) {
      a = SLK.place(e, q.items[i].part, p, x0 - e.X0 + q.items[i].x, e.Y0 - y0 + q.items[i].y, q.items[i].s, q.pts);
      if (q.ink) SLK.paint(a, SLK.hexColor(e, q.ink), SLK.hexColor(e, q.paper || '#FFFFFF'), e.mono[q.items[i].part]);
    }
    if (q.sx || q.sy) p.resize((q.sx || 1) * 100, (q.sy || 1) * 100, true, true, true, true, 100, Transformation.CENTER);
    if (q.rot) p.rotate(-q.rot);
    if (q.op) p.opacity = q.op;
  }
};
function slkPages(job) {
  return SLK.run(function () {
    var i, j, k, c, q, g, guides, only = {}, e, layer;
    for (i = 0; i < job.cells.length; i++) for (j = 0; j < job.cells[i].items.length; j++) {
      q = job.cells[i].items[j]; if (q.t === 'logo') for (k = 0; k < q.items.length; k++) only[q.items[k].part] = true;
    }
    e = SLK.open(job, 'Pages', only); e.inks = {};
    e.regular = SLK.font(['IBMPlexSansArabic-Regular', 'SegoeUI', 'Tahoma', 'GeezaPro', 'ArialMT']);
    e.bold = SLK.font(['IBMPlexSansArabic-Bold', 'SegoeUI-Bold', 'Tahoma-Bold', 'GeezaPro-Bold', 'Arial-BoldMT']);
    for (i = 0; i < job.cells.length; i++) {
      c = job.cells[i]; SLK.step = 'draw ' + c.name; guides = null;
      SLK.board(e, i, c, SLK.neutral(e.cmyk, 0));
      g = e.art.groupItems.add(); g.name = c.name;
      for (j = 0; j < c.items.length; j++) {
        q = c.items[j]; SLK.step = 'draw ' + c.name + ' ' + q.t + ' ' + j;
        if (q.grid && !layer) { layer = e.doc.layers.add(); layer.name = 'Grid'; }
        if (q.grid && !guides) { guides = layer.groupItems.add(); guides.name = c.name; }
        SLK.drawStep(e, q.grid ? guides : g, q, e.X0 + c.x, e.Y0 - c.y);
      }
    }
    SLK.finish(e);
    return { count: job.cells.length };
  });
}
