// Repris de Murphy (ae6a511:apps/mobile/src/app/_layout.tsx), adapté à Splashy.
import { useFonts } from 'expo-font';
import { Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { fontMap } from '../fonts';
import { useSettingsStore } from '../settings/store';
import { navigationTheme } from '../theme';

// Appelé hors du composant, comme le recommande Expo : sinon l'écran de démarrage peut déjà être caché.
SplashScreen.preventAutoHideAsync().catch(() => {
  // Sans écran de démarrage à retenir, l'appli s'affiche simplement dès qu'elle est prête.
});

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(fontMap);
  // Si la police ne se charge pas, l'appli s'affiche quand même avec la police du système.
  const fontsReady = fontsLoaded || fontError !== null;
  // `undefined` until the saved settings are read; the first screen is chosen after that.
  const settingsRead = useSettingsStore((state) => state.settings !== undefined);

  useEffect(() => {
    useSettingsStore.getState().load();
  }, []);

  const ready = fontsReady && settingsRead;

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => undefined);
  }, [ready]);

  if (!ready) return null;

  return (
    <ThemeProvider value={navigationTheme}>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false }} />
    </ThemeProvider>
  );
}
