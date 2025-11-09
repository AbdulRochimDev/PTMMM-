/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  experimental: {
    serverActions: { bodySizeLimit: '2mb' }
  },
  // Opsional: matikan persistent cache Webpack di mode dev untuk menghindari artefak cache di Windows
  webpack(config, { dev }) {
    const disableCache = process.env.NEXT_DISABLE_WEBPACK_CACHE === 'true';
    if (dev && disableCache && config.cache) {
      config.cache = false;
      // Pesan log ringan agar mudah dideteksi di terminal
      console.log('[next.config] Dev persistent cache disabled via NEXT_DISABLE_WEBPACK_CACHE=true');
    }
    return config;
  }
};

export default nextConfig;