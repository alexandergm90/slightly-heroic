import { View } from 'react-native';

/**
 * The town tab. The map itself lives in the (game) layout, behind every in-game page, so it never
 * has to load or bake again when you come back; this screen is a transparent window onto it.
 */
export default function Town() {
  return <View pointerEvents="none" style={{ flex: 1 }} />;
}
