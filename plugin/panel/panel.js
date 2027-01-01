// slot, its name in Arabic and English, and the quiet words that stand in its place until it is filled
const SLOTS = [['icon', 'الأيقونة', 'Icon'], ['n1', 'الاسم بالعربي', 'Arabic name', 'اسمك'], ['n2', 'الاسم باللاتيني', 'Latin name', 'Name'],
  ['t1', 'التاج لاين بالعربي', 'Arabic tagline', 'جملة قصيرة تحته'], ['t2', 'التاج لاين باللاتيني', 'Latin tagline', 'a short line below']];
const NEEDS = { t1: 'n1', t2: 'n2' };
const $ = id => document.getElementById(id);
const parts = {}, off = new Set();
const GRID_PARTS = ['icon', 'n1', 'n2'], gridOff = new Set(), show = { lines: true, circles: true, angles: true };
const TABS = ['shapes', 'lines', 'pages', 'colors', 'tune'], pageOff = new Set(), pick = { source: 'logo', rule: 'auto', seed: 1, index: 0 };
let busy = false, saving = '', tab = 'shapes', ui = 'ar';
try { ui = localStorage.getItem('slk-ui') === 'en' ? 'en' : 'ar'; } catch (e) {}   // storage can be off: the language is then not remembered
const t = (ar, en) => ui === 'en' ? en : ar;

const host = code => new Promise((res, rej) => {
  if (!window.__adobe_cep__) return rej(Error(t('افتح اللوحة من داخل Illustrator.', 'Open this panel inside Illustrator.')));
  window.__adobe_cep__.evalScript(code, r => {
    let v; try { v = JSON.parse(r); } catch (e) { return rej(Error(t('لم يستجب Illustrator: ', 'Illustrator did not answer: ') + r)); }
    v.ok ? res(v.data) : rej(Error(t(v.error, v.en || v.error)));
  });
});
const say = (text, err) => { $('msg').textContent = text || ''; $('msg').className = err ? 'err' : ''; };

const paths = part => Preview.paths(part.shapes);
const svg = (w, h, pad, body) => `<svg viewBox="${-pad} ${-pad} ${w + 2 * pad} ${h + 2 * pad}" aria-hidden="true">${body}</svg>`;

const usable = () => Object.fromEntries(Object.entries(parts).filter(([k]) => !NEEDS[k] || parts[NEEDS[k]]));
const list = () => Object.keys(usable()).length ? Layout.lockups(usable(), +$('spacing').value) : [];
const chosen = () => list().filter(l => !off.has(l.id));

