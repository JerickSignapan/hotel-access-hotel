import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Production builds go to .next-prod so `npm run build` never clashes with a running `npm run dev`.
  // (`next build` / `next start` run with NODE_ENV=production, `next dev` with development.)
  distDir: process.env.NEXT_DIST_DIR || (process.env.NODE_ENV === "production" ? ".next-prod" : ".next"),
  experimental: {
    serverActions: {
      // Doorlock exports can be several MB; uploads are capped at 25 MB in the action.
      bodySizeLimit: "26mb",
    },
  },
};

export default nextConfig;
