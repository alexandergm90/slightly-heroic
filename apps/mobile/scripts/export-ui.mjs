// Coordinates are logical points. The manifest shares these dimensions with NineSlice.
import { Resvg } from '@resvg/resvg-js';
import sharp from 'sharp';
import { mkdirSync, readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { paintCreation } from './paint-creation.mjs';
import { paintEntry } from './paint-entry.mjs';
import { ratings, registrationArt, stampArt } from './paint-registration.mjs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const dir = join(root, 'assets/ui');
mkdirSync(dir, { recursive: true });
const src = (name) => join(root, 'art-src/ui', name + '.webp');
const assets = [],
  frames = [];
const ink = '#170f14',
  ivory = '#fff3c9',
  brass = '#e99c35',
  gold = '#ffd45c',
  paper = 'url(#paper)',
  teal = 'url(#teal)',
  wood = 'url(#wood)',
  yellow = 'url(#yellow)';
const path = (d, f, stroke = 'none', sw = 1) => `<path d="${d}" fill="${f}" stroke="${stroke}" stroke-width="${sw}"/>`;
const line = (d, c = ink, w = 1) => path(d, 'none', c, w);
const circle = (x, y, r, f, s = 'none', w = 1) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" stroke="${s}" stroke-width="${w}"/>`;
const rect = (x, y, w, h, f) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}"/>`;
const group = (tr, s) => `<g transform="${tr}">${s}</g>`;
const at = (x, y, s) => group(`translate(${x} ${y})`, s);
const mirror = (w, s) => group(`translate(${w} 0) scale(-1 1)`, s);
const grad = (id, colors, radial = false) => {
  const tag = radial ? 'radialGradient' : 'linearGradient';
  return (
    '<' +
    tag +
    ' id="' +
    id +
    '" ' +
    (radial ? '' : 'x2="0" y2="1"') +
    '>' +
    colors.map(([p, c, o = 1]) => `<stop offset="${p}" stop-color="${c}" stop-opacity="${o}"/>`).join('') +
    '</' +
    tag +
    '>'
  );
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
  grad(
    'halo',
    [
      [0, gold, 0.5],
      [0.63, '#ffb300', 0.95],
      [0.81, '#ffcc16', 0.53],
      [1, '#ffb000', 0],
    ],
    true,
  ) +
  grad(
    'purple',
    [
      [0, '#ac478f'],
      [1, '#411852'],
    ],
    true,
  ) +
  grad('iron', [
    [0, '#544642'],
    [1, '#1c151b'],
  ]);
const metal = 'url(#metal)';
const textures = {};
for (const [i, name] of ['teal', 'paper', 'wood', 'yellow'].entries()) {
  const png = await sharp(src('materials'))
    .extract({ left: (i % 2) * 627 + 5, top: Math.floor(i / 2) * 627 + 5, width: 617, height: 617 })
    .resize(480)
    .png()
    .toBuffer();
  textures[name] = png.toString('base64');
}
async function save(name, image, w, h, insets) {
  // The large parchment surfaces compress better without scattered dither pixels.
  const parchment = name === 'cc_panel' || name === 'cc_class_card' || name === 'cc_form';
  await image
    .png({ palette: true, colours: parchment ? 16 : 192, dither: name.startsWith('cc_') ? 0 : 0.14, compressionLevel: 9, effort: 7 })
    .toFile(join(dir, name + '.png'));
  assets.push(`  ${name}: require('../../../assets/ui/${name}.png'),`);
  if (insets) {
    const [left, top, right, bottom] = typeof insets === 'number' ? Array(4).fill(insets) : insets;
    if (left + right >= w || top + bottom > h) throw Error('Invalid insets ' + name);
    frames.push(`  ${name}: { width: ${w}, height: ${h}, left: ${left}, top: ${top}, right: ${right}, bottom: ${bottom} },`);
  }
}
async function paint(name, w, h, body, insets, scale = 3) {
  const paints = Object.entries(textures)
    .filter(([id]) => body.includes('url(#' + id + ')'))
    .map(
      ([id, data]) =>
        `<pattern id="${id}" patternUnits="userSpaceOnUse" width="${w}" height="${h}"><image width="${w}" height="${h}" preserveAspectRatio="none" xlink:href="data:image/png;base64,${data}"/></pattern>`,
    )
    .join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w * scale}" height="${h * scale}" viewBox="0 0 ${w} ${h}" stroke-linejoin="round" stroke-linecap="round"><defs>${defs + paints}</defs>${body}</svg>`;
  await save(name, sharp(new Resvg(svg).render().asPng()), w, h, insets);
}
const portraits = [
  'hero',
  'hero_leather',
  'hero_royal',
  'king_grubbert',
  'goblin',
  'goblin_archer',
  'goblin_brute',
  'goblin_intern',
  'goblin_guard',
];
for (const [i, name] of portraits.entries()) {
  await save(
    name,
    sharp(src('portraits'))
      .extract({ left: (i % 3) * 418, top: Math.floor(i / 3) * 418, width: 418, height: 418 })
      .resize(192, 192),
  );
}

