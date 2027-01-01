import '@fontsource/baloo-da-2/500.css'; import '@fontsource/baloo-da-2/600.css'; import '@fontsource/baloo-da-2/700.css'; import '@fontsource/baloo-da-2/800.css';
import './style.css';
import { Stage } from './stage.js';
import { LOOKS, FACE, Person, ready } from './people.js';
import * as THREE from 'three';
import { Host, Client } from './session.js';
import { hostRoom, joinRoom } from './net.js';
import { unlock, voice, fx, sound, setSound, clipLength, joke, joked, hush, loudness, fetchAll } from './sound.js';
import { JOKES, BOARD, LEN } from './jokes.js';
import { qr } from './qr.js';
import { PUBLIC_URL } from './config.js';
import { Here } from './here.js';
import { countOpen, countPlay } from './count.js';

const Q = new URLSearchParams(location.search), $ = s => document.querySelector(s), ui = $('#ui'), names = $('#names'), stage = new Stage($('#stage'));
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), bn = n => Number(n).toLocaleString('bn-BD'), store = { get: k => { try { return localStorage.getItem('db.' + k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('db.' + k, v); } catch { /* private window */ } } };
const me = { name: store.get('name') || '', look: Math.min(4, +(store.get('look') ?? Math.floor(Math.random() * 5)) || 0) }; let game = null, screen = '', timers = [], wake = null, busy = 0;
const ICON = { x: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>', on: '<svg viewBox="0 0 24 24"><path d="M4 10v4h4l5 4V6l-5 4zM16.5 9a4 4 0 010 6M19 6.500a8 8 0 010 11"/></svg>', off: '<svg viewBox="0 0 24 24"><path d="M4 10v4h4l5 4V6l-5 4zM17 9.500l5 5M22 9.500l-5 5"/></svg>' };
const after = (fn, ms) => { timers.push(setTimeout(fn, Math.max(0, ms))); }, calm = () => { timers.forEach(clearTimeout); timers = []; };
/** Who looks like what on this phone: I am always the character I picked, and nobody else looks the same. Others keep theirs unless it is taken. It stays the same during a game. */
let given = new Map();
function cast(list = game.people, fresh = false) {
  if (fresh) given = new Map(); const rank = p => p.id === game?.meId ? 0 : p.bot ? 2 : 1, order = [...list].sort((a, b) => rank(a) - rank(b)), used = new Set(list.map(p => given.get(p.id)));
  for (const p of order) if (!given.has(p.id) && !used.has(p.look)) { given.set(p.id, p.look); used.add(p.look); }
  for (const p of order) if (!given.has(p.id)) { const n = LOOKS.findIndex((_, i) => !used.has(i)); given.set(p.id, n < 0 ? p.look : n); used.add(n); }
  return list.map(p => { const look = given.get(p.id); return { ...p, look, name: p.name || LOOKS[look].n }; });
}
const nameOf = id => cast().find(p => p.id === id)?.name || '', show = (n, html) => { screen = n; ui.classList.remove('listening'); ui.innerHTML = html; room(); }, on = (sel, fn) => ui.querySelector(sel)?.addEventListener('click', fn);
const keep = async yes => { try { if (yes && !wake) wake = await navigator.wakeLock?.request('screen'); if (!yes && wake) { wake.release(); wake = null; } } catch { wake = null; } };
addEventListener('pointerdown', unlock, true); addEventListener('touchend', unlock, true); addEventListener('keydown', unlock, true);

/** How many people have the game open right now, on the edge of the first screen's panel. Tests and this computer have their own list, so they never count as people. */
const here = new Here(Q.get('here') || (Q.has('debug') || import.meta.env.DEV ? 'test' : ''), () => screen === 'play' ? 1 : game && !game.solo ? 2 : 0);
const offline = () => navigator.onLine === false;
function crowd() { const e = ui.querySelector('.here'), t = e && here.tally(); if (!e) return; const s = offline() ? '<b class="off"></b>ইন্টারনেট নেই, একা খেলা যাবে' : t ? `<b></b>${bn(t.all)} জন অ্যাকটিভ${t.play ? `, ${bn(t.play)} জন খেলছে` : ''}` : ''; if (e.dataset.s !== s) { e.dataset.s = s; e.innerHTML = s; } }
setInterval(crowd, 1000); addEventListener('online', crowd); addEventListener('offline', crowd);

/* ---------- menus ---------- */
const FIVE = LOOKS.map((l, i) => ({ id: 'l' + i, look: i, name: l.n })), pics = FACE, lineUp = () => stage.group(FIVE, 'l' + me.look);
/** Tells the stage which part of the screen is free, so that the people fill it. */
function room() { const W = innerWidth, H = innerHeight, p = (ui.querySelector('#snds') || ui.querySelector('.panel:not(#ask)'))?.getBoundingClientRect(), l = ui.querySelector('.logo')?.getBoundingClientRect(); if (!p) stage.region(4, 58, W - 4, H * .82); else if (p.left > W * .3 && H < 560) stage.region(4, l ? 90 : 8, p.left, H - 8); else stage.region(4, l ? l.bottom + 2 : 14, W - 4, Math.max(p.top - 4, 150)); const e = ui.querySelector('.here'); if (e && p) { e.style.left = (p.left + p.right) / 2 + 'px'; e.style.top = p.top + 'px'; } }
addEventListener('resize', () => setTimeout(room, 60)); document.fonts?.ready.then(() => room());
function leave() { calm(); hush(); busy++; game?.close(); game = null; names.innerHTML = ''; keep(false); home(); }
function home(note = '') {
  lineUp();
  show('home', `<a class="hub" href="../game-hub/" aria-label="গেম হাব, সব গেম"><svg viewBox="0 0 48 40" aria-hidden="true"><rect x="3" y="9" width="17" height="24" rx="4" fill="#d4145a" transform="rotate(-12 11 21)"/><rect x="28" y="9" width="17" height="24" rx="4" fill="#12a5a0" transform="rotate(12 37 21)"/><rect x="12" y="4" width="24" height="32" rx="6" fill="#ffc832" stroke="#2a1030" stroke-width="2.5"/><path d="M20 13.5v13l10-6.5z" fill="#2a1030"/></svg><span>হাব</span></a><div class="logo"><h1>ডানে <i>বামে</i></h1><p>কণ্ঠ যা বলবে, সেদিকে লাফ। ভুল করলেই কার্ড!</p></div>
  <form class="panel">${note ? `<p class="err" role="alert">${note}</p>` : ''}<input id="nm" maxlength="14" autocomplete="off" placeholder="আপনার নাম" aria-label="আপনার নাম" value="${esc(me.name)}">
  <div class="looks" role="group" aria-label="চরিত্র">${LOOKS.map((l, i) => `<button type="button" data-l="${i}" aria-pressed="${i === me.look}"><img src="${pics[i]}" alt=""><span${l.n.length > 12 ? ' class="tiny"' : ''}>${l.n}</span></button>`).join('')}</div>
  <button class="big" type="button" id="solo">একা খেলুন</button><div class="two"><button type="button" id="host">রুম খুলুন</button><button type="button" id="join">কোড দিয়ে ঢুকুন</button></div><button class="line" type="button" id="sl">মজার শব্দ শুনুন</button></form><div class="here"></div>`);
  $('#nm').addEventListener('input', e => { me.name = e.target.value.trim(); store.set('name', me.name); }); ui.querySelector('form').addEventListener('submit', e => { e.preventDefault(); $('#nm').blur(); });
  crowd(); ui.querySelectorAll('.looks button').forEach(b => b.addEventListener('click', () => { me.look = +b.dataset.l; store.set('look', me.look); ui.querySelectorAll('.looks button').forEach(x => x.setAttribute('aria-pressed', x === b)); lineUp(); fx('hop'); }));
  on('#solo', () => { game = new Host(who(), onGame); game.solo = true; for (let i = 0; i < 3; i++) game.addBot(); game.start(); }); on('#host', open); on('#join', () => offline() ? home(NONET) : askCode()); on('#sl', openList); paintList();
  ui.querySelector('.hub').addEventListener('click', e => { e.preventDefault(); location.replace(e.currentTarget.href); }); // replace: otherwise Back in the hub would lead into the game again
}
const who = () => ({ name: me.name, look: me.look }), link = code => (PUBLIC_URL || location.origin + location.pathname) + '?r=' + code;
const NONET = 'বন্ধুদের সাথে খেলতে ইন্টারনেট লাগে। ইন্টারনেট ছাড়া একা খেলতে পারবেন।';
async function open() {
  if (offline()) { home(NONET); return; } const my = ++busy; show('wait', `<div class="panel"><h2>রুম খোলা হচ্ছে…</h2><button class="quiet" id="no">বাদ দিন</button></div>`); on('#no', leave); const g = new Host(who(), (e, d) => game === g && onGame(e, d));
  try { const room = await hostRoom(l => g.attach(l)); if (my !== busy) { room.close(); g.close(); return; } g.room = room; game = g; keep(true); lobby(); } catch { g.close(); if (my === busy) home('রুম খোলা গেল না। ইন্টারনেট দেখে আবার চেষ্টা করুন।'); }
}
function askCode(note = '', val = '') {
  show('code', `<form class="panel"><h2>রুমের কোড দিন</h2>${note ? `<p class="err" role="alert">${note}</p>` : ''}<input id="cd" class="codein" inputmode="numeric" maxlength="5" autocomplete="off" aria-label="রুমের কোড" value="${esc(val)}">${me.name ? '' : '<input id="nm" maxlength="14" autocomplete="off" placeholder="আপনার নাম" aria-label="আপনার নাম">'}<button class="big">ঢুকুন</button><button type="button" class="quiet" id="no">ফিরে যান</button></form>`); on('#no', () => { history.replaceState(null, '', location.pathname); home(); }); $('#nm')?.addEventListener('input', e => { me.name = e.target.value.trim(); store.set('name', me.name); });
  ui.querySelector('form').addEventListener('submit', async e => {
    e.preventDefault(); const code = $('#cd').value.replace(/[০-৯]/g, c => c.charCodeAt(0) - 2534).replace(/\D/g, ''); if (code.length !== 5) { askCode('কোড ৫ সংখ্যার হয়।', code); return; } if (offline()) { askCode(NONET, code); return; } const my = ++busy; show('wait', `<div class="panel"><h2>রুমে ঢোকা হচ্ছে…</h2><button class="quiet" id="no">বাদ দিন</button></div>`); on('#no', leave);
    try { const l = await joinRoom(code, { force: Q.get('net') || undefined }); if (my !== busy) { l.close(); return; } const g = new Client(l, who(), (e, d) => game === g && onGame(e, d)); game = g; g.code = code; keep(true); }
    catch (x) { if (my === busy) askCode(x.message === 'notfound' ? 'এই কোডের রুম পাওয়া গেল না।' : 'ইন্টারনেট পাওয়া যাচ্ছে না।', code); }
  });
}
/** Somebody new in the room is greeted on every phone; after a match the room gets its own line instead. Bots and the one who opened the room are not greeted. */
function greet() {
  const g = game, met = g.met ||= new Set(['h']), fresh = g.people.filter(p => !p.bot && !met.has(p.id)); for (const p of g.people) met.add(p.id);
  if (g.played) { g.played = false; loud(JOKES.again[0], g.meId); } else if (fresh.length) loud(JOKES.join[0], fresh[fresh.length - 1].id);
}
function lobby() {
  calm(); greet(); names.innerHTML = ''; const host = game instanceof Host, code = game.room?.code || game.code, n = game.people.length, bots = game.people.filter(p => p.bot).length, crew = cast(game.people, true); stage.group(crew, game.meId);
  show('lobby', `<div class="panel"><div class="room"><div><p class="soft">রুমের কোড</p><div class="code">${code}</div></div>${host ? '<canvas id="qr" aria-label="রুমের QR কোড"></canvas>' : ''}</div>${host ? '<div class="two"><button id="share">লিংক পাঠান</button><button id="sl">মজার শব্দ</button></div>' : '<button class="line" id="sl">মজার শব্দ</button>'}
  <div class="looks mini" role="group" aria-label="আপনার চরিত্র">${LOOKS.map((l, i) => `<button type="button" data-l="${i}" aria-label="${l.n}" aria-pressed="${i === me.look}"><img src="${pics[i]}" alt=""></button>`).join('')}</div>
  <ul class="team">${crew.map(p => `<li class="${p.id === game.meId ? 'me' : ''}"><img src="${pics[p.look]}" alt="">${esc(p.name)}</li>`).join('')}</ul>
  ${host ? `<div class="two"><button id="more" ${n >= 5 ? 'disabled' : ''}>বট যোগ</button><button id="less" ${bots ? '' : 'disabled'}>বট বাদ</button></div><button class="big" id="go" ${n < 2 ? 'disabled' : ''}>${n < 2 ? 'আরেকজন লাগবে' : 'খেলা শুরু'}</button>` : `<p class="soft" style="text-align:center">যে রুম খুলেছে সে শুরু করবে।</p>`}<button class="quiet" id="no">বের হন</button></div>`);
  ui.querySelectorAll('.looks button').forEach(b => b.addEventListener('click', () => { me.look = +b.dataset.l; store.set('look', me.look); game.setLook(me.look); fx('hop'); }));
  on('#no', leave); on('#more', () => game.addBot()); on('#less', () => game.dropBot()); on('#go', () => game.start()); on('#sl', openList); paintList(); if ($('#qr')) paintQr($('#qr'), link(code));
  on('#share', async () => { const url = link(code), text = `ডানে বামে খেলতে আসেন! রুমের কোড ${code}`; try { if (navigator.share) await navigator.share({ text, url }); else { copy(text + ' ' + url); $('#share').textContent = 'লিংক কপি হয়েছে'; } } catch { /* closed */ } });
}
/** Plays a funny voice now and lets its player move with it. Right after the first touch the clips may still be opening, so it tries for a moment. */
function loud(j, id, tries = 12) { if (joke(j)) { stage.speak(id, LEN[j] / 1000 + .1); const b = ui.querySelector(`#snds [data-j="${j}"]`); ui.querySelectorAll('#snds .on').forEach(x => x.classList.remove('on')); if (b) { void b.offsetWidth; b.style.setProperty('--ms', LEN[j] + 'ms'); b.classList.add('on'); } } else if (tries && sound.on) after(() => screen !== 'play' && loud(j, id, tries - 1), 100); }
/** The list of all funny voices, on the first screen and in a room. In a room everybody hears what one taps. */
let list = false; const openList = () => { list = true; paintList(); };
function paintList() {
  if (!list) return; ui.querySelector('#snds')?.remove(); const d = document.createElement('div'); d.className = 'panel'; d.id = 'snds';
  d.innerHTML = `<div><h2>মজার শব্দ</h2><p class="soft">${game ? 'চাপলে রুমের সবাই শুনবে।' : 'চাপলেই শব্দ হবে।'}</p></div><div class="snds">${BOARD.map(([j, n]) => `<button type="button" data-j="${j}">${n}</button>`).join('')}</div><button class="quiet" type="button" id="snx">ফিরে যান</button>`;
  ui.append(d); ui.classList.add('listening'); room(); on('#snx', () => { list = false; d.remove(); ui.classList.remove('listening'); room(); });
  d.querySelectorAll('[data-j]').forEach(b => b.addEventListener('click', () => { if (!sound.on) setSound(true); if (game) game.snd(b.dataset.j); else loud(b.dataset.j, 'l' + me.look); }));
}
/** Works on plain http too, where phones offer neither the share sheet nor the clipboard. */
function copy(t) { const a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;opacity:0;user-select:text;-webkit-user-select:text'; document.body.append(a); a.select(); a.setSelectionRange(0, t.length); document.execCommand('copy'); a.remove(); }
function paintQr(c, text) { const m = qr(text), n = m.length, q = 2; c.width = c.height = n + q * 2; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.width); x.fillStyle = '#201626'; m.forEach((r, j) => r.forEach((v, i) => v && x.fillRect(i + q, j + q, 1, 1))); }

/* ---------- playing ---------- */
function hud() { show('play', `<div class="top"><button id="out" aria-label="বের হন">${ICON.x}</button><button id="snd" aria-label="শব্দ">${sound.on ? ICON.on : ICON.off}</button></div><div class="ear"></div><div class="shout" role="status"></div><div class="foot"></div>`); on('#out', sure); on('#snd', () => { setSound(!sound.on); $('#snd').innerHTML = sound.on ? ICON.on : ICON.off; }); }
function sure() { if ($('#ask')) return; const d = document.createElement('div'); d.className = 'panel'; d.id = 'ask'; d.innerHTML = `<h2>খেলা ছেড়ে যাবেন?</h2><div class="two"><button id="stay">খেলি</button><button id="quit">বের হন</button></div>`; ui.append(d); on('#stay', () => d.remove()); on('#quit', leave); }
let shoutT; function shout(html, ms = 1200, cls = '') { const s = ui.querySelector('.shout'); if (!s) return; clearTimeout(shoutT); s.className = 'shout ' + cls; void s.offsetWidth; s.className = 'shout pop ' + cls; s.innerHTML = `<div>${html}</div>`; if (ms) shoutT = setTimeout(() => { s.innerHTML = ''; }, ms); }
const foot = t => { const f = ui.querySelector('.foot'); if (f) f.textContent = t; };
function labels() { names.innerHTML = ''; const crew = cast(); for (const [id] of stage.actors) { const p = crew.find(x => x.id === id), row = game.st?.p.find(x => x[0] === id), n = document.createElement('div'); n.className = 'name' + (id === game.meId ? ' me' : ''); n.dataset.id = id; n.innerHTML = (id === game.meId ? 'আপনি' : esc(p?.name || '')) + (row?.[3] && row[2] ? '<u></u>' : ''); names.append(n); n.w = n.offsetWidth / 2; } tags(); }
const WHY = { wrong: 'ভুল দিকে লাফ', late: 'দেরি হয়ে গেছে', trap: 'ফাঁদে পা!' };
function onGame(e, d) {
  switch (e) {
    case 'lobby': if (game.phase === 'lobby') lobby(); break;
    case 'fun': { const w = d.at - game.now(); joke(d.j, w); after(() => stage.speak(d.id, LEN[d.j] / 1000, true), w); break; }
    case 'snd': if (screen !== 'play') loud(d.j, d.id); break;
    case 'start': { calm(); list = false; stage.begin(game.st, cast(game.people, !d.mid), game.meId); hud(); labels(); const inPlay = !!game.me(); game.played = true; if (d.mid) { foot('খেলা চলছে। পরের খেলায় আপনি থাকবেন।'); break; } if (inPlay) countPlay({ host: game instanceof Host, friends: game.people.filter(p => !p.bot).length > 1 }); else foot('আপনি দেখছেন।'); const w = d.at - game.now(); hush(w + 500); voice('go', d.k || 'a', w + 500); shout(inPlay ? 'রেডি?<small>কণ্ঠ যা বলবে, আঙুল সেদিকে টানুন</small>' : 'রেডি?', 0); after(() => shout('শুরু!', 800), w + 1750); break; }
    case 'call': { let t = d.at - game.now(); hush(t); after(() => { const x = ui.querySelector('.ear'); if (x) { x.classList.remove('on'); void x.offsetWidth; x.classList.add('on'); } }, t); for (const m of d.say) { voice(m, d.k, t); t += clipLength(m, d.k) * 1000 + 60; } break; }
    case 'mv': stage.hop(d.id, d.m); break;
    case 'bounce': stage.bounce(d); break;
    case 'gone': stage.remove(d.id); names.querySelector(`[data-id="${d.id}"]`)?.remove(); break;
    case 'res': result(d); break;
    case 'end': over(d); break;
    case 'closed': { const why = { bye: 'যে রুম খুলেছিল সে রুম বন্ধ করে দিয়েছে।', lost: 'সংযোগ চলে গেছে।', full: 'রুমে জায়গা নেই, ৫ জন হয়ে গেছে।', old: 'গেমের ভার্সন আলাদা। পাতাটা আবার খুলুন।' }[d]; calm(); hush(); game = null; names.innerHTML = ''; keep(false); home(why); break; }
  }
}
function result(d) {
  stage.settle(d.st, d.bad); const mine = d.bad.find(b => b.id === game.meId); labels(); const said = n => d.says?.find(x => x[0] === n), till = t => t - game.now(); for (const [v, at] of d.says || []) { hush(Math.max(1, till(at))); voice(v, d.k || 'a', Math.max(0, till(at))); }
  if (d.bad.length) { if (!joked()) fx('oops'); if (mine) navigator.vibrate?.(mine.card === 'red' ? [90, 60, 180] : 90); for (const b of d.bad) { const n = names.querySelector(`[data-id="${b.id}"]`); if (n) { const old = n.className; n.className = 'name ' + (b.card === 'red' ? 'red' : 'bad'); after(() => { n.className = old; }, 1500); } } }
  const red = d.bad.filter(b => b.card === 'red'), why = b => d.trap && b.why === 'wrong' ? WHY.trap : WHY[b.why];
  if (d.all) shout('সবাই ভুল!<small>কেউ আউট না, আবার</small>', 2000); else if (red.length) { if (!joked()) fx('whistle'); shout(`<i class="card red"></i>${red.some(b => b.id === game.meId) ? 'আপনি আউট!' : esc(red.map(b => nameOf(b.id)).join(', ')) + ' আউট!'}<small>${why(red[0])}</small>`, 2300, 'long'); } else if (mine) shout(`<i class="card"></i>হলুদ কার্ড!<small>${why(mine)}। আরেকবার হলে আউট।</small>`, 1500); else if (d.bad.length) shout(`<small><i class="card"></i>${esc(d.bad.map(b => nameOf(b.id)).join(', '))}: ${why(d.bad[0])}</small>`, 1400); else if (said('fast')) shout('আরও জোরে!', 900); else if (d.trap && game.playing()) { shout('<small>ফাঁদ ছিল! দাঁড়িয়ে থাকাই ঠিক।</small>', 1000); }
  if (red.some(b => b.id === game.meId) && !d.st.done) foot('বেঞ্চে বসে দেখুন কে জেতে।'); if (said('final')) after(() => shout('ফাইনাল রাউন্ড!', 1200), till(said('final')[1])); if (!d.bad.length && d.want.length && game.playing()) fx('good', .8);
  if (d.st.done) after(() => { const w = d.st.done[0]; stage.cheer(w); fx('cheer'); shout(w === game.meId ? 'আপনি জিতেছেন!' : `${esc(nameOf(w))} জিতেছে!`, 0, 'long'); }, till(d.party)); if (d.last) after(() => { joke(d.last.j, till(d.last.at)); stage.speak(d.st.done?.[0], LEN[d.last.j] / 1000 + .2); }, till(d.last.at) - 40);
}
function over(d) {
  const host = game instanceof Host, crew = cast(d.people); names.innerHTML = ''; if (d.places[0]) stage.cheer(d.places[0]); const P = ['প্রথম', 'দ্বিতীয়', 'তৃতীয়', 'চতুর্থ', 'পঞ্চম'];
  show('end', `<div class="panel"><ul class="who">${d.places.map((id, i) => { const p = crew.find(x => x.id === id); return p ? `<li class="${i ? '' : 'first'}"><img src="${pics[p.look]}" alt="">${esc(p.name)}<small>${P[i]}</small></li>` : ''; }).join('')}</ul>${host ? '<button class="big" id="again">আবার খেলুন</button>' : '<p class="soft" style="text-align:center">যে রুম খুলেছে সে আবার শুরু করবে।</p>'}<button class="quiet" id="no">বের হন</button></div>`);
  on('#no', leave); on('#again', () => { if (game.solo) { game.start(); return; } game.phase = 'lobby'; game.sync(); });
}

/* ---------- fingers and keys ---------- */
let from = null; const pad = $('#stage'), dir = (x, y) => Math.abs(x) > Math.abs(y) ? (x < 0 ? 'L' : 'R') : y > 0 ? 'O' : 'I';
pad.addEventListener('pointerdown', e => { if (from) return; from = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { pad.setPointerCapture(e.pointerId); } catch { /* gone */ } });
pad.addEventListener('pointermove', e => { if (!from || from.id !== e.pointerId || from.used) return; const x = e.clientX - from.x, y = e.clientY - from.y; if (Math.hypot(x, y) > 26) { from.used = true; game?.swipe(dir(x, y)); } });
for (const n of ['pointerup', 'pointercancel']) pad.addEventListener(n, e => { if (from?.id === e.pointerId) from = null; }); addEventListener('touchmove', e => { if (e.target === pad) e.preventDefault(); }, { passive: false });
addEventListener('keydown', e => { const m = { ArrowLeft: 'L', ArrowRight: 'R', ArrowDown: 'O', ArrowUp: 'I' }[e.key]; if (m && !e.repeat && screen === 'play') { e.preventDefault(); game?.swipe(m); } });
document.addEventListener('visibilitychange', () => { if (!document.hidden && game) { wake = null; keep(true); unlock(); } });
stage.onHop = a => { if (screen === 'play') fx('hop', a.id === stage.meId ? 1 : .35); }; stage.onLand = a => { if (screen === 'play') fx('land', a.id === stage.meId ? 1 : .3); };

/** Name labels follow the heads; when two would lie on each other, the one further back moves up. */
function tags() {
  const l = []; for (const n of names.children) { const own = n.dataset.id === stage.meId && stage.mode === 'me', p = own ? stage.below(n.dataset.id) : stage.above(n.dataset.id); n.style.opacity = p?.on && !(own && ui.querySelector('.shout')?.textContent) && !(stage.mode === 'win' && n.dataset.id !== stage.star) ? 1 : 0; if (p) l.push({ n, own, x: Math.min(innerWidth - n.w - 4, Math.max(n.w + 4, p.x)), y: p.y }); }
  l.sort((a, b) => b.y - a.y); for (let i = 0; i < l.length; i++) for (let j = 0; j < i; j++) { const p = l[i], q = l[j]; if (!p.own && !q.own && Math.abs(p.x - q.x) < p.n.w + q.n.w + 3 && q.y - p.y < 25) p.y = q.y - 25; }
  for (const { n, own, x, y } of l) n.style.transform = `translate(-50%,${own ? 0 : -100}%) translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
}
let last = performance.now(); function loop(t) { const ms = t - last, dt = Math.min(.05, ms / 1000); last = t; if (ms < 200) stage.ease(ms); stage.frame(Math.max(0, dt)); tags(); requestAnimationFrame(loop); } requestAnimationFrame(loop);
if (Q.has('debug')) window.db = { THREE, Person, ready, get game() { return game; }, stage, get screen() { return screen; }, sound, voice, fx, here };
// After the first visit the whole game stays on the phone (tools/sw.js). A little later, so that it does not slow down the first picture.
if (import.meta.env.PROD && 'serviceWorker' in navigator) setTimeout(() => navigator.serviceWorker.register('./sw.js').catch(() => {}), 2500);
stage.voice = loudness; fetchAll(); countOpen(); home(); if (/^\d{5}$/.test(Q.get('r') || '')) askCode('', Q.get('r'));
