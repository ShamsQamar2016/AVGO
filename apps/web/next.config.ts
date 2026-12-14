import path from 'node:path';
import type { NextConfig } from 'next';
import { apiOrigin } from './src/lib/api-origin';

/**
 * Where the Next server reaches the API. Server components read API_INTERNAL_URL at runtime;
 * the rewrites below are fixed when `next build` runs.
 */
const apiUrl = apiOrigin();

const nextConfig: NextConfig = {
  // The shared package ships TypeScript source.
  transpilePackages: ['@avgo/shared'],
  // Self-contained server bundle for Docker; tracing starts at the monorepo root
  // (npm runs the workspace scripts from apps/web).
  output: 'standalone',
  outputFileTracingRoot: path.join(process.cwd(), '../..'),
  poweredByHeader: false,
  experimental: {
    // Through the rewrites below the AI answers can take longer than the 30 s Next allows by default.
    proxyTimeout: 300_000,
    // Bodies passed on by the rewrites are cut at this size: one photo of up to 10 MB per upload, with room.
    proxyClientMaxBodySize: '12mb',
  },
  // On our own server Caddy sends /api, /uploads, /telegram and /health to the API directly. On a host that
  // gives the site one address (Render) and in development these rewrites pass them to the API.
  async rewrites() {
    return [
      { source: '/api/:path*', destination: `${apiUrl}/api/:path*` },
      { source: '/uploads/:path*', destination: `${apiUrl}/uploads/:path*` },
      { source: '/telegram/:path*', destination: `${apiUrl}/telegram/:path*` },
      { source: '/health', destination: `${apiUrl}/health` },
    ];
  },
};

export default nextConfig;
