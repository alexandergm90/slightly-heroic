// Logical points. The form leaves y=30..74 clear for the live name and title.
export function registrationArt(paper) {
  const edge =
    'M4 5L42 3 48 6 51 3 152 4 197 2 254 5 256 38 253 43 257 44 255 138 238 156 168 155 163 152 161 156 59 154 12 157 3 147 5 100 2 95 5 93 3 29Z';
  return `<path d="${edge}" fill="${paper}" stroke="#34201b" stroke-width="3"/>
  <path d="${edge}" fill="#ffebba" opacity=".58"/>
  <path fill="#935026" opacity=".19" d="M5 6L53 28 22 17 6 73ZM252 7L222 27 184 29 217 24ZM5 100L58 144 134 76 63 144 161 153 13 154ZM254 46L230 89 253 135 214 115 224 87ZM124 4L131 26 128 4Z"/>
  <path fill="#fff9d6" opacity=".58" d="M6 8L22 18 10 54ZM59 144L126 83 77 136ZM227 90L251 54 234 88 250 128ZM134 5L132 24 129 6ZM13 151L52 145 30 151Z"/>
  <path fill="none" stroke="#996036" opacity=".65" stroke-width=".8" d="M12 12L37 10M12 15L11 141 17 147 230 146M247 132L248 14 216 12M46 28H232M47 30H231M23 79H235M23 95H235M23 111H235M23 127H235"/>
  <g transform="translate(30 20) rotate(-13)" opacity=".37" stroke="#874324" fill="none">
    <circle r="13" stroke-width="1.6"/><circle r="10.6" stroke-dasharray="2 1"/>
    <path d="M-6 -7L6 7M-7 6L6 -7M-8 3L-4 7M3 7L7 3" stroke-width="2.3"/>
    <path d="M-5 -3H5V3L0 7 -5 3Z" fill="#874324"/><path d="M0 -2L1 0 3 0 1 1 2 4 0 2 -2 4 -1 1 -3 0 -1 0Z" fill="#fff0bd" stroke="none"/>
  </g>
  <g fill="none" stroke="#8c421d" opacity=".29">
    <path d="M27 109C37 83 83 92 81 121C80 156 26 155 24 123L25 115" stroke-width="2.6"/>
    <path d="M28 117C32 91 69 91 77 113M79 125Q76 142 59 144M46 148Q30 146 25 133" stroke-width="1.1"/>
    <path d="M37 99Q46 93 59 96M78 131Q74 142 62 145" stroke-width="3"/>
    <circle cx="87" cy="135" r="1.5"/><circle cx="91" cy="132" r=".5"/><circle cx="21" cy="106" r="1"/>
  </g>
  <path fill="#cca266" stroke="#503220" stroke-width="1.6" d="M238 156L237 139 255 138Z"/>
  <path fill="#fff4cc" d="M239 141L251 140 240 144Z"/>
  <path fill="#66391f" d="M4 32l10 -6 -9 9ZM252 61l-7 8 9 -5ZM37 154l7 -6 -3 6ZM197 4l-3 7 6 -7Z"/>
  <path stroke="#88542c" fill="none" d="M16 143l5 -5m-2 6 5 -5m-1 5 4 -4M238 17l5 -5m-2 6 4 -4"/>`;
}

// Repeatable flecks, dry streaks and a faint offset ink transfer. Keep the small line legible.
export function stampArt() {
  let seed = 381;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  let wear = '',
    spots = '';
  for (let i = 0; i < 1950; i++) {
    const x = 4 + rand() * 152,
      y = 5 + rand() * 60,
      r = (0.09 + rand() ** 3 * 0.62) * (y > 45 ? 0.58 : 1);
    wear += '<ellipse cx="' + x + '" cy="' + y + '" rx="' + r + '" ry="' + r * 0.72 + '"/>';
    if (i < 110) spots += '<circle cx="' + x + '" cy="' + (i % 2 ? 5 + rand() * 4 : 61 + rand() * 4) + '" r="' + rand() * 0.45 + '"/>';
  }
  for (let i = 0; i < 80; i++) {
    const x = rand() * 154,
      y = 8 + rand() * 35;
    wear += '<path d="M' + x + ' ' + y + 'l' + (1 + rand() * 6) + ' -1 -2 0Z"/>';
  }
  return `<defs>
    <mask id="dry" mask-type="luminance"><rect width="160" height="70" fill="white"/><g fill="black">${wear}</g></mask>
    <g id="print" font-family="Bree Serif" text-anchor="middle">
      <rect x="4" y="6" width="152" height="58" rx="4" fill="none" stroke="#ad201c" stroke-width="3.3"/>
      <path d="M9 10H150M10 44H150M9 60H151" fill="none" stroke="#ad201c" stroke-width="1.2"/>
      <text x="80" y="39" font-size="29" stroke="#ad201c" stroke-width=".85">APPROVED</text>
      <text x="80" y="56" font-size="10.4">Against our better judgment</text>
    </g>
  </defs><g fill="#ad201c"><use xlink:href="#print" transform="translate(.8 .55)" opacity=".19"/>
  <use xlink:href="#print" mask="url(#dry)" opacity=".94"/><g opacity=".55">${spots}</g></g>`;
}

export const ratings = {
  damage: `<path fill="#a8c9d4" d="M4 12L12 3 17 1 16 6 14 8 12 7 12.5 9 7 14Z"/>
    <path stroke="none" fill="#fff9de" d="M6 11L13 3.5 15 3Z"/>
    <path fill="#a44821" d="M1 15L5 11 7 13 3 17Z"/><path fill="#ffc339" d="M2 9L4 8 10 14 9 16Z"/>
    <path stroke-width="1.1" fill="#ffb31c" d="M4 1L5 3 8 2 6 5 7 7 4 6 1 7 2 4 1 2 4 3Z"/>`,
  durability: `<path fill="#f2ae30" d="M1 9C1 2 8 -1 14 3L13 5 16 5C20 12 12 20 5 16Q1 14 1 9Z"/>
    <path fill="#31776f" stroke-width="1.2" d="M4 9Q4 3 10 4L12 7 14 7Q16 14 9 14Q4 14 4 9Z"/>
    <path fill="#ffca47" d="M6 10L8 6 12 8 11 12 8 12Z" stroke-width="1.25"/>
    <path fill="#fff3b7" stroke="none" d="M2 8Q3 2 9 2L5 4ZM8 9L9 7 10 9Z"/>
    <path fill="#201516" stroke="none" d="M10 16L13 12 12 16Z"/>`,
  control: `<path fill="none" stroke-width="2" d="M2 9C-2 14 17 13 16 7Q15 5 10 7M5 15Q10 17 14 13"/>
    <path fill="#ffbe29" stroke-width="1.25" d="M5 1L6.5 3.5 10 4 7.5 6 8 9 5 7.6 2 9 2.6 6 1 4 4 3.5ZM14 8L15 10 17.4 10.5 16 12.4 16.2 15 14 13.7 11.6 15 12 12.4 10 11 13 10Z"/>
    <path fill="#9952ac" stroke-width="1" d="M14 1L15 2.7 17 3.4 15 4 14 6 13 4 11 3.4 13 2.7Z"/>`,
};
