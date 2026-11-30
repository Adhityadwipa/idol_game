import type { NextConfig } from 'next';

// STATIC_EXPORT=1 → situs statis untuk GitHub Pages (mode lokal, tanpa route API).
const staticExport = process.env.STATIC_EXPORT === '1';
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || undefined;

const nextConfig: NextConfig = {
  ...(staticExport ? { output: 'export' as const, basePath, trailingSlash: true, images: { unoptimized: true } } : {}),
  reactStrictMode: true,
  // indikator dev Next menutupi dok bawah game
  devIndicators: false,
};

export default nextConfig;
