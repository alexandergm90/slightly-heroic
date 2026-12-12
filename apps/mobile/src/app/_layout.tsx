import { BreeSerif_400Regular, useFonts } from '@expo-google-fonts/bree-serif';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { colors } from '../theme';
import { LoadingScreen } from '../ui/LoadingScreen';

export default function RootLayout() {
  // Load the game font once for every screen, so no page has to wait for it again.
  const [fonts, fontError] = useFonts({ Bree: BreeSerif_400Regular });
  if (!fonts && !fontError) return <LoadingScreen fonts={false} />;
  return (
    <>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.panel },
          headerTintColor: colors.text,
          headerTitleStyle: { fontWeight: '700' },
          contentStyle: { backgroundColor: colors.bg },
          // Cross-fade between pages instead of sliding over a bare background.
          animation: 'fade',
          animationDuration: 260,
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="heroes" options={{ headerShown: false }} />
        <Stack.Screen name="(game)" options={{ headerShown: false }} />
        <Stack.Screen name="combat" options={{ headerShown: false }} />
        <Stack.Screen name="create-hero" options={{ headerShown: false }} />
        <Stack.Screen name="character-lab" options={{ title: 'Race & body prototype' }} />
      </Stack>
    </>
  );
}
