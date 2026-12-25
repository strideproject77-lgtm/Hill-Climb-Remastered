import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.strideproject.aetheria',
  appName: 'Aetheria: Realms Unbound',
  webDir: 'dist',
  bundledWebRuntime: false,
  server: { androidScheme: 'https' },
  ios: { contentInset: 'automatic', preferredContentMode: 'mobile' },
  android: { allowMixedContent: false }
};

export default config;
