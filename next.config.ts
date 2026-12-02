import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    serverActions: {
      // Doorlock exports can be several MB; uploads are capped at 25 MB in the action.
      bodySizeLimit: "26mb",
    },
  },
};

export default nextConfig;
