import { useEffect, useState, type ReactNode } from 'react';
import { Image, StyleSheet, useWindowDimensions, View, type ImageSourcePropType } from 'react-native';

/** The intro and tavern art are painted for a 1290 × 2796 portrait phone. */
export const DESIGN_W = 1290;
export const DESIGN_H = 2796;

export interface Scene {
  /** Column size in points. */
  w: number;
  h: number;
  /** Design pixels → points. */
  s: number;
  ox: number;
  oy: number;
  /** Absolute style for a sprite placed by its left edge and bottom edge in design pixels. */
  at: (x: number, bottom: number, w: number, h: number) => { position: 'absolute'; left: number; top: number; width: number; height: number };
  /** A design y (pixels) in points. */
  y: (designY: number) => number;
}

/** "cover" mapping of the design canvas into a w × h column. */
export function scene(w: number, h: number): Scene {
  const s = Math.max(w / DESIGN_W, h / DESIGN_H);
  const ox = (w - DESIGN_W * s) / 2;
  const oy = (h - DESIGN_H * s) / 2;
  return {
    w,
    h,
    s,
    ox,
    oy,
    at: (x, bottom, sw, sh) => ({ position: 'absolute', left: ox + x * s, top: oy + (bottom - sh) * s, width: sw * s, height: sh * s }),
    y: (dy) => oy + dy * s,
  };
}

/**
 * Phone-shaped column: on a phone it is the whole screen; on a wide window it is centred, with a
 * blurred copy of the background filling the sides, so the painted scene is never cropped badly.
 */
export function PhoneFrame({ background, children }: { background: ImageSourcePropType; children: (sc: Scene) => ReactNode }) {
  const { width: W, height: H } = useWindowDimensions();
  const colW = Math.min(W, Math.round(H * 0.52));
  const sc = scene(colW, H);
  return (
    <View style={styles.root}>
      {/* Explicit 100% size: on web an Image without width/height falls back to its source size. */}
      {colW < W && <Image source={background} style={[StyleSheet.absoluteFill, { width: '100%', height: '100%' }]} resizeMode="cover" blurRadius={18} />}
      <View style={[styles.column, { width: colW }]}>
        <Image source={background} style={{ position: 'absolute', left: sc.ox, top: sc.oy, width: DESIGN_W * sc.s, height: DESIGN_H * sc.s }} />
        {children(sc)}
      </View>
    </View>
  );
}

/** A frame counter for sprite flip-book loops (cheap: one state update per frame). */
export function useFrame(count: number, ms: number, paused = false) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (paused) return;
    const t = setInterval(() => setI((n) => (n + 1) % count), ms);
    return () => clearInterval(t);
  }, [count, ms, paused]);
  return i;
}

/** Draws all frames stacked and shows one: no flicker while a new frame's image decodes. */
export function FlipBook({ frames, index, style }: { frames: ImageSourcePropType[]; index: number; style: object }) {
  return (
    <View pointerEvents="none" style={style}>
      {frames.map((f, i) => (
        <Image key={i} source={f} style={[StyleSheet.absoluteFill, { width: '100%', height: '100%', opacity: i === index ? 1 : 0 }]} resizeMode="contain" />
      ))}
    </View>
  );
}

/** One cell of a horizontal sprite sheet. */
export function SheetCell({ sheet, cells, index, sheetW, sheetH, size }: { sheet: ImageSourcePropType; cells: number; index: number; sheetW: number; sheetH: number; size: number }) {
  const cellW = sheetW / cells;
  const k = size / cellW;
  return (
    <View style={{ width: size, height: sheetH * k, overflow: 'hidden' }}>
      <Image source={sheet} style={{ width: sheetW * k, height: sheetH * k, marginLeft: -index * cellW * k }} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', backgroundColor: '#1b1420', overflow: 'hidden' },
  column: { flex: 1, overflow: 'hidden' },
});
