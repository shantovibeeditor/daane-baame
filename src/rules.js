// The rules, with no graphics and no network: who stands where, what the voice calls, and who made a mistake.
// Six boxes in a ring, everybody faces the middle. L/R = hop to the next free box, O = jump out behind the box, I = jump back in.
export const BOXES = 6, MOST = 5;
export const FLIP = { L: 'R', R: 'L', O: 'I', I: 'O' };

/** Boxes with something standing in them: always one box more is open than there are players, as in the real game. */
export const blockedCount = alive => Math.max(0, Math.min(BOXES - 2, BOXES - 1 - alive));

/** The next open box. Left is +1 in the ring, because everybody faces the middle. */
export function nextBox(box, dir, blocked) {
  const d = dir === 'L' ? 1 : -1; let b = box;
  do b = (b + d + BOXES) % BOXES; while (blocked.includes(b));
  return b;
}
/** Where a player is after one jump. Jumping in when already in lands in the middle, out when already out lands further back: both are mistakes. */
export function hop(at, m, blocked) {
  if (m === 'L' || m === 'R') return { box: nextBox(at.box, m, blocked), out: at.out };
  return { box: at.box, out: m === 'O' };
}

/** How long players get and how long the voice waits, by speed level (0 = first calls). */
export const pace = level => { const k = Math.min(1, level / 9); return { win: Math.round(2100 - 1050 * k), more: Math.round(820 - 200 * k), gap: [Math.round(1100 - 650 * k), Math.round(2300 - 1300 * k)] }; };

/** Moods: for a few calls in a row the voice leans one way, then changes its mind. `in` and `out` are what it picks from, `many` how many moves in one breath. */
export const MOODS = {
  mix: { in: 'LLRROO', out: 'IIILR', many: [1, 1, 1, 2] },
  side: { in: 'LLLRRRO', out: 'IILR', many: [1, 1, 2] },
  jump: { in: 'LROOO', out: 'IIIILR', many: [1, 1, 1, 2] },
  chain: { in: 'LLRRO', out: 'IIILR', many: [2, 2, 1, 3] },
};
/**
 * Picks the next call. `say` is what the voice says, `want` is what players must do.
 * They differ only for a trap: "out" when everybody is out already means stand still.
 * o: mood, plain (only one move at a time, no traps), avoid (a move not to open the match with).
 */
export function pickCall(out, level, past, rnd = Math.random, { mood = 'mix', plain = false, avoid = '' } = {}) {
  const pick = a => a[Math.floor(rnd() * a.length)], last = past[past.length - 1] || '', M = MOODS[mood], heard = past.join('');
  // a trap only uses a word the players have heard before
  if (!plain && !last.startsWith('!') && heard.includes(out ? 'O' : 'I') && rnd() < .13) { const s = out ? 'O' : 'I'; return { say: [s], want: [], trap: true }; }
  const many = plain ? 1 : Math.min(level >= 5 ? 3 : 2, pick(level >= 5 ? [...M.many, 2, 3] : M.many)), say = []; let o = out;
  for (let i = 0; i < many; i++) {
    let bag = [...(past.length ? (o ? M.out : M.in) : 'LRO')]; if (!past.length) bag = bag.filter(x => x !== avoid);
    // the same side again and again is not a surprise
    const run = (heard + say.join('')).slice(-3); if (run === 'LLL' || run === 'RRR') bag = bag.filter(x => x !== run[0]);
    const m = pick(bag); say.push(m); if (m === 'O') o = true; if (m === 'I') o = false;
  }
  return { say, want: say.slice(), trap: false };
}

/** Looks at the jumps of one player: 'ok', 'wrong' (at the first wrong jump), 'late', or null while it is not decided. */
export function judge(want, moves, over) {
  for (let i = 0; i < moves.length && i < want.length; i++) if (moves[i] !== want[i]) return 'wrong';
  if (!want.length) return moves.length ? 'wrong' : over ? 'ok' : null;
  return moves.length >= want.length ? 'ok' : over ? 'late' : null;
}

