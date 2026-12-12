import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { usePartImages } from '../combat/art/manifest';

export type PartImages = ReturnType<typeof usePartImages>;

/** `ready` once every part has decoded, or once one failed (then missing parts are just left out). */
const Ctx = createContext<{ images: PartImages | null; ready: boolean }>({ images: null, ready: false });

/**
 * The hero's body-part art, decoded once for everything in game (HUD portrait, the hero in town,
 * the hero sheet) instead of every screen decoding all of it again on each visit.
 */
export function PartImagesProvider({ children }: { children: ReactNode }) {
  const [failed, setFailed] = useState(false);
  const images = usePartImages((e) => {
    console.warn('Hero part art', e);
    setFailed(true);
  });
  const ready = failed || Object.values(images).every(Boolean);
  // Once ready the set never changes, so the value stays stable for every consumer.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const value = useMemo(() => ({ images: ready ? images : null, ready }), [ready]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSharedPartImages() {
  return useContext(Ctx);
}
