// Whole matches of the real host on a made-up clock, with the real length of every clip: nothing may lie over a command or over the voice. Usage: node test/jokes.test.mjs
import { readFileSync, readdirSync } from 'node:fs';
let now = 0, id = 0; const jobs = new Map(); // the made-up clock
globalThis.performance.now = () => now; globalThis.setTimeout = (f, ms = 0) => { jobs.set(++id, { f, t: now + Math.max(0, ms) }); return id; }; globalThis.clearTimeout = i => jobs.delete(i); globalThis.setInterval = () => 0; globalThis.clearInterval = () => {};
const { Host } = await import('../src/session.js'), { FLIP } = await import('../src/rules.js'), { JOKES, JOKE_FILES, BOARD, LEN, saying, pickJoke } = await import('../src/jokes.js');
let bad = 0; const ok = (c, m) => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + m); };
const wav = f => { const b = readFileSync(new URL('../public/' + f, import.meta.url)); let p = 12, rate = 0, bytes = 0, ch = 0; while (p + 8 <= b.length) { const k = b.toString('latin1', p, p + 4), n = b.readUInt32LE(p + 4); if (k === 'fmt ') { ch = b.readUInt16LE(p + 10); rate = b.readUInt32LE(p + 12); bytes = b.readUInt32LE(p + 16); } if (k === 'data') return { ms: Math.min(n, b.length - p - 8) / bytes * 1000, rate, ch }; p += 8 + n + (n & 1); } };
const files = readdirSync(new URL('../public/f', import.meta.url)).filter(f => f.endsWith('.wav')).map(f => f.slice(0, -4));
ok(files.sort().join() === [...JOKE_FILES].sort().join() && JOKE_FILES.every(n => { const w = wav(`f/${n}.wav`); return w.rate === 24000 && w.ch === 1 && Math.abs(w.ms - LEN[n]) < 12; }), `${files.length} clips, right format, lengths as written`);
ok(BOARD.length === JOKE_FILES.length && new Set(BOARD.map(x => x[0])).size === BOARD.length && BOARD.every(x => LEN[x[0]]), 'every clip is in the list once'); ok(Object.values(JOKES).flat().every(n => LEN[n]) && 'LROI'.split('').every(m => saying([m]) >= Math.max(wav(`v/${m}a.wav`).ms, wav(`v/${m}b.wav`).ms) + 60), 'commands are never longer than planned');
{ let same = 0, seen = new Set(), was = ''; for (let i = 0; i < 600; i++) { const j = pickJoke('out'); if (j === was) same++; was = j; seen.add(j); } ok(!same && seen.size === JOKES.out.length, 'clips are dealt like cards, never the same twice in a row'); }
let over = [], n = 0, mistakes = 0, silent = 0, ends = 0; const late = [], gaps = [];
for (let g = 0; g < 300; g++) {
  jobs.clear(); const said = [], fun = []; let call = null, res = null, over1 = false;
  const h = new Host({ name: 'x', look: 0 }, (e, d) => {
    if (e === 'call') { said.push(['command', d.at, d.at + saying(d.say) - 60]); if (res) gaps.push(d.at - res); res = null; call = { d, wrong: 0 }; if (h.playing()) { const w = Math.random() < .25, off = d.at + 300 + Math.random() * 500 - now; if (Math.random() > .1) d.want.forEach((m, i) => setTimeout(() => h.swipe(w ? FLIP[m] : m), off + i * 350)); } }
    if (e === 'fun') { fun.push([d.j, d.at, d.at + LEN[d.j]]); n++; if (call && !res) late.push(d.at - now); }
    if (e === 'res') { res = now; if (d.bad.length) { mistakes++; if (!h.fun) silent++; } for (const [v, at] of d.says) said.push([v, at, at + Math.max(wav(`v/${v}a.wav`).ms, wav(`v/${v}b.wav`).ms)]); if (d.last) fun.push([d.last.j, d.last.at, d.last.at + LEN[d.last.j]]); }
    if (e === 'end') { over1 = true; ends++; }
  });
  for (let i = 0; i < 1 + g % 4; i++) h.addBot(); h.start(); while (!over1 && jobs.size) { let k, b; for (const [i, j] of jobs) if (!b || j.t < b.t) { b = j; k = i; } jobs.delete(k); now = b.t; b.f(); }
  for (const f of fun) for (const s of said) if (f[1] < s[2] && s[1] < f[2]) over.push(f[0] + ' over ' + s[0]);
  h.closed = true;
}
late.sort((a, b) => a - b); gaps.sort((a, b) => a - b); ok(ends === 300, 'all 300 matches end'); ok(!over.length, `${n} funny voices, ${over.length} over the voice or a command ${[...new Set(over)].slice(0, 4)}`); ok(!silent, `every one of ${mistakes} mistakes gets one`);
ok(late[late.length >> 1] === 0, `after a wrong jump: middle ${Math.round(late[late.length >> 1])} ms, nine of ten within ${Math.round(late[Math.floor(late.length * .9)])} ms`); ok(gaps[0] > 300, `from a result to the next command: shortest ${Math.round(gaps[0])}, middle ${Math.round(gaps[gaps.length >> 1])} ms`);
console.log(bad ? bad + ' problem(s)' : 'jokes ok'); process.exit(bad ? 1 : 0);
