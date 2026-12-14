import type { ReactNode } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import { fillImage, NineSlice } from '../combat/NineSlice';
import { ui } from '../combat/art/ui';
import { BREE, C, onGoldShadow } from '../intro/palette';
import { useGameInsets } from './insets';

const BG = require('../../assets/art/town/town_backdrop.jpg');

/**
 * An in-game page between the HUD and the tab bar: the town softly blurred behind a parchment
 * sheet, with a wooden title plate. `header` sits above the sheet (art, a stage…).
 */
/**
 * A full-screen page: title plate, an optional fixed header, the content on a parchment sheet (or,
 * `bare`, straight on the dark backdrop) and an optional `footer` that stays put under it. `sticky`
 * (bare only): indexes of children that stick to the top once scrolled to, e.g. a tab bar.
 */
export function Page({
  title,
  onBack,
  header,
  footer,
  bare,
  backdrop,
  sticky,
  children,
}: {
  title: string;
  onBack?: () => void;
  header?: ReactNode;
  footer?: ReactNode;
  bare?: boolean;
  backdrop?: ImageSourcePropType;
  sticky?: number[];
  children: ReactNode;
}) {
  const { top, bottom } = useGameInsets();
  return (
    <View style={styles.root}>
      <Image source={backdrop ?? BG} style={fillImage} resizeMode="cover" blurRadius={backdrop ? 0 : 14} />
      {!backdrop && <View style={[StyleSheet.absoluteFill, { backgroundColor: '#1a0f0acc' }]} />}
      <View style={[styles.body, { paddingTop: top + 8, paddingBottom: bottom + 8 }]}>
        <View style={styles.titleRow}>
          {onBack && (
            <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={onBack} style={styles.back}>
              <Image source={ui.btn_square} style={fillImage} />
              <Image source={ui.icon_back} style={{ width: 22, height: 22 }} resizeMode="contain" />
            </Pressable>
          )}
          <View style={styles.titlePlate}>
            <NineSlice name="cc_title" />
            <Text style={styles.title} numberOfLines={1}>
              {title}
            </Text>
          </View>
          {onBack && <View style={{ width: 44 }} />}
        </View>
        {header}
        {bare ? (
          <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.bareContent} showsVerticalScrollIndicator={false} stickyHeaderIndices={sticky}>
            {children}
          </ScrollView>
        ) : (
          <View style={styles.sheet}>
            <NineSlice name="sheet_parchment" />
            <ScrollView contentContainerStyle={styles.content}>{children}</ScrollView>
          </View>
        )}
        {footer}
      </View>
    </View>
  );
}

/** A row on the parchment: title, a line under it, and an optional state on the right. */
export function Row({ title, sub, right, onPress, dim }: { title: string; sub?: string; right?: string; onPress?: () => void; dim?: boolean }) {
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && { transform: [{ scale: 0.98 }] }]}
    >
      <NineSlice name="card_hero" />
      <View style={{ flex: 1 }}>
        <Text style={[styles.rowTitle, dim && { opacity: 0.6 }]}>{title}</Text>
        {sub ? <Text style={styles.rowSub}>{sub}</Text> : null}
      </View>
      {right ? <Text style={styles.rowRight}>{right}</Text> : null}
    </Pressable>
  );
}

export function Section({ children }: { children: ReactNode }) {
  return <Text style={styles.section}>{children}</Text>;
}

export function Para({ children }: { children: ReactNode }) {
  return <Text style={styles.para}>{children}</Text>;
}

export function BigButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.big, pressed && { transform: [{ translateY: 2 }] }]}>
      <NineSlice name="cc_begin" />
      <Text style={styles.bigText}>{label}</Text>
    </Pressable>
  );
}

const shadow = { textShadowColor: '#120c0a', textShadowRadius: 2, textShadowOffset: { width: 0, height: 1 } };

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#1a0f0a', overflow: 'hidden' },
  body: { flex: 1, paddingHorizontal: 12, gap: 10 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  titlePlate: { flex: 1, height: 48, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 30 },
  title: { fontFamily: BREE, fontSize: 21, color: C.cream, ...shadow },
  sheet: { flex: 1, paddingHorizontal: 16, paddingVertical: 14 },
  content: { gap: 8, paddingBottom: 8 },
  bareContent: { gap: 12, paddingBottom: 12 },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 10, minHeight: 54, gap: 10 },
  rowTitle: { fontFamily: BREE, fontSize: 16, color: C.ink },
  rowSub: { fontFamily: BREE, fontSize: 12.5, color: C.inkSoft, marginTop: 1 },
  rowRight: { fontFamily: BREE, fontSize: 12, color: C.muted },
  section: { fontFamily: BREE, fontSize: 13, color: C.muted, textTransform: 'uppercase', letterSpacing: 1, marginTop: 6 },
  para: { fontFamily: BREE, fontSize: 15, color: C.inkSoft, lineHeight: 21 },
  big: { height: 54, alignItems: 'center', justifyContent: 'center', marginTop: 6 },
  bigText: { fontFamily: BREE, fontSize: 19, color: C.onGold, ...onGoldShadow },
});
