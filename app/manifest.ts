import type { MetadataRoute } from 'next';
import { asset } from '@/lib/basePath';

export const dynamic = 'force-static';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'K-Agency Story',
    short_name: 'K-Agency',
    description: 'Game pixel art simulasi manajemen agensi K-pop.',
    start_url: asset('/'),
    display: 'standalone',
    background_color: '#1b1429',
    theme_color: '#1b1429',
    orientation: 'any',
    icons: [
      { src: asset('/icon-192.png'), sizes: '192x192', type: 'image/png' },
      { src: asset('/icon-512.png'), sizes: '512x512', type: 'image/png', purpose: 'any' },
    ],
  };
}