const classSheet = src('classes');
const { width, height } = await sharp(classSheet).metadata();
if (width !== height * 3) throw Error('Expected three square class portraits');
for (const [i, name] of ['hero_rogue', 'hero_wizard', 'hero_ranger'].entries()) {
  await save(name, sharp(classSheet).extract({ left: i * height, top: 0, width: height, height }).resize(192, 192));
}

function oct(w, h, m, k) {
  return `M${m + k} ${m}H${w - m - k}L${w - m} ${m + k}V${h - m - k}L${w - m - k} ${h - m}H${m + k}L${m} ${h - m - k}V${m + k}Z`;
}
const tack = (x, y, r = 1) =>
  group(
    `translate(${x} ${y}) scale(${r})`,
    circle(0, 0.5, 2.7, ink) + circle(0, 0, 2.1, metal, ink, 0.45) + circle(-0.55, -0.75, 0.65, ivory) + line('M-.7 .8L.9 -.1', ink, 0.55),
  );
const nicks = path('M0 0l6 .1 -4 .7ZM1 2l2 -.3 -1 .7ZM6 1l.8 -.1 -.6 .5Z', ink);
function plate(w, h, f, k = 6) {
  const edge = oct(w, h, 3, k);
  return (
    at(0, 1.1, path(edge, ink, ink, 5.5)) +
    path(edge, wood, ink, 5) +
    line(edge, '#87411c', 3.3) +
    line(edge, metal, 3.2) +
    line(edge, '#ffd077', 1.3) +
    path(oct(w, h, 4.9, k - 0.7), f, ink, 1.35) +
    line(`M3 ${k + 4}l${k + 1} ${-k - 1}H${w - k - 5}M${w - 3} ${h - k - 4}l-${k} ${k + 1}`, ivory, 0.85) +
    line(`M${k + 4} ${h - 3}h${w * 0.27}m${w * 0.34} 0h${w * 0.16}`, '#ffec9f', 0.7) +
    path(`M${w * 0.3} 2l6 .1 -3 .5ZM${w * 0.51} ${h - 3}l9 -.3 -4 .6Z`, '#93431f') +
    at(k + 5, 2.6, nicks) +
    group(`translate(${w - k - 6} ${h - 3}) rotate(180)`, nicks) +
    path(`M6 ${k + 6}L${k + 6} 6H${w * 0.65}L${k + 8} 7Z`, '#ffffff25')
  );
}
function scroll(w, h, cut = 5) {
  const d = `M2 ${cut + 1}L${cut + 1} 2H${w - cut - 2}L${w - 2} ${cut}V${h * 0.4}l-1.6 1.6 1.4 -.3L${w - 2} ${h - cut} ${w - cut} ${h - 2}H${cut + 1}L2 ${h - cut}l1 -3 -1.4 .7Z`;
  return (
    at(0, 1, path(d, ink, ink, 2)) +
    path(d, paper, ink, 1.65) +
    line(`M4 ${cut + 2}L${cut + 2} 4H${w - cut - 4}`, '#fff8cd', 1.25) +
    line(`M${w - 4} ${h - cut - 2}l-${cut - 1} ${cut - 2}H${cut + 3}`, '#b77738', 1) +
    at(w - cut - 10, h - 6, nicks) +
    at(cut + 1, 4.5, nicks)
  );
}
function strip(w, h, top) {
  const rim =
    line(`M0 ${h - 5}H${w}`, ink, 10) +
    rect(0, h - 8, w, 5, wood) +
    line(`M0 ${h - 8}H${w}`, '#e39e55', 0.9) +
    line(`M0 ${h - 11}L13 ${h - 10}H${w - 12}L${w} ${h - 12}`, '#49b5a2', 1.6) +
    tack(8, h - 5, 0.74) +
    tack(w - 8, h - 5, 0.74);
  return rect(0, 0, w, h, teal) + rim + (top ? group(`translate(0 ${h}) scale(1 -1)`, rim) : '');
}
await paint('header_bar', 390, 72, strip(390, 72, false), 20);
await paint('panel_player', 390, 64, strip(390, 64, true), 18);
await paint('panel_boss', 340, 74, plate(340, 74, teal, 7) + [12, 328].flatMap((x) => [11, 63].map((y) => tack(x, y, 0.72))).join(''), 18);
await paint(
  'bar_bottom',
  390,
  64,
  path(oct(390, 64, 1.5, 7), wood, ink, 3) +
    line('M3 11L10 3H380L387 10', '#efaa62', 1.6) +
    line('M2 32H388M9 60H380', ink, 1.6) +
    [9, 381].flatMap((x) => [10, 54].map((y) => tack(x, y, 1.28))).join(''),
  16,
);
await paint('btn_square', 46, 46, plate(46, 45, teal, 8));
await paint('btn_square_down', 46, 46, at(0, 2, plate(46, 43, teal, 8) + path(oct(46, 43, 4, 7), '#15091858')));
for (const [name, fill] of [
  ['btn_toggle_on', teal],
  ['btn_plate', paper],
  ['btn_log', '#39241e'],
  ['btn_menu', paper],
  ['btn_menu_primary', yellow],
]) {
  const w = name.startsWith('btn_menu') ? 220 : 116;
  await paint(name, w, 44, plate(w, 43, fill, 5), 14);
}
await paint('tag_boss', 40, 20, scroll(40, 20, 2), 6);
await paint('banner_cast', 300, 52, scroll(300, 52, 7), 16);
await paint(
  'sheet_parchment',
  280,
  250,
  path(oct(280, 250, 2, 12), wood, ink, 3) +
    line(oct(280, 250, 4, 11), '#e2a861', 1.3) +
    at(9, 9, scroll(262, 232, 9)) +
    [14, 266].flatMap((x) => [14, 236].map((y) => tack(x, y, 1.4))).join(''),
  28,
);

