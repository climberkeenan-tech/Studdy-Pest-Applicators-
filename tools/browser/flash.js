// The flashcards: basic terms with their meaning, a button that turns them into 4-choice questions, a wrong answer
// that is corrected, a missed term that comes back, "learned" after two right answers in a row. And the progress
// that was there before must still be there afterwards: flashcards give no XP, are no study day, reset nothing.
// usage: node flash.js <site dir>      (the dir holds pest-study.html). MANUAL=household checks the page of the second
// manual (put dist/household-study.html into the dir under the name pest-study.html).
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const serve = require('./serve.js');
const SITE = process.argv[2];
const HH = process.env.MANUAL === 'household';
const CARDS = JSON.parse(fs.readFileSync(path.join(__dirname, HH ? '../../manuals/household/flashcards.json' : '../../content/flashcards.json'), 'utf8')).cards;
// A term of Chapter 4 to ask, a sentence of its card, a word of the first Chapter 4 card, and a chapter with two terms.
const T = HH ? { term: 'Budding', says: 'Budding is when a mated queen and some workers leave the original colony to form a new nest.', word: /Node/, few: '07' }
  : { term: 'Wettable powder', says: 'Wettable powders are dry, finely ground solid materials.', word: /Formulation/, few: '09' };
const DEF = Object.fromEntries(CARDS.map(c => [c.term, c.def]));
const results = [];
const check = (name, ok, detail) => { results.push(!!ok); console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail !== undefined ? '  ' + JSON.stringify(detail).slice(0, 420) : '')); };

const BEFORE = { v: 1, updatedAt: 1795000000000, xp: 340, bestCombo: 6, days: { '2026-11-25': { a: 14, c: 11, r: 2, xp: 300 } },
  passed: { 'c01-s01': { at: 1795000000000, tries: 2 } }, attempts: { 'c01-s01': { n: 2, best: 100, last: 100 }, 'c01-s02': { n: 1, best: 80, last: 80 }, '@book': { n: 1, best: 97, last: 97, at: 1795000000000 } },
  q: { 'c01-s02-t1': { seen: 2, right: 0, wrong: 2, run: 0, open: true, last: 1795000000000, miss: 1795000000000 } },
  read: { 'c01-s01': { at: 1795000000000, n: 1 } }, sessions: [], settingsAt: 1795000000000, settings: { voice: 'buttery', rate: 1, sound: false, engine: 'auto', autoplay: false, chain: true } };

