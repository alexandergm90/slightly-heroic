// Run with node scripts/export-gear.mjs. The original painted inventory PNGs
// live in assets/art/items/icons. Only the icons listed below reuse puppet art.
import { Resvg } from '@resvg/resvg-js';
import sharp from 'sharp';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../assets/', import.meta.url));
const ui = join(root, 'ui/gear');
const items = join(root, 'art/items');
mkdirSync(ui, { recursive: true });
mkdirSync(join(items, 'icons'), { recursive: true });

const shared = [
  'saucepan_helmet', 'rogue_bandana', 'wizard_hat', 'ranger_hood',
  'rusty_work_sword', 'chicken_shield', 'kitchen_knife', 'kitchen_knife_small',
  'crooked_staff', 'bent_bow', 'goblin_supervisor_helmet', 'grubbert_crown',
  'goblin_club', 'pot_lid_shield', 'management_stick', 'rusty_dagger', 'hunters_bow',
];
const drawings = {
  ...Object.fromEntries(shared.map(id => [id, id])),
  slightly_dented_helmet: 'cooking_pot_helmet',
  bucket_of_courage: 'bucket_helmet',
  suspiciously_green_hood: 'green_hood',
  a_plank: 'plank_shield',
  spare_rusty_dagger: 'rusty_dagger_off',
  worn_goblin_bow: 'worn_bow',
};
for (const [id, part] of Object.entries(drawings)) {
  const clear = '#00000000';
  const square = await sharp(join(items, part + '.png'))
    .trim({ background: clear, threshold: 1 })
    .resize(168, 168, { fit: 'contain', background: clear }).png().toBuffer();
  await sharp(square).extend({ top: 12, right: 12, bottom: 12, left: 12, background: clear })
    .png().toFile(join(items, 'icons', id + '.png'));
}

