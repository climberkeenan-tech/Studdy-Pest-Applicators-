// "Name the pest": photos and descriptions to put a name to. Every question of the file is put on the screen once: its
// picture loads, four different pests are offered, the right one is among them, and nothing on the screen names it
// before the pick. A miss is told, corrected (both pests, what tells them apart, the manual's words) and comes back;
// the score counts the first try. And the progress from before is untouched: no XP, no study day, nothing reset.
// usage: node pestid.js <site dir>      (the dir holds dist/household-study.html under the name pest-study.html)
// SHOTS=<dir> also saves a few pictures of the screen.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const serve = require('./serve.js');
const SITE = process.argv[2];
const D = JSON.parse(fs.readFileSync(path.join(__dirname, '../../manuals/household/pestid.json'), 'utf8'));
const NAME = Object.fromEntries(D.pests.map(p => [p.id, p.name]));
const ALL = D.pests.flatMap(p => [...p.photos.map(x => ({ ...x, pest: p, kind: 'photo' })), ...p.clues.map(x => ({ ...x, pest: p, kind: 'desc' }))]);
const ID = Object.fromEntries(ALL.map(x => [x.id, x]));
const results = [];
const check = (name, ok, detail) => { results.push(!!ok); console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail !== undefined ? '  ' + JSON.stringify(detail).slice(0, 500) : '')); };
const BEFORE = { v: 1, updatedAt: 1795000000000, xp: 340, bestCombo: 6, days: { '2026-11-25': { a: 14, c: 11, r: 2, xp: 300 } },
  passed: { 'c01-s01': { at: 1795000000000, tries: 2 } }, attempts: { 'c01-s01': { n: 2, best: 100, last: 100 }, '@book': { n: 1, best: 97, last: 97, at: 1795000000000 }, '@fc-c01-x': { n: 3, best: 2, last: 2 } },
  q: { 'c01-s02-t1': { seen: 2, right: 0, wrong: 2, run: 0, open: true, last: 1795000000000, miss: 1795000000000 } },
  read: { 'c01-s01': { at: 1795000000000, n: 1 } }, sessions: [], settingsAt: 1795000000000, settings: { voice: 'buttery', rate: 1, sound: false, engine: 'auto', autoplay: false, chain: true } };

