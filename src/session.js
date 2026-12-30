// One game on one phone. Host runs the match and tells everybody; Client follows. Both look the same to the screen:
// people, meId, phase ('lobby' | 'play' | 'end'), now(), swipe(m), and ui(event, data).
import { Match, botPlan, judge, MOST } from './rules.js';
import { VER } from './config.js';
import { pickJoke, saying, LEN } from './jokes.js';

// Everybody may pick any character, also one that somebody else has. Every phone then shows its own player as picked and gives a double another
// character (see cast() in main.js), as online carrom shows everybody their own pieces in the same colour. No name typed = the name of the character shown.
const clean = s => String(s || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 14), face = n => Math.min(MOST - 1, Math.max(0, n | 0));

/** The move that opened the last match on this phone, so that the next one opens differently. */
const opened = m => { try { if (m) localStorage.setItem('db.first', m); return localStorage.getItem('db.first') || ''; } catch { return ''; } };

class Base {
  constructor(ui) { this.ui = ui; this.people = []; this.phase = 'lobby'; this.st = null; this.call = null; this.mine = []; this.closed = false; }
  me() { return this.st?.p.find(p => p[0] === this.meId); }
  playing() { return this.phase === 'play' && !!this.me()?.[3]; }
  /** One finger swipe: L, R, O (down = out) or I (up = in). Outside a call it is only a little jump on the spot. */
  swipe(m) {
    if (!this.playing()) return; const c = this.call, t = this.now(), dt = c ? t - c.at : -1;
    if (!c || dt < 0 || dt > c.win || judge(c.want, this.mine, false)) { this.ui('bounce', this.meId); return; }
    this.mine.push(m); this.ui('mv', { id: this.meId, m }); this.sendMove(c.n, m, Math.round(dt));
  }
  take(c) { this.call = c; this.mine = []; this.ui('call', c); }
}

export class Host extends Base {
  constructor(me, ui) { super(ui); this.meId = 'h'; this.links = new Map(); this.seq = 0; this.timers = new Set(); this.people.push({ id: 'h', name: clean(me.name), look: face(me.look) }); this.beat = setInterval(() => this.quiet(), 2000); }
  now() { return performance.now(); }
  later(fn, ms) { const t = setTimeout(() => { this.timers.delete(t); if (!this.closed) fn(); }, ms); this.timers.add(t); return t; }
  stop(t) { clearTimeout(t); this.timers.delete(t); }
  all(o) { for (const l of this.links.values()) l.send(o); }
  freeLook(want) { const used = this.people.map(p => p.look); if (!used.includes(want)) return want; for (let i = 0; i < MOST; i++) if (!used.includes(i)) return i; return want; }
  /** How far ahead a sound must be sent so that every phone can start it together. Never so far that it feels late. */
  lead() { let g = 0; for (const l of this.links.values()) g = Math.max(g, l.kind === 'relay' ? 250 : Math.min(250, (l.rtt || 100) / 2 + 30)); return g; }
  /** Somebody tapped a sound in the lobby: the whole room hears it. */
  snd(j, id = this.meId) { if (this.phase === 'play' || !Object.hasOwn(LEN, j)) return; const d = { t: 'snd', j, id }; this.all(d); this.ui('snd', d); }
  sync() { this.ui('lobby'); this.all({ t: 'lobby', people: this.people, phase: this.phase }); }

  setLook(n) { this.people[0].look = face(n); this.sync(); }
  addBot() { if (this.phase === 'play' || this.people.length >= MOST) return; const look = this.freeLook(this.seq % MOST); this.people.push({ id: 'b' + ++this.seq, name: '', look, bot: 1 }); this.sync(); }
  dropBot() { if (this.phase === 'play') return; const i = this.people.findLastIndex(p => p.bot); if (i >= 0) { this.people.splice(i, 1); this.sync(); } }

