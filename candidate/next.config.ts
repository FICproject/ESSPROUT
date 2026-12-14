import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@essprout/ui', '@essprout/api-client', '@essprout/design-tokens'],
};

export default nextConfig;
