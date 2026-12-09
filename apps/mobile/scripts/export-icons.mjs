import { mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = fileURLToPath(new URL('../', import.meta.url));
const names = [
  'twin_strike',
  'dirty_trick',
  'evasion',
  'fireball',
  'frost_nova',
  'arcane_barrier',
  'piercing_shot',
  'arrow_volley',
  'distracting_chicken',
];
const out = join(root, 'assets/art/icons');
mkdirSync(out, { recursive: true });
const sheet = readFileSync(join(root, 'art-src/icons/classes.webp'));
const { width, height } = await sharp(sheet).metadata();
if (width !== height || width % 3) throw Error('Expected three equal rows of square paintings');
const tile = width / 3;
for (const [i, name] of names.entries()) {
  // Leave two pixels inside each painted boundary to keep adjacent colours out.
  await sharp(sheet)
    .extract({ left: (i % 3) * tile + 2, top: Math.floor(i / 3) * tile + 2, width: tile - 4, height: tile - 4 })
    .resize(384, 384)
    .png()
    .toFile(join(out, name + '@3x.png'));
}

const badges = join(root, 'art-src/status');
const status = join(root, 'assets/art/status');
mkdirSync(status, { recursive: true });
for (const file of readdirSync(badges).filter((f) => f.endsWith('.svg'))) {
  await sharp(join(badges, file), { density: 288 })
    .resize(96, 96)
    .png()
    .toFile(join(status, file.replace('.svg', '@3x.png')));
}
// Standalone effects for a future renderer pass. Keep them out of the eager rig manifest.
const fx = join(root, 'assets/art/fx');
mkdirSync(fx, { recursive: true });
for (const name of ['fireball', 'frost_shard']) {
  await sharp(join(root, 'art-src/fx', name + '.svg'), { density: 288 })
    .resize(name === 'fireball' ? 192 : 64)
    .png()
    .toFile(join(fx, name + '.png'));
}
console.log('Exported class icons, status badges and standalone effects');