  attach(link) {
    let id = null;
    link.onData = d => {
      if (d.t === 'join' && !id) {
        if (d.v !== VER) { link.send({ t: 'no', why: 'old' }); return; }
        if (this.people.length >= MOST) { const i = this.phase === 'play' ? -1 : this.people.findLastIndex(p => p.bot); if (i < 0) { link.send({ t: 'no', why: 'full' }); return; } this.people.splice(i, 1); }
        id = 'p' + ++this.seq; this.people.push({ id, name: clean(d.name), look: face(d.look) }); this.links.set(id, link); link.send({ t: 'you', id }); this.sync(); if (this.phase === 'play') link.send({ t: 'start', st: this.match.state(), at: this.now(), mid: 1 });
      } else if (d.t === 'look' && id) { const p = this.people.find(x => x.id === id); if (p) { p.look = face(d.look); this.sync(); } } else if (d.t === 'c') { if (typeof d.r === 'number') link.rtt = d.r; link.send({ t: 'c', a: d.a, h: this.now() }); }
      else if (d.t === 'snd' && id) { const t = this.now(); if (t - (link.snd || 0) > 250) { link.snd = t; this.snd(String(d.j), id); } }
      else if (d.t === 'mv' && id && 'LROI'.includes(d.m) && d.m.length === 1 && d.dt >= 0) this.moved(id, d.n, d.m, +d.dt);
    };
    link.onClose = () => { if (!id || !this.links.has(id)) return; this.links.delete(id); this.people = this.people.filter(p => p.id !== id); this.gone(id); if (!this.closed) this.sync(); };
  }
  /** A phone that went to sleep or lost its connection stops answering. */
  quiet() { for (const l of this.links.values()) if (performance.now() - l.last > 12000) { l.close(); l.open = true; l.drop(); } }
  gone(id) {
    if (this.phase !== 'play' || !this.match) return; const had = !!this.match.call; this.match.leave(id); this.st = this.match.state(); this.all({ t: 'gone', id, st: this.st }); this.ui('gone', { id });
    if (this.match.done) { this.stop(this.shut); this.stop(this.nextT); this.later(() => this.end(), 1500); } else if (had && this.match.settled()) this.shutSoon();
  }

  start() {
    if (this.phase === 'play' || this.people.length < 2) return; this.phase = 'play'; this.match = new Match(this.people.map(p => p.id), Math.random, opened()); this.st = this.match.state(); this.call = null;
    const at = this.now() + 900, d = { t: 'start', st: this.st, at, k: Math.random() < .5 ? 'a' : 'b' }; this.all(d); this.ui('start', d); this.nextT = this.later(() => this.next(), 3600);
  }
  slow() { let g = 0; for (const l of this.links.values()) g = Math.max(g, l.kind === 'relay' ? 900 : Math.min(900, (l.rtt || 120) / 2 + 160)); return g; }
  next() {
    const far = this.slow(), level = this.match.level, c = this.match.next(), at = this.now() + Math.max(this.match.gap(), far + 150), d = { t: 'call', n: c.n, say: c.say, want: c.want, at, win: c.win, k: Math.random() < .5 ? 'a' : 'b' }; if (c.n === 1) opened(c.say[0]);
    this.fun = null; this.all(d); this.take(d);
    for (const p of this.people) if (p.bot && c.moves.has(p.id)) for (const x of botPlan(c, level)) this.later(() => this.moved(p.id, c.n, x.m, x.at), at + x.at - this.now());
    this.shut = this.later(() => this.close1(), at + c.win + far + 60 - this.now());
  }
  sendMove(n, m, dt) { this.moved(this.meId, n, m, dt); }
  moved(id, n, m, dt) { if (!this.match?.move(id, n, m, dt)) return; for (const [to, l] of this.links) if (to !== id) l.send({ t: 'mv', id, m, n }); if (id !== this.meId) this.ui('mv', { id, m }); const c = this.match.call; if (judge(c.want, c.moves.get(id), false) === 'wrong') this.blurt(id, this.match.p.get(id).cards ? 'out' : 'card'); if (this.match.settled()) this.shutSoon(); }
  /** The funny voice comes at the wrong jump itself, not when the call is over. One for each call: the first mistake gets it. Only the end of a command that is still being said comes first. */
  blurt(id, group) { if (this.fun) return; const j = pickJoke(group), c = this.call, at = Math.max(this.now() + this.lead(), c ? c.at + saying(c.say) - 60 : 0); this.fun = { t: 'fun', j, id, at }; this.all(this.fun); this.ui('fun', this.fun); }
  shutSoon() { this.stop(this.shut); this.shut = this.later(() => this.close1(), 300); }
  close1() {
    const was = this.match.level, before = this.match.alive().length, r = this.match.close(), left = this.match.alive().length, red = r.bad.find(b => b.card === 'red'), done = this.match.done, now = this.now(), says = []; let wait = 0, party = 0, last = null;
    this.call = null; if (r.bad.length) this.blurt((red || r.bad[0]).id, r.all ? 'all' : red ? 'out' : 'card'); // too late or everybody wrong: nobody has been laughed at yet
    const quiet = this.fun ? this.fun.at + LEN[this.fun.j] + 60 : now + 60;
    if (r.all) wait = 2200; else if (red) wait = 2300; else if (r.bad.length) wait = 1500; else if (this.match.level > was && [2, 5, 8].includes(this.match.level)) { says.push(['fast', quiet]); wait = 1000; }
    if (done) { const at = Math.max(now + 700, quiet); says.push(['win', at]); party = at + 900; last = { j: pickJoke('win'), at: party + 120 }; wait = party + 2000 - now; }
    else if (red && left === 2 && before > 2) { const at = Math.max(now + 1100, quiet); says.push(['final', at]); wait = at + 1150 - now; }
    wait = Math.max(wait, quiet + 60 - now);
    this.st = this.match.state(); const d = { t: 'res', n: r.n, bad: r.bad, all: r.all, trap: r.trap, want: r.want, st: this.st, says, party, last, k: Math.random() < .5 ? 'a' : 'b' }; this.all(d); this.ui('res', d);
    this.nextT = this.later(() => this.match.done ? this.end() : this.next(), wait);
  }
  end() { if (this.phase !== 'play') return; this.phase = 'end'; const d = { t: 'end', places: this.match.places, people: this.people }; this.all(d); this.ui('end', d); }
  close() { if (this.closed) return; this.all({ t: 'bye' }); this.closed = true; clearInterval(this.beat); for (const t of this.timers) clearTimeout(t); setTimeout(() => { for (const l of this.links.values()) l.close(); this.room?.close(); }, 250); }
}

