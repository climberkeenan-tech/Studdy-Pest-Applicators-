// Does the page read on by itself in a real WebKit engine?
// Every other browser test here runs in Chromium, which starts any sound once the page was clicked. The student's
// browser is WebKit (DuckDuckGo for Mac), and WebKit has its own rules for sound. This test drives WebKitGTK, the
// Linux build of the same engine, through its WebDriver, with real clicks, and it listens: the sound the browser
// puts out is recorded from a PulseAudio null sink, so "it reads" means samples left the browser, not only that
// the highlight moved.
// It is not the student's browser: same engine code for these rules (WebCore), another media backend (GStreamer,
// not AVFoundation) and another app around it.
// Needs: tools/browser/webkit.sh (it installs nothing; it says what is missing) and Chapter 1's recordings.
// usage: tools/browser/webkit.sh <site dir> [scenario]        or, with a display and PulseAudio running:
//        node tools/browser/webkit.js <site dir> [scenario]
const http = require('http'), fs = require('fs'), { spawn, execFileSync } = require('child_process');
const serve = require('./serve.js');
const SITE = process.argv[2], ONLY = process.argv[3] || '';
const DRIVER = process.env.WEBKIT_DRIVER || '/usr/bin/WebKitWebDriver';
const MINI = process.env.WEBKIT_MINIBROWSER || ['/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser', '/usr/lib/x86_64-linux-gnu/webkit2gtk-4.0/MiniBrowser', '/usr/libexec/webkit2gtk-4.1/MiniBrowser'].find(f => fs.existsSync(f));
const MONITOR = process.env.PULSE_MONITOR || 'auto_null.monitor';
const WAITS = /wants a tap|Tap anywhere|Tap Play/i;      // the page is asking for a tap before it reads
const results = [];
const check = (name, ok, detail) => { results.push(!!ok); console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail !== undefined ? '  ' + JSON.stringify(detail).slice(0, 700) : '')); };
const info = (name, detail) => console.log('INFO ' + name + (detail !== undefined ? '  ' + JSON.stringify(detail).slice(0, 900) : ''));
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ---- a WebDriver client, as small as it gets ---- */
let PORT = 0;
const call = (method, path, body) => new Promise((ok, no) => {
  const data = body === undefined ? null : Buffer.from(JSON.stringify(body));
  const rq = http.request({ host: '127.0.0.1', port: PORT, path, method, headers: data ? { 'Content-Type': 'application/json', 'Content-Length': data.length } : {} }, rs => {
    let s = ''; rs.on('data', d => { s += d; });
    rs.on('end', () => { let j = null; try { j = JSON.parse(s); } catch (e) {} const v = j && j.value; if (rs.statusCode >= 400 || (v && v.error)) no(new Error(method + ' ' + path + ': ' + (v && v.message ? v.error + ': ' + v.message : s.slice(0, 300)))); else ok(v); });
  });
  rq.on('error', no); rq.setTimeout(60000, () => rq.destroy(new Error('no answer from the driver: ' + path)));
  if (data) rq.write(data); rq.end();
});
const ELEM = 'element-6066-11e4-a52e-4f735466cecf';
function session(sid) {
  const p = '/session/' + sid;
  const B = {
    go: url => call('POST', p + '/url', { url }),
    js: (script, args) => call('POST', p + '/execute/sync', { script, args: args || [] }),
    find: async sel => (await call('POST', p + '/element', { using: 'css selector', value: sel }))[ELEM],
    click: async sel => call('POST', p + '/element/' + await B.find(sel) + '/click', {}),
    frame: async sel => call('POST', p + '/frame', { id: sel ? { [ELEM]: await B.find(sel) } : null }),
    size: (w, h) => call('POST', p + '/window/rect', { width: w, height: h }).catch(() => {}),
    minimize: () => call('POST', p + '/window/minimize', {}),          // needs a window manager: the page is then hidden
    restore: () => call('POST', p + '/window/rect', { width: 460, height: 980 }),
    close: () => call('DELETE', p).catch(() => {}),
  };
  return B;
}

