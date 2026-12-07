import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const files = [
  'src/physics/spring.js',
  'src/core/color.js',
  'src/core/motion.js',
  'src/core/keys.js',
  'src/core/popup.js',
  'src/materials/presets.js',
  'src/shaders/glass.js',
  'src/renderer/snapshot.js',
  'src/renderer/engine.js',
  'src/components/api.js',
  'src/components/button.js',
  'src/components/action-button.js',
  'src/components/button-group.js',
  'src/components/card.js',
  'src/components/badge.js',
  'src/components/tabs.js',
  'src/components/switch.js',
  'src/components/checkbox.js',
  'src/components/radio.js',
  'src/components/range.js',
  'src/components/dropdown.js',
  'src/components/select.js',
  'src/components/popover.js',
  'src/components/dialog.js',
  'src/components/accordion.js',
  'src/components/search.js',
  'src/components/toast.js',
  'src/components/slide-confirm.js',
  'src/components/navbar.js',
  'src/components/dock.js',
  'src/components/tooltip.js',
  'src/glaze.js',
];

const body = files.map((file) => {
  const source = readFileSync(join(root, file), 'utf8')
    .replace(/^\s*import\s.+?;\s*$/gm, '')
    .replace(/^\s*export\s*\{[^}]*\}\s*;?\s*$/gm, '')
    .replace(/\bexport\s+(async\s+)?(function|class|const|let|var)\s+/g, '$1$2 ');
  return `/* ${file} */\n${source.trim()}\n`;
}).join('\n');

const banner = `/* GLAZE 0.1.0 — bundled ES module. Source of truth is src/. MIT. */\n`;
mkdirSync(join(root, 'dist'), { recursive: true });
writeFileSync(join(root, 'dist/glaze.js'), `${banner}${body}\nexport { Glaze };\n`);
writeFileSync(join(root, 'dist/glaze.css'), readFileSync(join(root, 'src/styles/glaze.css')));
console.log('wrote dist/glaze.js and dist/glaze.css');
