// Entry controls use the same enamel, parchment, and embossed brass as the combat HUD.
export async function paintEntry({ paint, path, line, circle, group, at, oct, embossed, metal, paper, teal }) {
  const ink = '#201516',
    light = '#fff4bc';
  const scaled = (n, s) => group('scale(' + n + ')', s);
  for (const on of [false, true]) {
    // Draw at half output resolution. The outer 12 units are the fixed 24 px caps.
    const outer = oct(280, 60, 1.9, 6),
      inner = oct(280, 60, 4.7, 4.3);
    const art =
      path(outer, on ? metal : '#864a28', ink, 2.4) +
      line(outer, on ? '#ffc140' : '#d18b42', 0.6) +
      path(inner, on ? teal : paper, ink, 1.35) +
      path(inner, on ? '#15564ecc' : '#f6e5bb88') +
      line('M6 48V10L10 6H268', on ? '#76c9ae' : light, 1.25) +
      line('M274 11V50L270 54H11', on ? '#0c302c' : '#bc8952', 1.45) +
      line('M3 10L10 3H269', on ? light : '#e6ab60', 0.85) +
      line('M277 50L270 57H10', on ? '#cf7021' : '#4c281c', 1);
    await paint(on ? 'card_hero_on' : 'card_hero', 560 / 3, 40, scaled(2 / 3, art), 8);
  }
  const ring = (r, col, sw) => circle(40, 40, r, 'none', col, sw);
  const rivet = circle(0, 0, 2.25, '#d7892a', ink, 1.15) + circle(-0.55, -0.7, 0.86, light);
  const rim =
    ring(35, ink, 9.3) +
    ring(35, metal, 6.6) +
    ring(33, '#713815', 0.8) +
    ring(37.4, '#ffcb51', 0.8) +
    line('M6 36A35 35 0 0 1 36 6M45 6Q59 8 68 20M67 63Q60 71 50 73', light, 1.5) +
    [
      [5, 40],
      [40, 5],
      [75, 40],
      [40, 75],
    ]
      .map(([x, y]) => at(x, y, rivet))
      .join('') +
    path('M17 8L18 14 23 15 18 16 17 22 16 16 11 15 16 14Z', light);
  await paint('portrait_frame', 160 / 3, 160 / 3, scaled(2 / 3, at(1, 1, scaled(0.975, rim))));
  const disc = circle(16, 16, 14.75, metal, ink, 1.6) + circle(16, 16, 12.7, teal, ink, 1.1) + line('M5 14Q6 6 14 5', '#77bda6', 1.1);
  await paint('icon_plus', 32, 32, disc + at(4, 3.7, embossed('M9 3H15V9H21V15H15V21H9V15H3V9H9Z')));
  await paint(
    'icon_account',
    32,
    32,
    at(
      1.6,
      1.1,
      scaled(
        1.2,
        embossed('M12 1C19 1 19 12 12 12S5 1 12 1ZM2 21Q2 14 9 13L12 16 15 13Q22 14 22 21Z') + line('M9 6Q9 3 12 3M5 18L8 16', light, 1.1),
      ),
    ),
  );
  const teeth = Array.from({ length: 8 }, (_, i) =>
    [-22.5, -15, -11, 11, 15]
      .map((deg, j) => {
        const a = ((deg + i * 45) * Math.PI) / 180,
          r = [8.1, 8.5, 11, 11, 8.5][j];
        return 12 + Math.cos(a) * r + ' ' + (12 + Math.sin(a) * r);
      })
      .join(' '),
  ).join(' ');
  // The centre hole stays transparent, including the offset shadow.
  const gear = 'M' + teeth + 'Z M12 8.3A3.7 3.7 0 1 0 12 15.7A3.7 3.7 0 1 0 12 8.3Z';
  await paint(
    'icon_settings',
    32,
    32,
    at(1.6, 1, scaled(1.2, '<g fill-rule="evenodd">' + embossed(gear) + '</g>' + line('M5.7 10Q7 6 10 5.5M14 17Q18 15 18 12', light, 1))),
  );
}
