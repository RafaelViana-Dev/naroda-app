import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useCatalogStore } from '../src/stores/useCatalogStore';
import { useProfileStore } from '../src/stores/useProfileStore';
import { COLORS } from '../src/theme/tokens';

export default function RootLayout() {
  const hydrateProfile = useProfileStore((s) => s.hydrate);
  const hydrateAndWarmUp = useCatalogStore((s) => s.hydrateAndWarmUp);

  useEffect(() => {
    void hydrateProfile();
    void hydrateAndWarmUp();
  }, [hydrateProfile, hydrateAndWarmUp]);

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: COLORS.bgPrimary },
          animation: 'fade',
        }}
      />
    </SafeAreaProvider>
  );
}
