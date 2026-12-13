import { memo, useState } from 'react';
import { Image, PixelRatio, StyleSheet, View } from 'react-native';
import { frames, ui } from './art/ui';

// Use the same clipping math on Android, iOS and web. Keep shared boundaries
// on device pixels. Very short bars compress both caps instead of overlapping.
//
// The middle stretches when the target is bigger than the art. When it is smaller, squeezing it
// would crush the painted texture (wood grain, scratches) into streaks, so a centred piece of the
// middle is shown at the caps' scale instead.
function cuts(source: number, start: number, end: number, target: number) {
  const scale = source === start + end ? target / source : Math.min(1, target / (start + end));
  const first = PixelRatio.roundToNearestPixel(start * scale);
  const last = scale < 1 || source === start + end ? first : PixelRatio.roundToNearestPixel(target - end);
  const src = [0, start, source - end, source];
  const dst = [0, first, last, target];
  return [0, 1, 2].map((i) => {
    const size = dst[i + 1]! - dst[i]!;
    const span = src[i + 1]! - src[i]!;
    if (i === 1 && span > 0 && size > 0 && size < span * scale) {
      const from = src[1]! + (span - size / scale) / 2;
      return { position: dst[1]!, size, offset: -from * scale, full: source * scale };
    }
    const factor = span ? size / span : 0;
    return { position: dst[i]!, size, offset: -src[i]! * factor, full: source * factor };
  });
}

/** Paint behind live content. Measurements change only when the parent lays out. */
export const NineSlice = memo(function NineSlice({ name }: { name: keyof typeof frames }) {
  const f = frames[name];
  const [size, setSize] = useState({ width: 0, height: 0 });
  // A device pixel of bleed prevents hairline gaps when the parent rotates or scales.
  const bleed = 1 / PixelRatio.get();
  const xs = cuts(f.width, f.left, f.right, size.width);
  const ys = cuts(f.height, f.top, f.bottom, size.height);
  return (
    <View
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
      onLayout={({ nativeEvent: { layout } }) => {
        if (layout.width !== size.width || layout.height !== size.height) setSize(layout);
      }}
    >
      {ys.flatMap((y, row) =>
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
                source={ui[name]}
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

/**
 * Two frames kept mounted and cross-switched with opacity, so pressed / selected states
 * never swap image sources (which re-decodes and flickers on Android).
 */
export const NineSliceSwap = memo(function NineSliceSwap({
  off,
  on,
  active,
}: {
  off: keyof typeof frames;
  on: keyof typeof frames;
  active: boolean;
}) {
  return (
    <>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: active ? 0 : 1 }]}>
        <NineSlice name={off} />
      </View>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: active ? 1 : 0 }]}>
        <NineSlice name={on} />
      </View>
    </>
  );
});

export const fillImage = { ...StyleSheet.absoluteFill, width: '100%', height: '100%' } as const;
