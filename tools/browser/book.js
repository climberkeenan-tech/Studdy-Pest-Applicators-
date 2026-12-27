// The book test: the manual's own review questions and nothing else, in the manual's order, each asked once, with the
// choices in the manual's A, B, C order, one score at the end. And the progress that was there before must still
// be there afterwards: nothing is reset.
// usage: node book.js <site dir>      (the dir holds pest-study.html). MANUAL=household checks the page of the second
// manual (put dist/household-study.html into the dir under the name pest-study.html).
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const serve = require('./serve.js');
const SITE = process.argv[2];
const HH = process.env.MANUAL === 'household';
const RAW = JSON.parse(fs.readFileSync(path.join(__dirname, HH ? '../../manuals/household/answer-key.json' : '../../content/answer-key.json'), 'utf8')).chapters;
// Per chapter: question number ("4", or "6A" for one item of a matching question) and its letter, in the manual's order.
const KEY = Object.fromEntries(Object.entries(RAW).map(([ch, c]) => [ch, c.answers ? [...c.answers].map((a, i) => [String(i + 1), a]) : Object.entries(c).sort((a, b) => parseInt(a[0], 10) - parseInt(b[0], 10) || (a[0] < b[0] ? -1 : 1))]));
const results = [];
const check = (name, ok, detail) => { results.push(!!ok); console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail !== undefined ? '  ' + JSON.stringify(detail).slice(0, 400) : '')); };
const WRONG = new Set(HH ? ['14.2B', '14.4', '3.2'] : ['8.4', '8.5', '3.2']);          // the questions this run answers wrongly
const TOTAL = Object.values(KEY).reduce((n, c) => n + c.length, 0);

// A student who has already studied: a passed card, a failed one, a weak question, a day of answers, a listened card.
const BEFORE = { v: 1, updatedAt: 1795000000000, xp: 340, bestCombo: 6, days: { '2026-11-25': { a: 14, c: 11, r: 2, xp: 300 } },
  passed: { 'c01-s01': { at: 1795000000000, tries: 2 } }, attempts: { 'c01-s01': { n: 2, best: 100, last: 100 }, 'c01-s02': { n: 1, best: 80, last: 80 } },
  q: { 'c01-s02-t1': { seen: 2, right: 0, wrong: 2, run: 0, open: true, last: 1795000000000, miss: 1795000000000 }, 'c01-s01-t1': { seen: 1, right: 1, wrong: 0, run: 1, open: false, last: 1795000000000 } },
  read: { 'c01-s01': { at: 1795000000000, n: 1 } }, sessions: [], settingsAt: 1795000000000, settings: { voice: 'buttery', rate: 1, sound: false, engine: 'auto', autoplay: false, chain: true } };

