// Hero screen icons: combat stats and attributes. Run: node scripts/export-hero-icons.mjs [--force]
// Flat placeholders. The painted icons from docs/hero-screen-art-prompt.md have replaced them, so
// existing files are left alone unless you pass --force.
import { Resvg } from '@resvg/resvg-js';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const dir = join(root, 'assets/ui/hero');
mkdirSync(dir, { recursive: true });

const ink = '#170f14';
const o = `stroke="${ink}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"`;
const shine = (d) => `<path d="${d}" fill="none" stroke="#ffffff" stroke-opacity="0.55" stroke-width="1.6" stroke-linecap="round"/>`;

/** 32×32 artboards, exported at 3× (96 px). */
const ICONS = {
  stat_hp: `
    <path d="M16 27 C6 20 3 15 3 10.5 C3 6.5 6 4 9.5 4 C12.5 4 14.5 6 16 8.5 C17.5 6 19.5 4 22.5 4 C26 4 29 6.5 29 10.5 C29 15 26 20 16 27Z" fill="#e0372b" ${o}/>
    ${shine('M7 9.5 C7 7.8 8.3 7 9.6 7')}`,
  stat_damage: `
    <g ${o}>
      <path d="M6 4 L20 18 L18 20 L4 6 L4 4Z" fill="#d9dde2"/>
      <path d="M26 4 L12 18 L14 20 L28 6 L28 4Z" fill="#d9dde2"/>
      <path d="M17 21 L21 17 M11 17 L15 21" fill="none"/>
      <path d="M20 21 L25 26 L27 24 L22 19Z M12 21 L7 26 L5 24 L10 19Z" fill="#b0702a"/>
    </g>`,
  stat_defense: `
    <path d="M16 3 L27 7 C27 17 23 24 16 29 C9 24 5 17 5 7Z" fill="#3c7fe0" ${o}/>
    <path d="M16 7 L23 9.5 C23 16.5 20.5 21.5 16 25Z" fill="#9cc6ff"/>
    ${shine('M9 9 L13 7.6')}`,
  stat_crit: `
    <path d="M16 2 L19 11 L28 7 L22 15 L30 19 L20 20 L22 30 L16 22 L10 30 L12 20 L2 19 L10 15 L4 7 L13 11Z" fill="#ff8a1f" ${o}/>
    <path d="M16 9 L18 14 L23 13 L19.5 17 L21 22 L16 19 L11 22 L12.5 17 L9 13 L14 14Z" fill="#ffe14d"/>`,
  stat_interval: `
    <g ${o}>
      <path d="M8 4 H24 M8 28 H24" fill="none"/>
      <path d="M10 5 C10 12 15 14 15 16 C15 18 10 20 10 27 H22 C22 20 17 18 17 16 C17 14 22 12 22 5Z" fill="#cfe7f2"/>
    </g>
    <path d="M12.5 25.5 C13 22 15 20.5 16 19.5 C17 20.5 19 22 19.5 25.5Z M13 8 H19 C18 10.5 16.5 11.5 16 12 C15.5 11.5 14 10.5 13 8Z" fill="#e8b24a"/>
    <path d="M6 3 H26 V5.5 H6Z M6 26.5 H26 V29 H6Z" fill="#8a5a2b" ${o}/>`,
  stat_reduction: `
    <path d="M16 3 L27 7 C27 17 23 24 16 29 C9 24 5 17 5 7Z" fill="#8c98a4" ${o}/>
    <path d="M16 10 V21 M11.5 16.5 L16 21 L20.5 16.5" fill="none" stroke="#fff4dc" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`,
  stat_dodge: `
    <g fill="none" stroke-linecap="round">
      <path d="M4 10 C12 6 22 6 28 12" stroke="${ink}" stroke-width="5.2"/>
      <path d="M4 10 C12 6 22 6 28 12" stroke="#5cc7f2" stroke-width="2.8"/>
      <path d="M7 17 C14 13 21 14 26 18" stroke="${ink}" stroke-width="5.2"/>
      <path d="M7 17 C14 13 21 14 26 18" stroke="#8fe0ff" stroke-width="2.8"/>
      <path d="M10 24 C15 21 19 21 23 24" stroke="${ink}" stroke-width="5.2"/>
      <path d="M10 24 C15 21 19 21 23 24" stroke="#c4f0ff" stroke-width="2.8"/>
    </g>`,
  stat_block: `
    <circle cx="16" cy="16" r="12.5" fill="#9a5f2c" ${o}/>
    <circle cx="16" cy="16" r="9" fill="#c4854a" stroke="#6b3c1a" stroke-width="1.4"/>
    <circle cx="16" cy="16" r="3.4" fill="#d9dde2" ${o}/>
    <circle cx="16" cy="5.5" r="1.2" fill="#d9dde2"/><circle cx="16" cy="26.5" r="1.2" fill="#d9dde2"/>
    <circle cx="5.5" cy="16" r="1.2" fill="#d9dde2"/><circle cx="26.5" cy="16" r="1.2" fill="#d9dde2"/>`,
  stat_cooldown: `
    <circle cx="16" cy="17.5" r="11" fill="#fff4dc" ${o}/>
    <path d="M13 3.5 H19 M16 3.5 V6.5 M25 7.5 L27 9.5" fill="none" ${o}/>
    <path d="M16 11 V17.5 L20.5 20" fill="none" stroke="${ink}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`,
  stat_xp: `
    <path d="M16 3 L19.6 11.4 L28.6 12.2 L21.8 18.2 L23.8 27 L16 22.4 L8.2 27 L10.2 18.2 L3.4 12.2 L12.4 11.4Z" fill="#ffd23f" ${o}/>
    ${shine('M12 13.5 L14.5 13.2')}`,
  attr_str: `
    <g ${o}>
      <path d="M6 26 C5 20 6 14 9 10 C10.5 8 13 7.5 14 9.5 C15 11 13.5 13 12.5 14.5 C16 12.5 21 12.5 24 15.5 C27 18.5 26.5 24 23 26.5 C19 28.5 11 28.5 6 26Z" fill="#f2b27a"/>
      <path d="M12.5 14.5 C11.5 17 12 19.5 14 21" fill="none"/>
    </g>
    ${shine('M17 16.5 C19.5 16 22 17 23 19')}`,
  attr_dex: `
    <g ${o}>
      <path d="M14 7 C20 4 27 4 29 7 C27 8 24 9.5 22 10.5 C25 10.5 27.5 11.5 28 13.5 C25 14.5 21.5 14 18.5 13.5Z" fill="#fff4dc"/>
      <path d="M8 5 H15 V16 C15 18 17 19 21 20 C24 20.8 26 22 26 25 V27 H6 C5 24 6.5 20 8 17Z" fill="#9a5f2c"/>
      <path d="M6 24 H26" fill="none"/>
    </g>`,
  attr_int: `
    <g ${o}>
      <path d="M4 7 C8 5.5 12.5 5.5 16 8 C19.5 5.5 24 5.5 28 7 V26 C24 24.5 19.5 24.5 16 27 C12.5 24.5 8 24.5 4 26Z" fill="#7b49c7"/>
      <path d="M16 8 V27" fill="none"/>
    </g>
    <path d="M10 12 L10 19 M7 15.5 L13 15.5 M8 13 L12 18 M12 13 L8 18" stroke="#ffd23f" stroke-width="1.4" stroke-linecap="round"/>
    <path d="M19 12 H25 M19 15.5 H25 M19 19 H23.5" stroke="#d5b8ff" stroke-width="1.5" stroke-linecap="round"/>`,
  attr_vit: `
    <path d="M16 27 C6 20 3 15 3 10.5 C3 6.5 6 4 9.5 4 C12.5 4 14.5 6 16 8.5 C17.5 6 19.5 4 22.5 4 C26 4 29 6.5 29 10.5 C29 15 26 20 16 27Z" fill="#e0372b" ${o}/>
    <path d="M13.5 9 H18.5 V12 H21.5 V17 H18.5 V20 H13.5 V17 H10.5 V12 H13.5Z" fill="#fff4dc" stroke="${ink}" stroke-width="1.4" stroke-linejoin="round"/>`,
  attr_luk: `
    <g ${o} fill="#4fb542">
      <path d="M16 15 C12 15 7 13 7 9 C7 6 10 4.5 12.5 6 C13 3.5 16 2.5 17.5 4.5 C19 6.5 18 11 16 15Z"/>
      <path d="M16 15 C20 15 25 13 25 9 C25 6 22 4.5 19.5 6"/>
      <path d="M16 15 C12 15 7 17 7 21 C7 24 10 25.5 12.5 24 C13 26.5 16 27.5 17.5 25.5 C19 23.5 18 19 16 15Z"/>
      <path d="M16 15 C20 15 25 17 25 21 C25 24 22 25.5 19.5 24 C19 26.5 16 27.5 14.5 25.5"/>
      <path d="M16 15 C19 20 22 25 24 30" fill="none" stroke-width="2.6"/>
    </g>`,
};

