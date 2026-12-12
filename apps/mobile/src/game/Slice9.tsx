import { memo, useState } from 'react';
import { Image, PixelRatio, StyleSheet, View } from 'react-native';

/**
 * Nine-slice frames for the town HUD art (assets/art/town/layered), painted at 3× for a 1290 px
 * wide phone. Corners keep their painted size; edges and middle stretch. Insets in source pixels.
 */
const ART = {
  hud_top: { source: require('../../assets/art/town/layered/hud_top.png'), w: 1290, h: 230, inset: 40 },
  nav_bar: { source: require('../../assets/art/town/layered/nav_bar.png'), w: 1290, h: 260, inset: 44 },
  nav_slot_on: { source: require('../../assets/art/town/layered/nav_slot_on.png'), w: 220, h: 220, inset: 42 },
  label_plate: { source: require('../../assets/art/town/layered/label_plate.png'), w: 360, h: 90, inset: 30 },
  hud_pill: { source: require('../../assets/art/town/layered/hud_pill.png'), w: 300, h: 96, inset: 30 },
  hud_xp_frame: { source: require('../../assets/art/town/layered/hud_xp_frame.png'), w: 380, h: 34, inset: 16 },
  hud_xp_fill: { source: require('../../assets/art/town/layered/hud_xp_fill.png'), w: 380, h: 34, inset: 16 },
} as const;

export type Slice9Art = keyof typeof ART;
const PX = 1 / 3;

function cuts(source: number, cap: number, target: number) {
  const scale = Math.min(1, target / (cap * 2));
  const first = PixelRatio.roundToNearestPixel(cap * scale);
  const last = PixelRatio.roundToNearestPixel(target - cap * scale);
  const src = [0, cap, source - cap, source];
  const dst = [0, first, last, target];
  return [0, 1, 2].map((i) => {
    const size = dst[i + 1]! - dst[i]!;
    const span = src[i + 1]! - src[i]!;
    const f = span ? size / span : 0;
    return { position: dst[i]!, size, offset: -src[i]! * f, full: source * f };
  });
}

/** Fills its parent with the frame. Put it first, behind the content. */
export const Slice9 = memo(function Slice9({ art }: { art: Slice9Art }) {
  const a = ART[art];
  const [size, setSize] = useState({ width: 0, height: 0 });
  const bleed = 1 / PixelRatio.get();
  const xs = cuts(a.w * PX, a.inset * PX, size.width);
  const ys = cuts(a.h * PX, a.inset * PX, size.height);
  return (
    <View
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
      onLayout={({ nativeEvent: { layout } }) => {
        if (layout.width !== size.width || layout.height !== size.height) setSize(layout);
      }}
    >
      {size.width > 0 &&
        ys.flatMap((y, row) =>
          xs.map((x, col) =>
            x.size > 0 && y.size > 0 ? (
              <View
                key={row * 3 + col}
                style={{
                  position: 'absolute',
                  overflow: 'hidden',
                  left: x.position,
                  top: y.position,
                  width: x.size + (col < 2 ? bleed : 0),
                  height: y.size + (row < 2 ? bleed : 0),
                }}
              >
                <Image
                  accessible={false}
                  source={a.source}
                  resizeMode="stretch"
                  fadeDuration={0}
                  style={{ position: 'absolute', left: x.offset, top: y.offset, width: x.full, height: y.full }}
                />
              </View>
            ) : null,
          ),
        )}
    </View>
  );
});