(async () => {
  const { srv, base } = await serve(SITE);
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 420, height: 900 } });
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.addInitScript(p => { if (!localStorage.getItem('pas-profile-v1')) localStorage.setItem('pas-profile-v1', JSON.stringify(p)); }, BEFORE);
  const home = async () => { await page.goto(base + 'pest-study.html'); await page.waitForSelector('#book-panel'); };
  const prof = () => page.evaluate(() => JSON.parse(localStorage.getItem('pas-profile-v1')));
  const head = () => page.evaluate(() => ({ title: (document.querySelector('.qhead .eyebrow') || {}).textContent || '', count: (document.querySelector('.qhead .mono') || {}).textContent || '',
    ks: [...document.querySelectorAll('.choice[data-act="pick"]')].map(b => +b.dataset.k), letters: [...document.querySelectorAll('.choice .k')].map(x => x.textContent).join('') }));
  const seen = [], counts = new Set(); let shuffled = 0;
  // Answer the question on screen: right, unless it is one of WRONG. Returns false once the result screen is up.
  const answer = async () => {
    const h = await head(); const m = /Chapter (\d+), question (\d+[A-Z]?)/.exec(h.title);
    if (!m) return false;
    const ch = m[1], no = m[2], right = 'ABCDEF'.indexOf(new Map(KEY[ch]).get(no));
    if (h.ks.join() !== h.ks.map((_, i) => i).join()) shuffled++;
    seen.push(ch + '.' + no); counts.add(h.count);
    const pickK = WRONG.has(ch + '.' + no) ? (right + 1) % h.ks.length : right;
    await page.click(`.choice[data-act="pick"][data-k="${pickK}"]`);
    await page.click('#btn-next');
    return true;
  };

  await home();
  check('the home page offers the book test with all the review questions', /Start the book test/.test(await page.textContent('#book-panel')) && new RegExp('all ' + TOTAL).test(await page.textContent('#book-panel')), (await page.textContent('#book-panel')).slice(0, 200));
  await page.click('[data-act="book-test"]');
  for (let i = 0; i < 40; i++) await answer();
  await home();                                                  // the page is closed and opened again in the middle of the test
  check('after a reload the test goes on where it stopped', /Continue at question 41 of/.test(await page.textContent('#book-panel')), (await page.textContent('#book-panel')).slice(-120));
  await page.click('[data-act="book-test"]');
  for (let i = 0; i < 20; i++) await answer();
  await page.click('[data-act="quit-quiz"]'); await page.waitForSelector('#book-panel');      // left with the button
  check('leaving the test keeps the place too', /Continue at question 61 of/.test(await page.textContent('#book-panel')));
  await page.click('[data-act="book-test"]');
  while (await answer()) { /* to the end */ }
  await page.waitForSelector('#book-result');

  const order = []; for (const ch of Object.keys(KEY).map(Number).sort((a, b) => a - b)) KEY[ch].forEach(([no]) => order.push(ch + '.' + no));
  check('every review question was asked once, in the manual\'s order, and nothing else', seen.join() === order.join(), { asked: seen.length, of: TOTAL });
  check('a missed question does not come back inside the test: the count stays at ' + TOTAL, [...counts].every(c => new RegExp('/ ' + TOTAL + '$').test(c)), [...counts].slice(-2));
  check('the choices stand in the manual\'s A, B, C order every time', shuffled === 0, { shuffled });
  const res = await page.textContent('#book-result'), want = TOTAL - WRONG.size, pc = Math.round(want / TOTAL * 100);
  check('the end score is shown: ' + want + ' of ' + TOTAL, res.includes(want + ' / ' + TOTAL + ' · ' + pc + '%'), res.slice(0, 160));
  const rows = await page.evaluate(() => [...document.querySelectorAll('.bookby tr')].map(r => r.textContent));
  check('... with a line for each chapter', rows.length === Object.keys(KEY).length && Object.keys(KEY).every(ch => rows.some(r => new RegExp('Chapter ' + ch + '\\b').test(r) && r.includes((KEY[ch].length - [...WRONG].filter(w => w.startsWith(ch + '.')).length) + ' / ' + KEY[ch].length))), rows.slice(0, 3));
  check('... and the missed questions listed', (await page.locator('#book-result .misslist li').count()) === WRONG.size);
  const p = await prof();
  check('the score is saved with the progress', p.attempts['@book'] && p.attempts['@book'].n === 1 && p.attempts['@book'].best === pc && p.attempts['@book'].last === pc, p.attempts['@book']);
  check('nothing that was there before is gone: the passed card, the attempts, the weak question, the listened card, the settings',
    JSON.stringify(p.passed) === JSON.stringify(BEFORE.passed) && p.attempts['c01-s01'].n === 2 && p.attempts['c01-s02'].last === 80 && p.q['c01-s02-t1'].open === true && p.q['c01-s02-t1'].wrong === 2 && p.q['c01-s01-t1'].right === 1
    && p.read['c01-s01'].n === 1 && p.settings.chain === true && p.days['2026-11-25'].a === 14, { passed: p.passed, read: p.read, day: p.days['2026-11-25'] });
  const answersToday = Object.entries(p.days).filter(([d]) => d !== '2026-11-25').reduce((n, [, d]) => n + d.a, 0);
  check('the test\'s answers count like any other answers: ' + TOTAL + ' more today, XP only grew, the misses are on the weak list', answersToday === TOTAL && p.xp > BEFORE.xp && Object.values(p.q).filter(x => x.open).length === 1 + WRONG.size, { answersToday, xp: p.xp });
  await home();
  const panel = await page.textContent('#book-panel');
  check('the home page shows the score and offers the test again', panel.includes('best ' + pc + '%') && /Take the book test again/.test(panel) && !/Continue at/.test(panel), panel.slice(0, 60));
  check('no page errors', errs.length === 0, errs.slice(0, 3));

  await browser.close(); srv.close();
  const failed = results.filter(x => !x).length;
  console.log(`\n${results.length - failed} of ${results.length} checks passed`);
  process.exit(failed ? 1 : 0);
})();
