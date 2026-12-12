import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { NineSlice } from '../combat/NineSlice';
import { BREE, C } from './palette';

/**
 * Sign in with Google or Apple. Apple is offered on iOS and web (Apple's own rules require it
 * wherever Google sign-in is offered on iOS). The buttons are wired once the client IDs exist.
 */
export function SignInSheet({ onClose }: { onClose: () => void }) {
  return (
    <Pressable style={styles.backdrop} onPress={onClose}>
      <Pressable style={styles.sheet} onPress={() => {}}>
        <NineSlice name="sheet_parchment" />
        <Text style={styles.title}>Welcome back, adventurer</Text>
        <Text style={styles.body}>Sign in to find the heroes you registered on another device.</Text>
        <ProviderButton label="Sign in with Google" mark="G" color="#ffffff" ink="#1f1f1f" />
        {Platform.OS !== 'android' && <ProviderButton label="Sign in with Apple" mark="" color="#000000" ink="#ffffff" />}
        <Text style={styles.note}>The Guild is still waiting on its Google and Apple seals. Sign-in opens soon.</Text>
        <Pressable onPress={onClose} accessibilityRole="button">
          <Text style={styles.cancel}>Not now</Text>
        </Pressable>
      </Pressable>
    </Pressable>
  );
}

function ProviderButton({ label, mark, color, ink }: { label: string; mark: string; color: string; ink: string }) {
  return (
    <View style={[styles.provider, { backgroundColor: color, opacity: 0.55 }]} accessibilityState={{ disabled: true }}>
      <Text style={[styles.mark, { color: ink }]}>{mark}</Text>
      <Text style={[styles.providerText, { color: ink }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(20,12,6,0.55)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  sheet: { width: '100%', maxWidth: 380, padding: 28, gap: 12, alignItems: 'stretch' },
  title: { fontFamily: BREE, fontSize: 24, color: C.ink, textAlign: 'center' },
  body: { fontFamily: BREE, fontSize: 15, color: '#5a4630', textAlign: 'center', marginBottom: 4 },
  provider: { height: 48, borderRadius: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, borderWidth: 1, borderColor: '#2b1d14' },
  mark: { fontSize: 20, fontWeight: '700' },
  providerText: { fontSize: 17, fontWeight: '600' },
  note: { fontFamily: BREE, fontSize: 13, color: '#7a6248', textAlign: 'center' },
  cancel: { fontFamily: BREE, fontSize: 17, color: C.teal, textAlign: 'center', paddingVertical: 6 },
});