// The logo sheet. An empty icon is four dots of a reed pen, the unit Arabic letters are measured with.
const DOTS = '<svg viewBox="0 0 60 60" aria-hidden="true">' + [[30, 14], [14, 30], [46, 30], [30, 46]].map(([x, y]) => `<path d="M${x + 1} ${y - 12}L${x + 12} ${y - 1}L${x - 1} ${y + 12}L${x - 12} ${y + 1}Z"/>`).join('') + '</svg>';
function render() {
  $('slots').innerHTML = SLOTS.map(([k, ar, en, ghost]) => {
    const p = parts[k], label = t(ar, en);
    return `<div class="slot ${k} ${p ? 'full' : ''}"><button data-slot="${k}">` +
      (p ? svg(p.w, p.h, 0, paths(p)) : `<span class="ghost" aria-hidden="true">${ghost || DOTS}</span>`) + `<small>${label}</small></button>` +
      (p ? `<button class="x" data-clear="${k}" title="${t('إفراغ', 'Clear')}" aria-label="${t('إفراغ', 'Clear')} ${label}"><svg viewBox="0 0 10 10" aria-hidden="true"><path d="M1.5 1.5l7 7M8.5 1.5l-7 7"/></svg></button>` : '') + '</div>';
  }).join('');
  const some = Object.keys(parts).length;
  document.body.classList.toggle('has', !!some);
  $('slotHint').textContent = some ? t('جزء في غير مكانه؟ حدّده في ملفك واضغط مكانه الصحيح على الورقة.', 'A part in the wrong place? Select it in your file and press its right place on the sheet.')
    : t('حدّد شعارك كله في الملف واضغط الزر، أو حدّد جزءًا واحدًا واضغط مكانه على الورقة. اترك ما ليس في شعارك فارغًا.', 'Select your whole logo in the file and press the button, or select one part and press its place on the sheet. Leave empty what your logo does not have.');
  renderGrid();
}
// Arabic counts change the noun: 3 أشكال, 12 شكلًا
const count = (n, one, two, few, many) => n === 1 ? one : n === 2 ? two : n < 11 ? n + ' ' + few : n + ' ' + many;
const shapesN = n => t(count(n, 'شكل واحد', 'شكلان', 'أشكال', 'شكلًا'), n === 1 ? '1 lockup' : n + ' lockups');
const pagesN = n => t(count(n, 'صفحة واحدة', 'صفحتان', 'صفحات', 'صفحة'), n === 1 ? '1 page' : n + ' pages');
const filesN = n => t(n + (n % 100 < 11 ? ' ملفات' : ' ملفًا'), n + ' files');
const card = (attr, on, art, label) => `<button class="card" ${attr} aria-pressed="${on}">${art}<span>${label}</span></button>`;
function button(text, on) {
  $('build').hidden = !list().length; $('build').disabled = busy || !on; document.body.classList.toggle('busy', busy && !saving);
  $('export').hidden = tab !== 'shapes' || !list().length; $('export').disabled = busy || !on;
  $('export').textContent = saving || t('صدّر الملفات: SVG وPDF وPNG', 'Export files: SVG, PDF and PNG');
  $('buildText').textContent = busy && !saving ? t('أرسم الآن', 'Drawing') : text;
}
function renderGrid() {
  const all = list();
  $('tabs').hidden = !all.length;
  TABS.forEach(t => { $(t).hidden = !all.length || tab !== t; });
  $('langs').hidden = !all.length || !BOOKS[tab];
  document.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === tab));
  if (tab === 'lines') return renderLines();
  if (BOOKS[tab] && all.length) return renderBook();
  $('grid').innerHTML = all.map(l => card(`data-id="${l.id}"`, !off.has(l.id),
    svg(l.w, l.h, l.pad * .6, l.items.map(i => `<g transform="translate(${i.x} ${i.y}) scale(${i.s})">${paths(parts[i.part])}</g>`).join('')),
    t(l.label, Pages.label(l.id)))).join('');
  $('spv').textContent = Math.round($('spacing').value * 100) + '%';
  const n = chosen().length;
  $('all').textContent = n ? t('إلغاء الكل', 'Clear all') : t('تحديد الكل', 'Select all');
  $('shapeHint').textContent = n ? t(`كل شكل يُرسم بأربعة ألوان. اضغط الشكل حتى تستثنيه.`, 'Each lockup is drawn in four colorings. Press one to leave it out.') : t('لم تختر أي شكل بعد.', 'No lockup is picked yet.');
  button(n ? t(`ارسم ${shapesN(n * Layout.COLORS.length)}`, `Draw ${shapesN(n * Layout.COLORS.length)}`) : t('اختر شكلًا أولًا', 'Pick a lockup first'), n);
}

