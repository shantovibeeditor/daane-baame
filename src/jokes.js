// The funny voices (public/f): which one belongs to which moment, when it starts, and how long the host then waits before the next call.
// No sound and no screen in here, so test/jokes.test.mjs can check that none of them lies over a command or over the voice.
export const JOKES = {
  card: ['card1', 'card2'], out: ['out1', 'out2', 'out3'], all: ['all1'], final: ['final1', 'final2'], win: ['win1', 'win2', 'win3', 'win4'],
  join: ['join1'], again: ['again1'],
};
export const JOKE_FILES = Object.values(JOKES).flat();
/** Milliseconds after a result until the joke starts: right after the voice has finished its own words (for a win: after the cheer). */
export const START = { card: 850, out: 700, all: 1850, final: 2150, win: 3300 };
/** The host's pause after a result with a joke. A win needs none: the joke runs on into the last screen. */
export const PAUSE = { card: 2300, out: 2600, all: 4000, final: 4400 };
/** A yellow card is common, so only every other one gets a joke. */
const HOW_OFTEN = { card: .5 };

const last = {};
/** One clip of a group, never the same one twice in a row when there are others. */
export function pickJoke(group, rnd = Math.random) {
  const l = JOKES[group]; if (!l || rnd() >= (HOW_OFTEN[group] ?? 1)) return ''; const free = l.length > 1 ? l.filter(x => x !== last[group]) : l;
  return last[group] = free[Math.floor(rnd() * free.length)];
}
/** What a result is about, for the jokes: only the biggest thing counts. */
export const groupOf = (vo, done) => done ? 'win' : ['all', 'final', 'out', 'card'].find(x => vo.includes(x)) || '';
