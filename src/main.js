import '@fontsource/baloo-da-2/500.css'; import '@fontsource/baloo-da-2/600.css'; import '@fontsource/baloo-da-2/700.css'; import '@fontsource/baloo-da-2/800.css';
import './style.css';
import { Stage } from './stage.js';
import { LOOKS } from './people.js';
import { Host, Client } from './session.js';
import { hostRoom, joinRoom } from './net.js';
import { unlock, voice, fx, sound, setSound, clipLength } from './sound.js';
import { qr } from './qr.js';
import { PUBLIC_URL } from './config.js';

const Q = new URLSearchParams(location.search), $ = s => document.querySelector(s), ui = $('#ui'), names = $('#names'), stage = new Stage($('#stage'));
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), bn = n => Number(n).toLocaleString('bn-BD'), store = { get: k => { try { return localStorage.getItem('db.' + k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('db.' + k, v); } catch { /* private window */ } } };
const me = { name: store.get('name') || '', look: Math.min(4, +(store.get('look') ?? Math.floor(Math.random() * 5)) || 0) }; let words = store.get('words') === '1', game = null, screen = '', timers = [], wake = null, busy = 0;
const WORD = { L: ['←', 'বামে'], R: ['→', 'ডানে'], O: ['↓', 'বাইরে'], I: ['↑', 'ভিতরে'] }, HOW = `<div class="how"><span><b>←</b>বামে</span><span><b>→</b>ডানে</span><span><b>↓</b>বাইরে</span><span><b>↑</b>ভিতরে</span></div>`;
const ICON = { x: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>', on: '<svg viewBox="0 0 24 24"><path d="M4 10v4h4l5 4V6l-5 4zM16.5 9a4 4 0 010 6M19 6.500a8 8 0 010 11"/></svg>', off: '<svg viewBox="0 0 24 24"><path d="M4 10v4h4l5 4V6l-5 4zM17 9.500l5 5M22 9.500l-5 5"/></svg>' };
const after = (fn, ms) => { timers.push(setTimeout(fn, Math.max(0, ms))); }, calm = () => { timers.forEach(clearTimeout); timers = []; };
const nameOf = id => game.people.find(p => p.id === id)?.name || '', show = (n, html) => { screen = n; ui.innerHTML = html; }, on = (sel, fn) => ui.querySelector(sel)?.addEventListener('click', fn);
const keep = async yes => { try { if (yes && !wake) wake = await navigator.wakeLock?.request('screen'); if (!yes && wake) { wake.release(); wake = null; } } catch { wake = null; } };
addEventListener('pointerdown', unlock, true); addEventListener('touchend', unlock, true); addEventListener('keydown', unlock, true);

/* ---------- menus ---------- */
let demo = null; function startDemo() { demo?.close(); const h = demo = new Host(me, (e, d) => { if (demo !== h) return; if (e === 'start') { stage.begin(d.st, h.people, null); } if (e === 'mv') stage.hop(d.id, d.m); if (e === 'res') { stage.settle(d.st, d.bad); } if (e === 'end') setTimeout(() => demo === h && startDemo(), 1200); }, { demo: true }); for (let i = 0; i < 5; i++) h.addBot(); h.start(); }
const stopDemo = () => { demo?.close(); demo = null; };
function leave() { calm(); busy++; game?.close(); game = null; names.innerHTML = ''; keep(false); home(); }
function home(note = '') {
  if (!demo) startDemo();
  show('home', `<div class="logo"><h1>ডানে <i>বামে</i></h1><p>কণ্ঠ যা বলবে, সেদিকে লাফ। ভুল করলেই কার্ড!</p></div>
  <form class="panel">${note ? `<p class="err" role="alert">${note}</p>` : ''}<input id="nm" maxlength="14" autocomplete="off" placeholder="আপনার নাম" aria-label="আপনার নাম" value="${esc(me.name)}">
  <div class="looks" role="group" aria-label="চরিত্র">${LOOKS.map((l, i) => `<button type="button" data-l="${i}" aria-pressed="${i === me.look}"><i class="dot" style="background:${l.dot}"></i>${l.n}</button>`).join('')}</div>
  <button class="big" type="button" id="solo">একা খেলুন</button><div class="two"><button type="button" id="host">রুম খুলুন</button><button type="button" id="join">কোড দিয়ে ঢুকুন</button></div></form>`);
  $('#nm').addEventListener('input', e => { me.name = e.target.value.trim(); store.set('name', me.name); }); ui.querySelector('form').addEventListener('submit', e => { e.preventDefault(); $('#nm').blur(); });
  ui.querySelectorAll('.looks button').forEach(b => b.addEventListener('click', () => { me.look = +b.dataset.l; store.set('look', me.look); ui.querySelectorAll('.looks button').forEach(x => x.setAttribute('aria-pressed', x === b)); }));
  on('#solo', () => { stopDemo(); game = new Host(who(), onGame); game.solo = true; for (let i = 0; i < 3; i++) game.addBot(); game.start(); }); on('#host', open); on('#join', () => askCode());
}
const who = () => ({ name: me.name || LOOKS[me.look].n, look: me.look }), link = code => (PUBLIC_URL || location.origin + location.pathname) + '?r=' + code;
async function open() {
  const my = ++busy; show('wait', `<div class="panel"><h2>রুম খোলা হচ্ছে…</h2><button class="quiet" id="no">বাদ দিন</button></div>`); on('#no', leave); const g = new Host(who(), (e, d) => game === g && onGame(e, d));
  try { const room = await hostRoom(l => g.attach(l)); if (my !== busy) { room.close(); g.close(); return; } g.room = room; game = g; stopDemo(); keep(true); lobby(); } catch { g.close(); if (my === busy) home('রুম খোলা গেল না। ইন্টারনেট দেখে আবার চেষ্টা করুন।'); }
}
function askCode(note = '', val = '') {
  show('code', `<form class="panel"><h2>রুমের কোড দিন</h2>${note ? `<p class="err" role="alert">${note}</p>` : ''}<input id="cd" class="codein" inputmode="numeric" maxlength="5" autocomplete="off" aria-label="রুমের কোড" value="${esc(val)}">${me.name ? '' : '<input id="nm" maxlength="14" autocomplete="off" placeholder="আপনার নাম" aria-label="আপনার নাম">'}<button class="big">ঢুকুন</button><button type="button" class="quiet" id="no">ফিরে যান</button></form>`); on('#no', () => { history.replaceState(null, '', location.pathname); home(); }); $('#nm')?.addEventListener('input', e => { me.name = e.target.value.trim(); store.set('name', me.name); });
  ui.querySelector('form').addEventListener('submit', async e => {
    e.preventDefault(); const code = $('#cd').value.replace(/[০-৯]/g, c => c.charCodeAt(0) - 2534).replace(/\D/g, ''); if (code.length !== 5) { askCode('কোড ৫ সংখ্যার হয়।', code); return; } const my = ++busy; show('wait', `<div class="panel"><h2>রুমে ঢোকা হচ্ছে…</h2><button class="quiet" id="no">বাদ দিন</button></div>`); on('#no', leave);
    try { const l = await joinRoom(code, { force: Q.get('net') || undefined }); if (my !== busy) { l.close(); return; } stopDemo(); const g = new Client(l, who(), (e, d) => game === g && onGame(e, d)); game = g; g.code = code; keep(true); }
    catch (x) { if (my === busy) askCode(x.message === 'notfound' ? 'এই কোডের রুম পাওয়া গেল না।' : 'ইন্টারনেট পাওয়া যাচ্ছে না।', code); }
  });
}
function lobby() {
  calm(); names.innerHTML = ''; const host = game instanceof Host, code = game.room?.code || game.code, n = game.people.length, bots = game.people.filter(p => p.bot).length; stage.begin({ out: 0, bl: [], p: game.people.map((p, i) => [p.id, i, 0, 1]) }, game.people, null); labels();
  show('lobby', `<div class="panel"><div class="room"><div><p class="soft">রুমের কোড</p><div class="code">${code}</div></div>${host ? '<canvas id="qr" aria-label="রুমের QR কোড"></canvas>' : ''}</div>${host ? '<button class="line" id="share">বন্ধুদের লিংক পাঠান</button>' : ''}
  <ul class="who">${game.people.map(p => `<li><i class="dot" style="background:${LOOKS[p.look].dot}"></i>${esc(p.name)}<small>${p.id === game.meId ? 'আপনি' : p.bot ? 'বট' : ''}</small></li>`).join('')}</ul>
  ${host ? `<div class="two"><button id="more" ${n >= 5 ? 'disabled' : ''}>বট যোগ</button><button id="less" ${bots ? '' : 'disabled'}>বট বাদ</button></div>${HOW}<button class="big" id="go" ${n < 2 ? 'disabled' : ''}>${n < 2 ? 'আরেকজন লাগবে' : 'খেলা শুরু'}</button>` : `${HOW}<p class="soft" style="text-align:center">যে রুম খুলেছে সে শুরু করবে।</p>`}<button class="quiet" id="no">বের হন</button></div>`);
  on('#no', leave); on('#more', () => game.addBot()); on('#less', () => game.dropBot()); on('#go', () => game.start()); if ($('#qr')) paintQr($('#qr'), link(code));
  on('#share', async () => { const url = link(code), text = `ডানে বামে খেলতে আসেন! রুমের কোড ${code}`; try { if (navigator.share) await navigator.share({ text, url }); else { copy(text + ' ' + url); $('#share').textContent = 'লিংক কপি হয়েছে'; } } catch { /* closed */ } });
}
/** Works on plain http too, where phones offer neither the share sheet nor the clipboard. */
function copy(t) { const a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;opacity:0;user-select:text;-webkit-user-select:text'; document.body.append(a); a.select(); a.setSelectionRange(0, t.length); document.execCommand('copy'); a.remove(); }
function paintQr(c, text) { const m = qr(text), n = m.length, q = 2; c.width = c.height = n + q * 2; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.width); x.fillStyle = '#201626'; m.forEach((r, j) => r.forEach((v, i) => v && x.fillRect(i + q, j + q, 1, 1))); }

/* ---------- playing ---------- */
function hud() { show('play', `<div class="top"><button id="out" aria-label="বের হন">${ICON.x}</button><div class="chips"></div><button id="snd" aria-label="শব্দ">${sound.on ? ICON.on : ICON.off}</button></div><div class="ear"></div><div class="shout" role="status"></div><div class="foot"></div>`); on('#out', sure); on('#snd', () => { setSound(!sound.on); $('#snd').innerHTML = sound.on ? ICON.on : ICON.off; }); chips(); }
function sure() { if ($('#ask')) return; const d = document.createElement('div'); d.className = 'panel'; d.id = 'ask'; d.innerHTML = `<h2>খেলা ছেড়ে যাবেন?</h2><button class="line" id="wd">আদেশ লেখায় দেখাও: ${words ? 'চালু' : 'বন্ধ'}</button><div class="two"><button id="stay">খেলি</button><button id="quit">বের হন</button></div>`; ui.append(d); on('#stay', () => d.remove()); on('#quit', leave); on('#wd', () => { words = !words; store.set('words', words ? 1 : 0); $('#wd').textContent = 'আদেশ লেখায় দেখাও: ' + (words ? 'চালু' : 'বন্ধ'); }); }
function chips() { const b = ui.querySelector('.chips'); if (b) b.innerHTML = game.st.p.map(([id, , cards, alive]) => { const p = game.people.find(x => x.id === id); return p ? `<span class="chip ${id === game.meId ? 'me' : ''} ${alive ? '' : 'dead'}"><i class="dot" style="background:${LOOKS[p.look].dot}"></i>${esc(p.name)}${alive && cards ? '<u></u>' : ''}</span>` : ''; }).join(''); }
let shoutT; function shout(html, ms = 1200, cls = '') { const s = ui.querySelector('.shout'); if (!s) return; clearTimeout(shoutT); s.className = 'shout ' + cls; void s.offsetWidth; s.className = 'shout pop ' + cls; s.innerHTML = html; if (ms) shoutT = setTimeout(() => { s.innerHTML = ''; }, ms); }
const foot = t => { const f = ui.querySelector('.foot'); if (f) f.textContent = t; };
function labels() { names.innerHTML = ''; for (const [id] of stage.actors) { const p = game.people.find(x => x.id === id), n = document.createElement('div'); n.className = 'name' + (id === game.meId ? ' me' : ''); n.dataset.id = id; n.textContent = id === game.meId ? 'আপনি' : p?.name || ''; names.append(n); } }
const WHY = { wrong: 'ভুল দিকে লাফ', late: 'দেরি হয়ে গেছে', trap: 'ফাঁদে পা!' };
function onGame(e, d) {
  switch (e) {
    case 'lobby': if (game.phase === 'lobby') lobby(); break;
    case 'start': { calm(); stage.begin(game.st, game.people, game.meId); hud(); labels(); const inPlay = !!game.me(); if (d.mid) { foot('খেলা চলছে। পরের খেলায় আপনি থাকবেন।'); break; } if (!inPlay) foot('আপনি দেখছেন।'); const w = d.at - game.now(); voice('go', 'a', w + 500); shout('রেডি?<small>কণ্ঠ যা বলে তাই করুন</small>', 0); after(() => shout('শুরু!', 800), w + 1750); if (inPlay) foot('বামে, ডানে, নিচে বা উপরে আঙুল টানুন'); break; }
    case 'call': { let t = d.at - game.now(); after(() => { const x = ui.querySelector('.ear'); if (x) { x.classList.remove('on'); void x.offsetWidth; x.classList.add('on'); } }, t); if (d.n > 4) foot(''); if (d.hint || words) after(() => shout(d.say.map(m => `<span><b>${WORD[m][0]}</b>${WORD[m][1]}</span>`).join(''), Math.min(1500, d.win), 'arrow'), t + (d.hint ? 120 : 0)); for (const m of d.say) { voice(m, d.k, t); t += clipLength(m, d.k) * 1000 + 60; } break; }
    case 'mv': stage.hop(d.id, d.m); break;
    case 'bounce': stage.bounce(d); break;
    case 'gone': stage.remove(d.id); names.querySelector(`[data-id="${d.id}"]`)?.remove(); chips(); break;
    case 'res': result(d); break;
    case 'end': over(d); break;
    case 'closed': { const why = { bye: 'যে রুম খুলেছিল সে রুম বন্ধ করে দিয়েছে।', lost: 'সংযোগ চলে গেছে।', full: 'রুমে জায়গা নেই, ৫ জন হয়ে গেছে।', old: 'গেমের ভার্সন আলাদা। পাতাটা আবার খুলুন।' }[d]; calm(); game = null; names.innerHTML = ''; keep(false); home(why); break; }
  }
}
function result(d) {
  stage.settle(d.st, d.bad); const mine = d.bad.find(b => b.id === game.meId); chips(); let t = 60; for (const v of d.vo) { voice(v, Math.random() < .5 ? 'a' : 'b', t); t += clipLength(v) * 1000 + (v === 'final' || v === 'win' ? 100 : 450); }
  if (d.bad.length) { fx('oops'); if (mine) navigator.vibrate?.(mine.card === 'red' ? [90, 60, 180] : 90); for (const b of d.bad) { const n = names.querySelector(`[data-id="${b.id}"]`); if (n) { const old = n.className; n.className = 'name ' + (b.card === 'red' ? 'red' : 'bad'); after(() => { n.className = old; }, 1500); } } }
  const red = d.bad.filter(b => b.card === 'red'), why = b => d.trap && b.why === 'wrong' ? WHY.trap : WHY[b.why];
  if (d.all) shout('সবাই ভুল!<small>কেউ আউট না, আবার</small>', 2200); else if (red.length) { fx('whistle'); shout(`<i class="card red"></i>${red.some(b => b.id === game.meId) ? 'আপনি আউট!' : esc(red.map(b => nameOf(b.id)).join(', ')) + ' আউট!'}<small>${why(red[0])}</small>`, 2300); } else if (mine) shout(`<i class="card"></i>হলুদ কার্ড!<small>${why(mine)}। আরেকবার হলে আউট।</small>`, 1500); else if (d.bad.length) shout(`<small><i class="card"></i>${esc(d.bad.map(b => nameOf(b.id)).join(', '))}: ${why(d.bad[0])}</small>`, 1400); else if (d.vo.includes('fast')) shout('আরও জোরে!', 900); else if (d.trap && game.playing()) { shout('<small>ফাঁদ ছিল! দাঁড়িয়ে থাকাই ঠিক।</small>', 1000); }
  if (red.some(b => b.id === game.meId) && !d.st.done) foot('বেঞ্চে বসে দেখুন কে জেতে।'); if (d.vo.includes('final')) after(() => shout('ফাইনাল রাউন্ড!', 1500), 2350); if (!d.bad.length && d.want.length && game.playing()) fx('good', .8);
  if (d.st.done) after(() => { const w = d.st.done[0]; stage.cheer(w); fx('cheer'); shout(w === game.meId ? 'আপনি জিতেছেন!' : `${esc(nameOf(w))} জিতেছে!`, 0); }, 1500);
}
function over(d) {
  const host = game instanceof Host; if (d.places[0]) stage.cheer(d.places[0]); const P = ['প্রথম', 'দ্বিতীয়', 'তৃতীয়', 'চতুর্থ', 'পঞ্চম'];
  show('end', `<div class="panel"><ul class="who">${d.places.map((id, i) => { const p = d.people.find(x => x.id === id); return p ? `<li class="${i ? '' : 'first'}"><i class="dot" style="background:${LOOKS[p.look].dot}"></i>${esc(p.name)}<small>${P[i]}</small></li>` : ''; }).join('')}</ul>${host ? '<button class="big" id="again">আবার খেলুন</button>' : '<p class="soft" style="text-align:center">যে রুম খুলেছে সে আবার শুরু করবে।</p>'}<button class="quiet" id="no">বের হন</button></div>`);
  on('#no', leave); on('#again', () => { if (game.solo) { game.start(); return; } game.phase = 'lobby'; game.sync(); });
}

/* ---------- fingers and keys ---------- */
let from = null; const pad = $('#stage'), dir = (x, y) => Math.abs(x) > Math.abs(y) ? (x < 0 ? 'L' : 'R') : y > 0 ? 'O' : 'I';
pad.addEventListener('pointerdown', e => { if (from) return; from = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { pad.setPointerCapture(e.pointerId); } catch { /* gone */ } });
pad.addEventListener('pointermove', e => { if (!from || from.id !== e.pointerId || from.used) return; const x = e.clientX - from.x, y = e.clientY - from.y; if (Math.hypot(x, y) > 26) { from.used = true; game?.swipe(dir(x, y)); } });
for (const n of ['pointerup', 'pointercancel']) pad.addEventListener(n, e => { if (from?.id === e.pointerId) from = null; }); addEventListener('touchmove', e => { if (e.target === pad) e.preventDefault(); }, { passive: false });
addEventListener('keydown', e => { const m = { ArrowLeft: 'L', ArrowRight: 'R', ArrowDown: 'O', ArrowUp: 'I' }[e.key]; if (m && !e.repeat && screen === 'play') { e.preventDefault(); game?.swipe(m); } });
document.addEventListener('visibilitychange', () => { if (!document.hidden && game) { wake = null; keep(true); unlock(); } });
stage.onHop = a => { if (!demo) fx('hop', a.id === stage.meId ? 1 : .35); }; stage.onLand = a => { if (!demo) fx('land', a.id === stage.meId ? 1 : .3); };

let last = performance.now(); function loop(t) { const ms = t - last, dt = Math.min(.05, ms / 1000); last = t; if (ms < 200) stage.ease(ms); stage.frame(Math.max(0, dt)); for (const n of names.children) { const p = stage.above(n.dataset.id); if (p) n.style.transform = `translate(-50%,-100%) translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px)`; n.style.opacity = p?.on ? 1 : 0; } requestAnimationFrame(loop); } requestAnimationFrame(loop);
if (Q.has('debug')) window.db = { get game() { return game; }, stage, get screen() { return screen; }, sound };
home(); if (/^\d{5}$/.test(Q.get('r') || '')) askCode('', Q.get('r'));
