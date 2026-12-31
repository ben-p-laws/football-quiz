import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    // Stat Clash was retired (2026-12-31): Football Golf's putting gauntlet plays the same way
    return [{ source: '/stat-clash', destination: '/football-golf', permanent: true }]
  },
  experimental: {
    viewTransition: true,
  },
};

export default nextConfig;