(async () => {
  const { srv, base } = await serve(SITE);
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 400, height: 860 }, deviceScaleFactor: process.env.SHOTS ? 2 : 1 });
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.addInitScript(p => { if (!localStorage.getItem('pas-profile-v1')) localStorage.setItem('pas-profile-v1', JSON.stringify(p)); }, BEFORE);
  const shot = async n => { if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, n + '.png'), fullPage: true }); };
  const prof = () => page.evaluate(() => JSON.parse(localStorage.getItem('pas-profile-v1')));
  const q = () => page.evaluate(async () => {      // the page's own state says which question it is, the screen says what is shown
    const f = window.__t.S.pest, img = document.querySelector('.pestart img'), box = document.querySelector('#pestq');
    if (img && !img.complete) await img.decode().catch(() => {});
    const T = s => (document.querySelector(s) || {}).textContent || '';
    return { id: f.deck[f.i], i: f.i, len: f.deck.length, ids: f.deck.slice(), text: box ? box.textContent : '', alt: img ? img.alt : '', w: img ? img.naturalWidth : 0, shownH: img ? img.getBoundingClientRect().height : 0, clue: T('.pestclue'), ask: T('#pestq .qtext'),
      opts: [...document.querySelectorAll('#pestq .choice span:last-child')].map(x => x.textContent), fb: T('#pest-fb'), band: T('#pestq .band'), pics: [...document.querySelectorAll('#pest-fb img')].length,
      bandY: document.querySelector('#pestq .band') ? document.querySelector('#pestq .band').getBoundingClientRect().bottom : 0, wide: document.documentElement.scrollWidth - innerWidth, vh: innerHeight };
  });
  const answer = async right => { const x = await q(); const k = x.opts.findIndex(o => (o === ID[x.id].pest.name) === right); await page.click(`#pestq .choice[data-k="${k}"]`); return { asked: x, after: await q(), picked: x.opts[k] }; };
  const next = () => page.click('#btn-pest-next');

  // The page keeps its state to itself. The copy served to this test hands it out, and is the same page otherwise.
  const html = fs.readFileSync(path.join(SITE, 'pest-study.html'), 'utf8'), at = 'function sectionQuizIds(s) {';
  if (html.split(at).length !== 2) throw new Error('the place to hook into the page is gone');
  const hooked = html.replace(at, () => 'window.__t = { S, pestAsk, render, go, save, P: () => P };\n' + at);
  await page.route('**/pest-study.html', r => r.fulfill({ contentType: 'text/html; charset=utf-8', body: hooked }));
  await page.goto(base + 'pest-study.html'); await page.waitForSelector('#pest-panel');
  const nPh = ALL.filter(x => x.kind === 'photo').length, nDe = ALL.length - nPh;
  const panel = await page.textContent('#pest-panel');
  check(`the home page offers the test and says what is in it: ${nPh} photos, ${nDe} descriptions`, panel.includes(`${nPh} photos and ${nDe} descriptions`) && panel.includes('0 / ' + ALL.length + ' right'), panel.trim().slice(0, 90));
  await page.locator('#pest-panel').scrollIntoViewIfNeeded(); if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, 'home.png') });

  // Every question once, on the screen
  await page.click('[data-act="pest"][data-mode="both"]'); await page.waitForSelector('#pestq');
  const bad = [];
  for (const it of ALL) {
    await page.evaluate(id => { const t = window.__t; t.S.pest.deck = [id, id]; t.S.pest.i = 0; t.pestAsk(); t.render(); }, it.id);
    const x = await q(), nm = it.pest.name, bare = nm.replace(/\s*\(.*?\)/, '').toLowerCase(), above = (x.clue + ' ' + x.ask + ' ' + x.alt).toLowerCase(), offered = (it.like || it.pest.like).map(i => NAME[i]);
    const no = [];
    if (it.kind === 'photo' && !(x.w > 150 && x.shownH > 60)) no.push('picture ' + x.w + ' ' + x.shownH);
    if (it.kind === 'desc' && x.clue !== it.t) no.push('text');
    if (x.opts.length !== 4 || new Set(x.opts).size !== 4 || x.opts.filter(o => o === nm).length !== 1 || x.opts.some(o => o !== nm && !offered.includes(o))) no.push('choices ' + x.opts);
    if (above.includes(bare)) no.push('names the pest');
    if (x.wide > 0) no.push('wider than the phone by ' + x.wide);
    const r = await answer(true);
    if (!/Right/.test(r.after.band) || !/Source: p/.test(r.after.fb) || !r.after.fb.includes(it.pest.tell.slice(0, 40)) || r.after.wide > 0) no.push('answer');
    if (no.length) bad.push(it.id + ': ' + no.join(', '));
  }
  check(`all ${ALL.length} questions: the picture loads or the text is shown, four different pests, the right one among them, not named before the pick, right when picked`, !bad.length, bad);
  let p = await prof();
  check('every one of them is saved as right once', ALL.every(x => p.attempts['@' + x.id] && p.attempts['@' + x.id].n === 1 && p.attempts['@' + x.id].last === 1));
  await page.evaluate(ids => { const t = window.__t; for (const id of ids) delete t.P().attempts['@' + id]; t.save(); t.go('home'); }, ALL.map(x => x.id));

  // The photo test
  await page.click('[data-act="pest"][data-mode="photo"]'); await page.waitForSelector('#pestq');
  let x = await q();
  check('Photos: twenty different photo questions', x.ids.length === 20 && new Set(x.ids).size === 20 && x.ids.every(i => ID[i].kind === 'photo'), x.ids.length);
  await shot('photo-asked');
  let r = await answer(false);
  const nm = ID[r.asked.id].pest.name, missId = r.asked.id;
  check('a wrong pick is told and corrected: the right pest, the one picked, and what each looks like', /Wrong/.test(r.after.band) && r.after.fb.includes('The answer is: ' + nm) && r.after.fb.includes('You picked: ' + r.picked) && r.after.fb.includes(ID[missId].pest.tell) && r.after.fb.includes(D.pests.find(z => z.name === r.picked).tell), r.after.fb.trim().slice(0, 200));
  check('... and the verdict is on the screen, not below it', r.after.bandY > 0 && r.after.bandY < r.after.vh, [r.after.bandY, r.after.vh]);
  await shot('photo-wrong');
  p = await prof();
  check('... and it is saved: one answer, none right', p.attempts['@' + missId].n === 1 && p.attempts['@' + missId].best === 0 && p.attempts['@' + missId].last === 0);
  let after = -1;
  for (let i = 1; i <= 5; i++) { await next(); x = await q(); if (x.id === missId) { after = i; break; } await answer(true); }
  check('the miss comes back four questions later and says so', after === 4 && /Missed earlier/.test(x.text), after);
  for (let g = 0; g < 40; g++) { await answer(true); await next(); if (await page.$('#pest-result')) break; }
  let res = await page.textContent('#pest-result');
  check('the score counts the first try: 19 of 20, 95%, the miss listed, set against 70%', /19 \/ 20 · 95%/.test(res) && res.includes(nm) && /70% the state exam asks for/.test(res) && /only the 1 I missed/.test(res), res.replace(/\s+/g, ' ').slice(0, 160));
  await shot('result');
  await page.click('[data-act="pest-missed"]'); await page.waitForSelector('#pestq');
  x = await q();
  check('"Again" asks only the one that was missed', x.ids.length === 1 && x.ids[0] === missId);
  await answer(false); await page.click('[data-act="home"]'); await page.waitForSelector('#pest-panel');

  // Descriptions, a group, the keyboard, a reload
  await page.click('[data-act="pest"][data-mode="desc"]'); await page.waitForSelector('#pestq');
  x = await q();
  check('Descriptions: twenty different descriptions', x.ids.length === 20 && new Set(x.ids).size === 20 && x.ids.every(i => ID[i].kind === 'desc'));
  await shot('desc-asked');
  r = await answer(false); await shot('desc-wrong');
  await page.selectOption('#sel-pest-grp', 'Rodents'); x = await q();
  const rod = ALL.filter(z => z.pest.group === 'Rodents' && z.kind === 'desc').length;
  check('one group can be picked: all ' + rod + ' rodent descriptions', x.ids.length === rod && x.ids.every(i => ID[i].pest.group === 'Rodents'), x.ids.length);
  const k = x.opts.indexOf(ID[x.id].pest.name); await page.keyboard.press('abcd'[k]); r = await q();
  await page.keyboard.press('Enter'); const y = await q();
  check('the keys A to D and Enter work', /Right/.test(r.band) && y.i === 1, [r.band, y.i]);
  await page.selectOption('#sel-pest-mode', 'both'); x = await q();
  check('mixed holds both kinds', x.ids.some(i => ID[i].kind === 'photo') && x.ids.some(i => ID[i].kind === 'desc'));
  await page.click('[data-act="home"]'); await page.click('[data-act="pest"][data-mode="photo"]'); x = await q();
  check('a new test asks an old miss again, and what was never asked before what was right', x.ids.includes(missId) && x.ids.filter(i => i !== missId).every(i => !(p.attempts['@' + i])) , x.ids.filter(i => p.attempts['@' + i]));
  p = await prof();
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  check('the progress from before is untouched: XP, days, passed cards, answers, the book test, the flashcards', p.xp === 340 && same(p.days, BEFORE.days) && same(p.passed, BEFORE.passed) && same(p.q, BEFORE.q) && Object.keys(BEFORE.attempts).every(z => same(p.attempts[z], BEFORE.attempts[z])), { xp: p.xp, days: p.days });
  await page.reload(); await page.waitForSelector('#pest-panel');
  const was = Object.keys(p.attempts).filter(z => z.startsWith('@pi-')).length, p2 = await prof();
  check('after a reload the answers are still there', was > 20 && Object.keys(p2.attempts).filter(z => z.startsWith('@pi-')).length === was && (await page.textContent('#pest-panel .mono')) === Object.entries(p2.attempts).filter(([z, v]) => z.startsWith('@pi-') && v.last > 0).length + ' / ' + ALL.length + ' right', was);
  check('no error on the page', !errs.length, errs);
  await browser.close(); srv.close();
  const n = results.filter(Boolean).length; console.log(`${n} / ${results.length}`); process.exit(n === results.length ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