const embossed = (d) => at(0, 1.1, path(d, ink, ink, 2.4)) + path(d, metal, ink, 1.45) + line(d, '#ffec9a', 0.48);
const check = 'M3 11L7 9 10 13 18 3 21 6 10 20Z';
await paint('icon_back', 24, 24, embossed('M1 12L12 2V8H22V16H12V22Z') + line('M4 12L10 6M13 9H20', ivory, 1));
await paint('icon_pause', 24, 24, embossed('M4 3H9V21H4ZM15 3H20V21H15Z') + line('M5 5V18M16 5V18', ivory, 0.8));
for (const on of [false, true])
  await paint(
    on ? 'icon_check' : 'icon_check_off',
    22,
    22,
    path(oct(22, 22, 3, 2), on ? teal : paper, ink, 2.2) + line(oct(22, 22, 4, 1.5), metal, 1) + (on ? embossed(check) : ''),
  );
await paint('icon_speed', 22, 22, embossed('M1 5L5 3 12 11 5 19 1 17 7 11ZM10 5L14 3 21 11 14 19 10 17 16 11Z'));
await paint(
  'icon_book',
  22,
  22,
  path('M1 4L11 6 21 4V19Q16 17 11 20Q6 17 1 19Z', brass, ink, 1.6) +
    path('M2 2Q8 1 11 5Q15 1 20 2V16Q15 15 11 18Q6 15 2 16Z', paper, ink, 1.1) +
    line('M11 5V18M4 6l4 1m-4 2 4 1m6 -3 4 -1m-4 4 3 -1', '#784322', 0.7),
);
function disc(s, f) {
  const r = s / 2;
  return (
    circle(r, r + 0.6, r - 1, ink) +
    circle(r, r, r - 1.6, metal, ink, 1.1) +
    circle(r, r, r - 4, f, ink, 1.1) +
    path(`M3 ${r}Q4 4 ${r} 2L8 5Z`, ivory)
  );
}
const crown =
  path('M2 7L8 11 12 3 16 11 22 7 19 19Q12 17 5 19Z', yellow, ink, 1.55) +
  line('M6 17Q12 15 18 17', '#a85512', 1) +
  path('M12 9L15 13 12 16 9 13Z', '#ef3220', ink, 0.8) +
  [
    [2, 7],
    [12, 3],
    [22, 7],
  ]
    .map(([x, y]) => circle(x, y, 1.35, gold, ink, 0.65))
    .join('') +
  line('M6 14l-1 -3m7 -5 -1 2', ivory, 0.85);
