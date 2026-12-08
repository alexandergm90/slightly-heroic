// Web entry: Skia needs CanvasKit (WASM) loaded before any Skia module is
// evaluated, so load it first and only then boot Expo Router.
// canvaskit.wasm is copied into /public by the postinstall script.
import { LoadSkiaWeb } from '@shopify/react-native-skia/lib/module/web/LoadSkiaWeb';

LoadSkiaWeb({ locateFile: (file: string) => `/${file}` }).then(() => {
  // A plain require keeps the router in the main bundle (a dynamic import()
  // would be split into a lazy chunk, which Metro's web dev server mis-resolves).
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('expo-router/entry');
});
