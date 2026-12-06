import type { Metadata } from "next";
import ShopView from "./ShopView";
import JsonLd from "@/components/JsonLd";
import { getCategories, getProducts } from "@/lib/server/catalog";
import { categoryDescription, categoryName } from "@/lib/products";
import { breadcrumbLd, itemListLd, pageMeta } from "@/lib/seo";
import { getDictionary, hasLocale } from "@/i18n";

/** Each category is its own page for search engines: /boutique?categorie=abayas, with its own title and canonical address. */
export async function generateMetadata({ params, searchParams }: PageProps<"/[lang]/boutique">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const { categorie } = await searchParams;
  const t = getDictionary(lang);
  const category = (await getCategories()).find((c) => c.slug === categorie);
  if (!category) return pageMeta(lang, { title: t.meta.shopTitle, description: t.meta.shopDescription, path: "/boutique" });
  const name = categoryName(category, lang);
  return pageMeta(lang, {
    title: t.meta.categoryTitle(name),
    description: categoryDescription(category, lang)
      ? `${categoryDescription(category, lang).replace(/[.。…\s]+$/, "")}. ${t.meta.codNote}`
      : t.meta.categoryDescription(name),
    path: `/boutique?categorie=${category.slug}`,
    images: category.image ? [category.image] : undefined,
  });
}

export default async function ShopPage({ params, searchParams }: PageProps<"/[lang]/boutique">) {
  const { lang } = await params;
  const { categorie } = await searchParams;
  const [categories, products] = await Promise.all([getCategories(), getProducts()]);
  const category = categories.find((c) => c.slug === categorie);
  const initial = category ? category.slug : "all";
  const ld = [];
  if (hasLocale(lang)) {
    const t = getDictionary(lang);
    const listed = category ? products.filter((p) => p.category === category.slug) : products;
    const trail: [string, string][] = [[t.nav.home, "/"], [t.nav.shop, "/boutique"]];
    if (category) trail.push([categoryName(category, lang), `/boutique?categorie=${category.slug}`]);
    ld.push(breadcrumbLd(lang, trail), itemListLd(lang, listed));
  }
  return (
    <>
      <JsonLd data={ld} />
      <ShopView initialCategory={initial} />
    </>
  );
}
