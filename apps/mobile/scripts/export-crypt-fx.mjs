// Run with node scripts/export-crypt-fx.mjs. A single cell is 128 logical units.
import { Resvg } from '@resvg/resvg-js';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const dir = fileURLToPath(new URL('../assets/ui/', import.meta.url));
const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('');
const group = (pose, body, alpha = 1) => `<g transform="${pose}" opacity="${alpha}">${body}</g>`;
const star = '<path fill="#fffdec" stroke="#bc75ff" d="M0 -10 L2 -2 7 0 2 2 0 10 -2 2 -7 0 -2 -2Z"/>';
const bone = `<path fill="#efe6cd" stroke="#301f30" stroke-width="2" d="M-9 -2C-10 -10 -20 -6 -16 0C-19 6 -12 8 -9 2Q0 1 9 2C11 9 19 5 16 0C20 -6 11 -9 9 -2Z"/>
  <path fill="#b49e98" d="M-15 1L-10 0H11L15 3L12 4L9 1L-10 1L-14 4Z"/>`;
const plate = `<path fill="#7a86ac" stroke="#231b30" stroke-width="2" d="M-14 6Q-16 -14 2 -13Q15 -11 15 7L4 11Z"/>
  <path fill="#36436d" d="M-12 -2L0 3L-2 -3L13 -1L14 7L3 9L-12 5Z"/>
  <path fill="#effaff" d="M-11 -3Q-7 -13 5 -10L0 -9L2 -7Z"/>
  <path fill="#ffbf35" stroke="#321d25" stroke-width="1.5" d="M-15 1L3 6L15 1V7L4 12L-16 7Z"/>`;

async function save(name, size, draw, frames = 1) {
  // Nested viewports clip the last flecks of dust before the next frame.
  const body = repeat(frames, i => `<svg x="${128 * i}" width="128" height="128" overflow="hidden">${draw(i / 7)}</svg>`);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${frames * 128}" height="128" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
  const image = new Resvg(svg, { fitTo: { mode: 'zoom', value: 3 } }).render();
  await sharp(image.asPng()).resize(size * frames, size).png({ palette: true, colours: 128, dither: 0 }).toFile(dir + name + '.png');
}

for (const lit of [false, true]) {
  const rim = lit ? '#eccaff' : '#9a79c6';
  const band = lit ? '#aa44ff' : '#301a54';
  const ring = (radius, width, colour, opacity = 1) =>
    `<circle r="${radius}" fill="none" stroke="${colour}" stroke-width="${width}" opacity="${opacity}"/>`;
  const runes = ['M-2 -54L0 -58L2 -54L0 -51Z', 'M-2 -57L2 -54L-2 -52V-58', 'M-2 -58V-54L2 -56V-51', 'M-2 -56L0 -58L2 -56L0 -54V-51'];
  await save('pile_ring_' + (lit ? 'fill' : 'track'), 256, () => group('translate(64 64)',
    ring(54, 18, band, 0.14) + ring(54, 14, band, 0.3) + ring(54, 10, band) + ring(59, 1.8, rim) + ring(49, 1.4, rim) +
    repeat(24, i => group('rotate(' + i * 15 + ')', `<path fill="none" d="${runes[i % 4]}" stroke="${rim}" stroke-width="1.6"/>
      <circle cx="7" cy="-54" r="1" fill="${rim}"/>`))));
}

await save('fx_bone_pull', 128, t => group('translate(64 64)', repeat(9, i => {
  const r = 51 * (1 - t) + 2;
  const wisp = `<path d="M0 0 Q-6 -12 6 -21 Q-1 -9 3 0Z" fill="#a752ff"/>`;
  return group(`rotate(${i * 40 + t * 155}) translate(${r} 0) scale(${i % 2 ? 0.7 : 1})`,
    wisp + star + '<circle cx="-7" cy="-13" r="1.7" fill="#ffeaff"/>', Math.min(1, (1 - t) * 3 + 0.08));
}) + group('scale(' + (0.25 + 2.5 * t ** 3) + ')', star, t)), 8);

function burst(t, split) {
  const spread = 1 - (1 - t) ** 2;
  const y = split ? 66 : 88;
  const fade = Math.min(1, (1.03 - t) * 3);
  const dust = repeat(9, i => {
    const a = i * 2.4;
    const x = 64 + Math.sin(a) * spread * 46;
    const h = y + Math.cos(a) * 15 * spread - t * 9;
    return `<circle cx="${x}" cy="${h}" r="${4 + 13 * spread}" fill="${split ? '#aa72ff' : '#b79e96'}" stroke="#f4daae" stroke-width="1.4" opacity="${0.54 * (1 - t)}"/>`;
  });
  const pieces = repeat(split ? 11 : 7, i => {
    const a = i * 2.4;
    const x = 64 + Math.sin(a) * spread * 51;
    const h = y + Math.cos(a) * spread * (split ? 51 : 24) - (split ? 6 : 32) * Math.sin(t * Math.PI) + t * t * 8;
    const size = (0.28 + 0.48 * Math.sin(t * Math.PI)) * (i % 3 ? 0.85 : 1);
    return group(`translate(${x} ${h}) rotate(${i * 71 + t * (i % 2 ? -210 : 270)}) scale(${size})`,
      split && i % 2 ? plate : bone, fade);
  });
  const sparks = group(`translate(64 ${y})`, repeat(15, i => group(`rotate(${i * 24}) translate(0 ${-58 * spread}) scale(0.55)`, star, fade)));
  return dust + sparks + pieces + group(`translate(64 ${y}) scale(${3 * (1 - t)})`, star, (1 - t) ** 3);
}
await save('fx_pile_break', 128, t => burst(t, false), 8);
await save('fx_falls_to_pieces', 256, t => burst(t, true), 8);
