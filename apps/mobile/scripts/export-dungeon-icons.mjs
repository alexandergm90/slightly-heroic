// Dungeon icons, drawn in the same style as scripts/export-ui.mjs (ink contours, brass metal,
// triple-resolution PNGs). Kept apart so it can run without re-exporting every UI asset.
// Run: node scripts/export-dungeon-icons.mjs (from apps/mobile).
import { Resvg } from '@resvg/resvg-js';
import sharp from 'sharp';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const dir = join(root, 'assets/ui/dungeon');
mkdirSync(dir, { recursive: true });

const ink = '#170f14',
  ivory = '#fff3c9',
  brass = '#e99c35',
  gold = '#ffd45c';
const path = (d, f, stroke = 'none', sw = 1) => `<path d="${d}" fill="${f}" stroke="${stroke}" stroke-width="${sw}"/>`;
const line = (d, c = ink, w = 1) => path(d, 'none', c, w);
const circle = (x, y, r, f, s = 'none', w = 1) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" stroke="${s}" stroke-width="${w}"/>`;
const group = (tr, s) => `<g transform="${tr}">${s}</g>`;
const at = (x, y, s) => group(`translate(${x} ${y})`, s);
const grad = (id, colors, radial = false) => {
  const tag = radial ? 'radialGradient' : 'linearGradient';
  return `<${tag} id="${id}" ${radial ? '' : 'x2="0" y2="1"'}>${colors.map(([p, c, o = 1]) => `<stop offset="${p}" stop-color="${c}" stop-opacity="${o}"/>`).join('')}</${tag}>`;
};
const defs =
  grad('metal', [
    [0, ivory],
    [0.12, gold],
    [0.38, '#cd7225'],
    [0.46, '#fff2a1'],
    [0.75, brass],
    [1, '#98471b'],
  ]) +
  grad('iron', [
    [0, '#8a7a72'],
    [0.45, '#544642'],
    [1, '#1c151b'],
  ]) +
  grad('oak', [
    [0, '#b0703a'],
    [0.55, '#7a4422'],
    [1, '#4a2714'],
  ]) +
  grad('flame', [
    [0, '#fff6a8'],
    [0.45, '#ffb42b'],
    [1, '#e2461b'],
  ]) +
  grad('glow', [
    [0, '#ffd45c', 0.55],
    [1, '#ffb000', 0],
  ], true);
const metal = 'url(#metal)';

const assets = [];
async function paint(name, w, h, body, pixels = w * 3) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w * 3}" height="${h * 3}" viewBox="0 0 ${w} ${h}" stroke-linejoin="round" stroke-linecap="round"><defs>${defs}</defs>${body}</svg>`;
  await sharp(new Resvg(svg).render().asPng())
    .resize(pixels)
    .png({ palette: true, colours: 192, dither: 0.14, compressionLevel: 9, effort: 7 })
    .toFile(join(dir, name + '.png'));
  assets.push(`  ${name}: require('../../assets/ui/dungeon/${name}.png'),`);
}

/** A round room marker, like the combat track's nodes. */
function disc(s, f) {
  const r = s / 2;
  return circle(r, r + 0.6, r - 1, ink) + circle(r, r, r - 1.6, metal, ink, 1.1) + circle(r, r, r - 4, f, ink, 1.1) + path(`M3 ${r}Q4 4 ${r} 2L8 5Z`, ivory);
}

// The dungeon key: an old iron key with brass trim, at a jaunty angle.
const key = group(
  'rotate(-40 15 15)',
  circle(8, 15, 5.6, metal, ink, 1.6) +
    circle(8, 15, 2.3, ink) +
    path('M12.6 13.2H27V16.8H12.6Z', 'url(#iron)', ink, 1.3) +
    path('M20.6 16.8V21H23.2V16.8ZM24.6 16.8V19.8H27V16.8Z', 'url(#iron)', ink, 1.1) +
    line('M14 14.2H26', ivory, 0.8) +
    line('M5.2 12.4Q6.6 10.6 9 10.8', ivory, 0.9),
);
await paint('icon_key', 30, 30, key, 64);