(async () => {
  const { srv, base } = await serve(SITE);
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 420, height: 900 } });
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.addInitScript(p => { if (!localStorage.getItem('pas-profile-v1')) localStorage.setItem('pas-profile-v1', JSON.stringify(p)); }, BEFORE);
  const prof = () => page.evaluate(() => JSON.parse(localStorage.getItem('pas-profile-v1')));
  const q = () => page.evaluate(() => ({ term: (document.querySelector('#flashq .qtext') || {}).textContent || '', opts: [...document.querySelectorAll('#flashq .choice span:last-child')].map(x => x.textContent),
    pills: [...document.querySelectorAll('#flashq .pill')].map(x => x.textContent), count: (document.querySelector('.qhead .mono') || {}).textContent || '', fb: (document.querySelector('#flash-fb') || {}).textContent || '', band: (document.querySelector('#flashq .band') || {}).textContent || '' }));
  const answer = async right => { const x = await q(); const k = x.opts.findIndex(o => (o === DEF[x.term]) === right); await page.click(`#flashq .choice[data-k="${k}"]`); return { asked: x, after: await q(), picked: x.opts[k] }; };
  const next = () => page.click('#btn-flash-next');

  await page.goto(base + 'pest-study.html'); await page.waitForSelector('#flash-panel');
  const panel = await page.textContent('#flash-panel');
  check('the home page offers the flashcards and says how many terms there are', panel.includes(CARDS.length + ' in all') && panel.includes('0 / ' + CARDS.length + ' learned'), panel.slice(0, 80));
  await page.click('[data-act="flash"]'); await page.waitForSelector('#flashcard');
  const front = await page.textContent('#flashcard');
  check('a flashcard shows the term first, not the meaning', front.includes(CARDS[0].term) && !front.includes(CARDS[0].def), front.trim().slice(0, 80));
  await page.click('#flashcard');
  const back = await page.textContent('#flashcard');
  check('turned over, it shows the meaning, the manual\'s own sentence and where it is from', back.includes(CARDS[0].def) && back.includes(CARDS[0].quote[0]) && /Source: pp?\. \d+/.test(back), back.trim().slice(0, 120));
  await page.click('[data-act="flash-next"]');
  check('Next goes to the next term, front side up', (await page.textContent('#flashcard')).includes(CARDS[1].term) && !(await page.textContent('#flashcard')).includes(CARDS[1].def));

  // Chapter 4: the formulations (wettable powder, granules ...)
  await page.selectOption('#sel-flash-ch', '04'); await page.waitForSelector('#flashcard');
  const n4 = CARDS.filter(c => c.sid.startsWith('c04')).length;
  check('one chapter can be picked: Chapter 4 has its ' + n4 + ' terms', (await page.textContent('.qhead .mono')).trim() === '1 / ' + n4 && T.word.test(await page.textContent('#flashcard')));
  for (let i = 0; i < 20 && !(await page.textContent('#flashcard')).includes(T.term); i++) await page.click('[data-act="flash-next"]');
  await page.click('#btn-flash-mode'); await page.waitForSelector('#flashq');
  let x = await q();
  check('the button turns the card on screen into a 4-choice question: the term, four meanings, one of them right', x.term.includes(T.term) && x.opts.length === 4 && x.opts.filter(o => o === DEF[x.term]).length === 1 && new Set(x.opts).size === 4 && x.opts.every(o => Object.values(DEF).includes(o)), x);
  const wp = x.term;
  let r = await answer(false);
  const pickedTerm = Object.keys(DEF).find(t => DEF[t] === r.picked);
  check('a wrong answer is told and corrected: the right meaning, the term whose meaning was picked, the manual\'s sentence', /Wrong/.test(r.after.band) && r.after.fb.includes(wp + ' means: ' + DEF[wp]) && r.after.fb.includes('the meaning of ' + pickedTerm) && r.after.fb.includes(T.says), r.after.fb.slice(0, 200));
  let p = await prof();
  const wpId = CARDS.find(c => c.term === wp).id;
  check('... and it is saved: one answer, none right', p.attempts['@' + wpId] && p.attempts['@' + wpId].n === 1 && p.attempts['@' + wpId].best === 0 && p.attempts['@' + wpId].last === 0, p.attempts['@' + wpId]);
  let back2 = -1;
  for (let i = 1; i <= 5; i++) { await next(); x = await q(); if (x.term === wp) { back2 = i; break; } await answer(true); }
  check('the missed term comes back a few cards later, marked as missed earlier', back2 >= 2 && back2 <= 4 && x.pills.some(t => /Missed earlier/.test(t)), { after: back2, pills: x.pills });
  r = await answer(true);
  check('a right answer says so', /Right/.test(r.after.band) && !/Learned/.test(r.after.band) && /once more in a row/.test(r.after.fb), r.after.band);

  // A short set, start to finish: a chapter with two terms
  await page.selectOption('#sel-flash-ch', T.few); await page.waitForSelector('#flashq');
  x = await q();
  check('a chapter with few terms still gets four meanings to pick from', x.opts.length === 4 && x.count.trim() === '1 / 2', { count: x.count });
  const first = x.term;
  await answer(false); await next(); await answer(true); await next();
  x = await q();
  check('the term missed in a short set comes back at its end', x.term === first, { term: x.term, count: x.count });
  await answer(true); await next(); await page.waitForSelector('#flash-result');
  let res = await page.textContent('#flash-result');
  check('at the end: the score for first tries, and the missed term with its meaning', res.includes('1 / 2 · 50%') && res.includes(first) && res.includes(DEF[first]) && /only the 1 I missed/.test(res), res.trim().slice(0, 140));
  await page.click('[data-act="flash-missed"]'); await page.waitForSelector('#flashq');
  x = await q();
  check('"only the ones I missed" asks just that term', x.term === first && x.count.trim() === '1 / 1');
  r = await answer(true);
  check('right twice in a row marks the term learned', /Learned/.test(r.after.band), r.after.band);
  await next(); await page.waitForSelector('#flash-result');
  p = await prof();
  const fId = CARDS.find(c => c.term === first).id;
  check('... and that is saved with the progress', p.attempts['@' + fId].n === 3 && p.attempts['@' + fId].best === 2 && p.attempts['@' + fId].last === 2, p.attempts['@' + fId]);
  check('nothing that was there before changed: passed card, attempts, book test score, weak question, listened card, the day\'s answers, XP',
    JSON.stringify(p.passed) === JSON.stringify(BEFORE.passed) && JSON.stringify(p.attempts['c01-s01']) === JSON.stringify(BEFORE.attempts['c01-s01']) && JSON.stringify(p.attempts['@book']) === JSON.stringify(BEFORE.attempts['@book'])
    && JSON.stringify(p.q) === JSON.stringify(BEFORE.q) && JSON.stringify(p.read) === JSON.stringify(BEFORE.read) && JSON.stringify(p.days) === JSON.stringify(BEFORE.days) && p.xp === BEFORE.xp && p.settings.chain === true,
    { xp: p.xp, days: p.days, passed: p.passed });
  await page.goto(base + 'pest-study.html'); await page.waitForSelector('#flash-panel');       // the page is opened again
  check('after a reload the learned term is still counted, and the cards on the home page are as before', (await page.textContent('#flash-panel')).includes('1 / ' + CARDS.length + ' learned') && (await page.locator('.pill.pass').count()) >= 1, (await page.textContent('#flash-panel')).slice(0, 60));
  await page.click('[data-act="flash"]'); await page.waitForSelector('#flashq, #flashcard');
  check('the flashcards open where they were left: same chapter, same mode', (await page.inputValue('#sel-flash-ch')) === T.few && !!(await page.$('#flashq')));
  check('no page errors', errs.length === 0, errs.slice(0, 3));

  await browser.close(); srv.close();
  const failed = results.filter(x => !x).length;
  console.log(`\n${results.length - failed} of ${results.length} checks passed`);
  process.exit(failed ? 1 : 0);
})();
