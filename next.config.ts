import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // The whole stylesheet is ~15 KiB of Tailwind. Inlined, the first paint
    // no longer waits on a second request, which is most of a first visit
    // on a slow phone connection.
    inlineCss: true,
  },
};

export default nextConfig;