/* ---- the sound the browser really puts out: RMS of what arrives at the null sink ---- */
function heard(ms) {
  return new Promise(done => {
    let n = 0, sum = 0, peak = 0, tm = 0;
    const pr = spawn('parec', ['--device=' + MONITOR, '--format=s16le', '--rate=8000', '--channels=1', '--raw'], { stdio: ['ignore', 'pipe', 'ignore'] });
    const stop = () => { try { pr.kill('SIGTERM'); } catch (e) {} };
    // The recorder takes up to a second or two to connect: the time counts from its first samples.
    pr.stdout.on('data', b => { if (!tm) tm = setTimeout(stop, ms); for (let i = 0; i + 1 < b.length; i += 2) { const v = b.readInt16LE(i); sum += v * v; n++; if (Math.abs(v) > peak) peak = Math.abs(v); } });
    const cap = setTimeout(stop, ms + 8000);
    const end = () => { clearTimeout(cap); clearTimeout(tm); done({ rms: n ? Math.round(Math.sqrt(sum / n)) : 0, peak, samples: n }); };
    pr.on('error', () => done({ rms: -1, peak: 0, samples: 0 })); pr.on('close', end);
  });
}
const LOUD = 60;          // speech at full volume measures in the thousands here, silence is 0

/* ---- what the page shows ---- */
const PROBE = `
  const on = document.querySelector('#reading .sent.on'), dq = document.querySelector('#dock-quiz');
  let prof = null; try { prof = JSON.parse(localStorage.getItem('pas-profile-v1') || 'null'); } catch (e) {}
  let log = {}; try { log = (JSON.parse(localStorage.getItem('pas-fieldlog-v1') || '{}').n) || {}; } catch (e) {}
  const a = (window.__audios || [])[0];
  return { view: document.body.dataset.view, sid: dq && dq.dataset ? dq.dataset.sid : null, line: on ? +on.dataset.i : -1,
    btn: ((document.querySelector('#dock [data-act="play"]') || {}).textContent || '').trim(), clock: (document.querySelector('#dock-time') || {}).textContent || '',
    note: (document.querySelector('#voicenote') || {}).textContent || '', toast: (document.querySelector('#toast') || {}).textContent || '',
    listened: prof && prof.read ? Object.keys(prof.read) : [], log, refused: window.__refused || 0,
    el: a ? { paused: a.paused, t: +a.currentTime.toFixed(2), src: a.currentSrc.replace(/^.*\\//, '').slice(0, 24), rs: a.readyState } : null,
    ac: (window.__acs || []).map(x => x.state), ev: (window.__ev || []).slice(-40) };
`;
/* Put into the page after it loaded and before the first click (the page makes its audio element at the first
   start of sound). watch: note what the audio element and Web Audio do. refuse: play() outside a click is turned
   down with NotAllowedError, as a stricter embedder of the same engine would do; Web Audio is left to the engine.
   noWebAudio: the browser has none. */
