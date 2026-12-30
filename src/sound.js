// The voice (recorded clips in public/v) and small made-up sounds.
import { MARK } from './config.js';
import { JOKE_FILES } from './jokes.js';
let ac, out, small, meter, noise, joking = null; const clips = new Map(), jokes = new Map();
const saved = f => { try { return f(); } catch { return null; } }; // some browsers inside apps keep nothing
export const sound = { on: saved(() => localStorage.getItem('db.sound')) !== '0' };
export function setSound(on) { sound.on = on; saved(() => localStorage.setItem('db.sound', on ? '1' : '0')); if (out) out.gain.value = on ? 1 : 0; }
const NAMES = ['L', 'R', 'O', 'I', 'go', 'card', 'out', 'fast', 'final', 'win', 'all'].flatMap(n => [n + 'a', n + 'b']);
const files = new Map(), file = (dir, n) => { const k = dir + n; if (!files.has(k)) files.set(k, fetch(`./${dir}/${n}.wav${MARK}`).then(r => { if (!r.ok) throw new Error(k); return r.arrayBuffer(); })); return files.get(k); };
/** Fetches every clip as soon as the page is there, so that the first touch already has sound: the voice first, then the funny ones. */
export async function fetchAll() { await Promise.allSettled(NAMES.map(n => file('v', n))); await Promise.allSettled(JOKE_FILES.map(n => file('f', n))); }
/** Phones only allow sound after a touch, so this runs on the first one. */
export function unlock() {
  if (!ac) {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; ac = new AC({ latencyHint: 'interactive' });
    try { navigator.audioSession.type = 'playback'; } catch { /* only newer iPhones: lets the voice play with the ringer off */ }
    out = ac.createGain(); out.gain.value = sound.on ? 1 : 0; const comp = ac.createDynamicsCompressor(); out.connect(comp); comp.connect(ac.destination);
    noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    small = ac.createGain(); small.connect(out); meter = ac.createAnalyser(); meter.fftSize = 512; meter.connect(out);
    const open = (map, dir, n) => file(dir, n).catch(() => { files.delete(dir + n); return file(dir, n); }).then(b => new Promise((y, e) => ac.decodeAudioData(b, y, e))).then(b => map.set(n, b)).catch(() => {});
    for (const n of NAMES) open(clips, 'v', n);
    for (const n of JOKE_FILES) open(jokes, 'f', n); // extra: the game never waits for them and plays on without them
  }
  if (ac.state !== 'running') ac.resume().catch(() => {});
}
export const ready = () => clips.size === NAMES.length;
export const clipLength = (n, k = 'a') => clips.get(n + k)?.duration || .7;
/** Plays a voice clip so that it is heard `inMs` from now; the phone's own sound delay is taken off. */
export function voice(n, k = 'a', inMs = 0, vol = 1) { const b = clips.get(n + k); if (!b || !ac) return; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; g.gain.value = vol; s.connect(g); g.connect(out); const lag = Math.min(.25, ac.outputLatency || ac.baseLatency || 0); s.start(ac.currentTime + Math.max(0, inMs / 1000 - lag), Math.max(0, -inMs) / 1000); }
const late = () => Math.min(.25, ac.outputLatency || ac.baseLatency || 0);
/** Plays a funny voice `inMs` from now, with the small sounds turned down under it. Only one at a time, and none when the phone has no sound yet. */
export function joke(n, inMs = 0) {
  const b = jokes.get(n); if (!b || !ac || ac.state !== 'running') return false; hush(); const s = ac.createBufferSource(), g = ac.createGain(), t = ac.currentTime + Math.max(0, inMs / 1000 - late()), end = t + b.duration;
  s.buffer = b; g.gain.setValueAtTime(1, t); g.gain.setValueAtTime(1, end - .09); g.gain.linearRampToValueAtTime(0, end); s.connect(g); g.connect(meter); s.start(t); small.gain.cancelScheduledValues(ac.currentTime); small.gain.setTargetAtTime(.25, t, .02); small.gain.setTargetAtTime(1, end, .12);
  const j = joking = { s, g, end }; s.onended = () => { if (joking === j) joking = null; }; return true;
}
export const joked = () => !!joking;
/** The command always wins: a funny voice fades out softly so that it is silent `inMs` from now. */
export function hush(inMs = 0) { if (!joking || !ac) return; const now = ac.currentTime, { s, g } = joking, end = now + Math.max(.04, inMs / 1000 - late() - .04); if (end >= joking.end) return; const from = Math.max(now, end - .16); g.gain.cancelScheduledValues(now); g.gain.setValueAtTime(1, from); g.gain.linearRampToValueAtTime(0, end); s.stop(end + .01); small.gain.cancelScheduledValues(now); small.gain.setTargetAtTime(1, end, .08); if (!inMs) joking = null; }
const wave = new Float32Array(512);
/** How loud the funny voice is at this very moment, 0 to 1: the player it belongs to moves with it. */
export function loudness() { if (!joking || !meter) return 0; meter.getFloatTimeDomainData(wave); let q = 0; for (const x of wave) q += x * x; return Math.min(1, Math.sqrt(q / 512) * 3.4); }
function tone(f0, f1, dur, vol, type = 'sine', at = 0) { const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g); g.connect(small); o.start(t); o.stop(t + dur + .02); }
function hiss(f0, f1, q, dur, vol, at = 0) { const t = ac.currentTime + at, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + dur * .25); g.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(f); f.connect(g); g.connect(small); s.start(t, Math.random() * .5); s.stop(t + dur + .02); }
const FX = {
  hop: v => hiss(500, 1500, 1.2, .16, .22 * v), land: v => { tone(150, 58, .11, .5 * v); hiss(900, 300, .8, .07, .16 * v); },
  whistle: () => { for (const a of [0, .16]) { tone(2350, 2450, a ? .34 : .12, .1, 'triangle', a); tone(2500, 2380, a ? .34 : .12, .07, 'triangle', a); } },
  oops: () => { tone(330, 160, .28, .22, 'triangle'); tone(240, 90, .36, .18, 'triangle', .12); }, good: () => tone(880, 1320, .09, .07),
  cheer: () => { for (let i = 0; i < 26; i++) hiss(1300 + Math.random() * 1200, 1100, 2.5, .045, .28, Math.random() * 1.7); [523, 659, 784, 1047].forEach((f, i) => tone(f, f, .26, .12, 'triangle', i * .11)); },
};
export function fx(n, v = 1) { if (ac && ac.state === 'running' && sound.on) FX[n](v); }
