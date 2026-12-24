// Puts foreign libraries as single files into the app: node build/vendor.mjs
// The app updates itself without node_modules, so everything it needs has to lie in app/ or main/. Run again after raising a version.
import fs from 'node:fs'; import path from 'node:path'; import { build } from 'esbuild';
const dir = path.resolve(import.meta.dirname, '..'), at = (...p) => path.join(dir, ...p), mod = (...p) => at('node_modules', ...p), v = n => JSON.parse(fs.readFileSync(mod(n, 'package.json'), 'utf8')).version;
const pack = (o, name, what) => build({ bundle: true, minify: true, legalComments: 'none', banner: { js: `/* ${what} */` }, ...o, outfile: at(name) }).then(() => console.log(name, Math.round(fs.statSync(at(name)).size / 1024) + ' KB'));

await pack({ entryPoints: [mod('@anthropic-ai/sdk/index.js')], platform: 'node', target: 'node22', format: 'cjs' }, 'main/vendor/anthropic.js', `@anthropic-ai/sdk ${v('@anthropic-ai/sdk')}, MIT, https://github.com/anthropics/anthropic-sdk-typescript`);
await pack({ stdin: { contents: `export * from 'mediabunny'; export { registerAacEncoder } from '@mediabunny/aac-encoder';`, resolveDir: dir }, platform: 'browser', target: 'chrome140', format: 'iife', globalName: 'Mediabunny' }, 'app/js/vendor/mediabunny.js', `mediabunny ${v('mediabunny')} and @mediabunny/aac-encoder ${v('@mediabunny/aac-encoder')}, MPL-2.0, https://github.com/Vanilagy/mediabunny`);

// Typefaces for writing inside pictures and scenes. All under the SIL Open Font License.
const FONTS = [['Playfair Display', 'playfair-display', 800], ['Cormorant Garamond', 'cormorant-garamond', 600], ['Bodoni Moda', 'bodoni-moda', 700], ['Instrument Serif', 'instrument-serif', 400], ['Anton', 'anton', 400], ['Archivo Black', 'archivo-black', 400]];
fs.rmSync(at('app/fonts'), { recursive: true, force: true }); fs.mkdirSync(at('app/fonts'), { recursive: true });
fs.writeFileSync(at('app/css/fonts.css'), `/* Made by build/vendor.mjs. Typefaces under the SIL Open Font License 1.1, https://openfontlicense.org */\n` + FONTS.map(([name, id, w]) => {
  fs.copyFileSync(mod('@fontsource', id, 'files', `${id}-latin-${w}-normal.woff2`), at('app/fonts', id + '.woff2'));
  return `@font-face { font-family: "${name}"; src: url("../fonts/${id}.woff2") format("woff2"); font-weight: ${w}; font-display: block; }`;
}).join('\n') + '\n');
// What Claude says in the conversation is set in it, css/agent.css knows it. It is not one for pictures
for (const style of ['normal', 'italic']) fs.copyFileSync(mod('@fontsource-variable/source-serif-4/files', `source-serif-4-latin-wght-${style}.woff2`), at('app/fonts', `source-serif${style === 'italic' ? '-italic' : ''}.woff2`));
console.log('app/fonts', FONTS.length + 2);
