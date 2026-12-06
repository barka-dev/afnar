import type { NextConfig } from "next";

/** Host of the media domain (Cloudflare R2 custom domain), e.g. media.afnarhijab.com */
const mediaHost = (() => {
  try {
    return new URL(process.env.R2_PUBLIC_URL ?? "").hostname;
  } catch {
    return "media.afnarhijab.com";
  }
})();

const nextConfig: NextConfig = {
  images: {
    // Photos are already resized to 2000px WebP in the browser before upload, and served from R2's domain.
    // Optimizing them again on the host would bill bandwidth and compute on every image (Netlify credits).
    unoptimized: true,
    remotePatterns: [
      { protocol: "https", hostname: mediaHost },
      // Old Vercel Blob links: remove once scripts/migrate-media-to-r2.mjs has run
      { protocol: "https", hostname: "*.public.blob.vercel-storage.com" },
    ],
  },
};

export default nextConfig;