function render(name, size, body) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 96 96"
    stroke-linejoin="round" stroke-linecap="round">${body}</svg>`;
  writeFileSync(join(ui, name + '.png'), new Resvg(svg).render().asPng());
}

const ink = '#170f14';
// Lit edge, enamel, shaded edge, recessed teal.
const tiers = {
  common: ['#ebe9da', '#a8afb1', '#585664', '#23383a'],
  uncommon: ['#c5f68a', '#65bb59', '#256344', '#183e33'],
  rare: ['#a4eaff', '#429fea', '#244488', '#173649'],
  epic: ['#f3c0ff', '#bd68ee', '#643595', '#302843'],
  legendary: ['#fff19b', '#ffb224', '#b65619', '#423124'],
};
function oct(i) {
  const j = 17 + i * 0.58;
  return `M${j} ${i}H${96-j}L${96-i} ${j}V${96-j}L${96-j} ${96-i}H${j}L${i} ${96-j}V${j}Z`;
}
const rivet = `<circle r="3.3" fill="#844522" stroke="${ink}" stroke-width="1.5"/>
  <circle cy="-.6" r="2.3" fill="#eaa842"/><path d="M-1.6 0Q-1.7-2 1-2L0-.5Z" fill="#fff5bb"/>`;
const gem = `<path d="M0-6L6 0 0 6-6 0Z" fill="#efb84c" stroke="${ink}" stroke-width="1.6"/>
  <path d="M0-4L4 0 0 4-4 0Z" fill="url(#rim)" stroke="${ink}"/>
  <path d="M-2.6 0L0-3 1-1Z" fill="#fffbe0"/>`;
const crown = `<path d="M37 3L43 7 48 1 53 7 59 3 56 15Q48 13 40 15Z"
  fill="#ffb823" stroke="${ink}" stroke-width="2"/>
  <path d="M40 7L44 10 48 3 47 10 55 9 54 12 42 12Z" fill="#ffe587"/>
  <path d="M48 6L51 9 48 12 45 9Z" fill="#e44b26" stroke="${ink}" stroke-width="1.2"/>`;
for (const [name, [light, mid, shade, well]] of Object.entries(tiers)) {
  const studs = name !== 'common';
  const jewels = ['rare', 'epic', 'legendary'].includes(name);
  const corners = ['epic', 'legendary'].includes(name) ? gem : rivet;
  const trim = [0, 90, 180, 270].map(angle => `
    <g transform="rotate(${angle} 48 48)">
      <path d="M6 16L16 6 20 9 9 20Z" fill="#ac6b32" stroke="${ink}" stroke-width="1"/>
      <path d="M7 16L16 7 18 9 9 18Z" fill="#ffdf84"/>
      ${studs ? `<g transform="translate(12 12)">${corners}</g>` : ''}
    </g>`).join('');
  render('frame_' + name, 192, `
    <defs>
      <linearGradient id="rim" x2=".22" y2="1">
        <stop stop-color="${light}"/><stop offset=".23" stop-color="${mid}"/>
        <stop offset=".72" stop-color="${mid}"/><stop offset="1" stop-color="${shade}"/>
      </linearGradient>
      <radialGradient id="well" cy=".4" r=".65">
        <stop stop-color="${well}"/><stop offset=".8" stop-color="#132427"/><stop offset="1" stop-color="#0b161b"/>
      </radialGradient>
    </defs>
    <path d="${oct(2)}" fill="#99602b" stroke="${ink}" stroke-width="4"/>
    <path d="${oct(3)}" fill="url(#rim)" stroke="#bc8944" stroke-width=".8"/>
    <path d="M5 39V20L20 5H72L67 7H21L7 21Z M75 5H78L76 7H72Z" fill="${light}"/>
    <path d="M91 52V76L76 91H20L23 88H75L88 75Z" fill="${shade}"/>
    <path d="${oct(10)}" fill="url(#well)" stroke="${ink}" stroke-width="3.5"/>
    <path d="${oct(12)}" fill="none" stroke="#326563" stroke-width="1.4"/>
    <path d="M15 37V25L25 15H67L30 18 18 26Z" fill="#84c9b8" opacity=".14"/>
    <path d="M30 7L34 4 32 7ZM34 7L36 5 35 7ZM62 89L66 86 64 89Z" fill="${shade}"/>
    ${trim}
    ${jewels ? `<g transform="translate(48 88)">${gem}</g>` : ''}
    ${name === 'legendary' ? crown : ''}`);
}

// Single compound silhouettes keep cutouts transparent and opacity uniform.
const slots = {
  head: 'M15 48Q16 20 41 16L42 11H54L55 16Q80 21 81 48L85 54 75 55 73 79 58 86 58 61 51 59 49 73 45 73 43 59 36 61 36 86 21 79 20 55 11 54ZM24 44Q27 26 40 25L33 32 30 44Z',
  chest: 'M31 13Q48 25 65 13L78 20 89 40 73 49 67 41 70 81Q48 87 26 81L29 41 23 49 7 40 18 20ZM37 21Q48 42 59 21Q48 26 37 21ZM32 61L32 66 64 66 64 61Z',
  hands: 'M25 69Q13 53 12 38Q13 31 20 35L27 45 21 21Q21 13 29 16L37 39 34 12Q36 5 43 10L47 37 49 13Q53 6 59 13L58 42 64 24Q70 19 74 26L68 53Q65 62 58 69ZM23 74L61 73 63 86 22 86Z',
  feet: 'M24 13H63L60 27H21ZM24 31H57L55 51Q58 60 72 61Q84 63 85 75H13L16 57 21 52ZM14 79H85L82 85H45L37 82 34 85H13Z',
  mainHand: 'M85 10L80 35 45 65 53 74 47 80 35 69 22 82 21 89 8 88 8 75 15 74 28 61 16 49 23 43 32 51 62 16ZM72 24L39 55 42 58Z',
  offHand: 'M48 9Q62 19 84 21Q85 66 48 88Q11 66 12 21Q34 19 48 9ZM48 21Q35 28 23 29Q24 57 48 75Z',
  ring: 'M27 21L37 9H59L69 21 48 40ZM33 34L40 42A19 19 0 1 0 56 42L63 34A29 29 0 1 1 33 34Z',
  amulet: 'M14 9H21Q25 30 43 38Q48 34 53 38Q71 30 75 9H82Q78 35 57 44L57 49 72 65 48 90 24 65 39 49 39 44Q18 35 14 9ZM48 54L37 65 48 76 43 65Z',
};
for (const [slot, d] of Object.entries(slots)) {
  render('slot_' + slot, 144, `<path d="${d}" fill="#f5e6c4" fill-opacity=".4" fill-rule="evenodd"/>`);
}
