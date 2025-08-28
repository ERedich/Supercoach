import createNextPWA from '@ducanh2912/next-pwa';
const withPWA = createNextPWA({
  dest: 'public',
  register: true,
  skipWaiting: true,
  disable: process.env.NODE_ENV === 'development',
  workboxOptions: { globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'] }
});
const nextConfig = { reactStrictMode: true };
export default withPWA(nextConfig);
