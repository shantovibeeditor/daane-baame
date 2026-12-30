import { defineConfig } from 'vite';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const mark = parts => { const h = createHash('sha256'); parts.forEach(p => h.update(p)); return h.digest('hex').slice(0, 10); };
/** Pictures and voice keep their names when they change, so their addresses carry this mark. */
const media = ['c', 'v', 'f'].flatMap(d => readdirSync('public/' + d).filter(f => !f.startsWith('.')).sort().map(f => d + '/' + f)), MEDIA = mark(media.map(f => readFileSync('public/' + f)));

/** Writes dist/sw.js with the list of everything the game needs without internet. */
const offline = { name: 'offline', apply: 'build', closeBundle() {
  const built = readdirSync('dist/assets').sort(), files = ['./', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', ...built.filter(f => !/-(vietnamese|latin-ext)-|\.map$/.test(f)).map(f => 'assets/' + f), ...media.map(f => f + '?' + MEDIA)];
  const main = built.find(f => /^index-.*\.js$/.test(f)); if (!main || !readFileSync('dist/index.html', 'utf8').includes(main)) throw new Error('offline: the main file was not found');
  const sw = readFileSync('tools/sw.js', 'utf8'), box = 'daane-' + mark([sw, files.join(), readFileSync('dist/index.html'), readFileSync('dist/manifest.webmanifest'), readFileSync('dist/icon-180.png'), readFileSync('dist/icon-192.png')]);
  writeFileSync('dist/sw.js', sw.replace("'__BOX__'", JSON.stringify(box)).replace("['__FILES__']", JSON.stringify(files)).replace("'__MAIN__'", JSON.stringify(main)));
} };
export default defineConfig({ base: './', define: { __MEDIA__: JSON.stringify(MEDIA) }, plugins: [offline], build: { target: 'es2020', chunkSizeWarningLimit: 1200 } });