await paint('node_locked', 26, 26, disc(26, 'url(#iron)') + circle(13, 13, 11, '#23192188'));
await paint('node_cleared', 26, 26, disc(26, yellow) + at(1, 1, path(check, ink)));
await paint(
  'node_current',
  30,
  30,
  circle(15, 15, 15, 'url(#halo)') + at(2, 2, disc(26, yellow)) + circle(15, 15, 12.7, 'none', '#fff6a1', 1.25),
);
await paint('node_boss', 30, 30, disc(30, '#462323') + at(3, 3, crown));
await paint(
  'track_link',
  22,
  6,
  rect(0, 0.5, 22, 5, ink) + rect(0, 1.6, 22, 2.7, brass) + rect(0, 1.6, 22, 0.95, ivory) + path('M10 1.5l2 3h-1.4Z', ink),
);
for (const s of [72, 58]) {
  const r = s / 2;
  const ring =
    circle(r, r, r - 3.3, 'none', ink, 6.4) +
    circle(r, r, r - 3.3, 'none', metal, 3.8) +
    circle(r, r, r - 2, 'none', ivory, 0.65) +
    path(`M${r} ${s - 9}l5 4 -5 5 -5 -5Z`, brass, ink, 1) +
    path(`M${r} ${s - 7}l2.5 2 -2.5 2.5 -2.5 -2.5Z`, '#e93419', ink, 0.65) +
    circle(r - 0.6, s - 5.3, 0.55, ivory);
  await paint(s === 72 ? 'portrait_ring' : 'portrait_ring_small', s, s, ring);
}
function rays(x, y, r, n, c) {
  return Array.from({ length: n }, (_, i) =>
    group(
      `rotate(${(i * 360) / n} ${x} ${y})`,
      path(`M${x - 1.6} ${y - 4}L${x + 1} ${y - r * (i % 3 === 0 ? 1 : 0.78)} ${x + 1.6} ${y - 5}Z`, c),
    ),
  ).join('');
}
await paint('medallion_cast', 48, 48, disc(48, 'url(#purple)') + rays(24, 24, 19, 17, '#e263b566'));
await paint('special_royal_tantrum', 34, 34, rays(17, 17, 17, 13, '#fff380') + group('translate(5 6) rotate(-17 12 12)', crown));
// Hand-painted dungeon portraits and cast icons ship directly as PNGs.
for (const name of [
  'giant_rat', 'sewer_rat', 'goblin_miner', 'dynamite_intern', 'royal_guard',
  'darkwood_wolf',
  'wild_boar',
  'the_alpha',
  'razorback',
  'old_tusk',
  'bandit_cutpurse',
  'bandit_crossbowman',
  'bandit_lieutenant',
  'junior_tax_assessor',
  'debt_collector',
  'tax_collector',
  'special_boar_charge',
  'special_pocket_flurry',
  'special_pinning_bolt',
  'special_howl',
  'special_unstoppable_charge',
  'special_mud_wallow',
  'special_preliminary_audit',
  'special_itemised_bill',
  'special_audit',
  'special_debt_collectors',
  'special_writes_off_losses',
  'skeleton_pensioner',
  'skeleton_archer',
  'shambling_zombie',
  'haunting_ghost',
  'necromancers_recruiter',
  'long_service_skeleton',
  'wailing_tenant',
  'ravenous_temp',
  'mort',
  'sir_restin',
  'special_bone_arrow',
  'special_grab',
  'special_chilling_wail',
  'special_curse_of_unrest',
  'special_rehire',
  'special_shovel_to_the_face',
  'special_fresh_recruits',
  'special_ceremonial_joust',
  'special_grave_oath',
]) {
  assets.push(`  ${name}: require('../../../assets/ui/${name}.png'),`);
}