export class Client extends Base {
  constructor(link, me, ui) {
    super(ui); this.link = link; this.off = 0; this.pings = []; link.onData = d => this.got(d); link.onClose = () => this.lost('lost');
    link.send({ t: 'join', name: me.name, look: me.look, v: VER }); let i = 0; const ping = () => { if (this.closed) return; link.send({ t: 'c', a: performance.now(), r: this.rtt }); this.tick = setTimeout(ping, ++i < 7 ? 180 : 2500); }; ping();
    this.watch = setInterval(() => { if (performance.now() - link.last > 11000) this.lost('lost'); }, 1500);
  }
  /** The host's clock: every phone plays the voice at the same moment. */
  now() { return performance.now() + this.off; }
  got(d) {
    if (this.closed) return;
    switch (d.t) {
      case 'c': { const t = performance.now(), r = t - d.a; this.pings.push({ r, o: d.h - (d.a + r / 2) }); if (this.pings.length > 9) this.pings.shift(); const b = this.pings.reduce((x, y) => y.r < x.r ? y : x); this.off = b.o; this.rtt = Math.round(Math.max(...this.pings.slice(-4).map(p => p.r))); break; }
      case 'you': this.meId = d.id; break;
      case 'no': this.lost(d.why); break;
      case 'lobby': this.people = d.people; if (d.phase === 'lobby') this.phase = 'lobby'; this.ui('lobby'); break;
      case 'start': this.phase = 'play'; this.st = d.st; this.call = null; this.ui('start', d); break;
      case 'call': if (this.phase === 'play') this.take(d); break;
      case 'mv': this.ui('mv', d); break;
      case 'fun': this.ui('fun', d); break;
      case 'snd': if (d.id !== this.meId) this.ui('snd', d); break;
      case 'gone': this.st = d.st; this.ui('gone', d); break;
      case 'res': this.call = null; this.st = d.st; this.ui('res', d); break;
      case 'end': this.phase = 'end'; this.people = d.people; this.ui('end', d); break;
      case 'bye': this.lost('bye'); break;
    }
  }
  snd(j) { this.ui('snd', { j, id: this.meId }); this.link.send({ t: 'snd', j }); }
  setLook(look) { this.link.send({ t: 'look', look }); }
  sendMove(n, m, dt) { this.link.send({ t: 'mv', n, m, dt }); }
  lost(why) { if (this.closed) return; this.close(); this.ui('closed', why); }
  close() { this.closed = true; clearTimeout(this.tick); clearInterval(this.watch); this.link.close(); }
}