// What the measured grid shows, after the three switches. Slanted lines belong to the angles.
function gridOf(k) {
  const p = parts[k], g = p.grid || (p.grid = Grid.measure(p));
  return { ...g, lines: g.lines.filter(l => show[l.kind === 'slope' ? 'angles' : 'lines']), circles: show.circles ? g.circles : [], angles: show.angles ? g.angles : [] };
}
const gridJob = () => Grid.sheet(GRID_PARTS.filter(k => parts[k] && !gridOff.has(k)).map(k => ({ part: k, w: parts[k].w, h: parts[k].h, grid: gridOf(k) })));
function renderLines() {
  const have = GRID_PARTS.filter(k => parts[k]);
  $('grids').innerHTML = have.map(k => {
    const c = Grid.sheet([{ part: k, w: parts[k].w, h: parts[k].h, grid: gridOf(k) }]).cells[0];
    return card(`data-part="${k}"`, !gridOff.has(k), `<svg viewBox="0 0 ${c.w} ${c.h}" aria-hidden="true">` +
      `<g opacity=".3" transform="translate(${c.ax} ${c.ay}) scale(${c.s})">${paths(parts[k])}</g>` +
      c.lines.map(l => `<line class="${l.kind}" x1="${l.x1}" y1="${l.y1}" x2="${l.x2}" y2="${l.y2}"/>`).join('') +
      c.circles.map(o => `<circle cx="${o.x}" cy="${o.y}" r="${o.r}"/>`).join('') + '</svg>', t(...SLOTS.find(s => s[0] === k).slice(1)));
  }).join('');
  const n = have.filter(k => !gridOff.has(k)).length, any = show.lines || show.circles || show.angles;
  button(n && any ? t('ارسم الشبكة', 'Draw the grid') : t('اختر ما تريد رسمه', 'Pick what to draw'), n && any);
}

// ---- guide pages, color pages and tuned icon: three books of pages, drawn by the same code
const baseColor = () => { return Pages.logoColors(usable()).sort((a, b) => Colors.lch(b).c - Colors.lch(a).c)[0] || '#111111'; };
function palettes() {
  const n = +$('count').value, field = pick.source === 'logo' ? -1 : +pick.source;
  const base = field < 0 ? baseColor() : Colors.FIELDS[field].sets[pick.seed % 5].base;
  return { made: Colors.three(base, pick.rule, n, pick.seed), ready: field < 0 ? [] : Colors.ready(field, n) };
}
const chosenPalette = () => { const p = palettes(), all = p.made.concat(p.ready); return all[pick.index] || all[0]; };
const tuned = () => { const p = parts.icon; return p.tuned || (p.tuned = Tune.versions(p)); };
const BOOKS = {
  pages: { box: 'pageCards', make: () => Pages.guide(usable(), list(), $('lang').value) },
  colors: { box: 'colorCards', make: () => ColorPages.guide(chosenPalette(), list(), $('lang').value) },
  tune: { box: 'tuneCards', make: () => parts.icon ? Tune.pages(parts.icon, tuned(), $('lang').value) : [] }
};
const bookPages = () => BOOKS[tab].make().filter(p => !pageOff.has(p.id));
function renderBook() {
  if (tab === 'colors') renderPalettes();
  if (tab === 'tune') $('tuneHint').textContent = parts.icon ? t('ثلاث نسخ من الأيقونة فقط، والحروف لا تتغيّر. كل نسخة ترسم بجانب الأصل.', 'Three versions of the icon only; the letters do not change. Each is drawn beside the original.') : t('حدّد الأيقونة أولًا، فالضبط يعمل عليها وحدها.', 'Select the icon first: tuning works on it alone.');
  const all = BOOKS[tab].make(), n = all.filter(p => !pageOff.has(p.id)).length;
  $(BOOKS[tab].box).innerHTML = all.map(p => card(`data-page="${p.id}"`, !pageOff.has(p.id), Preview.svg(p, parts), t(p.ar, p.en))).join('');
  button(n ? t(`ارسم ${pagesN(n)}`, `Draw ${pagesN(n)}`) : all.length ? t('اختر صفحة أولًا', 'Pick a page first') : t('حدّد الأيقونة أولًا', 'Select the icon first'), n);
}
function renderPalettes() {
  const p = palettes(), row = (q, i) => `<button class="palette" data-palette="${i}" aria-pressed="${i === pick.index}" aria-label="${t(...Colors.RULES[q.rule].slice(1))}">${q.colors.map((c, k) => `<i style="background:${c.hex};flex-grow:${Colors.shares(q.colors.length)[k] + 6}" title="${c.hex}"></i>`).join('')}</button>`;
  $('countv').textContent = $('count').value;
  $('palettes').innerHTML = p.made.map(row).join('') + (p.ready.length ? `<small>${t('جاهزة لهذا المجال', 'Ready for this field')}</small>` + p.ready.map((q, i) => row(q, i + p.made.length)).join('') : '');
}
function translate() {
  document.documentElement.lang = ui; document.documentElement.dir = t('rtl', 'ltr'); $('ui').textContent = t('English', 'العربية');
  document.querySelectorAll('[data-en]').forEach(e => { if (!e.dataset.ar) e.dataset.ar = e.textContent; e.textContent = t(e.dataset.ar, e.dataset.en); });
  $('source').innerHTML = `<option value="logo">${t('ألوان الشعار', 'Logo colors')}</option>` + Colors.FIELDS.map((f, i) => `<option value="${i}">${t(f.ar, f.en)}</option>`).join('');
  $('rule').innerHTML = `<option value="auto">${t('تلقائي', 'Automatic')}</option>` + Object.keys(Colors.RULES).map(k => `<option value="${k}">${t(...Colors.RULES[k].slice(1))}</option>`).join('');
  $('source').value = pick.source; $('rule').value = pick.rule;
  say(''); render();
}
$('ui').onclick = () => { ui = t('en', 'ar'); try { localStorage.setItem('slk-ui', ui); } catch (e) {} translate(); };
$('source').onchange = e => { pick.source = e.target.value; pick.index = 0; renderGrid(); };
$('rule').onchange = e => { pick.rule = e.target.value; pick.index = 0; renderGrid(); };
$('again').onclick = () => { pick.seed++; pick.index = 0; renderGrid(); };
$('count').oninput = renderGrid;
$('lang').onchange = renderGrid;
$('palettes').onclick = e => { const b = e.target.closest('.palette'); if (b) { pick.index = +b.dataset.palette; renderGrid(); } };
['pageCards', 'colorCards', 'tuneCards'].forEach(id => { $(id).onclick = e => {
  const c = e.target.closest('.card'); if (!c) return;
  const k = c.dataset.page; pageOff.has(k) ? pageOff.delete(k) : pageOff.add(k); renderGrid();
}; });
// Outlines stay in the panel (the host has the real art), and four decimals are plenty
const slim = job => JSON.stringify(job, (k, v) => k === 'shapes' ? undefined : typeof v === 'number' ? Math.round(v * 1e4) / 1e4 : v);