// The boss's daily chest: oak, brass bands and a lock.
const chest =
  path('M3.5 14.5V11Q15 3.5 26.5 11V14.5Z', 'url(#oak)', ink, 1.5) +
  path('M3.5 14.5H26.5V26.5H3.5Z', 'url(#oak)', ink, 1.5) +
  path('M7 6.9V26.5H10V5.6ZM20 5.6V26.5H23V6.9Z', metal, ink, 1) +
  path('M3.5 14H26.5V16H3.5Z', metal, ink, 1) +
  path('M12.4 13H17.6V19.6H12.4Z', metal, ink, 1.1) +
  circle(15, 15.6, 1.1, ink) +
  path('M14.5 16.2H15.5V18H14.5Z', ink) +
  line('M5 22H7M10 22H20M23 22H25', '#4a2714', 0.8) +
  line('M5.4 10.6Q9 8 12 7.2', ivory, 0.8);
await paint('icon_chest', 30, 30, chest, 64);
const openChest =
  path('M4 16L3 6Q15 0 27 6L26 16Z', metal, ink, 1.5) +
  path('M6 14L5 7Q15 3 25 7L24 14Z', '#4a2714', ink, 1) +
  circle(15, 13, 13, 'url(#glow)') +
  path('M4 16L7 12L10 13L9 8L14 12L17 6L19 12L23 10L22 14L26 16Z', '#fff6a8') +
  path('M3 15H27L26 27H4Z', 'url(#oak)', ink, 1.5) +
  path('M7 16H10V27H7ZM20 16H23V27H20Z', metal, ink) +
  path('M3 15H27V18H3ZM12 17H18V22H12Z', metal, ink) +
  circle(15, 19.5, 1.3, ink) +
  path('M6 8L7 5L8 8L11 9L8 10L7 13L6 10L3 9Z', ivory);
await paint('icon_chest_glow', 30, 30, openChest, 64);

// Checkpoint: a little campfire.
const fire =
  path('M6 20L19 16.5 20 18.6 7 22.2Z', 'url(#oak)', ink, 1) +
  path('M7 16.5L20 20 19 22.2 6 18.6Z', 'url(#oak)', ink, 1) +
  path('M13 18Q8.5 14 11.6 10Q11.8 12.6 13.4 12.6Q12.6 8.6 15.6 5.4Q15.4 9 18 11.4Q19.8 14.6 16.4 18Z', 'url(#flame)', ink, 1.1) +
  path('M13.8 17.4Q12.4 15.4 13.8 13.6Q14.6 15 15.4 14.6Q16.6 16 15.2 17.4Z', '#fff6a8');
await paint('node_camp', 26, 26, disc(26, '#3a2618') + fire);

// A mystery room (an event): a question mark.
await paint(
  'node_event',
  26,
  26,
  disc(26, '#2f3d5a') +
    line('M10 10.2Q10 6.9 13.2 6.9Q16.4 6.9 16.4 9.9Q16.4 12 13.7 13.3V15.3', ink, 4) +
    line('M10 10.2Q10 6.9 13.2 6.9Q16.4 6.9 16.4 9.9Q16.4 12 13.7 13.3V15.3', ivory, 2.2) +
    circle(13.7, 18.7, 1.9, ink) +
    circle(13.7, 18.7, 1.25, ivory),
);

// Elite: a small red badge with a skull, pinned to a room's portrait.
const skull =
  path('M3.2 6.4Q3.2 2.2 7 2.2Q10.8 2.2 10.8 6.4Q10.8 8 9.4 8.8V10.6H4.6V8.8Q3.2 8 3.2 6.4Z', ivory, ink, 0.9) +
  circle(5.6, 6.2, 1.05, ink) +
  circle(8.4, 6.2, 1.05, ink) +
  line('M6 9.6V10.6M7 9.6V10.6M8 9.6V10.6', ink, 0.5);
await paint('badge_elite', 16, 16, circle(8, 8.4, 7.4, ink) + circle(8, 8, 6.8, '#c22a1d', ink, 1) + path('M3 6Q4 3 7 2', '#ff8a6a', 'none') + at(1, 1, skull));

writeFileSync(
  join(root, 'src/dungeons/icons.ts'),
  `// Generated by scripts/export-dungeon-icons.mjs.
export const dungeonIcons = {
${assets.join('\n')}
} as const;
`,
);
console.log(assets.length + ' dungeon icons');
