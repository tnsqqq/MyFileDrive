import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Content-Security-Policy",
            value:
              "default-src 'self'; base-uri 'self'; frame-ancestors 'none'; object-src 'none'; script-src 'self' 'unsafe-inline' 'unsafe-eval' https://*.clerk.accounts.dev; style-src 'self' 'unsafe-inline' https://*.clerk.accounts.dev; img-src 'self' data: blob: https://*.clerk.accounts.dev https://img.clerk.com https://*.img.clerk.com https://s3ui-bucket1.s3.ap-southeast-2.amazonaws.com; media-src 'self' blob: https:; connect-src 'self' https://*.clerk.accounts.dev https://*.clerk.com https://s3ui-bucket1.s3.ap-southeast-2.amazonaws.com; frame-src 'self' blob: https://*.clerk.accounts.dev https://s3ui-bucket1.s3.ap-southeast-2.amazonaws.com",
          },
        ],
      },
    ];
  },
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
