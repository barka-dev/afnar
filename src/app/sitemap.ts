import type { MetadataRoute } from "next";
import { getCategories, getProducts } from "@/lib/server/catalog";
import { comingSoonSlugs } from "@/lib/products";
import { absoluteUrl, productImages } from "@/lib/seo";

// Rebuilt at most once an hour (and the catalogue cache it reads is refreshed by every admin change).
export const revalidate = 3600;

/** /sitemap.xml: every page worth finding in a search engine, with the product photos (Google Images). */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [products, categories] = await Promise.all([getProducts(), getCategories()]);
  const soon = comingSoonSlugs(categories, products);
  return [
    { url: absoluteUrl("/"), changeFrequency: "daily", priority: 1 },
    { url: absoluteUrl("/boutique"), changeFrequency: "daily", priority: 0.9 },
    ...categories
      .filter((c) => !soon.has(c.slug))
      .map((c) => ({
        url: absoluteUrl(`/boutique?categorie=${c.slug}`),
        changeFrequency: "weekly" as const,
        priority: 0.8,
        ...(c.image ? { images: [absoluteUrl(c.image)] } : {}),
      })),
    ...products.map((p) => ({
      url: absoluteUrl(`/produit/${p.slug}`),
      changeFrequency: "weekly" as const,
      priority: 0.8,
      images: productImages(p).map(absoluteUrl),
    })),
    { url: absoluteUrl("/avis"), changeFrequency: "weekly", priority: 0.6 },
    { url: absoluteUrl("/echange"), changeFrequency: "yearly", priority: 0.4 },
  ];
}
