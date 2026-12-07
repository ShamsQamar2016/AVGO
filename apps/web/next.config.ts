import path from 'node:path';
import type { NextConfig } from 'next';

/**
 * Where the Next server reaches the API. Server components read API_INTERNAL_URL at runtime;
 * the rewrites below are fixed when `next build` runs.
 */
const apiUrl = (process.env.API_INTERNAL_URL ?? 'http://localhost:4000').replace(/\/$/, '');

const nextConfig: NextConfig = {
  // The shared package ships TypeScript source.
  transpilePackages: ['@garago/shared'],
  // Self-contained server bundle for Docker; tracing starts at the monorepo root
  // (npm runs the workspace scripts from apps/web).
  output: 'standalone',
  outputFileTracingRoot: path.join(process.cwd(), '../..'),
  poweredByHeader: false,
  // In production a reverse proxy sends /api, /uploads and /telegram to the API directly;
  // these rewrites make the same paths work in development and without a proxy.
  async rewrites() {
    return [
      { source: '/api/:path*', destination: `${apiUrl}/api/:path*` },
      { source: '/uploads/:path*', destination: `${apiUrl}/uploads/:path*` },
    ];
  },
};

export default nextConfig;
