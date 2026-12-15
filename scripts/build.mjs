/* Danglets — developed by Enosh Rodrigo (https://github.com/enoshrodrigo)
 *
 * Builds dist/ from src/ with nothing to install:
 *   dist/danglets.js   for a <script> tag (window.Danglets)
 *   dist/danglets.mjs  for import (bundlers, <script type="module">)
 *   dist/danglets.cjs  for require
 * Each module is wrapped in a function of its own, in the order they need each other. The sources
 * keep to plain imports and exports, so this stays simple: `import { a, b as c } from './x.js'`,
 * `import './x.js'`, and `export` in front of const / function / class (plus `export default name`).
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const ORDER = ['skins.js', 'maker.js', 'sound.js', 'lang/en.js', 'engine.js', 'stage.js', 'index.js'];
const varOf = (file) => `__${file.replace(/\.js$/, '').replace(/[^a-z0-9]/gi, '_')}`;

function wrap(file) {
  let code = readFileSync(join(root, 'src', file), 'utf8').replace(/\r\n/g, '\n');
  if (file === 'index.js') code = code.replace(/^export const VERSION = '[^']*';/m, `export const VERSION = '${pkg.version}';`);
  const dir = posix.dirname(file);
  const from = (spec) => {
    const target = posix.normalize(posix.join(dir, spec));
    if (!ORDER.includes(target)) throw new Error(`${file}: ${spec} is not one of the modules`);
    if (ORDER.indexOf(target) >= ORDER.indexOf(file)) throw new Error(`${file}: ${spec} comes later in the order`);
    return varOf(target);
  };
  code = code.replace(/^import\s*\{([^}]*)\}\s*from\s*'([^']+)';\n/gm, (_, names, spec) => {
    const list = names.split(',').map((n) => n.trim()).filter(Boolean).map((n) => n.replace(/\s+as\s+/, ': '));
    return `const { ${list.join(', ')} } = ${from(spec)};\n`;
  });
  code = code.replace(/^import\s*'([^']+)';\n/gm, (_, spec) => `/* ${from(spec)} */\n`);
  if (/^import\s/m.test(code)) throw new Error(`${file}: an import the build doesn't understand`);
  const exported = [];
  code = code.replace(/^export\s+(const|let|function|class)\s+([A-Za-z_$][\w$]*)/gm, (_, kind, name) => {
    exported.push(name);
    return `${kind} ${name}`;
  });
  let def = null;
  code = code.replace(/^export\s+default\s+([A-Za-z_$][\w$]*);\n/m, (_, name) => {
    def = name;
    return '';
  });
  if (/^export\s/m.test(code)) throw new Error(`${file}: an export the build doesn't understand`);
  const ret = [...exported, ...(def && !exported.includes(def) ? [`default: ${def}`] : def ? [`default: ${def}`] : [])];
  return `// ---------- ${file} ----------\nconst ${varOf(file)} = (() => {\n${code.trimEnd()}\nreturn { ${ret.join(', ')} };\n})();\n`;
}

const banner = `/*! Danglets v${pkg.version} — little buddies for web pages. Developed by Enosh Rodrigo (https://github.com/enoshrodrigo) */\n`;
const body = ORDER.map(wrap).join('\n');
const main = varOf('index.js');

mkdirSync(join(root, 'dist'), { recursive: true });
const out = {
  'danglets.js': `${banner}(function (root) {\n'use strict';\n${body}\nroot.Danglets = ${main}.Danglets;\n})(typeof window !== 'undefined' ? window : globalThis);\n`,
  'danglets.mjs': `${banner}${body}\nconst { Danglets, VERSION } = ${main};\nexport { Danglets, VERSION };\nexport default Danglets;\n`,
  'danglets.cjs': `${banner}'use strict';\n${body}\nmodule.exports = { Danglets: ${main}.Danglets, VERSION: ${main}.VERSION, default: ${main}.Danglets };\n`,
};
for (const [name, text] of Object.entries(out)) {
  writeFileSync(join(root, 'dist', name), text);
  console.log(`dist/${name}  ${(Buffer.byteLength(text) / 1024).toFixed(0)} KB`);
}
