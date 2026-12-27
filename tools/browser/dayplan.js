// The day plan of a manual with `planStart` (household): one line on the progress bar for each study day, and today's
// goal in cards. The lines stay where they are when a day goes badly: today's goal then holds what was missed.
// usage: node dayplan.js <household page> [folder for screenshots]
const { chromium } = require('playwright');
const path = require('path');
const serve = require('./serve.js');
const PAGE = path.resolve(process.argv[2] || path.join(__dirname, '../../dist/household-study.html')), SHOTS = process.argv[3];
const results = [];
const check = (name, ok, detail) => { results.push(!!ok); console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail !== undefined ? '  ' + JSON.stringify(detail).slice(0, 400) : '')); };

const M = path.join(__dirname, '../../manuals/household'), fs = require('fs'), MAN = JSON.parse(fs.readFileSync(path.join(M, 'study.json'), 'utf8')).manual;
const IDS = fs.readdirSync(path.join(M, 'chapters')).filter(f => f.endsWith('.json')).sort().flatMap(f => JSON.parse(fs.readFileSync(path.join(M, 'chapters', f), 'utf8')).sections.map(x => x.id));
const TOTAL = MAN.complete ? IDS.length : Math.max(IDS.length, MAN.cardsPlanned || 0), N = Math.round((new Date(MAN.deadline) - new Date(MAN.planStart)) / 864e5);
const LINE = i => Math.ceil(TOTAL * (i + 1) / N);          // cards passed at the end of study day i, counted from 0

