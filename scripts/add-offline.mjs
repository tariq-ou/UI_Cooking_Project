// Runs after "npm run build". Adds sw.js to the built website, with the list of files a phone should save.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const project = join(import.meta.dirname, '..');
const site = process.argv[2] ?? join(project, 'dist/cooking-frontend/browser');

const files = readdirSync(site, { recursive: true, withFileTypes: true })
  .filter(entry => entry.isFile() && entry.name !== 'sw.js' && !entry.name.startsWith('.'))
  .map(entry => '/' + relative(site, join(entry.parentPath, entry.name)))
  .filter(file => !file.startsWith('/assets/recipeImage/')) // Old sample photos that no page shows
  .sort();

// Google splits each font into over a hundred files by alphabet. These are the ones for English.
const fonts = readFileSync(join(site, 'index.html'), 'utf8')
  .match(/@font-face\s*\{[^}]*\}/g)
  ?.filter(font => /U\+0000-00FF/i.test(font))
  .map(font => font.match(/url\(["']?(https:[^)"']+)/)[1]) ?? [];
if (!fonts.length) console.warn('No fonts found in index.html, so phones will use plain ones without a connection.');

const script = readFileSync(join(project, 'src/offline/sw.js'), 'utf8');
const hash = createHash('sha256').update(script);
files.forEach(file => hash.update(file).update(readFileSync(join(site, file))));
const build = { version: hash.digest('hex').slice(0, 12), files, fonts };

writeFileSync(join(site, 'sw.js'), `const BUILD = ${JSON.stringify(build)};\n${script}`);
console.log(`Offline version ${build.version}: ${files.length} files and ${fonts.length} fonts.`);
