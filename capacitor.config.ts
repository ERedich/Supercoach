import { CapacitorConfig } from '@capacitor/cli';
const config: CapacitorConfig = {
  appId: 'app.supercoach.nextpostgres',
  appName: 'Supercoach',
  webDir: '.next',
  bundledWebRuntime: false,
  server: {
    // url: 'http://10.0.2.2:3000', // Android emulator (dev)
    // cleartext: true
  }
};
export default config;
