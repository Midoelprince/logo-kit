// Draws the page steps of pages.js as SVG, for the panel.
(function (root) {
  let uid = 0;
  const masks = (s, body) => (s.clip || []).reduce((b, d) => { const id = 'm' + ++uid; return `<clipPath id="${id}"><path d="${d}" clip-rule="evenodd"/></clipPath><g clip-path="url(#${id})">${b}</g>`; }, body);
  const paths = list => list.map(s => masks(s, `<path d="${s.d}" fill="${s.fill || 'none'}" fill-rule="${s.eo ? 'evenodd' : 'nonzero'}"` + (s.stroke ? ` stroke="${s.stroke}" stroke-width="${s.sw}"${s.round ? ' stroke-linejoin="round"' : ''}` : '') + '/>')).join('');
  const n = v => Math.round(v * 100) / 100, esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  function svg(page, parts, w = 842, h = 595) {
    const Mono = root.Mono || require('./mono.js'), d = page.items.map(i => {
      const pen = (i.stroke ? ` stroke="${i.stroke}" stroke-width="${i.sw || 1}"` : '') + ` fill="${i.fill || 'none'}"`;
      if (i.t === 'rect') return `<rect x="${n(i.x)}" y="${n(i.y)}" width="${n(i.w)}" height="${n(i.h)}" rx="${i.r || 0}"${pen}/>`;
      if (i.t === 'line') return `<line x1="${n(i.x1)}" y1="${n(i.y1)}" x2="${n(i.x2)}" y2="${n(i.y2)}" stroke="${i.stroke}" stroke-width="${i.sw}"${i.dash ? ` stroke-dasharray="${i.dash.join(' ')}"` : ''}/>`;
      if (i.t === 'circle') return `<circle cx="${n(i.x)}" cy="${n(i.y)}" r="${n(i.r)}"${pen}/>`;
      if (i.t === 'poly') return `<polygon points="${i.pts.map(p => n(p[0]) + ',' + n(p[1])).join(' ')}"${pen}/>`;
      if (i.t === 'text') return `<text x="${n(i.x)}" y="${n(i.y)}" font-size="${n(i.size)}" fill="${i.fill}"${i.b ? ' font-weight="700"' : ''} text-anchor="${{ left: 'start', center: 'middle', right: 'end' }[i.al]}">${esc(i.s)}</text>`;
      if (i.t === 'grad') { const id = 'g' + ++uid, a = i.angle * Math.PI / 180, x = Math.cos(a) / 2, y = -Math.sin(a) / 2; return `<linearGradient id="${id}" x1="${n(.5 - x)}" y1="${n(.5 - y)}" x2="${n(.5 + x)}" y2="${n(.5 + y)}"><stop stop-color="${i.from}"/><stop offset="1" stop-color="${i.to}"/></linearGradient><rect x="${n(i.x)}" y="${n(i.y)}" width="${n(i.w)}" height="${n(i.h)}" fill="url(#${id})"/>`; }
      const tint = (s, code, p) => {
        const paper = i.paper || '#FFFFFF', one = { ...s, fill: s.fill && (code & 1 ? paper : i.ink), stroke: s.stroke && (code & 2 ? paper : i.ink) };
        return code & 4 ? [{ ...s, fill: null, stroke: (code & (s.stroke ? 2 : 1)) ? i.ink : paper, sw: (s.stroke ? s.sw : 0) + 2 * Mono.GAP * Math.max(p.w, p.h), round: true }, one] : [one];   // a gap behind the shape
      };
      return `<g opacity="${(i.op || 100) / 100}" transform="translate(${n(i.cx)} ${n(i.cy)}) rotate(${i.rot || 0}) scale(${i.sx || 1} ${i.sy || 1}) translate(${n(-i.cx)} ${n(-i.cy)})">` + i.items.map(q => `<g transform="translate(${n(q.x)} ${n(q.y)}) scale(${q.s})">` +
        paths([].concat(...((i.pts && i.shapes) || parts[q.part].shapes).map((s, k) => i.ink ? tint(s, +Mono.of(parts[q.part])[k], parts[q.part]) : [s]))) + '</g>').join('') + '</g>';
    }).join('');
    return `<svg viewBox="0 0 ${w} ${h}" direction="ltr" aria-hidden="true">${d}</svg>`;
  }
  const api = { svg, paths };
  if (typeof module !== 'undefined') module.exports = api; else root.Preview = api;
})(this);
