export async function paintCreation({
  paint,
  path: p,
  line: l,
  circle: c,
  group: g,
  at,
  oct,
  tack,
  nicks,
  metal,
  paper,
  teal,
  wood,
  yellow,
}) {
  const ink = '#201516',
    cream = '#fff0c1',
    gold = '#ffc345',
    light = '#fff9c9',
    rust = '#a6541b',
    dark = '#123b38';
  const shape = (d, f, w = 1.5) => p(d, f, ink, w);
  const scale = (x, y, k, s) => g(`translate(${x} ${y}) scale(${k})`, s);
  const tick = shape('M1 8L4 5 7 9 13 1 15 4 7 15Z', gold, 1.6) + l('M3 8l1 -1 3 4 6 -8', light, 0.85);
  const corner = (x, y, s) => at(x, y, scale(0, 0, s, nicks));
  const chips = (w, h) => corner(8, 3, 0.68) + g(`translate(${w - 8} ${h - 4}) rotate(180) scale(.67)`, nicks);
  const bolts = (w, h, x, y, k) => [x, w - x].map((a) => [y, h - y].map((b) => tack(a, b, k)).join('')).join('');
  // Bevels run straight through the stretch zones. Keep the end hardware inside the fixed corners.
  function button(w, h, { goldFace = false, rim = false, down = false, large = false } = {}) {
    const H = h - (down ? 0 : 2),
      cut = large ? 8 : 5,
      d = oct(w, H, 2, cut),
      inner = oct(w, H, 4.7, cut - 1);
    const top = goldFace ? light : '#73b9a2',
      bottom = goldFace ? rust : '#0b302e';
    return (
      at(0, h - H, p(d, '#492419', ink, 3.3)) +
      at(
        0,
        down ? 1 : 0,
        p(d, rim ? metal : dark, ink, 2.7) +
          l(d, rim ? gold : '#396157', 0.8) +
          p(inner, goldFace ? yellow : teal, ink, 1.45) +
          p(inner, goldFace ? (down ? '#b05a1d66' : '#ffce4233') : '#17524d48') +
          l(`M6 ${cut + 6}L${cut + 5} 6H${w - cut - 6}`, top, 1.25) +
          l(`M${w - 6} ${cut + 6}V${H - cut - 6}L${w - cut - 6} ${H - 6}H${cut + 6}`, bottom, 2.15) +
          p(`M7 ${cut + 6}L${cut + 6} 7H${w * 0.62}L${cut + 10} 9Z`, '#fff6bd36') +
          l(`M4 ${cut + 4}l${cut} -${cut}h${w * 0.21}`, rim ? light : '#569283', 0.85) +
          chips(w, H) +
          (large ? bolts(w, H, 11, 10, 1.12) : ''),
      )
    );
  }
  function parchment(w, h, wide = false) {
    const d = oct(w, h, 1.8, wide ? 8 : 4),
      e = oct(w, h, 4.5, wide ? 6 : 3);
    return (
      p(d, wood, ink, 2.6) +
      l(d, '#cf8746', 0.85) +
      p(e, paper, ink, 1.35) +
      p(e, '#f3e4c287') +
      l(`M6 13L12 6H${w - 13}`, light, 1.1) +
      l(`M${w - 6} 12V${h - 12}L${w - 12} ${h - 6}H12`, '#bd8c55', 1.25) +
      corner(8, 9, 0.58) +
      corner(w - 15, h - 9, 0.56) +
      (wide ? bolts(w, h, 4.6, 4.6, 0.59) : '')
    );
  }
  function tab(on) {
    const edge = 'M1.5 42V10L9 2H110L118.5 9V42',
      inside = 'M5 42V11L11 5.5H108L115 11V42';
    return (
      p(edge, on ? metal : dark, ink, 2.7) +
      p(inside, on ? paper : teal, ink, 1.25) +
      p(inside, on ? '#f3e4c287' : '#17524d48') +
      l('M6.5 33V12L12 7H106', on ? light : '#73b9a2', 1.2) +
      l('M114 12V39', on ? '#c49145' : '#0a2b27', 1.2) +
      (on ? l('M3 13L11 3H107', light, 0.9) : l('M2 41H118', ink, 2)) +
      corner(105, 4, 0.5)
    );
  }
  function portrait(on) {
    const d = oct(78, 78, 5, 6);
    return (
      (on ? l(d, '#ffb20a55', 10) : '') +
      l(d, ink, 8) +
      l(d, on ? metal : wood, 5.3) +
      l(d, on ? gold : '#82603d', 2.5) +
      l(oct(78, 78, 8.5, 4), on ? '#ffcd49' : dark, 2) +
      l('M4 23V11L11 4H63', on ? light : '#d99c57', 1.2) +
      l('M74 58V67L67 74H17', on ? '#fa991d' : '#4c2b21', 1.4) +
      bolts(78, 78, 8, 8, 0.78) +
      (on ? [at(8, 8, spark), at(70, 70, spark)].join('') : '')
    );
  }
  const spark = p('M0 -6L1 -1 5 0 1 1 0 6 -1 1 -5 0 -1 -1Z', light);
  const end =
    shape('M3 12L11 3H20L16 12 20 24 16 37 20 46H10L3 38 6 26Z', metal, 1.6) +
    tack(12, 12, 1.2) +
    tack(12, 37, 1.2) +
    l('M7 15l4 -8h5', light, 1);
  const title =
    p('M3 9L12 2H289L297 9 295 22 298 37 289 48H10L2 39 5 27Z', wood, ink, 3.2) +
    p('M17 7H284V43H17Z', '#32171472') +
    l('M18 5H281M19 44H281', '#ebb055', 1.55) +
    l('M22 8H278M25 42H278', ink, 1.4) +
    p('M21 13l61 -3 -48 4 7 1ZM209 40l68 -6 -21 4Z', '#d686476e') +
    end +
    g('translate(300 0) scale(-1 1)', end);
  const panel =
    parchment(360, 240, true) +
    `<g opacity=".11" transform="translate(-18 -30)">${l('M303 193a23 23 0 1 1 -4 8', '#86451b', 2.3) + l('M307 190a21 21 0 0 1 32 23', '#86451b', 1) + c(299, 222, 2, '#86451b') + c(293, 218, 0.8, '#86451b')}</g>`;
  const tray =
    p(oct(360, 52, 2, 6), wood, ink, 2.6) +
    p(oct(360, 52, 5, 5), '#46302a', ink, 2) +
    l('M7 40L12 46H348L353 41', '#c59054', 1.6) +
    l('M9 10L13 7H346', '#211317', 2);
  const frames = [
    ['title', 300, 50, 24, title],
    ['icon_btn', 44, 44, 12, button(44, 44)],
    ['icon_btn_on', 44, 44, 12, button(44, 44, { rim: true })],
    ['tab', 120, 42, 14, tab(false)],
    ['tab_on', 120, 42, 14, tab(true)],
    ['panel', 360, 240, 26, panel],
    ['portrait', 78, 78, 12, portrait(false)],
    ['portrait_on', 78, 78, 12, portrait(true)],
    ['label', 82, 38, 12, parchment(82, 38)],
    ['toggle', 150, 40, 14, button(150, 40)],
    ['toggle_on', 150, 40, 14, button(150, 40, { goldFace: true, rim: true }) + scale(136.4, 3.4, 0.65, tick)],
    ['subtab', 86, 32, 10, button(86, 32)],
    ['subtab_on', 86, 32, 10, button(86, 32, { goldFace: true, rim: true })],
    ['class_card', 360, 120, 20, parchment(360, 120, true)],
    ['swatch_tray', 360, 52, 16, tray],
    ['nameplate', 300, 46, 18, parchment(300, 46)],
    ['try_attack', 160, 40, 14, button(160, 40, { rim: true })],
    ['begin', 360, 54, 22, button(360, 54, { goldFace: true, rim: true, large: true })],
    ['begin_down', 360, 54, 22, button(360, 53, { goldFace: true, rim: true, large: true, down: true })],
  ];

  for (const [name, w, h, inset, art] of frames) await paint('cc_' + name, w, h, art, inset);
  for (const on of [false, true])
    await paint(
      'cc_swatch_ring' + (on ? '_on' : ''),
      34,
      34,
      c(17, 17, 14.4, 'none', ink, 4.7) +
        c(17, 17, 14.4, 'none', on ? gold : '#976747', 2.55) +
        l('M4 13Q7 3 17 3', on ? light : '#e6ab60', 1.15) +
        (on ? at(27, 7, spark) : ''),
    );
  const helm =
    shape('M3 13Q2 3 13 2Q23 3 23 14L21 21 14 25 4 20Z', '#98b4bf', 2) +
    p('M13 3Q6 5 6 12L11 10Z', light) +
    shape('M2 12L14 10 24 12 23 16 15 15 14 22 11 15 3 16Z', gold) +
    l('M5 14L11 13M16 13L22 14M7 17v2M10 17v3M17 17v3M20 17v2', ink, 1.55);
  const pip = (x, y) => c(x, y, 1.45, ink);
  const bust = (d) => shape(d, cream, 1.45);
  const arrows = shape('M1 4H5Q8 4 12 12L15 15H16V12L21 17 16 21V19H14Q11 19 7 11L5 8H1Z', gold);
  const icons = [
    ['helmet', 26, helm],
    ['helmet_off', 26, helm + l('M3 3L23 23', ink, 5.6) + l('M3 3L23 23', '#ee4931', 3.3)],
    [
      'zoom',
      26,
      c(10.3, 10.3, 8.7, gold, ink, 2) +
        c(10.3, 10.3, 6, '#89c2c0', ink, 1.3) +
        l('M6.5 10Q7 7 10 6', light, 1.9) +
        shape('M15 18L18 15 25 21 22 25Z', '#cf7130', 2) +
        l('M19 18l3 3', gold, 1),
    ],
    [
      'dice',
      26,
      shape('M2 7L13 1 24 6 23 19 13 25 3 20Z', cream, 2) +
        shape('M13 12L24 6 23 19 13 25Z', '#df9234') +
        l('M2 7L13 12', ink, 1.6) +
        pip(13, 6.6) +
        pip(6, 12) +
        pip(8, 15.4) +
        pip(10, 19) +
        pip(17, 18.5) +
        pip(20, 12),
    ],
    ['undo', 26, shape('M1 11L12 1V7C23 6 30 18 18 25Q24 13 12 14V20Z', gold, 2) + l('M5 11L10 6M13 9Q18 9 20 12', light, 1.2)],
    ['shuffle', 22, g('translate(0 22) scale(1 -1)', arrows) + arrows],
    ['male', 18, bust('M1 17V14L6 12V10Q3 8 4 4L3 2 9 1Q15 1 14 7L12 10V12L17 14V17Z') + p('M4 6L5 2H13L14 7 10 4Z', ink)],
    [
      'female',
      18,
      bust('M2 12Q4 10 4 6C4 -1 14 -1 14 6Q14 10 16 12L12 13 16 15V17H2V15L6 13Z') +
        p('M4 12L5 5Q8 -1 13 5L14 12H11L12 7 9 4 6 7 7 12Z', ink),
    ],
    ['slim', 18, bust('M5 17L6 13 4 9 7 7Q3 1 9 1T11 7L14 9 12 13 13 17Z')],
    ['broad', 18, bust('M3 17L1 10 6 7Q3 1 9 1T12 7L17 10 15 17Z')],
    ['face', 18, c(9, 9, 7.8, gold, ink, 1.7) + l('M6 6v2M12 5v2M5 11Q10 16 14 9', ink, 1.65)],
    ['hair', 18, shape('M1 13Q1 3 10 3L8 1Q19 2 16 13L13 10Q13 16 5 17L9 10 3 13 5 8Z', '#dd702c') + l('M5 7Q9 3 12 6', gold, 1.5)],
    [
      'beard',
      18,
      shape('M2 2L5 6 9 4 13 6 16 2V11L13 15 12 12 9 17 4 14 1 9Z', '#dc8436') + l('M7 8h4', ink, 2) + l('M5 10l2 3', gold, 1.1),
    ],
    ['extras', 18, shape('M7 1L9 7 14 9 9 11 7 17 5 11 1 9 5 7Z', gold) + scale(14, 4, 0.65, spark) + scale(14, 14, 0.47, spark)],
    ['play', 16, shape('M3 1L15 8 3 15Z', gold, 1.8) + l('M5 8V5L9 7', light, 1)],
    ['tick', 16, tick],
  ];
  for (const [name, size, art] of icons) await paint('icon_' + name, size, size, art);
}
