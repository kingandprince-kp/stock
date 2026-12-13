import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async headers() {
    return [{source: "/directory-contribution",headers: [{key:"Content-Security-Policy",value:"frame-ancestors 'self' https://studio.kp-music-data.workers.dev"}]}];
  },
  async redirects() {
    return [
      {
        source: "/so-honey",
        destination: "/stockchecker/so-honey",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
