// Films a real match for a post: own clock, so every picture is on time and the sound fits exactly.
// Usage: node test/promo.mjs scout <seed> ...            lists what happens in the match of each seed
//        node test/promo.mjs film <out folder> <plan.json> [part] [parts]   writes f00001.jpg ... and (part 0) sound.wav
import puppeteer from 'puppeteer-core'; import { readFileSync, writeFileSync } from 'node:fs';
const [mode, ...rest] = process.argv.slice(2), FPS = 30, wait = ms => new Promise(r => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--mute-audio', '--use-angle=metal', '--enable-gpu', '--autoplay-policy=no-user-gesture-required'] });
async function open(seed, W, H, dpr) {
  const p = await b.newPage(); p.on('pageerror', e => console.log('ERROR', e.message)); await p.setViewport({ width: W, height: H, deviceScaleFactor: dpr, isMobile: true, hasTouch: true });
  await p.evaluateOnNewDocument(() => {
    try { localStorage.setItem('db.look', '4'); localStorage.removeItem('db.first'); } catch { /* empty first page */ }
    const V = window.V = { t: 0, q: new Map(), id: 1, raf: [], on: false, anim: new Map() }, real = { now: performance.now.bind(performance), st: setTimeout.bind(window), raf: requestAnimationFrame.bind(window) }; V.real = real;
    performance.now = () => V.t; window.setTimeout = (f, ms = 0, ...a) => { const i = V.id++; V.q.set(i, { at: V.t + Math.max(0, +ms || 0), f: () => f(...a) }); return i; }; window.setInterval = (f, ms, ...a) => { const i = V.id++; V.q.set(i, { at: V.t + ms, every: ms, f: () => f(...a) }); return i; }; window.clearTimeout = window.clearInterval = i => V.q.delete(i); window.requestAnimationFrame = f => { V.raf.push(f); return V.raf.length; };
    V.step = ms => { const end = V.t + ms; for (;;) { let k = null, m = null; for (const [i, x] of V.q) if (x.at <= end && (!m || x.at < m.at)) { k = i; m = x; } if (!m) break; V.t = Math.max(V.t, m.at); if (m.every) m.at += m.every; else V.q.delete(k); m.f(); } V.t = end; const l = V.raf; V.raf = []; for (const f of l) f(V.t); for (const a of document.getAnimations()) { if (!V.anim.has(a)) { V.anim.set(a, V.t); a.pause(); } const at = V.t - V.anim.get(a), d = a.effect.getComputedTiming().endTime; if (at >= d) a.finish(); else a.currentTime = at; } };
    V.seed = s => { Math.random = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
    // everything the game plays is drawn into one long recording
    const Off = OfflineAudioContext; window.AudioContext = window.webkitAudioContext = function () { const o = V.off = new Off(2, 48000 * 140, 48000); return new Proxy({}, { get: (_, k) => k === 'currentTime' ? V.t / 1000 : k === 'state' ? 'running' : k === 'resume' ? async () => {} : k === 'outputLatency' || k === 'baseLatency' ? 0 : typeof o[k] === 'function' ? o[k].bind(o) : o[k] }); };
  });
  await p.goto('http://localhost:5200/?debug'); for (let i = 0; i < 25; i++) { await p.evaluate(() => V.step(40)); await wait(40); }
  await p.evaluate(() => { dispatchEvent(new Event('pointerdown')); db.stage.ease = () => {}; }); await wait(900); return p;
}
/** Starts a match of five and lets my own player answer like a quick human. */
const begin = (p, seed) => p.evaluate(seed => {
  V.seed(seed); V.log = []; document.querySelector('#solo').click(); const g = db.game; g.stop(g.nextT); g.phase = 'end'; g.addBot(); const ui = g.ui; V.t0 = V.t; g.ui = (e, d) => { V.log.push([Math.round(V.t - V.t0), e, e === 'call' ? d.say.join('') + (d.want.length ? '' : ' trap') + '@' + Math.round(d.at - V.t0) : e === 'res' ? d.bad.map(x => x.id + ':' + x.card).join() + ' [' + d.vo + ']' : e === 'mv' || e === 'bounce' ? '' : '']); ui(e, d); }; g.start();
  let n = 0; setInterval(() => { const c = g.call; if (c && c.n !== n && g.now() > c.at + 430) { n = c.n; c.want.forEach((m, i) => setTimeout(() => { V.swipe = { m, t: V.t }; g.swipe(m); }, i * 230)); } }, 15);
}, seed);
if (mode === 'scout') {
  const p = await open(1, 432, 768, 1); await p.evaluate(() => { db.stage.r.render = () => {}; });
  for (const s of rest) { await begin(p, +s); const l = await p.evaluate(async () => { for (let i = 0; i < 30 * 125 && db.screen !== 'end'; i++) V.step(1000 / 30); const l = V.log.filter(x => !['mv', 'bounce'].includes(x[1])).map(x => x[0] + ' ' + x[1] + ' ' + x[2]); l.push('places ' + db.game.match.places); return l; }); console.log('seed', s, '|', l.join(' | ')); await p.evaluate(() => { if (db.screen === 'end') document.querySelector('#no').click(); else { document.querySelector('#out').click(); document.querySelector('#quit').click(); } V.step(33); }); }
} else {
  const [out, planFile, part = '0', parts = '1'] = rest, plan = JSON.parse(readFileSync(planFile)), W = plan.w || 432, H = plan.h || 768, p = await open(plan.seed, W, H, plan.dpr || 2.5); await p.addStyleTag({ content: plan.css || '' });
  await p.evaluate(plan => { const st = db.stage, region = st.region.bind(st); V.free = plan.free; st.region = () => region(...V.free); st.region(); const d = document.createElement('div'); d.id = 'promo'; document.body.append(d); const f = document.createElement('div'); f.id = 'finger'; document.body.append(f);
    V.paint = () => { const s = V.swipe, k = s ? (V.t - s.t + 90) / 330 : 2; if (k >= 1) { f.style.opacity = 0; return; } const D = { L: [-1, 0], R: [1, 0], O: [0, 1], I: [0, -1] }[s.m], e = 1 - (1 - k) ** 2; f.style.opacity = k < .7 ? .95 : (1 - k) / .3; f.style.transform = `translate(${innerWidth * .5 + D[0] * (e * 120 - 40)}px, ${innerHeight * plan.fy + D[1] * (e * 84 - 30)}px)`; }; }, plan);
  let n = 0; const cuts = [];
  const shoot = async () => { n++; if (Math.min(+parts - 1, Math.floor((n - 1) / plan.total * +parts)) === +part) await p.screenshot({ path: `${out}/f${String(n).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 93, optimizeForSpeed: true }); };
  for (const s of plan.shots) {
    if (s.start) { await begin(p, plan.seed); }
    const t0 = s.game ? await p.evaluate(() => V.t0) : await p.evaluate(() => V.t);
    if (s.game) await p.evaluate(to => { while (V.t < to - .5) { V.step(1000 / 30); } V.anim; }, t0 + s.from);
    await p.evaluate(s => { document.body.className = s.cls || ''; document.querySelector('#promo').innerHTML = s.html || ''; if (s.free) { V.free = s.free; db.stage.region(); } if (s.js) (0, eval)(s.js); }, s); if (s.warm) await p.evaluate(ms => { for (let i = 0; i < ms / 33; i++) V.step(1000 / 30); }, s.warm);
    const a = await p.evaluate(() => V.t), f0 = n; for (let i = 0; i < Math.round(s.len * FPS / 1000); i++) { await p.evaluate(() => { V.step(1000 / 30); V.paint(); }); await shoot(); } cuts.push([a / 1000, (n - f0) / FPS]);
  }
  if (+part === 0) { const wav = await p.evaluate(async cuts => { const buf = await V.off.startRendering(), sr = 48000, total = cuts.reduce((x, c) => x + c[1], 0), o = new Int16Array(Math.round(total * sr) * 2); let at = 0; for (const [t, len] of cuts) { const m = Math.round(len * sr), s = Math.round(t * sr); for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c); for (let i = 0; i < m; i++) o[(at + i) * 2 + c] = Math.max(-1, Math.min(1, (d[s + i] || 0) * Math.min(1, i / 480, (m - i) / 960))) * 32767; } at += m; } let r = ''; const u = new Uint8Array(o.buffer); for (let i = 0; i < u.length; i += 32768) r += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(r); }, cuts); writeFileSync(`${out}/sound.pcm`, Buffer.from(wav, 'base64')); console.log('frames', n, 'cuts', JSON.stringify(cuts), await p.evaluate(() => (V.log || []).filter(x => x[1] === 'res' && x[2].length > 4).map(x => x[0] + ' ' + x[2]).join(' | '))); }
}
await Promise.race([b.close(), wait(2000)]); process.exit(0);