const notPaths = () => t('في هذا الجزء عناصر ليست مسارات (صورة أو رمز)، ولن تتغيّر ألوانها. حوّلها إلى فيكتور.', 'This part holds items that are not paths (an image or a symbol). Their colors will not change. Turn them into vectors.');
$('auto').onclick = async () => {
  if (busy) return; busy = true;
  try {
    const map = Assign.assign(await host('slkScan()'));
    if (!map) throw Error(t('تعذّر تمييز أجزاء هذا الشعار. حدّد كل جزء واضغط مكانه على الورقة.', 'Could not tell the parts of this logo apart. Select each part and press its place on the sheet.'));
    const got = await host(`slkAssign(${JSON.stringify(map)})`);
    Object.keys(parts).forEach(k => delete parts[k]); Object.assign(parts, got); busy = false; render();
    $('slots').className = ''; void $('slots').offsetWidth; $('slots').className = 'arrive';   // the parts land on the sheet, once
    const other = Object.keys(got).some(k => got[k].other);
    say(other ? notPaths() : t('هذا شعارك على الورقة. ألقِ نظرة عليه قبل أن ترسم.', 'Here is your logo on the sheet. Have a look before you draw.'), other);
  } catch (err) { say(err.message, true); }
  busy = false;
};
$('slots').onclick = async e => {
  const b = e.target.closest('button'); if (!b || busy) return;
  try {
    if (b.dataset.clear) { delete parts[b.dataset.clear]; render(); say(''); await host(`slkClear("${b.dataset.clear}")`); return; }
    const k = b.dataset.slot, p = await host(`slkCapture("${k}")`);
    parts[k] = p; render();
    say(p.other ? notPaths() :
      NEEDS[k] && !parts[NEEDS[k]] ? t('أضف اسم هذه اللغة حتى يظهر التاج لاين في الأشكال.', 'Add the name in this language, so its tagline shows in the lockups.') : '', p.other);
  } catch (err) { say(err.message, true); }
};
$('grid').onclick = e => {
  const c = e.target.closest('.card'); if (!c) return;
  const id = c.dataset.id; off.has(id) ? off.delete(id) : off.add(id); renderGrid();
};
$('tabs').onclick = e => { const b = e.target.closest('button'); if (b && !busy) { tab = b.dataset.tab; say(''); renderGrid(); } };
$('show').onchange = e => { show[e.target.dataset.show] = e.target.checked; renderGrid(); };
$('grids').onclick = e => {
  const c = e.target.closest('.card'); if (!c) return;
  const k = c.dataset.part; gridOff.has(k) ? gridOff.delete(k) : gridOff.add(k); renderGrid();
};
$('all').onclick = () => { const some = chosen().length; list().forEach(l => some ? off.add(l.id) : off.delete(l.id)); renderGrid(); };
$('spacing').oninput = renderGrid;
$('build').onclick = async () => {
  busy = true; $('slots').className = ''; const grid = tab === 'lines', book = !!BOOKS[tab], job = book ? Pages.sheet(bookPages()) : grid ? gridJob() : Layout.sheet(chosen()); renderGrid(); say('');
  try {
    if (!grid) job.mono = Object.fromEntries(Object.entries(usable()).map(([k, p]) => [k, Mono.of(p)]));   // which shapes open in the one-ink versions
    const r = await host(`${book ? 'slkPages' : grid ? 'slkGrid' : 'slkBuild'}(${slim(job)})`);
    const safe = t(' في ملف جديد. شعارك الأصلي لم يتغيّر.', ' in a new file. Your original logo did not change.');
    say((book ? t('رسمت ', 'Drew ') + pagesN(r.count) : grid ? t('رسمت الشبكة، وهي في طبقة Grid وحدها،', 'Drew the grid, on its own layer named Grid,') : t('رسمت ', 'Drew ') + shapesN(r.count)) + safe);
  }
  catch (err) { say(err.message, true); }
  busy = false; renderGrid();
};
$('export').onclick = async () => {
  if (busy) return;
  const cells = Layout.files(chosen()), mono = Object.fromEntries(Object.entries(usable()).map(([k, p]) => [k, Mono.of(p)]));
  const show = i => { saving = t(`أصدّر ${i} من ${cells.length}`, `Exporting ${i} of ${cells.length}`); renderGrid(); };
  let n = 0, solid = 0, to = null;
  busy = true; $('slots').className = ''; saving = t('اختر مجلد الحفظ', 'Pick a folder'); renderGrid(); say('');
  try {
    to = await host(`slkExportOpen(${slim({ W: 500, H: 500, mono, ask: t('أين أحفظ ملفات الشعار؟', 'Where should the logo files go?') })})`);
    if (!to.cancelled) {
      for (let i = 0; i < cells.length; i++) { show(i + 1); const r = await host(`slkExport(${slim(cells[i])})`); n += r.files; solid += r.solid * r.files; }
      await host('slkExportClose()');
      const kept = solid ? t(`في ${filesN(solid)} بقيت التفاصيل الداخلية مصبوغة، وليست شفافة. `, `In ${filesN(solid)} the inner details stayed solid, not see-through. `) : '';
      say(t(`حفظت ${filesN(n)}. ${kept}شعارك الأصلي لم يتغيّر. المجلد: `, `Saved ${filesN(n)}. ${kept}Your original logo did not change. Folder: `) + `\u2066${to.folder}\u2069`);
    }
  } catch (err) { say(err.message + (n ? t(` حُفظ قبل ذلك ${filesN(n)} في `, ` Before that, ${filesN(n)} were saved in `) + `\u2066${to.folder}\u2069` : ''), true); }
  busy = false; saving = ''; renderGrid();
};
translate();
// The focus ring is for the keyboard only
addEventListener('keydown', e => { if (e.key === 'Tab') document.body.classList.add('keys'); });
addEventListener('mousedown', () => document.body.classList.remove('keys'));
