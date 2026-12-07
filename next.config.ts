import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Reuse a visited screen for 5 minutes instead of asking the server again. Each screen still reloads its own data.
  experimental: { staleTimes: { dynamic: 300 } },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '*.supabase.co',
        pathname: '/storage/v1/object/public/**',
      },
    ],
  },
};

export default nextConfig;
