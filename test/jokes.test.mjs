// The funny voices against the real length of every clip: none may lie over the voice or over the next command. Usage: node test/jokes.test.mjs
import { readFileSync, readdirSync } from 'node:fs';
import { Match, botPlan } from '../src/rules.js';
import { JOKES, JOKE_FILES, START, PAUSE, pickJoke, groupOf } from '../src/jokes.js';
let bad = 0; const ok = (c, m) => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + m); };
const wav = f => { const b = readFileSync(new URL('../public/' + f, import.meta.url)); let p = 12, rate = 0, bytes = 0, ch = 0; while (p + 8 <= b.length) { const id = b.toString('latin1', p, p + 4), n = b.readUInt32LE(p + 4); if (id === 'fmt ') { ch = b.readUInt16LE(p + 10); rate = b.readUInt32LE(p + 12); bytes = b.readUInt32LE(p + 16); } if (id === 'data') return { ms: Math.min(n, b.length - p - 8) / bytes * 1000, rate, ch }; p += 8 + n + (n & 1); } };
const len = Object.fromEntries(JOKE_FILES.map(n => [n, wav(`f/${n}.wav`)])), say = (n, k) => wav(`v/${n}${k}.wav`).ms;
ok(readdirSync(new URL('../public/f', import.meta.url)).filter(f => f.endsWith('.wav')).length === JOKE_FILES.length && Object.values(len).every(x => x.rate === 24000 && x.ch === 1), `${JOKE_FILES.length} clips, all there and in the right format`);
/** When the voice has finished, counted as result() in main.js does. */
const spoken = (vo, k) => { let t = 60, end = 0; for (const v of vo) { end = t + say(v, k); t += say(v, 'a') + (v === 'final' || v === 'win' ? 100 : 450); } return end; };
const VO = { card: ['card'], out: ['out'], all: ['all'], final: ['out', 'final'], win: ['out', 'win'] };
for (const g of Object.keys(START)) { const end = Math.max(spoken(VO[g], 'a'), spoken(VO[g], 'b')), long = Math.max(...JOKES[g].map(n => len[n].ms)); ok(START[g] >= end, `${g}: voice ends at ${Math.round(end)}, joke starts at ${START[g]}`); if (PAUSE[g]) ok(START[g] + long <= PAUSE[g], `${g}: joke ends at ${Math.round(START[g] + long)}, next call not before ${PAUSE[g]}`); }
{ let over = 0, twice = 0, n = 0, cards = 0, funny = 0; const last = {};
  for (let i = 0; i < 300; i++) { const m = new Match(['a', 'b', 'c', 'd', 'e'].slice(0, 2 + i % 4)); while (!m.done && m.n < 400) { const c = m.next(), lv = m.level; for (const p of m.alive()) for (const x of botPlan(c, lv)) m.move(p.id, c.n, x.m, x.at); const before = m.alive().length, r = m.close(), left = m.alive().length, vo = r.all ? ['all'] : r.bad.some(b => b.card === 'red') ? left === 2 && before > 2 ? ['out', 'final'] : ['out'] : r.bad.length ? ['card'] : [], g = groupOf(vo, m.done), j = pickJoke(g); if (g === 'card') { cards++; if (j) funny++; } if (!j) continue; n++; if (JOKES[g].length > 1 && last[g] === j) twice++; last[g] = j; if (g !== 'win' && START[g] + len[j].ms > PAUSE[g] + m.gap()) over++; } }
  ok(n > 300 && !over, `${n} jokes in 300 matches, ${over} over a command`); ok(!twice, 'never the same clip twice in a row'); ok(funny / cards > .4 && funny / cards < .6, `${Math.round(funny / cards * 100)}% of the yellow cards get one`); }
console.log(bad ? bad + ' problem(s)' : 'jokes ok'); process.exit(bad ? 1 : 0);
