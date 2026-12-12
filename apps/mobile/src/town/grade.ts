/**
 * Colour grading for the town, as 4×5 colour matrices (Skia's layout: rows r, g, b, a; the fifth
 * column is an offset in 0–1). Warm sun, cooler shadows, less candy-coloured greens.
 */
type M = number[];

const LR = 0.2126;
const LG = 0.7152;
const LB = 0.0722;

/** a then b (apply a first). */
function then(a: M, b: M): M {
  const out: M = [];
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 5; c++) {
      let v = c === 4 ? b[r * 5 + 4]! : 0;
      for (let k = 0; k < 4; k++) v += b[r * 5 + k]! * a[k * 5 + c]!;
      out.push(v);
    }
  }
  return out;
}

function saturate(s: number): M {
  const i = 1 - s;
  return [LR * i + s, LG * i, LB * i, 0, 0, LR * i, LG * i + s, LB * i, 0, 0, LR * i, LG * i, LB * i + s, 0, 0, 0, 0, 0, 1, 0];
}

function tint(r: number, g: number, b: number): M {
  return [r, 0, 0, 0, 0, 0, g, 0, 0, 0, 0, 0, b, 0, 0, 0, 0, 0, 1, 0];
}

function contrast(c: number): M {
  const o = (1 - c) / 2;
  return [c, 0, 0, 0, o, 0, c, 0, 0, o, 0, 0, c, 0, o, 0, 0, 0, 1, 0];
}

/** Lime grass to olive: pull green towards red and drop a little blue. */
const OLIVE: M = [1, 0.06, 0, 0, 0, 0.04, 0.9, 0, 0, 0, 0, 0.02, 0.86, 0, 0, 0, 0, 0, 1, 0];

/** Ground: muted, earthier and a touch darker, so buildings and characters stand out. */
export const GROUND_GRADE = then(then(then(saturate(0.62), OLIVE), tint(0.94, 0.92, 0.9)), contrast(1.06));

/** Everything drawn on top (buildings, props, people): a gentler pass in the same direction. */
export const SCENE_GRADE = then(then(saturate(0.86), tint(1.02, 0.98, 0.9)), contrast(1.08));

/** Shadows are a cool blue-violet, not black, so the daylight stays cheerful. */
export const SHADOW_FILL: M = [0, 0, 0, 0, 0.16, 0, 0, 0, 0, 0.21, 0, 0, 0, 0, 0.51, 0, 0, 0, 1, 0];