const burst = rays(17, 17, 17, 13, '#fff380');
const decree =
  path('M7 6H24Q27 7 26 11H24L23 24Q22 28 19 28H5Q2 28 4 22H6L7 9Z', ivory, ink, 1.5) +
  path('M6 22H19Q17 28 21 28H6Q2 28 4 22Z M22 11Q21 5 24 6Q28 6 26 11Z', '#d99942', ink, 1) +
  line('M9 10H18M9 12H15', '#97612d', 1) +
  // OBEY in the royal stamp
  line('M9 15H11V19H9ZM13 15V19H15V17H13H15V15ZM19 15H17V19H19M17 17H18M20 15L21 17L22 15M21 17V19', '#aa2417', .85) +
  path('M21 25L21 31L24 29L27 31L26 24Z', '#bc291e', ink) +
  circle(24, 23, 4, '#fa4b28', ink, 1.3) + circle(23, 22, 1.5, '#ffb352') +
  path('M32 9L29 8Q27 5 24 5H15Q12 6 15 8H21Q18 10 21 12Q20 15 27 15L32 14Z', '#c3d949', ink, 1.2) +
  line('M21 9H24M21 12H24', '#6a7324', .85);
await paint('special_royal_decree', 34, 34, burst + group('rotate(-8 17 17)', decree));
const helm =
  path('M1 10Q-1 1 5 1Q11 2 10 10Z', '#9c9bb2', ink, 1.4) +
  path('M0 6H11V8H0Z', gold, ink) +
  path('M4 1Q0 -4 -1 1Q0 -6 6 -2L6 1Z', '#ba3790', ink) +
  line('M3 9H7', ink, 1.4);
const bell =
  path('M15 16L14 7Q17 3 20 7L19 16Z', '#994124', ink, 1.6) +
  circle(17, 27, 3.2, gold, ink, 1.6) +
  path('M6 26Q10 22 10 18Q10 12 17 12Q24 12 24 18Q24 23 28 26Z', 'url(#metal)', ink, 1.8) +
  line('M7 24H26', '#99511a', 1) + line('M13 21Q13 16 16 15', ivory, 1.6);
await paint('special_call_the_guards', 34, 34, burst + at(3, 7, helm) + at(21, 6, helm) +
  group('rotate(16 17 17)', bell) + line('M3 19Q2 23 5 26M30 17Q32 21 31 24', ivory, 1.5));

// Torn ends and cracks stay inside the fixed caps.
const tornEnd =
  path('M36 5L3 1L11 12L2 17L14 21L3 35L35 32Z', '#9b2019', ink, 1.4) +
  line('M33 7L8 4L15 13L7 17L18 21L9 32L32 30', gold, 1.2);