const INSTRUMENT = `
  const o = arguments[0];
  let gesture = false; window.__refused = 0; window.__audios = []; window.__acs = []; window.__ev = [];
  const t0 = performance.now(), note = s => { window.__ev.push(Math.round(performance.now() - t0) + ' ' + s); };
  for (const ev of ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'keydown', 'keyup', 'touchend', 'change'])
    window.addEventListener(ev, e => { if (!e.isTrusted) return; gesture = true; setTimeout(() => { gesture = false; }, 0); }, true);
  document.addEventListener('visibilitychange', () => note('page ' + document.visibilityState));
  const A = window.Audio;
  window.Audio = function () {
    const el = new A(); window.__audios.push(el);
    for (const ev of ['play', 'playing', 'pause', 'ended', 'abort', 'emptied', 'error', 'stalled', 'waiting', 'loadstart', 'canplay'])
      el.addEventListener(ev, () => note('el ' + ev + ' @' + el.currentTime.toFixed(1) + ' ' + el.currentSrc.replace(/^.*\\//, '').slice(0, 8)));
    return el;
  };
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    if (o.refuse && !gesture) { window.__refused++; note('play() turned down by the test'); return Promise.reject(new DOMException('The request is not allowed by the user agent', 'NotAllowedError')); }
    const p = play.call(this);
    note('play() asked' + (gesture ? ' in a click' : ' with no click'));
    if (p && p.then) p.then(() => note('play() ok'), e => { note('play() refused by the engine: ' + (e && e.name)); });
    return p;
  };
  const AC = window.AudioContext || window.webkitAudioContext;
  if (o.noWebAudio || !AC) { window.AudioContext = undefined; window.webkitAudioContext = undefined; return; }
  const W = function (...a) { const ac = new AC(...a); window.__acs.push(ac); note('AudioContext made' + (gesture ? ' in a click' : ' with no click') + ': ' + ac.state); ac.addEventListener('statechange', () => note('AudioContext ' + ac.state)); return ac; };
  W.prototype = AC.prototype; window.AudioContext = W; if (window.webkitAudioContext) window.webkitAudioContext = W;
  const start = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (...a) { note('buffer start @' + (+a[1] || 0).toFixed(1) + ' context ' + this.context.state + (gesture ? ' in a click' : ' with no click')); return start.apply(this, a); };
`;

