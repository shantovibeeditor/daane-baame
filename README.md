# ডানে বামে

A phone game for 2 to 5 players, made after a real-life reel: six taped boxes in a ring, a voice calls left, right, out or in, everybody hops at once. One mistake is a yellow card, the second is out. Last one left wins.

- `npm run dev` runs it at http://localhost:5200 (and on this Mac's Wi-Fi address for phones at home)
- `npm run build` makes `dist/`. Every push to `main` puts it online at https://shantovibeeditor.github.io/daane-baame/ (`.github/workflows/publish.yml`), so push only when the owner says so

## How it works
- `src/rules.js` calls, judging, cards, blocked boxes, bots. No screen or network in here. `src/session.js` runs one game: `Host` on the phone that opened the room, `Client` on the others.
- Lag: the host sends every call ahead of time with a start time. All phones share the host's clock and play the voice themselves at that moment. How fast somebody was is measured on their own phone, so a slow connection does not cost cards.
- `src/net.js` direct link between phones (PeerJS introduces them), or an encrypted relay (public MQTT broker) when that fails. The relay needs https or localhost.
- `src/stage.js` courtyard and camera (always behind your own player, so a left swipe goes left), `src/people.js` the five characters, `src/sound.js` voice and effects.
- Characters: আপা, খাম্বা, সংবিধান, নানা, Next PM, made from five pictures in `pictures/characters/` (not in git). `/usr/bin/python3 tools/heads.py` puts faces and clothes of the pictures on the 3D shapes and writes `public/c/` and `src/heads.json`.
- Anybody may pick any character, also one that is taken. As in online carrom, your own phone always shows you as the one you picked and gives a double another character (`cast()` in `src/main.js`).
- Calls are random in every game: another opening move than last time, and a mood (mixed, sideways, in and out, chains) that changes every few calls.
- `public/v/` the voice: ElevenLabs, voice "Jahed", two takes (a, b) of each line.
- `public/f/` the funny voices, `src/jokes.js` what each one is for. The host sends one (`fun`) at the moment of the first wrong jump in a call, so it is never late; who was only too slow gets it when the call is over. All phones start it together, the player it belongs to moves with its loudness (`stage.speak`), and `hush()` in `src/sound.js` fades it out before a command. The voice does not say card, out or all wrong any more, the funny one takes that place; `cardX`, `outX`, `allX` in `public/v/` are spare. A new clip: 24 kHz mono WAV into `public/f/`, its length and place in `src/jokes.js`, then `node test/jokes.test.mjs`.
- The list of sounds (`paintList` in `src/main.js`) is on the first screen and in the lobby; in a room everybody hears a tap.
- Without internet: after the first visit the whole game (2.4 MB) stays on the phone, so it opens and "একা খেলুন" works; rooms need internet. `tools/sw.js` does this, and `vite.config.js` fills in its list of files at every build. With internet the newest version always comes first. Pictures and voice are addressed with `MARK` (`src/config.js`), which changes when one of them does.
- Raise `VER` in `src/config.js` when rules or messages change.

## Tests (the dev server must run, except for the first)
- `node test/rules.test.mjs` rules, bot matches, and that no two games sound the same
- `node test/jokes.test.mjs` 300 whole matches on a made-up clock: no funny voice lies over the voice or a command, and how soon after a mistake it comes
- `node test/room.mjs p2p <folder>`, and the same with `relay` and `blocked`: three phones in a real room, can run side by side. `URL=https://shantovibeeditor.github.io/daane-baame/` tests the live game
- `node test/voice.mjs` every command is heard at the right moment
- `node test/screens.mjs <folder> <name> 390 664 2` every screen at a real phone size, `node test/phone.mjs <folder> <name> 390 664 3 slow` the same with battery saver. Everybody plays on phones, so judge the look here, not on a computer
- `node test/match.mjs <folder> <0|50|180>` every 3D character next to its picture, from the front, the side and the back
- `node test/count.mjs <folder>` checks the live number on the first screen (`src/here.js`), `node test/total.mjs <built game folder>` what the owner's page at daane-baame.goatcounter.com is told (`src/count.js`); neither test sends anything there
- `node test/offline.mjs <built game folder> <folder> play`, and the same with `update`: opens and plays with the internet switched off, and how a new version replaces the kept one
- `node test/promo.mjs film <folder> test/promo-reel.json` films a real match with sound for a post (picture by picture, on its own clock), `test/promo-post.json` makes the still picture
- `node test/look.mjs <folder>`, `node test/people.mjs <folder>` pictures
- Safari: build `../gulti-bahini/test/safari.swift`, then run it with `test/safari-look.js`
