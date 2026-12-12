import { BlurMask, Group, Oval, Paint, Shadow } from '@shopify/react-native-skia';
import type { ReactNode } from 'react';

// Ink the combined silhouette so moving puppet joints and equipment stay clean.
const ink = (
  <Paint>
    <Shadow dx={-1.6} dy={-0.8} blur={0.75} color="#130f19">
      <Shadow dx={1.6} dy={1.6} blur={0.75} color="#130f19" />
    </Shadow>
  </Paint>
);

export function CharacterInk({ children }: { children: ReactNode }) {
  return <Group layer={ink}>{children}</Group>;
}

export function ContactShadow({ x, y, width }: { x: number; y: number; width: number }) {
  return (
    <Group>
      <Oval x={x - width * 0.46} y={y - width * 0.1} width={width} height={width * 0.23} color="#24234168">
        <BlurMask blur={width * 0.038} style="normal" />
      </Oval>
      <Oval x={x - width * 0.34} y={y - width * 0.055} width={width * 0.68} height={width * 0.12} color="#16142582">
        <BlurMask blur={width * 0.015} style="normal" />
      </Oval>
    </Group>
  );
}
