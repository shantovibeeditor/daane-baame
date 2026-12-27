# ডানে বামে

A phone game for 2 to 5 players, made after a real-life reel: six taped boxes in a ring, a voice calls left, right, out or in, everybody hops at once. One mistake is a yellow card, the second is out. Last one left wins.

- `npm run dev` runs it at http://localhost:5200 (and on this Mac's Wi-Fi address for phones at home)
- `npm run build` makes `dist/`. Every push to `main` puts it online at https://shantovibeeditor.github.io/daane-baame/ (`.github/workflows/publish.yml`), so push only when the owner says so

## How it works
- `src/rules.js` calls, judging, cards, blocked boxes, bots. No screen or network in here. `src/session.js` runs one game: `Host` on the phone that opened the room, `Client` on the others.
- Lag: the host sends every call ahead of time with a start time. All phones share the host's clock and play the voice themselves at that moment. How fast somebody was is measured on their own phone, so a slow connection does not cost cards.
- `src/net.js` direct link between phones (PeerJS introduces them), or an encrypted relay (public MQTT broker) when that fails. The relay needs https or localhost.
- `src/stage.js` courtyard and camera (always behind your own player, so a left swipe goes left), `src/people.js` the five characters, `src/sound.js` voice and effects.
- `public/v/` the voice: ElevenLabs, voice "Jahed", two takes (a, b) of each line.
- Raise `VER` in `src/config.js` when rules or messages change.

## Tests (the dev server must run, except for the first)
- `node test/rules.test.mjs` rules and 400 bot matches
- `node test/room.mjs p2p <folder>`, and the same with `relay` and `blocked`: three phones in a real room, can run side by side. `URL=https://shantovibeeditor.github.io/daane-baame/` tests the live game
- `node test/voice.mjs` every command is heard at the right moment
- `node test/look.mjs <folder>`, `node test/people.mjs <folder>` pictures
- Safari: build `../gulti-bahini/test/safari.swift`, then run it with `test/safari-look.js`
