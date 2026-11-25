// Does the page read on by itself in a browser that lets sound start only inside a tap or click?
// Chromium plays whatever a page asks for once the page has been clicked. WebKit browsers (Safari, DuckDuckGo, every
// iPhone browser) can be stricter: audio.play() is refused outside a user gesture, every time. On 2026-11-25 that
// is what left the student's second card silent: "Keep going to the next card" opened it when the first one ended,
// with no click, and the browser refused the sound. This test puts the same rules on Chromium:
//   - audio.play() outside a gesture is rejected with NotAllowedError, also on an element that has played before
//   - an AudioContext runs only once it was created or resumed inside a gesture; from then on it may start sound
//     at any time (this is how every browser treats Web Audio)
//   - speech synthesis outside a gesture is dropped
// usage: node gesture.js <site dir> [scenario]      (the dir holds pest-study.html and audio/ for Chapter 1)
const { chromium } = require('playwright');
const serve = require('./serve.js');
const SITE = process.argv[2], ONLY = process.argv[3] || '';
const results = [];
const WAITS = /wants a tap|Tap anywhere|Tap Play/i;      // the page is asking for a tap before it reads
const check = (name, ok, detail) => { results.push(!!ok); console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail !== undefined ? '  ' + JSON.stringify(detail).slice(0, 460) : '')); };

// Runs in the page before its own script. o: { strict, K (Web Audio runs K times faster, so a card ends in seconds), noWebAudio, noFrames }
const inPage = o => {
  let gesture = false;        // true while a real tap, click or key is being handled, and for the rest of that task
  const st0 = window.setTimeout.bind(window);      // the browser's own timer: the page's timers may be held back below
  for (const ev of ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'keydown', 'keyup', 'touchend', 'change'])
    window.addEventListener(ev, e => { if (!e.isTrusted) return; gesture = true; st0(() => { gesture = false; }, 0); }, true);
  window.__refused = 0;       // starts of sound the browser turned down
  window.__audios = [];
  const A = window.Audio;
  window.Audio = function () { const el = new A(); window.__audios.push(el); return el; };
  window.__hung = 0;          // starts of the audio element that got no answer at all
  if (o.hiddenHang) {
    // The student's browser on 2026-11-25: asked to start the audio element while the page was in the background,
    // with no click, it neither played nor refused. On screen it plays.
    const play0 = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      if (gesture || document.visibilityState !== 'hidden') return play0.call(this);
      window.__hung++; return new Promise(() => {});
    };
    // A page in the background gets its timers late or not at all (Safari holds them back for minutes): here they
    // stand still until the page is on screen again. Whatever reads on in the background must not need one.
    const st = window.setTimeout.bind(window), ct = window.clearTimeout.bind(window), si = window.setInterval.bind(window);
    const away = () => document.visibilityState === 'hidden', cur = new Map(); let seq = 1e9;
    window.setTimeout = (fn, ms, ...a) => { const id = ++seq; const tick = () => { if (away()) cur.set(id, st(tick, 250)); else { cur.delete(id); if (typeof fn === 'function') fn(...a); } }; cur.set(id, st(tick, ms)); return id; };
    window.clearTimeout = id => { if (cur.has(id)) { ct(cur.get(id)); cur.delete(id); } else ct(id); };
    window.setInterval = (fn, ms, ...a) => si(() => { if (!away()) fn(...a); }, ms);
  }
  if (o.strict) {
    const play = HTMLMediaElement.prototype.play;
    // Other ways a browser can turn an unasked start down: 'silent' leaves the promise of play() open and plays nothing,
    // 'abort' rejects with AbortError, 'takeback' starts the sound and pauses it a moment later.
    HTMLMediaElement.prototype.play = function () {
      if (gesture) return play.call(this);
      window.__refused++;
      if (o.strict === 'silent') return new Promise(() => {});
      if (o.strict === 'abort') return Promise.reject(new DOMException('The play() request was interrupted', 'AbortError'));
      if (o.strict === 'takeback') { const el = this; setTimeout(() => el.pause(), 350); return play.call(this); }
      return Promise.reject(new DOMException('The request is not allowed by the user agent', 'NotAllowedError'));
    };
    if (window.speechSynthesis) { const speak = speechSynthesis.speak.bind(speechSynthesis); speechSynthesis.speak = u => { if (gesture) speak(u); else window.__refused++; }; }
  }
  window.__acs = []; window.__bufStarts = [];
  const AC = window.AudioContext;
  if (o.noWebAudio || !AC) { delete window.AudioContext; delete window.webkitAudioContext; window.AudioContext = undefined; window.webkitAudioContext = undefined; return; }
  const K = o.K || 1;
  const state = Object.getOwnPropertyDescriptor(BaseAudioContext.prototype, 'state').get, time = Object.getOwnPropertyDescriptor(BaseAudioContext.prototype, 'currentTime').get;
  const allowed = ac => !o.strict || ac.__unlocked;
  Object.defineProperty(BaseAudioContext.prototype, 'state', { get() { const s = state.call(this); return s === 'running' && !allowed(this) ? 'suspended' : s; } });
  Object.defineProperty(BaseAudioContext.prototype, 'currentTime', { get() { return allowed(this) ? (time.call(this) - (this.__t0 || 0)) * K : 0; } });      // a context that may not run does not move
  const unlock = ac => { if (!ac.__unlocked) { ac.__unlocked = true; ac.__t0 = time.call(ac); } };
  window.AudioContext = function (...a) { const ac = new AC(...a); if (gesture) unlock(ac); window.__acs.push(ac); window.__ac = ac; return ac; };
  window.AudioContext.prototype = AC.prototype;
  const resume = AC.prototype.resume;
  AC.prototype.resume = function () { if (gesture) unlock(this); return allowed(this) ? resume.call(this) : new Promise(() => {}); };      // outside a gesture the promise just stays open
  const start = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (when, off, ...rest) {
    const ok = allowed(this.context);
    window.__bufStarts.push({ ok, off: off || 0, at: performance.now() });
    if (!ok) return;                                          // a context that is not running makes no sound and ends nothing
    this.playbackRate.value = this.playbackRate.value * K;
    return start.call(this, when, off, ...rest);
  };
  if (o.noFrames) { window.requestAnimationFrame = () => 0; window.cancelAnimationFrame = () => {}; }      // a page that is not on screen gets no animation frames
};

