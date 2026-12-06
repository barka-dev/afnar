import type { MetadataRoute } from "next";
import { STORE } from "@/lib/config";

/** /manifest.webmanifest: name, colours and icon when the shop is added to a phone's home screen. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${STORE.nameAr} — ${STORE.name}`,
    short_name: STORE.nameAr,
    description: "عبايات وخمارات محتشمة في المغرب، والدفع عند الاستلام.",
    lang: "ar-MA",
    dir: "rtl",
    start_url: "/",
    display: "standalone",
    background_color: "#f8f5f0",
    theme_color: "#f8f5f0",
    icons: [
      { src: "/icon.png", sizes: "256x256", type: "image/png" },
      { src: "/brand/afnar-logo-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