(async () => {
  if (!SITE || !fs.existsSync(SITE + '/pest-study.html')) { console.log('usage: webkit.js <site dir with pest-study.html and audio/> [scenario]'); process.exit(2); }
  if (!fs.existsSync(DRIVER) || !MINI) { console.log('SKIP: no WebKitGTK here (WebKitWebDriver and MiniBrowser). See tools/browser/webkit.sh.'); process.exit(3); }
  try { execFileSync('pactl', ['info'], { stdio: 'ignore' }); } catch (e) { console.log('SKIP: PulseAudio is not running, so nothing could be heard. See tools/browser/webkit.sh.'); process.exit(3); }
  const { srv, base } = await serve(SITE);
  // a second origin that holds the page in a frame, the way the claude.ai viewer holds an artifact
  const outer = http.createServer((rq, rs) => { rs.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); rs.end('<!doctype html><title>outer</title><body style="margin:0"><p style="margin:0;height:40px">outer page</p><iframe id="art" sandbox="allow-scripts allow-same-origin allow-forms allow-popups" src="' + base + 'pest-study.html" style="width:100%;height:860px;border:0"></iframe>'); });
  await new Promise(r => outer.listen(0, '127.0.0.1', r));
  const outerUrl = 'http://localhost:' + outer.address().port + '/';
  PORT = 4500 + Math.floor(Math.random() * 400);
  const drv = spawn(DRIVER, ['--port=' + PORT, '--host=127.0.0.1'], { stdio: ['ignore', 'ignore', 'pipe'] });
  let drvErr = ''; drv.stderr.on('data', d => { drvErr = (drvErr + d).slice(-2000); });
  for (let i = 0; i < 50; i++) { try { await call('GET', '/status'); break; } catch (e) { await sleep(200); } }

  // o: { policy: 'allow' | 'allow-without-sound' | 'deny', watch, refuse, noWebAudio, framed }
  const open = async o => {
    const args = ['--automation']; if (o.policy) args.push('--autoplay-policy=' + o.policy);
    const v = await call('POST', '/session', { capabilities: { alwaysMatch: { browserName: 'MiniBrowser', 'webkitgtk:browserOptions': { binary: MINI, args } } } });
    const B = session(v.sessionId); B.version = (v.capabilities && v.capabilities.browserVersion) || '?';
    await B.size(460, 980);
    await B.go(o.framed ? outerUrl : base + 'pest-study.html');
    if (o.framed) { for (let i = 0; i < 40; i++) { try { await B.frame('#art'); break; } catch (e) { await sleep(250); } } }
    for (let i = 0; i < 60; i++) { if (await B.js('return !!document.querySelector(".mission")').catch(() => false)) break; await sleep(250); }
    await sleep(500);
    if (o.watch || o.refuse || o.noWebAudio) await B.js(INSTRUMENT, [{ refuse: !!o.refuse, noWebAudio: !!o.noWebAudio }]);
    B.see = () => B.js(PROBE);
    B.until = async (fn, ms) => { const end = Date.now() + ms; let p; for (;;) { p = await B.see(); if (fn(p) || Date.now() > end) return p; await sleep(200); } };
    B.openCard = async sid => { await B.js('const r = document.querySelector(\'.secrow[data-sid="\' + arguments[0] + \'"]\'); const d = r.closest("details"); if (d && !d.open) d.open = true; r.scrollIntoView({ block: "center" });', [sid]); await B.click('.secrow[data-sid="' + sid + '"]'); };
    // A real click on the sentence that starts at least `lead` seconds before the card's end: the card then ends by
    // itself, long after the click (WebKit counts a click as recent for 5 seconds, and a finished sound for 1).
    B.nearEnd = async (sid, lead) => {
      const i = await B.js('const n = JSON.parse(document.getElementById("content").textContent).narration.cards[arguments[0]]; let k = 0; for (let i = 0; i < n.t.length / 2; i++) if (n.t[2 * i] <= n.d - arguments[1] * 1000) k = i; const e = document.querySelector(\'#reading .sent[data-i="\' + k + \'"]\'); e.scrollIntoView({ block: "center" }); return k;', [sid, lead]);
      await sleep(300); await B.click('#reading .sent[data-i="' + i + '"]'); return i;
    };
    B.storeLog = () => B.js('Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" }); document.dispatchEvent(new Event("visibilitychange"));');
    return B;
  };
  const run = async (name, fn) => {
    if (ONLY && ONLY !== name) return;
    console.log('\n== ' + name); let B = null;
    try { await fn(b => { B = b; }); } catch (e) { check(name + ': the scenario ran', false, String(e && e.stack || e).slice(0, 600)); }
    if (B) await B.close(); await sleep(800);
  };

  /* The first card is started by a click, "Keep going" is on, the card ends by itself, the second one must be read
     with no click, with sound. more: also wait out the whole second card and want the third read too. */
  const keepGoing = async (keep, o, more) => {
    const B = await open(o); keep(B);
    info('engine', { webkitgtk: B.version, policy: o.policy || 'default (allow-without-sound)', framed: !!o.framed, test: o.refuse ? 'play() outside a click is turned down' : o.watch ? 'watching only' : 'nothing put into the page' });
    await B.openCard('c01-s01');
    let p = await B.until(x => x.line >= 0 && /Pause/.test(x.btn), 8000);
    let s = await heard(1500);
    check('a card opened by a click reads, and sound leaves the browser', /Pause/.test(p.btn) && s.rms > LOUD, { btn: p.btn, note: p.note, sound: s });
    await B.click('#chk-chain');                                    // "Keep going to the next card"
    const at = await B.nearEnd('c01-s01', 12);
    const t0 = Date.now();
    p = await B.until(x => x.sid === 'c01-s02', 40000);
    const waited = Math.round((Date.now() - t0) / 1000);
    check('the first card ends by itself and the page opens the second one, ' + waited + ' s after the last click', p.sid === 'c01-s02' && waited >= 8, { sid: p.sid, sentenceClicked: at });
    await sleep(3000);
    const a = await B.see(); s = await heard(2500);
    const b = await B.until(x => x.line > Math.max(0, a.line) || WAITS.test(x.note), 25000);      // a first sentence can take many seconds
    check('the second card is read with no click: the voice speaks, the highlight moves on, nothing asks for a tap', a.sid === 'c01-s02' && /Pause/.test(b.btn) && b.line > Math.max(0, a.line) && b.clock !== a.clock && !WAITS.test(b.note), { btn: b.btn, lines: [a.line, b.line], clocks: [a.clock, b.clock], note: b.note, toast: b.toast });
    check('... and sound really leaves the browser on the second card', s.rms > LOUD, s);
    if (more) {
      p = await B.until(x => x.sid === 'c01-s03', 170000);            // the whole second card, with no click at all
      await sleep(3000);
      const c = await B.see(); s = await heard(2500);
      const d = await B.until(x => x.line > Math.max(0, c.line) || WAITS.test(x.note), 25000);
      check('after the whole second card (over two minutes without a click) the third opens and is read, with sound', c.sid === 'c01-s03' && /Pause/.test(d.btn) && d.line > Math.max(0, c.line) && !WAITS.test(d.note) && s.rms > LOUD, { sid: c.sid, btn: d.btn, lines: [c.line, d.line], note: d.note, sound: s });
      check('... and the second card counts as listened', d.listened.includes('c01-s02'), d.listened);
    }
    await B.storeLog(); await sleep(300);
    const z = await B.see();
    check('the card the page moved on to by itself went through Web Audio, and the audio element was not asked for it', z.log.rec_ok_webaudio >= 1 && z.log.rec_quiet_start >= 1 && !z.log.rec_el_refused && !z.log.rec_needs_tap, z.log);
    if (z.ev.length) info('what the engine did (last events)', z.ev);
    return z;
  };

  await run('keep-going', keep => keepGoing(keep, {}, true));
  await run('keep-going-watched', keep => keepGoing(keep, { watch: true }));
  await run('keep-going-deny', keep => keepGoing(keep, { policy: 'deny', watch: true }));
  await run('keep-going-framed', keep => keepGoing(keep, { framed: true }));
  await run('keep-going-refused', async keep => {
    const z = await keepGoing(keep, { refuse: true }, true);
    check('the field log shows it: both cards read through Web Audio, no tap asked for', z.log.rec_ok_webaudio >= 2 && !z.log.rec_needs_tap, z.log);
  });
  await run('keep-going-refused-framed', keep => keepGoing(keep, { refuse: true, framed: true }));

  /* The student's case of 2026-11-25, third card: the page is a background tab when the card ends. The next card
     must be read all the same, with sound, while the page stays in the background. */
  await run('keep-going-hidden', async keep => {
    const B = await open({ watch: true }); keep(B);
    info('engine', { webkitgtk: B.version });
    await B.openCard('c01-s01');
    await B.until(x => x.line >= 0 && /Pause/.test(x.btn), 8000);
    await B.click('#chk-chain');
    await B.nearEnd('c01-s01', 12);
    const t0 = Date.now();
    await B.minimize();                                           // the study page is in the background from here on
    await sleep(Math.max(0, 24000 - (Date.now() - t0)));          // the first card ended about 18 s after the click
    const s1 = await heard(3000);
    await sleep(15000);
    const s2 = await heard(3000);
    const p = await B.see();                                      // scripts still run in a hidden page
    await B.restore(); await sleep(1200);
    const hiddenAt = p.ev.findIndex(x => / page hidden/.test(x)), endedAt = p.ev.findIndex(x => / el ended/.test(x));
    check('the page was in the background when the first card ended', hiddenAt >= 0 && endedAt > hiddenAt, p.ev.filter(x => / page | el ended/.test(x)));
    check('the second card is read in the background: sound leaves the browser 6 seconds after the first card ended', p.sid === 'c01-s02' && s1.rms > LOUD, { sid: p.sid, sound: s1 });
    check('... and still 20 seconds later', s2.rms > LOUD, s2);
    await sleep(1500);
    const a = await B.see(), s3 = await heard(2000), b = await B.until(x => x.line > Math.max(0, a.line) || WAITS.test(x.note), 20000);
    check('back on the page: the second card is being read, nothing asks for a tap', /Pause/.test(b.btn) && b.line > Math.max(0, a.line) && !WAITS.test(b.note) && s3.rms > LOUD, { btn: b.btn, lines: [a.line, b.line], note: b.note, sound: s3 });
    await B.storeLog(); await sleep(300);
    const z = await B.see();
    info('what the page counted', z.log);
    info('what the engine did', z.ev);
  });

  /* The same with whole cards: the page goes to the background seconds into the first card and stays there for
     more than four minutes. The second and the third card must both be read there. */
  await run('keep-going-hidden-long', async keep => {
    const B = await open({ watch: true }); keep(B);
    await B.openCard('c01-s01');
    await B.until(x => x.line >= 0 && /Pause/.test(x.btn), 8000);
    await B.click('#chk-chain');
    const s0 = await heard(2500);                                  // the voice is really on before the page goes away
    const t0 = Date.now() - 4000;
    await B.minimize();
    await sleep(Math.max(0, 141300 + 6000 - (Date.now() - t0)));    // the first card is 141.3 s long
    check('the first card was sounding when the page went to the background', s0.rms > LOUD, s0);
    const s1 = await heard(3000), p1 = await B.see();
    check('after a whole card in the background, the second card is read there, with sound', p1.sid === 'c01-s02' && s1.rms > LOUD, { sid: p1.sid, sound: s1, btn: p1.btn, note: p1.note });
    await sleep(134600 + 2000);                                    // the second card is 134.6 s long
    const s2 = await heard(3000), p2 = await B.see();
    check('... and after the whole second card the third one, still in the background, with sound', p2.sid === 'c01-s03' && s2.rms > LOUD, { sid: p2.sid, sound: s2, btn: p2.btn, note: p2.note });
    check('... the second card counts as listened', p2.listened.includes('c01-s02'), p2.listened);
    await B.restore(); await sleep(1500);
    const a = await B.see(), b = await B.until(x => x.line > Math.max(0, a.line) || WAITS.test(x.note), 20000);
    check('back on the page: it is reading the third card, nothing asks for a tap', b.sid === 'c01-s03' && /Pause/.test(b.btn) && b.line > Math.max(0, a.line) && !WAITS.test(b.note), { btn: b.btn, lines: [a.line, b.line], note: b.note });
    await B.storeLog(); await sleep(300);
    const z = await B.see();
    info('what the page counted', z.log);
    info('what the engine did', z.ev.filter(x => !/ el (waiting|stalled|canplay|loadstart)/.test(x)));
  });

  /* Neither the audio element nor Web Audio may start by itself: the card must say so, and one click anywhere on
     it must start the voice. */
  await run('tap-anywhere', async keep => {
    const B = await open({ refuse: true, noWebAudio: true }); keep(B);
    await B.openCard('c01-s01');
    await B.until(x => x.line >= 0 && /Pause/.test(x.btn), 8000);
    await B.click('#chk-chain');
    await B.nearEnd('c01-s01', 12);
    let p = await B.until(x => x.sid === 'c01-s02' && WAITS.test(x.note), 40000);
    await sleep(1500);
    let s = await heard(1500);
    check('with no way to start sound by itself, the second card says that it wants a tap, and stays silent', p.sid === 'c01-s02' && WAITS.test(p.note) && s.rms <= LOUD, { note: p.note, toast: p.toast, sound: s });
    await B.click('.label-head h1');                               // anywhere on the card, not the Play button
    await sleep(2500);
    const a = await B.see(); s = await heard(2000);
    const b = await B.until(x => x.line > Math.max(0, a.line), 25000);
    check('one click anywhere on the card starts the voice, with sound', /Pause/.test(b.btn) && b.line > Math.max(0, a.line) && s.rms > LOUD && !WAITS.test(b.note), { btn: b.btn, lines: [a.line, b.line], note: b.note, sound: s });
  });

  try { drv.kill('SIGTERM'); } catch (e) {}
  srv.close(); outer.close();
  const bad = results.filter(x => !x).length;
  console.log('\n' + (results.length - bad) + ' of ' + results.length + ' checks passed');
  if (bad && drvErr) console.log('driver said: ' + drvErr.slice(-600));
  process.exit(bad ? 1 : 0);
})();
