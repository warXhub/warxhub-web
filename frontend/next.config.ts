import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  images: {
    maximumRedirects: 0,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "fortnite-api.com",
        port: "",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "**.fortnite-api.com",
        port: "",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "fortniteapi.io",
        port: "",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "**.fortniteapi.io",
        port: "",
        pathname: "/**",
      },
    ],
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

export default withNextIntl(nextConfig);
