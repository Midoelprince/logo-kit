// An invented bilingual logo, drawn as plain paths in the fake document.
module.exports = ai => {
  const doc = ai.app.documents.add('RGB', 600, 600); doc.name = 'sample.ai'; const L = doc.layers[0];
  const c = (r, g, b) => ai.col('RGBColor', { red: r, green: g, blue: b }), navy = c(22, 44, 70), teal = c(20, 140, 130), white = c(255, 255, 255);
  const box = (p, x, y, w, h, f) => ai.mkPath(p, [[x, y], [x + w, y], [x + w, y - h], [x, y - h]].map(q => [q, q, q]), f);
  const circ = (p, x, y, r, f) => { const k = r * .5523; return ai.mkPath(p, [[[x + r, y], [x + r, y - k], [x + r, y + k]], [[x, y + r], [x + k, y + r], [x - k, y + r]], [[x - r, y], [x - r, y + k], [x - r, y - k]], [[x, y - r], [x - k, y - r], [x + k, y - r]]], f); };
  const grp = f => { const g = new ai.Node('GroupItem', L); L.kids.push(g); f(g); return g; };
  return { doc,
    icon: grp(g => { circ(g, 300, 480, 22, white); circ(g, 300, 480, 60, teal); }),   // white hole in front
    n1: grp(g => [0, 34, 68, 102].forEach((x, i) => box(g, 230 + x, 390, 26, i % 2 ? 24 : 40, navy))),
    n2: grp(g => [0, 28, 56, 84, 112].forEach(x => box(g, 230 + x, 335, 20, 32, navy))),
    t1: grp(g => box(g, 235, 290, 130, 12, navy)), t2: grp(g => box(g, 240, 268, 120, 9, navy)) };
};