const crack = path('M24 2L22 10L27 9L21 26L23 14L18 15Z', '#370f12');
await paint('banner_phase', 180, 40,
  at(0, 2, tornEnd) + mirror(180, at(0, 2, tornEnd)) +
  path('M16 3H164L169 20L164 37H16L11 20Z', 'url(#metal)', ink, 1.6) +
  path('M18 6H162L166 20L162 34H18L14 20Z', '#70151f', ink, 1) +
  path('M19 7H161L164 18H16Z', '#9d2027') + crack +
  circle(158, 20, 2.8, gold, ink) + circle(157, 19, .9, ivory), [32, 9, 32, 9], 4);

await paint(
  'special_overconfident_wallop',
  34,
  34,
  line('M2 16Q6 4 19 3M5 18Q9 9 16 8M18 26L30 19', ivory, 1.4) +
    path('M4 27L14 16 19 6 25 4 31 10 29 16 19 20 8 31Z', wood, ink, 2) +
    line('M8 26L21 11 25 7M21 18l6 -4', '#ffc574', 1.4) +
    circle(22, 12, 1, ink),
);
await paint(
  'bar_frame',
  100,
  20,
  path(oct(100, 20, 1, 4), '#20191a', ink, 2) + line(oct(100, 20, 1.6, 4), '#f2b854', 1.7) + line('M6 1.2H94', ivory, 0.55),
  10,
);
for (const [name, base, hi, shade] of [
  ['red', '#c9302a', '#ff6350', '#97102a'],
  ['green', '#6cc035', '#b7ed43', '#458f14'],
  ['orange', '#f07a1a', '#ffbf24', '#cb4a0f'],
]) {
  await paint(
    'bar_fill_' + name,
    48,
    14,
    rect(0, 0, 48, 14, base) +
      path('M0 0H48V3L30 2 17 3 8 2 0 3Z', hi) +
      path('M0 12L12 10 33 12 40 11 48 12V14H0Z', shade) +
      rect(0, 0, 48, 1, '#fff6a866') +
      path('M6 4l9 -1 -6 2ZM39 9l4 -3 -2 3Z', '#ffffff17'),
  );
}
for (const victory of [true, false]) {
  const f = victory ? teal : '#571c2a',
    fold = victory ? '#b82e1c' : '#563d71';
  const tail =
    path('M2 23L24 17V92L2 100 10 62Z', fold, ink, 2) + line('M5 26L19 22M6 95L21 88', brass, 1.2) + path('M17 81L24 91 17 94Z', ink);
  await paint(
    victory ? 'banner_victory' : 'banner_defeat',
    300,
    150,
    tail + mirror(300, tail) + at(13, 1, plate(274, 147, f, 9)) + [26, 274].flatMap((x) => [15, 134].map((y) => tack(x, y))).join(''),
    [30, 22, 30, 22],
  );
}
await paint(
  'bubble',
  144,
  68,
  path('M22 8Q3 14 2 27Q0 41 5 47Q10 55 22 60C45 69 98 68 122 60Q143 53 142 34Q143 15 122 8C97 -.5 47 -.5 22 8Z', '#fff0d3', ink, 2.7) +
    line('M7 21Q11 15 20 12', '#fffbea', 1.2),
  22,
);
await paint('bubble_tail_down', 25, 21, path('M1 0L9 20 24 0', '#fff0d3', ink, 2.5));
await paint('bubble_tail_right', 33, 24, path('M1 0L31 23 22 0', '#fff0d3', ink, 2.5));
// Transparent window above a fixed-depth parchment label.
await paint(
  'card_frame',
  116,
  104,
  line(oct(116, 104, 3, 7), ink, 6) +
    line(oct(116, 104, 3, 7), wood, 4) +
    line(oct(116, 104, 3, 7), metal, 3.2) +
    line(oct(116, 104, 3, 7), '#f8bc54', 1.2) +
    line('M3 11L11 3H105L112 10', ivory, 0.86) +
    at(1, 74, scroll(114, 29, 5)) +
    at(12, 2, nicks) +
    tack(8, 8, 0.78) +
    tack(108, 8, 0.78),
  [14, 14, 14, 31],
);
await paint(
  'card_glow',
  116,
  104,
  rays(58, 42, 42, 32, '#fff59b88') + line(oct(116, 104, 3, 7), '#ffbf15', 5) + line(oct(116, 104, 3, 7), '#fff395', 1.6),
);
await paintCreation({ paint, path, line, circle, group, at, oct, tack, nicks, metal, paper, teal, wood, yellow });
await paintEntry({ paint, path, line, circle, group, at, oct, embossed, metal, paper, teal });

