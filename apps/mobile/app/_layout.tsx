import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { Platform } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useCatalogStore } from '../src/stores/useCatalogStore';
import { useProfileStore } from '../src/stores/useProfileStore';
import { COLORS } from '../src/theme/tokens';

const GOOGLE_FONTS_HREF =
  'https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,700;12..96,800&family=Onest:wght@400;500;600;700&display=swap';

export default function RootLayout() {
  const hydrateProfile = useProfileStore((s) => s.hydrate);
  const hydrateAndWarmUp = useCatalogStore((s) => s.hydrateAndWarmUp);

  useEffect(() => {
    void hydrateProfile();
    void hydrateAndWarmUp();
  }, [hydrateProfile, hydrateAndWarmUp]);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    document.documentElement.lang = 'pt-BR';

    if (!document.getElementById('naroda-fonts')) {
      const preconnect1 = document.createElement('link');
      preconnect1.rel = 'preconnect';
      preconnect1.href = 'https://fonts.googleapis.com';
      document.head.appendChild(preconnect1);

      const preconnect2 = document.createElement('link');
      preconnect2.rel = 'preconnect';
      preconnect2.href = 'https://fonts.gstatic.com';
      preconnect2.crossOrigin = 'anonymous';
      document.head.appendChild(preconnect2);

      const fontLink = document.createElement('link');
      fontLink.id = 'naroda-fonts';
      fontLink.rel = 'stylesheet';
      fontLink.href = GOOGLE_FONTS_HREF;
      document.head.appendChild(fontLink);
    }

    if (!document.getElementById('naroda-web-base')) {
      const style = document.createElement('style');
      style.id = 'naroda-web-base';
      style.textContent = `
        html, body, #root {
          background-color: #0E0C0A;
          color: #F5EFE6;
          height: 100%;
          margin: 0;
          font-family: "Onest", system-ui, -apple-system, BlinkMacSystemFont, sans-serif;
          -webkit-font-smoothing: antialiased;
          -moz-osx-font-smoothing: grayscale;
          text-rendering: optimizeLegibility;
        }
        input, textarea, button { font-family: inherit; }
        :focus-visible { outline: 2px solid #E85D2A; outline-offset: 2px; }
      `;
      document.head.appendChild(style);
    }
  }, []);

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
