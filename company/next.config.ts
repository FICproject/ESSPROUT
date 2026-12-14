import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@essprout/ui', '@essprout/api-client', '@essprout/permissions'],
};

export default nextConfig;
