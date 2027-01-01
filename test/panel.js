// Drives the real panel in Chromium against the fake Illustrator, and saves pictures to the folder given.
const { chromium } = require('playwright'), path = require('path'), assert = require('assert'), dir = process.argv[2];
(async () => {
  const ai = require('./fake-ai').create(), logo = require('./sample')(ai);
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 340, height: 900 }, deviceScaleFactor: 2 }); p.setDefaultTimeout(8000);
  p.on('pageerror', e => { throw e; });
  let sent = ''; await p.exposeFunction('__run', c => { sent = c; return ai.evalScript(c); });
  await p.addInitScript(() => { window.__adobe_cep__ = { evalScript: (c, cb) => window.__run(c).then(cb) }; });
  await p.goto('file://' + path.join(__dirname, '../plugin/panel/index.html'));
  await p.screenshot({ path: dir + '/empty.png' });
  await p.click('[data-slot=icon]'); await p.waitForFunction(() => /حدّد الجزء/.test(document.getElementById('msg').textContent));
  const labels = [];
  for (const k of ['icon', 'n1', 'n2', 't1', 't2']) { logo.doc.selection = [logo[k]]; await p.click(`[data-slot=${k}]`); await p.waitForSelector(`.slot.${k}.full`); labels.push(await p.textContent('#build')); }
  console.log(labels.join(' | '));
  assert.match(labels[2], /48/); assert.match(labels[4], /92/);
  await p.screenshot({ path: dir + '/full.png' });
  await p.click('#build'); await p.waitForFunction(() => /رسمت 92 شكلًا/.test(document.getElementById('msg').textContent));
  assert.match(sent, /"mono":\{"icon":"[0-3]+","n1":"[0-3]+"/);
  const doc = ai.app.activeDocument;
  const msg = re => p.waitForFunction(s => new RegExp(s).test(document.getElementById('msg').textContent), re);
  await p.click('#export'); await p.waitForFunction(() => !document.getElementById('export').disabled); assert.equal(await p.textContent('#msg'), '');   // cancelled
  ai.app.pick = '/out'; await p.click('#export'); await p.waitForFunction(() => /أصدّر \d+ من 69/.test(document.getElementById('export').textContent)); await p.screenshot({ path: dir + '/exporting.png' });
  await msg('حفظت 207 ملفات'); assert.equal(Object.keys(ai.app.saved).length, 207); await p.screenshot({ path: dir + '/exported.png' });
  let s = '', B = [1e9, -1e9, -1e9, 1e9];
  doc.artboards.forEach(a => { const r = a.artboardRect; B = [Math.min(B[0], r[0]), Math.max(B[1], r[1]), Math.max(B[2], r[2]), Math.min(B[3], r[3])]; });
  const f = q => q[0] + ' ' + -q[1], hex = c => c.typename === 'CMYKColor' ? '#000' : `rgb(${c.red},${c.green},${c.blue})`;
  const draw = n => { if (n.typename === 'PathItem') { const t = n.pathPoints; s += `<path fill="${hex(n.fillColor)}" d="M${f(t[0].anchor)}` + t.map((a, i) => { const c = t[(i + 1) % t.length]; return `C${f(a.rightDirection)} ${f(c.leftDirection)} ${f(c.anchor)}`; }).join('') + 'Z"/>'; } [...n.kids].reverse().forEach(draw); };
  [...doc.layers].reverse().forEach(draw);
  const w = B[2] - B[0], h = B[1] - B[3], q = await b.newPage({ viewport: { width: 1000, height: Math.round(1000 * h / w) } });
  await q.setContent(`<body style="margin:0;background:#444"><svg width="1000" viewBox="${B[0]} ${-B[1]} ${w} ${h}">${s}</svg>`);
  await q.screenshot({ path: dir + '/sheet.png', clip: { x: 0, y: 0, width: 1000, height: Math.min(1700, Math.round(1000 * h / w)) } });
  await p.click('[data-tab=lines]'); assert(await p.isHidden('#export')); assert.equal(await p.locator('#grids .card').count(), 3);
  await p.locator('#build').scrollIntoViewIfNeeded(); await p.screenshot({ path: dir + '/grid-tab.png' });
  await p.click('[data-show=circles]'); assert.equal(await p.locator('#grids circle').count(), 0); await p.click('[data-show=circles]');
  await p.click('#build'); await p.waitForFunction(() => /Grid/.test(document.getElementById('msg').textContent));
  assert.equal(ai.app.activeDocument.artboards.length, 3);
  for (const [t, n] of [['pages', 14], ['colors', 10], ['tune', 3]]) {
    await p.click(`[data-tab=${t}]`); assert.equal(await p.locator(`#${t} .card`).count(), n, t); await p.screenshot({ path: `${dir}/${t}-tab.png` });
    if (t === 'colors') { const one = await p.innerHTML('#palettes'); await p.click('#again'); assert.notEqual(await p.innerHTML('#palettes'), one); await p.selectOption('#source', '0'); assert.equal(await p.locator('.palette').count(), 8); await p.click('.palette >> nth=5'); await p.screenshot({ path: dir + '/colors-field.png' }); }
    await p.click(`#${t} .card >> nth=0`); await p.click('#build'); await p.waitForFunction(k => document.getElementById('msg').textContent.includes(k), n - 1 === 2 ? 'صفحتان' : (n - 1) + ' صفح');
    assert.equal(ai.app.activeDocument.artboards.length, n - 1); await p.click(`#${t} .card >> nth=0`);
  }
  // automatic slots, then the English interface, remembered after a reload
  for (const k of ['icon', 'n1', 'n2', 't1', 't2']) await p.click(`[data-clear=${k}]`);
  ai.app.activeDocument = logo.doc; logo.doc.selection = []; await p.click('#auto'); await p.waitForFunction(() => /حدّد الشعار كله/.test(document.getElementById('msg').textContent));
  logo.doc.selection = ['icon', 'n1', 'n2', 't1', 't2'].map(k => logo[k]); await p.click('#auto'); await p.waitForSelector('.slot.t2.full'); assert.equal(await p.locator('.slot.full').count(), 5);
  await p.evaluate(() => document.querySelector('main').scrollTo(0, 0)); await p.screenshot({ path: dir + '/auto-ar.png' });
  await p.click('#ui'); assert.equal(await p.getAttribute('html', 'dir'), 'ltr');
  for (const t of ['shapes', 'lines', 'pages', 'colors', 'tune']) { await p.click(`[data-tab=${t}]`); if (t === 'pages') await p.selectOption('#lang', 'en');
    const left = await p.evaluate(() => [...document.querySelectorAll('body *')].filter(e => e.id !== 'ui' && !e.closest('svg,script,[hidden]')).flatMap(e => [...e.childNodes].filter(c => c.nodeType === 3).map(c => c.textContent).concat(e.getAttribute('aria-label') || '')).filter(x => /[\u0600-\u06FF]/.test(x))); assert.equal(left.join(' | '), '', t);
    await p.evaluate(() => document.querySelector('main').scrollTo(0, 0)); await p.screenshot({ path: `${dir}/${t}-en.png` }); }
  await p.click('#build'); await p.waitForFunction(() => /Drew 3 pages/.test(document.getElementById('msg').textContent));
  logo.doc.selection = []; ai.app.activeDocument = logo.doc; await p.click('#auto'); await p.waitForFunction(() => /Select the whole logo/.test(document.getElementById('msg').textContent));
  await p.reload(); assert.equal(await p.getAttribute('html', 'lang'), 'en'); assert.equal(await p.textContent('#auto'), 'Auto-fill'); await p.click('#ui'); assert.equal(await p.textContent('#auto'), 'توزيع تلقائي');
  await b.close(); console.log('panel checks passed');
})().catch(e => { console.error(e); process.exit(1); });