(async () => {
  const { srv, base } = await serve(path.dirname(PAGE));
  const browser = await chromium.launch();
  // The card map: what a tap, a second tap, the arrow keys and "Open this card" do, and the look of each state.
  const cardMap = async page => {
    const o = {}, info = () => page.evaluate(() => (document.querySelector('#cardmap .cm-info') || { innerText: '' }).innerText.replace(/\s+/g, ' '));
    const cls = id => page.evaluate(id => document.querySelector(`#cardmap [data-sid="${id}"].sq`).className, id);
    await page.evaluate(([l, f]) => { const p = JSON.parse(localStorage.getItem('pas-profile-v1')); p.read[l] = { n: 1, at: Date.now() }; p.attempts[f] = { n: 1, best: 60, last: 60, at: Date.now() }; p.updatedAt = Date.now(); localStorage.setItem('pas-profile-v1', JSON.stringify(p)); }, [IDS[20], IDS[21]]);
    await page.reload(); await page.waitForSelector('#cardmap');
    o.before = await page.evaluate(() => localStorage.getItem('pas-profile-v1'));
    o.cls = [await cls(IDS[0]), await cls(IDS[14]), await cls(IDS[20]), await cls(IDS[21]), await cls(IDS[40])];
    o.tabs = await page.evaluate(() => document.querySelectorAll('#cardmap .sq[tabindex="0"]').length);
    const y = await page.evaluate(() => { document.querySelector('#cardmap').scrollIntoView(); return scrollY; });
    await page.click(`#cardmap .sq[data-sid="${IDS[0]}"]`); o.first = await info();
    o.moved = await page.evaluate(() => scrollY) - y;
    await page.click(`#cardmap .sq[data-sid="${IDS[21]}"]`); o.failed = await info();
    await page.keyboard.press('ArrowLeft'); o.heard = await info();
    o.focus = await page.evaluate(() => document.activeElement.dataset.sid);
    await page.click(`#cardmap .sq[data-sid="${IDS[20]}"]`); o.closed = await info();
    o.same = o.before === await page.evaluate(() => localStorage.getItem('pas-profile-v1')); delete o.before;
    await page.click(`#cardmap .sq[data-sid="${IDS[21]}"]`);
    if (SHOTS) await (await page.$('section.panel:has(.daybar)')).screenshot({ path: path.join(SHOTS, 'cardmap.png') });
    const want = await page.evaluate(() => document.querySelector('#cardmap .cm-info b').textContent);
    await page.click('#cardmap .cm-info [data-act="open"]'); await page.waitForSelector('#reading');
    o.opened = (await page.evaluate(() => document.querySelector('main').innerText)).toLowerCase().includes(want.toLowerCase());
    await page.click('[data-act="home"]'); await page.waitForSelector('#today-goal');
    return o;
  };
  // `passed`: how many cards were passed on which day, in the page's own card order
  const run = async (name, now, passed, scheme) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: scheme || 'light', timezoneId: 'America/New_York' });
    const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message));
    await page.clock.setFixedTime(new Date(now));
    await page.goto(base + path.basename(PAGE)); await page.waitForSelector('#today-goal');
    await page.evaluate(([list, ids]) => {
      const p = JSON.parse(localStorage.getItem('pas-profile-v1')) || { v: 1, xp: 0, bestCombo: 0, days: {}, passed: {}, attempts: {}, q: {}, read: {}, sessions: [], settings: {} };
      let i = 0;
      for (const [day, n] of list) for (let k = 0; k < n; k++, i++) { const at = new Date(day + 'T12:00:00').getTime(); p.passed[ids[i]] = { at, tries: 1 }; p.attempts[ids[i]] = { n: 1, best: 100, last: 100 }; }
      p.updatedAt = Date.now(); localStorage.setItem('pas-profile-v1', JSON.stringify(p));
    }, [passed, IDS]);
    await page.reload(); await page.waitForSelector('#today-goal');
    const r = await page.evaluate(() => ({
      ticks: document.querySelectorAll('.daybar .tick').length, topTicks: document.querySelectorAll('.bar-prog .tick').length, now: document.querySelectorAll('.daybar .tick.now').length,
      labels: [...document.querySelectorAll('.daylabels span')].map(x => x.innerText.replace(/\s+/g, ' ')), text: document.querySelector('#today-goal').innerText.replace(/\s+/g, ' '),
      wide: document.documentElement.scrollWidth > innerWidth, boxes: [...document.querySelectorAll('.daylabels span')].map(x => { const b = x.getBoundingClientRect(); return [b.left, b.right]; }) }));
    r.errs = errs; r.overlap = r.boxes.some((b, i) => i && b[0] < r.boxes[i - 1][1]) || r.boxes.some(b => b[0] < 0 || b[1] > 390);
    r.sq = await page.evaluate(() => [...document.querySelectorAll('#cardmap .cm-day')].map(g => ({ n: g.querySelectorAll('.sq').length, pass: g.querySelectorAll('.sq.pass').length, count: g.querySelector('.mono').innerText })));
    r.ids = await page.evaluate(() => [...document.querySelectorAll('#cardmap [data-act="sq"]')].map(x => x.dataset.sid));
    if (name === 'day2') r.map = await cardMap(page);
    if (SHOTS) await (await page.$('section.panel:has(.daybar)')).screenshot({ path: path.join(SHOTS, 'dayplan-' + name + '.png') });
    if (SHOTS && name === 'day2') await page.screenshot({ path: path.join(SHOTS, 'dayplan-home.png') });
    await ctx.close(); return r;
  };
  const E = '-05:00';
  const [a, b, c, d, e] = await Promise.all([
    run('before', '2026-12-27T18:00:00' + E, []),
    run('day1', '2026-12-28T18:00:00' + E, [['2026-12-27', 2], ['2026-12-28', 5]]),
    run('day2', '2026-12-29T09:00:00' + E, [['2026-12-28', 10], ['2026-12-29', 4]], 'dark'),
    run('done', '2026-12-28T20:00:00' + E, [['2026-12-28', 40]]),
    run('exam', '2027-01-03T08:00:00' + E, [['2026-12-28', 10]]),
  ]);
  for (const [n, r] of Object.entries({ a, b, c, d, e })) check(n + ': no script error, nothing too wide, labels apart', !r.errs.length && !r.wide && !r.overlap, r.errs.length ? r.errs : r.labels);
  const goal = r => { const m = /(\d+) of (\d+) cards · (\d+)%/.exec(r.text) || []; return [+m[1], +m[2]]; };
  check('a line for each study day, on both bars', a.ticks === N && a.topTicks === N && /100%/.test(a.labels[a.labels.length - 1]), a.labels);
  check('before the plan starts: a head start, no goal', a.now === 0 && /start tomorrow/.test(a.text), a.text);
  check('day 1: goal is the first line less the head start', goal(b).join() === [5, LINE(0) - 2].join() && b.now === 1, b.text);
  check('day 2 after a bad day: the missed cards are in the goal', goal(c).join() === [4, LINE(1) - 10].join() && c.text.includes(`${LINE(0) - 10} cards left over from earlier`), c.text);
  check('today reached', /line is reached/.test(d.text) && /100%/.test(d.text), d.text);
  check('exam day: no goal any more', e.now === 0 && e.text.includes(`${TOTAL - 10} cards still not passed`), e.text);
  check('the card map: one square for each card, in order, grouped by day', a.ids.join() === IDS.join() && a.sq.length === N && a.sq.every((g, i) => g.n === LINE(i) - (i ? LINE(i - 1) : 0)), a.sq.map(g => g.n));
  check('... passed cards are filled in and counted', c.sq[0].pass === 14 && c.sq[0].count === '14/' + LINE(0) && d.sq.reduce((s, g) => s + g.pass, 0) === 40, c.sq[0]);
  const m = c.map;
  check('... passed, next, listened, failed and new look different', /pass/.test(m.cls[0]) && /next/.test(m.cls[1]) && /read/.test(m.cls[2]) && /fail/.test(m.cls[3]) && /^sq new$/.test(m.cls[4]) && m.tabs === 1, m.cls);
  check('... a tap names the card and its state, and the page stays where it is', /Passed Dec 28/.test(m.first) && /last score 60%/.test(m.failed) && Math.abs(m.moved) < 2, [m.first, m.failed, m.moved]);
  check('... an arrow key goes to the next square, a second tap closes it', /Listened, quiz not taken yet/.test(m.heard) && m.focus === IDS[20] && m.closed === '', [m.heard, m.closed]);
  check('... "Open this card" opens it, and looking around changed no progress', m.opened && m.same, [m.opened, m.same]);
  await browser.close(); srv.close();
  console.log(results.every(Boolean) ? `ALL ${results.length} PASS` : 'SOME FAILED'); process.exit(results.every(Boolean) ? 0 : 1);
})().catch(e => { console.error(e); process.exit(2); });
