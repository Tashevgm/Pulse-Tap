/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Catalog metadata is local and cheap to resolve. Include it before rendering
  // so shop-to-product navigation cannot retain streamed shop metadata.
  htmlLimitedBots: /.*/,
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