/** One match. The room's host runs it; everything the other phones need comes out of the return values. */
export class Match {
  constructor(ids, rnd = Math.random, avoid = '') {
    this.rnd = rnd; this.avoid = avoid; this.easy = 3 + Math.floor(rnd() * 3); this.mood = ''; this.turn = 0; this.p = new Map(); this.n = 0; this.level = 0; this.past = []; this.out = false; this.blocked = []; this.call = null; this.done = false; this.places = [];
    ids.forEach(id => this.p.set(id, { id, cards: 0, alive: true })); this.seat();
  }
  alive() { return [...this.p.values()].filter(p => p.alive); }
  /** Everybody back into a box, and the right number of boxes blocked. */
  seat() {
    const a = this.alive(), n = blockedCount(a.length); this.out = false;
    // keep people near where they were: players keep their order around the ring
    const old = a.filter(p => p.box != null).sort((x, y) => x.box - y.box), order = [...old, ...a.filter(p => p.box == null)];
    const spread = { 0: [], 1: [3], 2: [2, 4], 3: [1, 3, 5], 4: [1, 2, 4, 5] }[n], turn = Math.floor(this.rnd() * BOXES);
    this.blocked = spread.map(b => (b + turn) % BOXES).sort(); const free = [...Array(BOXES).keys()].filter(b => !this.blocked.includes(b)); order.forEach((p, i) => { p.box = free[i]; }); this.seated = a.length;
  }
  /** Every match goes its own way: how it opens, how long it stays easy, and which mood comes when. */
  feel() { if (this.turn-- <= 0) { const m = Object.keys(MOODS).filter(x => x !== this.mood); this.mood = m[Math.floor(this.rnd() * m.length)]; this.turn = 2 + Math.floor(this.rnd() * 3); } return { mood: this.mood, plain: this.n < this.easy, avoid: this.avoid }; }
  next() { const heard = this.past.join(''), c = pickCall(this.out, this.level, this.past, this.rnd, this.feel()), t = pace(this.level); c.hint = !c.trap && (this.n < 3 || c.say.some(m => !heard.includes(m))); this.n++; this.call = { n: this.n, ...c, win: c.trap ? Math.round(t.win * .75) : t.win + (c.say.length - 1) * t.more, moves: new Map() }; for (const p of this.alive()) this.call.moves.set(p.id, []); this.past.push(c.trap ? '!' : c.say.join('')); return this.call; }
  gap() { const [a, b] = pace(this.level).gap, g = a + this.rnd() * (b - a); return this.n > this.easy && this.rnd() < .2 ? Math.max(380, g * .45) : g; } // now and then the next one comes at once
  /** A jump by one player. `dt` is the time since that player heard the voice. Returns true when it counts. */
  move(id, n, m, dt) { const c = this.call, l = c?.moves.get(id); if (!l || c.n !== n || dt > c.win || judge(c.want, l, false)) return false; l.push(m); return true; }
  settled() { const c = this.call; return !!c && !!c.want.length && [...c.moves.values()].every(l => judge(c.want, l, false)); }
  /** Ends the call: first mistake is a yellow card, the second one is out. When nobody would be left, nobody goes out. */
  close() {
    const c = this.call; this.call = null; const bad = []; for (const [id, l] of c.moves) { const p = this.p.get(id); if (!p.alive) continue; const r = judge(c.want, l, true); if (r !== 'ok') bad.push({ id, why: r }); }
    for (const m of c.want) { let o = this.out; for (const p of this.alive()) { const w = hop({ box: p.box, out: this.out }, m, this.blocked); p.box = w.box; o = w.out; } this.out = o; }
    const all = bad.length === this.alive().length, res = { n: c.n, bad: [], all, want: c.want, trap: c.trap };
    for (const b of bad) { const p = this.p.get(b.id); if (all && p.cards) { res.bad.push({ ...b, card: 'none' }); continue; } p.cards++; res.bad.push({ ...b, card: p.cards > 1 ? 'red' : 'yellow' }); }
    const gone = res.bad.filter(b => b.card === 'red'); for (const b of gone) { this.p.get(b.id).alive = false; this.places.unshift(b.id); }
    if (this.n % 3 === 0) this.level++; if (this.alive().length !== this.seated) { this.level = Math.max(0, this.level - 2); this.finish(); } return res;
  }
  finish() { const a = this.alive(); if (a.length <= 1) { this.done = true; if (a[0]) this.places.unshift(a[0].id); } else this.seat(); }
  /** Somebody left the room. */
  leave(id) { const p = this.p.get(id); if (!p?.alive || this.done) return; p.alive = false; this.places.unshift(id); this.call?.moves.delete(id); if (!this.call) this.finish(); else if (this.alive().length <= 1) { this.call = null; this.finish(); } }
  state() { return { out: this.out ? 1 : 0, bl: this.blocked, lv: this.level, p: [...this.p.values()].map(p => [p.id, p.box, p.cards, p.alive ? 1 : 0]), done: this.done ? this.places : 0 }; }
}

/** A player played by the phone: usually right, sometimes slow or wrong, worse at high speed. */
export function botPlan(call, level, rnd = Math.random) {
  const miss = call.n <= 4 ? 0 : Math.min(.2, .05 + level * .012) + (call.trap ? .1 : 0) + (call.say.length - 1) * .03, bad = rnd() < miss;
  if (call.trap) return bad ? [{ m: call.say[0], at: 350 + rnd() * 400 }] : [];
  if (bad && rnd() < .35) return []; const start = 430 + rnd() * Math.min(650, call.win * .32, call.win - 500 - (call.want.length - 1) * 690), wrong = bad ? Math.floor(rnd() * call.want.length) : -1;
  return call.want.map((m, i) => ({ m: i === wrong ? FLIP[m] : m, at: start + i * (600 + rnd() * 90) })).slice(0, wrong < 0 ? undefined : wrong + 1);
}
