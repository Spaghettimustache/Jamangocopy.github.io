// Bundles the game into ONE self-contained index.html (Three.js included).
// Usage: node tools/build.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = p => readFileSync(join(root, p), 'utf8');

// Order matters: later files use globals from earlier ones.
const SCRIPTS = ['src/js/data.js', 'src/js/core.js', 'src/js/gfx.js', 'src/js/world.js', 'src/js/character.js', 'src/js/avatar.js',
  'src/js/pets.js', 'src/js/drop.js', 'src/js/ui.js', 'src/js/admin.js', 'src/js/net.js', 'src/js/social.js', 'src/js/main.js'];

const three = read('vendor/three.min.js');
const addons = read('vendor/gltf-addons.min.js');
const avatarB64 = readFileSync(join(root, 'assets/avatar.glb')).toString('base64');
const game = SCRIPTS.map(f => `/* ===== ${f} ===== */\n` + read(f)).join('\n');
for (const [name, code] of [['three', three], ['addons', addons], ['game', game]]) {
  if (/<\/script/i.test(code)) throw new Error(`${name} contains </script>`);
}
const html = read('src/template.html')
  .replace('/*@@CSS@@*/', () => read('src/style.css'))
  .replace('<!--@@SCRIPTS@@-->', () =>
    `<script>/* three.js r158 — MIT License, (c) 2010-2023 three.js authors */\n${three}</script>\n<script>/* GLTFLoader, SkeletonUtils (MIT, three.js authors), meshoptimizer decoder (MIT, Arseny Kapoulkine) */\n${addons}</script>\n<script>window.AVATAR_GLB_B64="${avatarB64}";</script>\n<script>\n${game}\n</script>`);
writeFileSync(join(root, 'index.html'), html);
console.log(`index.html written (${(html.length / 1024).toFixed(0)} KB)`);
