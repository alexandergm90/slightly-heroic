// Placeholder ability icons: art-src/icons/*.svg → assets/art/icons/*@3x.png (384 px).
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { Resvg } from '@resvg/resvg-js';

mkdirSync('assets/art/icons', { recursive: true });
for (const f of readdirSync('art-src/icons')) {
  if (!f.endsWith('.svg')) continue;
  const png = new Resvg(readFileSync('art-src/icons/' + f, 'utf8'), { fitTo: { mode: 'width', value: 384 } }).render().asPng();
  writeFileSync('assets/art/icons/' + f.replace('.svg', '@3x.png'), png);
}
mkdirSync('assets/art/status', { recursive: true });
for (const f of readdirSync('art-src/status')) {
  if (!f.endsWith('.svg')) continue;
  const png = new Resvg(readFileSync('art-src/status/' + f, 'utf8'), { fitTo: { mode: 'width', value: 96 } }).render().asPng();
  writeFileSync('assets/art/status/' + f.replace('.svg', '@3x.png'), png);
}
console.log('icons exported');
