// The funny voices (public/f): what each one is for, how long it lasts, and the list in the lobby.
// No sound and no screen in here, so test/jokes.test.mjs can check whole games on a made-up clock.
/** Milliseconds of every clip. The host plans with these; the test compares them with the files. */
export const LEN = { card1: 1045, card2: 1240, join1: 1380, again1: 1465, out1: 1780, out2: 1755, out3: 1855, all1: 2040, final1: 2100, final2: 2050, win1: 2595, win2: 2625, win3: 2290, win4: 1955 };
export const JOKE_FILES = Object.keys(LEN);
/** Which clips a moment picks from. Short ones for a yellow card, because it is the most common; the names are only the names of the files. */
export const JOKES = {
  card: ['card1', 'card2', 'join1'], out: ['out1', 'out2', 'out3', 'final1', 'final2', 'win4'], all: ['all1', 'win1'], win: ['win1', 'win2', 'win3'],
  join: ['join1'], again: ['again1'],
};
/** The list of sounds: every clip with a name to tap on. */
export const BOARD = [['join1', 'আরে বস ১'], ['out2', 'আরে বস ২'], ['card2', 'আরে বস ৩'], ['final1', 'আরে বস ৪'], ['final2', 'রিল্যাক্স ১'], ['win1', 'হাসি'], ['win4', 'রিল্যাক্স ২'], ['win2', 'ঢেলে দেই ১'], ['card1', 'ঢেলে দেই ২'], ['win3', 'ঢেলে দেই ৩'], ['out3', 'ঢেলে দেই ৪'], ['out1', 'কুকুর ১'], ['all1', 'কুকুর ২'], ['again1', 'নির্বাচন']];

/** How long the voice needs to say a command, the slower take plus the small pause after it. */
const SAY = { L: 605, R: 640, O: 665, I: 730 };
export const saying = say => say.reduce((t, m) => t + SAY[m], 0);

const decks = {}, last = {};
/** Deals the clips of a group like cards: all of them once, in a new order, before one comes again. */
export function pickJoke(group, rnd = Math.random) {
  const l = JOKES[group]; if (!l) return ''; let d = decks[group];
  if (!d?.length) { d = decks[group] = [...l]; for (let i = d.length - 1; i > 0; i--) { const k = Math.floor(rnd() * (i + 1)); [d[i], d[k]] = [d[k], d[i]]; } if (d.length > 1 && d[d.length - 1] === last[group]) d.unshift(d.pop()); }
  return last[group] = d.pop();
}
