// The voice (recorded clips in public/v) and small made-up sounds.
import { MARK } from './config.js';
import { JOKE_FILES } from './jokes.js';
let ac, out, noise, joking = null; const clips = new Map(), jokes = new Map();
const saved = f => { try { return f(); } catch { return null; } }; // some browsers inside apps keep nothing
export const sound = { on: saved(() => localStorage.getItem('db.sound')) !== '0' };
export function setSound(on) { sound.on = on; saved(() => localStorage.setItem('db.sound', on ? '1' : '0')); if (out) out.gain.value = on ? 1 : 0; }
const NAMES = ['L', 'R', 'O', 'I', 'go', 'card', 'out', 'fast', 'final', 'win', 'all'].flatMap(n => [n + 'a', n + 'b']);
/** Phones only allow sound after a touch, so this runs on the first one. */
export function unlock() {
  if (!ac) {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; ac = new AC({ latencyHint: 'interactive' });
    try { navigator.audioSession.type = 'playback'; } catch { /* only newer iPhones: lets the voice play with the ringer off */ }
    out = ac.createGain(); out.gain.value = sound.on ? 1 : 0; const comp = ac.createDynamicsCompressor(); out.connect(comp); comp.connect(ac.destination);
    noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    for (const n of NAMES) fetch(`./v/${n}.wav${MARK}`).then(r => r.arrayBuffer()).then(b => new Promise((y, e) => ac.decodeAudioData(b, y, e))).then(b => clips.set(n, b)).catch(() => {});
    // the funny voices are extra: the game never waits for them and plays on without them
    for (const n of JOKE_FILES) fetch(`./f/${n}.wav${MARK}`).then(r => r.arrayBuffer()).then(b => new Promise((y, e) => ac.decodeAudioData(b, y, e))).then(b => jokes.set(n, b)).catch(() => {});
  }
  if (ac.state !== 'running') ac.resume().catch(() => {});
}
export const ready = () => clips.size === NAMES.length;
export const clipLength = (n, k = 'a') => clips.get(n + k)?.duration || .7;
/** Plays a voice clip so that it is heard `inMs` from now; the phone's own sound delay is taken off. */
export function voice(n, k = 'a', inMs = 0, vol = 1) { const b = clips.get(n + k); if (!b || !ac) return; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; g.gain.value = vol; s.connect(g); g.connect(out); const lag = Math.min(.25, ac.outputLatency || ac.baseLatency || 0); s.start(ac.currentTime + Math.max(0, inMs / 1000 - lag), Math.max(0, -inMs) / 1000); }
const late = () => Math.min(.25, ac.outputLatency || ac.baseLatency || 0);
/** Plays a funny voice `inMs` from now. Only one at a time, and none when the phone has no sound yet (it would come much too late). */
export function joke(n, inMs = 0, vol = .8) { const b = jokes.get(n); if (!b || !ac || ac.state !== 'running') return false; hush(); const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; g.gain.value = vol; s.connect(g); g.connect(out); s.start(ac.currentTime + Math.max(0, inMs / 1000 - late())); const j = joking = { s, g, vol }; s.onended = () => { if (joking === j) joking = null; }; return true; }
/** The command always wins: a funny voice fades out so that it is silent `inMs` from now. */
export function hush(inMs = 0) { if (!joking || !ac) return; const { s, g, vol } = joking, end = ac.currentTime + Math.max(.03, inMs / 1000 - late() - .04), from = Math.max(ac.currentTime, end - .08); g.gain.cancelScheduledValues(ac.currentTime); g.gain.setValueAtTime(vol, from); g.gain.linearRampToValueAtTime(0, end); s.stop(end + .01); }
function tone(f0, f1, dur, vol, type = 'sine', at = 0) { const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + .02); }
function hiss(f0, f1, q, dur, vol, at = 0) { const t = ac.currentTime + at, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + dur * .25); g.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random() * .5); s.stop(t + dur + .02); }
const FX = {
  hop: v => hiss(500, 1500, 1.2, .16, .22 * v), land: v => { tone(150, 58, .11, .5 * v); hiss(900, 300, .8, .07, .16 * v); },
  whistle: () => { for (const a of [0, .16]) { tone(2350, 2450, a ? .34 : .12, .1, 'triangle', a); tone(2500, 2380, a ? .34 : .12, .07, 'triangle', a); } },
  oops: () => { tone(330, 160, .28, .22, 'triangle'); tone(240, 90, .36, .18, 'triangle', .12); }, good: () => tone(880, 1320, .09, .07),
  cheer: () => { for (let i = 0; i < 26; i++) hiss(1300 + Math.random() * 1200, 1100, 2.5, .045, .28, Math.random() * 1.7); [523, 659, 784, 1047].forEach((f, i) => tone(f, f, .26, .12, 'triangle', i * .11)); },
};
export function fx(n, v = 1) { if (ac && ac.state === 'running' && sound.on) FX[n](v); }
