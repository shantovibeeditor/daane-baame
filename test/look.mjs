// Takes pictures of a solo game at phone size. Usage: node test/look.mjs <out folder> [url]
import puppeteer from 'puppeteer-core';
const out = process.argv[2] || '.', url = process.argv[3] || 'http://localhost:5200/?debug', wait = ms => new Promise(r => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--autoplay-policy=no-user-gesture-required', '--use-angle=metal', '--enable-gpu', '--mute-audio'] });
const p = await b.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('response', r => r.status() >= 400 && errs.push(r.status() + ' ' + r.url()));
await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await p.goto(url); await wait(3500); await p.screenshot({ path: `${out}/1-home.png` });
await p.tap('#solo'); await wait(1300); await p.screenshot({ path: `${out}/2-ready.png` });
// answer correctly for a while with real key presses
let shot = 3, seen = 0; const key = { L: 'ArrowLeft', R: 'ArrowRight', O: 'ArrowDown', I: 'ArrowUp' }, t0 = Date.now(), fps = [];
while (Date.now() - t0 < 60000) {
  const s = await p.evaluate(() => { const g = db.game, c = g?.call; return { scr: db.screen, n: c?.n, want: c?.want, dt: c ? g.now() - c.at : -9, play: g?.playing(), alive: g?.st?.p.filter(x => x[3]).length }; });
  if (s.scr === 'end') break; if (s.n === 9 && !globalThis.up) { globalThis.up = 1; await p.evaluate(() => { db.game.match.level = 11; }); }
  if (s.n && s.n !== seen && s.dt > 380) { seen = s.n; if (s.play) for (const m of s.want) { await p.keyboard.press(key[m]); await wait(60); } await wait(90); if (shot < 8 || s.alive < 4 && shot < 13) await p.screenshot({ path: `${out}/${shot++}-call${s.n}-${s.want.join('') || 'stand'}-alive${s.alive}.png` }); }
  await wait(15);
}
fps.push(await p.evaluate(() => new Promise(r => { let n = 0, a = performance.now(); const f = t => { n++; t - a > 1500 ? r(Math.round(n / (t - a) * 1000)) : requestAnimationFrame(f); }; requestAnimationFrame(f); })));
await p.screenshot({ path: `${out}/20-end.png` }); console.log('screen', await p.evaluate(() => db.screen), 'calls', seen, 'fps', fps, 'errors', errs); await b.close();
