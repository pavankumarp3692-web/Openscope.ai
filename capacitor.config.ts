import type { CapacitorConfig } from '@capacitor/cli';

const serverUrl = process.env.OPENSCOPE_SERVER_URL || 'https://YOUR-OPENSCOPE-SERVICE.onrender.com';

const config: CapacitorConfig = {
  appId: 'com.openscope.app',
  appName: 'OpenScope',
  webDir: 'public',
  // After deploying the backend, replace this URL with your HTTPS Render URL.
  // This makes the APK load the hosted app, while API keys stay on the server.
  server: {
    url: serverUrl,
    cleartext: false
  },
  android: {
    allowMixedContent: false
  }
};

export default config;
