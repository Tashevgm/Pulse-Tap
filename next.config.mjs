/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Catalog metadata is local and cheap to resolve. Include it before rendering
  // so shop-to-product navigation cannot retain streamed shop metadata.
  htmlLimitedBots: /.*/,
  async headers() {
    return [
      { source: "/checkout/:path*", headers: [{ key: "Cache-Control", value: "private, no-store" }, { key: "Referrer-Policy", value: "no-referrer" }, { key: "X-Robots-Tag", value: "noindex, nofollow" }] },
      { source: "/admin/:path*", headers: [{ key: "Cache-Control", value: "private, no-store" }, { key: "X-Robots-Tag", value: "noindex, nofollow" }] },
      { source: "/returns/:path*", headers: [{ key: "Referrer-Policy", value: "no-referrer" }, { key: "Cache-Control", value: "private, no-store" }] }
    ];
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com"
      }
    ]
  }
};

export default nextConfig;
