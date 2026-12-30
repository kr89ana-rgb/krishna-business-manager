
import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.krishnabusiness.manager',
  appName: 'KRISHNA BUSINESS MANAGER',
  webDir: 'www',
  server: {
    url: 'https://krishna-business-manager-app.vercel.app',
    cleartext: false
  }
};

export default config;

