// Counts for the owner's private page at daane-baame.goatcounter.com. It gets no name, character, room code or cookie: only "opened", "played",
// "played with friends" and "one match". GoatCounter counts one phone once per day part (8 hours), except for `each`.
const TO = 'https://daane-baame.goatcounter.com/count', Q = new URLSearchParams(location.search);
/** Tests, the owner's own computer and local networks are not people who play. */
const real = !Q.has('debug') && !navigator.webdriver && !/^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|\[)/.test(location.hostname) && location.protocol === 'https:';
const from = document.referrer || (Q.has('fbclid') ? 'Facebook' : Q.has('r') ? 'বন্ধুর পাঠানো লিংক' : '');

export function address(path, title, { event = true, each = false } = {}) {
  const d = { p: path, t: title, r: event ? '' : from, e: event || '', ns: each || '', s: globalThis.screen?.width || '', rnd: Math.random().toString(36).slice(2, 7) };
  return TO + '?' + Object.entries(d).filter(x => x[1] !== '').map(([k, v]) => k + '=' + encodeURIComponent(v)).join('&');
}
/** Never in the way of the game: a blocked or lost count is simply not counted. */
function send(...a) { if (!real) return; try { const u = address(...a); if (!navigator.sendBeacon?.(u)) new Image().src = u; } catch { /* not counted */ } }

export function countOpen() { const go = () => send('/', 'গেম খুলেছে (কতজন)', { event: false }); if (!document.hidden) return go(); const f = () => { if (document.hidden) return; document.removeEventListener('visibilitychange', f); go(); }; document.addEventListener('visibilitychange', f); }
/** A match starts on this phone. `host`: this phone runs it, so every match is counted once. `friends`: at least one other person is in it. */
export function countPlay({ host, friends }) { send('kheleche', 'খেলেছে (কতজন)'); if (friends) send('bondhu', 'বন্ধুর সাথে খেলেছে (কতজন)'); if (host) send('match', 'মোট কয়টা খেলা হয়েছে', { each: true }); }