// Keep the crests RGBA and independent of the selected/unselected portrait rims.
for (const heroClass of ['warrior', 'rogue', 'ranger', 'wizard']) {
  const name = 'class_' + heroClass;
  const svg = readFileSync(join(root, 'art-src/ui/crests', name + '.svg'));
  const image = new Resvg(svg, { fitTo: { mode: 'zoom', value: 3 } }).render();
  if (image.width !== 192 || image.height !== 192) throw Error('Invalid crest size ' + name);
  writeFileSync(join(dir, name + '.png'), image.asPng());
  assets.push(`  ${name}: require('../../../assets/ui/${name}.png'),`);
}

// Keep the full transparent canvas on every clerk layer so all states share one origin.
const guildDir = join(root, 'assets/art/guild');
mkdirSync(guildDir, { recursive: true });
const font = createRequire(import.meta.url).resolve('@expo-google-fonts/bree-serif/400Regular/BreeSerif_400Regular.ttf');
await paint('cc_form', 260, 160, registrationArt(paper));
function exportRgba(name, width, height, body) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width * 3}" height="${height * 3}" viewBox="0 0 ${width} ${height}" stroke-linejoin="round" stroke-linecap="round">${body}</svg>`;
  const image = new Resvg(svg, { font: { loadSystemFonts: false, fontFiles: [font] } }).render();
  writeFileSync(join(dir, name + '.png'), image.asPng());
  assets.push(`  ${name}: require('../../../assets/ui/${name}.png'),`);
}
for (const [key, art] of Object.entries(ratings)) {
  exportRgba('icon_' + key, 18, 18, `<g stroke="#201516" stroke-width="1.55">${art}</g>`);
}
exportRgba('cc_stamp_approved', 160, 70, stampArt());
for (const file of readdirSync(join(root, 'art-src/guild')).filter((f) => f.endsWith('.svg')).sort()) {
  const name = file.slice(0, -4);
  const svg = readFileSync(join(root, 'art-src/guild', file));
  const image = new Resvg(svg, { fitTo: { mode: 'zoom', value: 3 }, font: { loadSystemFonts: false, fontFiles: [font] } }).render();
  if (name.startsWith('clerk_') && (image.width !== 780 || image.height !== 900)) throw Error('Misaligned guild layer ' + name);
  if (name === 'platform' && (image.width !== 900 || image.height !== 260)) throw Error('Invalid platform size');
  await sharp(image.asPng()).png({ palette: true, colours: 192, dither: 0 }).toFile(join(guildDir, name + '.png'));
  assets.push(`  ${name}: require('../../../assets/art/guild/${name}.png'),`);
}

writeFileSync(
  join(root, 'src/combat/art/ui.ts'),
  `// Generated by scripts/export-ui.mjs. Dimensions and slice insets are in points.
export const ui = {
${assets.join('\n')}
} as const;

export const frames = {
${frames.join('\n')}
} as const;
`,
);
const bytes = readdirSync(dir)
  .filter((f) => f.endsWith('.png'))
  .reduce((n, f) => n + statSync(join(dir, f)).size, 0);
console.log(assets.length + ' UI assets, ' + (bytes / 1048576).toFixed(2) + ' MiB');
// Includes the Crypt portraits, cast icons and resurrection sprite sheets.
if (bytes >= 4 * 1048576) throw Error('UI PNG budget exceeded');