const probe = () => {
  const a = (window.__audios || [])[0];
  const on = document.querySelector('#reading .sent.on');
  const dq = document.querySelector('#dock-quiz');
  const ac = window.__ac;
  let prof = null; try { prof = JSON.parse(localStorage.getItem('pas-profile-v1') || 'null'); } catch (e) {}
  return { view: document.body.dataset.view, sid: dq && dq.dataset ? dq.dataset.sid : null, line: on ? +on.dataset.i : -1, lines: document.querySelectorAll('#reading .sent').length,
    el: a ? { paused: a.paused, t: +a.currentTime.toFixed(2), src: a.currentSrc.replace(/^.*\//, '').slice(0, 24) } : null,
    btn: ((document.querySelector('#dock [data-act="play"]') || {}).textContent || '').trim(), clock: (document.querySelector('#dock-time') || {}).textContent || '',
    note: (document.querySelector('#voicenote') || {}).textContent || '', refused: window.__refused, hung: window.__hung, bufStarts: (window.__bufStarts || []).filter(x => x.ok).length, bufSilent: (window.__bufStarts || []).filter(x => !x.ok).length,
    ac: ac ? ac.state : null, listened: prof && prof.read ? Object.keys(prof.read) : [], toast: (document.querySelector('#toast') || {}).textContent || '',
    log: (() => { try { return (JSON.parse(localStorage.getItem('pas-fieldlog-v1') || '{}').n) || {}; } catch (e) { return {}; } })() };
};

(async () => {
  const { srv, base } = await serve(SITE);
  const url = base + 'pest-study.html';
  const browser = await chromium.launch();
  const open = async o => {
    const ctx = await browser.newContext(Object.assign({ viewport: { width: 420, height: 900 } }, o.ua ? { userAgent: o.ua } : {}));
    const page = await ctx.newPage(); const errs = [];
    page.on('pageerror', e => errs.push(e.message));
    await page.addInitScript(inPage, o);
    await page.goto(url); await page.waitForSelector('.mission'); await page.waitForTimeout(400);
    return { ctx, page, errs };
  };
  const openCard = async (page, sid) => {
    await page.evaluate(s => { const r = document.querySelector('.secrow[data-sid="' + s + '"]'); const d = r.closest('details'); if (d && !d.open) d.open = true; }, sid);
    await page.click('.secrow[data-sid="' + sid + '"]');       // a real click: the gesture that allows sound
    await page.waitForSelector('#reading');
  };
  const see = page => page.evaluate(probe);
  const until = async (page, fn, ms) => { const end = Date.now() + ms; let p; for (;;) { p = await see(page); if (fn(p) || Date.now() > end) return p; await page.waitForTimeout(150); } };
  const nearEnd = page => page.evaluate(() => { const a = window.__audios[0]; a.currentTime = Math.max(0, a.duration - 1.0); });      // the first card: jump to its last second
  // The page goes to the background (another tab) or comes back: what the page can see of it, and no animation frames there.
  const hide = (page, hidden) => page.evaluate(h => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => h ? 'hidden' : 'visible' });
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => h });
    if (h) { window.__raf = window.__raf || window.requestAnimationFrame; window.requestAnimationFrame = () => 0; } else if (window.__raf) window.requestAnimationFrame = window.__raf;
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);
  const DDG = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.6.2 Safari/605.1.15 Ddg/26.6.2';      // the student's browser
  const run = async (name, fn) => { if (ONLY && ONLY !== name) return; console.log('\n== ' + name); try { await fn(); } catch (e) { check(name + ': the scenario ran', false, String(e && e.stack || e).slice(0, 500)); } };

  await run('keep-going', async () => {
    const { ctx, page, errs } = await open({ strict: true, K: 20 });
    await openCard(page, 'c01-s01');
    let p = await until(page, x => x.el && !x.el.paused && x.el.t > 0.3, 6000);
    check('a card opened by a click reads at once (the click allows the sound)', p.el && !p.el.paused && p.el.t > 0.3 && /Pause/.test(p.btn), { el: p.el, btn: p.btn, note: p.note });
    await page.check('#chk-chain');                                // "Keep going to the next card"
    await nearEnd(page);
    p = await until(page, x => x.sid === 'c01-s02' && (x.bufStarts > 0 || (x.el && !x.el.paused && /c01-s02/.test(x.el.src)) || WAITS.test(x.note)), 9000);
    const refusedThere = p.refused;
    await page.waitForTimeout(1500);
    const a = await see(page); await page.waitForTimeout(1200); const b = await see(page);
    check('the first card ends, the page opens the second by itself, and the browser refuses to start the audio element (the student\'s case)', a.sid === 'c01-s02' && refusedThere >= 1, { sid: a.sid, refused: refusedThere });
    check('... the second card is read all the same, with no tap: the voice is speaking and the highlight moves', a.sid === 'c01-s02' && /Pause/.test(a.btn) && a.line >= 0 && b.line > a.line && !WAITS.test(a.note), { btn: a.btn, lines: [a.line, b.line], note: a.note, bufStarts: a.bufStarts, ac: a.ac });
    p = await until(page, x => x.sid === 'c01-s03', 30000);
    await page.waitForTimeout(1500);
    const c = await see(page); await page.waitForTimeout(1000); const d = await see(page);
    check('... and at its end the third card opens and is read too', c.sid === 'c01-s03' && /Pause/.test(c.btn) && d.line > c.line && !WAITS.test(c.note), { sid: c.sid, btn: c.btn, lines: [c.line, d.line], note: c.note });
    check('... the second card, heard from start to finish that way, counts as listened', c.listened.includes('c01-s02'), c.listened);
    check('... the browser was asked once only: after its first refusal the page goes straight to Web Audio, with the next card decoded ahead', c.refused === 1 && c.bufStarts >= 2, { refused: c.refused, bufStarts: c.bufStarts });
    // the controls still work in that mode
    await page.click('#dock [data-act="play"]'); await page.waitForTimeout(400);
    const e1 = await see(page); await page.waitForTimeout(900); const e2 = await see(page);
    check('Pause holds it', /Resume/.test(e1.btn) && e1.line === e2.line && e1.clock === e2.clock, { btn: e1.btn, lines: [e1.line, e2.line], clocks: [e1.clock, e2.clock] });
    await page.click('#dock [data-act="play"]'); await page.waitForTimeout(1200);
    const e3 = await see(page);
    check('Resume carries on', /Pause/.test(e3.btn) && e3.line > e2.line, { btn: e3.btn, lines: [e2.line, e3.line] });
    await page.click('[data-act="home"]'); await page.waitForTimeout(500);
    const starts = (await see(page)).bufStarts; await page.waitForTimeout(8000);
    const h = await see(page);
    check('going Home stops the voice, and nothing starts again by itself', h.view === 'home' && h.bufStarts === starts, { view: h.view, startsAfterLeaving: h.bufStarts - starts });
    await openCard(page, 'c01-s05');                               // a card opened by a click: the audio element is allowed again
    const k = await until(page, x => x.el && !x.el.paused && /c01-s05/.test(x.el.src) && x.el.t > 0.2, 6000);
    check('a card opened by a click afterwards plays in the audio element again', k.el && !k.el.paused && /c01-s05/.test(k.el.src) && k.bufStarts === starts, { el: k.el, bufStarts: k.bufStarts - starts });
    await page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); });      // leaving the page stores the log
    const log = (await see(page)).log;
    check('the field log has counted what happened: one refusal, cards read through Web Audio, cards the page moved on to by itself', log.rec_el_refused === 1 && log.rec_ok_webaudio >= 2 && log.rec_by_itself >= 2 && log.rec_ahead >= 1 && !log.rec_needs_tap, log);
    check('no page errors (keep going)', errs.length === 0, errs.slice(0, 3));
    await ctx.close();
  });

  await run('keep-going-screen-off', async () => {
    const { ctx, page, errs } = await open({ strict: true, K: 20, noFrames: true });      // no animation frames: the tab is behind another, or the screen is off
    await openCard(page, 'c01-s01'); await until(page, x => x.el && !x.el.paused && x.el.t > 0.3, 6000);
    await page.check('#chk-chain'); await nearEnd(page);
    const p = await until(page, x => x.sid === 'c01-s04', 60000);
    check('with no animation frames at all the page still reads on, card after card', p.sid === 'c01-s04', { sid: p.sid, btn: p.btn, note: p.note });
    check('... and the cards heard that way count as listened', p.listened.includes('c01-s02') && p.listened.includes('c01-s03'), p.listened);
    check('no page errors (screen off)', errs.length === 0, errs.slice(0, 3));
    await ctx.close();
  });

  await run('one-tap-anywhere', async () => {
    const { ctx, page, errs } = await open({ strict: true, noWebAudio: true });          // not even Web Audio: only a tap can start the next card
    await openCard(page, 'c01-s01'); await until(page, x => x.el && !x.el.paused && x.el.t > 0.3, 6000);
    await page.check('#chk-chain'); await nearEnd(page);
    let p = await until(page, x => x.sid === 'c01-s02' && WAITS.test(x.note), 9000);
    check('where the browser lets nothing start without a tap, the card says so in plain words', p.sid === 'c01-s02' && WAITS.test(p.note) && /Play/.test(p.btn), { note: p.note, btn: p.btn, toast: p.toast });
    await page.click('.label-head h1');                                // a tap on the card's title: not on the Play button, not on a sentence
    p = await until(page, x => x.el && !x.el.paused && /c01-s02/.test(x.el.src), 5000);
    check('... and one tap anywhere on the card starts the reading, not only the Play button', p.el && !p.el.paused && /c01-s02/.test(p.el.src) && /Pause/.test(p.btn), { el: p.el, btn: p.btn, note: p.note });
    check('no page errors (one tap)', errs.length === 0, errs.slice(0, 3));
    await ctx.close();
  });

  await run('silent-refusal', async () => {
    const { ctx, page, errs } = await open({ strict: 'silent', K: 20 });
    await openCard(page, 'c01-s01'); await until(page, x => x.el && !x.el.paused && x.el.t > 0.3, 6000);
    await page.check('#chk-chain'); await nearEnd(page);
    const p = await until(page, x => x.sid === 'c01-s02' && x.bufStarts > 0, 12000);
    await page.waitForTimeout(800); const a = await see(page); await page.waitForTimeout(1000); const b = await see(page);
    check('a browser that refuses in silence (no error, no sound): after three seconds the page takes it as a refusal and reads through Web Audio', p.sid === 'c01-s02' && a.bufStarts >= 1 && /Pause/.test(a.btn) && b.line > a.line && !WAITS.test(a.note), { sid: p.sid, bufStarts: a.bufStarts, btn: a.btn, lines: [a.line, b.line], note: a.note });
    check('... and the audio element is not left waiting to start by itself later', a.el && a.el.paused, a.el);
    check('no page errors (silent refusal)', errs.length === 0, errs.slice(0, 3));
    await ctx.close();
  });

  for (const [kind, says] of [['abort', 'cuts an unasked start short (AbortError)'], ['takeback', 'lets an unasked start begin and pauses it a moment later']]) await run('refusal-' + kind, async () => {
    const { ctx, page, errs } = await open({ strict: kind, K: 20 });
    await openCard(page, 'c01-s01'); await until(page, x => x.el && !x.el.paused && x.el.t > 0.3, 6000);
    await page.check('#chk-chain'); await nearEnd(page);
    const p = await until(page, x => x.sid === 'c01-s02' && x.bufStarts > 0, 12000);
    await page.waitForTimeout(800); const a = await see(page); await page.waitForTimeout(1000); const b = await see(page);
    check('a browser that ' + says + ': the next card is read through Web Audio, not left on Resume', p.sid === 'c01-s02' && a.bufStarts >= 1 && /Pause/.test(a.btn) && b.line > a.line && a.el.paused, { sid: p.sid, bufStarts: a.bufStarts, btn: a.btn, lines: [a.line, b.line], el: a.el, note: a.note });
    check('no page errors (' + kind + ')', errs.length === 0, errs.slice(0, 3));
    await ctx.close();
  });

  await run('fetched-copy', async () => {
    // the audio element cannot load the file itself; the copy fetched by script arrives after the click is over
    const { ctx, page, errs } = await open({ strict: true });
    await page.route('**/audio/*.mp3', r => (r.request().resourceType() === 'media' ? r.abort() : r.continue()));
    await openCard(page, 'c01-s01');
    const a = await until(page, x => x.bufStarts > 0 || WAITS.test(x.note), 9000);
    await page.waitForTimeout(1200); const b = await see(page); await page.waitForTimeout(1500); const c = await see(page);
    check('a start that comes after a wait (the file had to be fetched again) is refused by the audio element, and still reads: Web Audio', a.refused >= 1 && b.bufStarts >= 1 && /Pause/.test(b.btn) && c.line >= b.line && c.clock !== b.clock && !WAITS.test(b.note), { refused: a.refused, bufStarts: b.bufStarts, btn: b.btn, clocks: [b.clock, c.clock], note: b.note });
    check('no page errors (fetched copy)', errs.length === 0, errs.slice(0, 3));
    await ctx.close();
  });

  await run('rest', async () => {
    const { ctx, page, errs } = await open({ strict: true });
    await openCard(page, 'c01-s01'); await until(page, x => x.el && !x.el.paused && x.el.t > 0.3, 6000);
    const up = (await see(page)).ac;
    await page.click('#dock [data-act="stop"]');
    await page.waitForTimeout(32000);
    const idle = (await see(page)).ac;
    await page.click('.label-head h1'); await page.waitForTimeout(600);
    const again = (await see(page)).ac;
    check('the Web Audio context is started by the first click, rests half a minute after the voice stops, and the next click wakes it', up === 'running' && idle === 'suspended' && again === 'running', { up, idle, again });
    check('no page errors (rest)', errs.length === 0, errs.slice(0, 3));
    await ctx.close();
  });

  await run('background-tab', async () => {
    const { ctx, page, errs } = await open({ hiddenHang: true, K: 20, ua: DDG });
    await openCard(page, 'c01-s01'); await until(page, x => x.el && !x.el.paused && x.el.t > 0.3, 6000);
    await page.check('#chk-chain');
    await page.waitForTimeout(2000);                               // the next card is fetched and decoded meanwhile
    await hide(page, true);                                        // the student looks at another tab
    await nearEnd(page);
    let p = await until(page, x => x.sid === 'c01-s02' && x.bufStarts > 0, 6000);
    check('the page is in the background when the first card ends: the second card starts all the same, through Web Audio', p.sid === 'c01-s02' && p.bufStarts >= 1, { sid: p.sid, bufStarts: p.bufStarts, note: p.note });
    check('... and the audio element is not even asked (in that browser it would give no answer)', p.hung === 0 && p.refused === 0, { hung: p.hung });
    p = await until(page, x => x.sid === 'c01-s03' && x.bufStarts > 1, 30000);
    check('... the third card too, still in the background', p.sid === 'c01-s03' && p.bufStarts >= 2 && p.hung === 0, { sid: p.sid, bufStarts: p.bufStarts, hung: p.hung });
    check('... the second card, heard in the background from start to finish, counts as listened', p.listened.includes('c01-s02'), p.listened);
    await hide(page, false);                                       // back on the page
    await page.waitForTimeout(700);
    const a = await see(page); await page.waitForTimeout(900); const b = await see(page);
    check('back on the page: it is reading, the highlight moves, nothing asks for a tap', /Pause/.test(a.btn) && b.line > a.line && !WAITS.test(b.note), { btn: a.btn, lines: [a.line, b.line], note: b.note });
    await hide(page, true);                                        // leaving stores the log
    const log = (await see(page)).log;
    check('the field log has counted it: starts in the background, taken straight to Web Audio', log.alone_hidden >= 2 && log.rec_quiet_start >= 2 && log.rec_ok_webaudio >= 2 && log.alone_ac_running >= 2 && !log.rec_needs_tap, log);
    check('no page errors (background tab)', errs.length === 0, errs.slice(0, 3));
    await ctx.close();
  });

  await run('background-tab-stuck', async () => {
    const { ctx, page, errs } = await open({ hiddenHang: true, noWebAudio: true, ua: DDG });
    await openCard(page, 'c01-s01'); await until(page, x => x.el && !x.el.paused && x.el.t > 0.3, 6000);
    await page.check('#chk-chain');
    await hide(page, true);
    await nearEnd(page);
    let p = await until(page, x => x.sid === 'c01-s02' && x.hung > 0, 6000);
    await page.waitForTimeout(2500);
    p = await see(page);
    check('no Web Audio, page in the background: the audio element is asked and gives no answer (nothing plays)', p.sid === 'c01-s02' && p.hung >= 1 && p.el && (p.el.paused || p.el.t < 0.1), { hung: p.hung, el: p.el, btn: p.btn });
    await hide(page, false);                                       // the student comes back to a silent card
    p = await until(page, x => x.el && !x.el.paused && /c01-s02/.test(x.el.src) && x.el.t > 0.3, 5000);
    check('back on the page, the card starts by itself at once: no dead card, no tap', p.el && !p.el.paused && /c01-s02/.test(p.el.src) && p.el.t > 0.3 && /Pause/.test(p.btn) && !WAITS.test(p.note), { el: p.el, btn: p.btn, note: p.note });
    await hide(page, true);
    const log = (await see(page)).log;
    check('the field log has counted the start that got no answer', log.rec_el_stuck === 1 && log.alone_hidden >= 1 && log.alone_ac_none >= 1, log);
    check('no page errors (background tab, stuck)', errs.length === 0, errs.slice(0, 3));
    await ctx.close();
  });

  await run('ordinary-browser', async () => {
    const { ctx, page, errs } = await open({ strict: false });
    await openCard(page, 'c01-s01'); await until(page, x => x.el && !x.el.paused && x.el.t > 0.3, 6000);
    await page.check('#chk-chain'); await nearEnd(page);
    const p = await until(page, x => x.sid === 'c01-s02' && x.el && !x.el.paused && /c01-s02/.test(x.el.src) && x.el.t > 0.3, 9000);
    check('a browser that allows it keeps using the audio element for the next card (no Web Audio)', p.sid === 'c01-s02' && p.el && !p.el.paused && /c01-s02/.test(p.el.src) && p.bufStarts === 0, { el: p.el, bufStarts: p.bufStarts, note: p.note });
    check('no page errors (ordinary)', errs.length === 0, errs.slice(0, 3));
    await ctx.close();
  });

  await browser.close(); srv.close();
  const failed = results.filter(x => !x).length;
  console.log(`\n${results.length - failed} of ${results.length} checks passed`);
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