const force = process.argv.includes('--force');
let written = 0;
for (const [name, body] of Object.entries(ICONS)) {
  if (!force && existsSync(join(dir, `${name}.png`))) continue;
  written++;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">${body}</svg>`;
  writeFileSync(join(dir, `${name}.png`), new Resvg(svg, { fitTo: { mode: 'width', value: 96 } }).render().asPng());
}
// The empty-bag illustration (Bag tab with nothing spare). 80×60 artboard at 3×.
const bag = `
  <ellipse cx="38" cy="52" rx="30" ry="4" fill="#5a3a22" opacity="0.25"/>
  <g ${o}>
    <path d="M14 46 C10 36 12 24 22 18 C30 13 44 13 52 18 C60 23 62 34 58 44 C50 50 24 51 14 46Z" fill="#a8652e"/>
    <path d="M22 18 C30 22 44 22 52 18 C50 14 44 11 37 11 C30 11 24 14 22 18Z" fill="#6b3c1a"/>
    <path d="M30 30 H44 V40 H30Z" fill="#e0a83a"/>
    <path d="M34 33 H40 V37 H34Z" fill="#a8652e"/>
    <path d="M16 44 C12 48 10 52 14 54" fill="none"/>
  </g>
  <path d="M52 18 C56 14 60 13 63 14" fill="none" stroke="${ink}" stroke-width="1.4" stroke-dasharray="2 2"/>
  <g stroke="${ink}" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round">
    <path d="M66 12 C63 7 68 5 69 10Z M70 10 C73 6 77 9 72 12Z" fill="#f3dc9a"/>
    <path d="M69 10 L70 14" fill="none"/>
  </g>
  <path d="M64 4 L65 1 M68 3 L70 0 M72 5 L75 3" stroke="#e0a83a" stroke-width="1.3" stroke-linecap="round"/>`;
const bagFile = join(dir, 'empty_bag.png');
if (force || !existsSync(bagFile)) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="80" height="60" viewBox="0 0 80 60">${bag}</svg>`;
  writeFileSync(bagFile, new Resvg(svg, { fitTo: { mode: 'width', value: 240 } }).render().asPng());
  written++;
}
console.log(`hero icons: wrote ${written} of ${Object.keys(ICONS).length} → ${dir}`);
