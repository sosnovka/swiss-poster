import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  ...(process.env.PAGES_BUILD
    ? { output: "export", basePath: "/swiss-poster" }
    : {}),
  cacheComponents: !process.env.PAGES_BUILD,
  partialPrefetching: !process.env.PAGES_BUILD,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
