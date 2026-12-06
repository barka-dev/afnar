import type { MetadataRoute } from "next";
import { STORE } from "@/lib/config";

/** /robots.txt: the shop is open to search engines; the dashboard, the API and the order steps are not. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/admin", "/api/", "/commande", "/merci"] }],
    sitemap: `${STORE.url}/sitemap.xml`,
    host: STORE.url,
  };
}
