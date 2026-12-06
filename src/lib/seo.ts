// Search engines and share previews: page metadata and schema.org structured data (JSON-LD).
// Server-side helpers; the JSON-LD is rendered by <JsonLd> (src/components/JsonLd.tsx).
import type { Metadata } from "next";
import { EXCHANGE, SHIPPING, STORE } from "./config";
import { categoryName, isProductAvailable, localizeProduct, type Category, type Product } from "./products";
import type { Review } from "./reviews";
import { LOCALE_META, alternates, getDictionary, localePath, type Locale } from "@/i18n";

/** Default share picture (1200×630): public/og-image.jpg */
export const OG_IMAGE = { url: "/og-image.jpg", width: 1200, height: 630 };

/** Absolute address on the public domain, e.g. "/boutique" -> "https://afnarhijab.com/boutique". Absolute URLs pass through. */
export const absoluteUrl = (path: string) => new URL(path, STORE.url).toString();

/**
 * Title, description, canonical address and share preview (Open Graph + X/Twitter) of a shop page.
 * The title gets " · AFNAR" from the layout's template; share titles carry the brand too.
 */
export function pageMeta(
  lang: Locale,
  { title, description, path, images, noindex }: { title?: string; description: string; path: string; images?: string[]; noindex?: boolean },
): Metadata {
  const t = getDictionary(lang);
  const shareTitle = title ? `${title} · ${STORE.name}` : t.meta.ogTitle;
  const pics = images?.length ? images.slice(0, 4).map((url) => ({ url, alt: title ?? STORE.name })) : [{ ...OG_IMAGE, alt: t.meta.ogTitle }];
  return {
    ...(title ? { title } : {}),
    description,
    alternates: alternates(lang, path),
    openGraph: {
      type: "website",
      siteName: STORE.name,
      locale: LOCALE_META[lang].og,
      url: localePath(lang, path),
      title: shareTitle,
      description,
      images: pics,
    },
    twitter: { card: "summary_large_image", title: shareTitle, description, images: pics.map((p) => p.url) },
    ...(noindex ? { robots: { index: false, follow: true } } : {}),
  };
}

/** All photos of a product, every colour, in order, without duplicates. */
export function productImages(p: Product): string[] {
  const own = p.bundle && p.bundleImages?.length ? p.bundleImages : p.colors.flatMap((c) => c.images ?? []);
  return [...new Set(own)];
}

// ——— JSON-LD ———

const STORE_ID = `${STORE.url}/#store`;

/** The shop itself (home page): name, logo, contacts, social profiles, payment and area served. */
export function storeLd(lang: Locale) {
  const t = getDictionary(lang);
  return {
    "@context": "https://schema.org",
    "@type": "OnlineStore",
    "@id": STORE_ID,
    name: STORE.name,
    alternateName: STORE.nameAr,
    url: STORE.url,
    logo: absoluteUrl("/brand/afnar-logo-512.png"),
    image: absoluteUrl(OG_IMAGE.url),
    description: t.meta.description,
    email: STORE.email,
    telephone: `+${STORE.whatsappNumber}`,
    sameAs: [STORE.instagram, STORE.facebook],
    address: { "@type": "PostalAddress", addressLocality: STORE.city, addressCountry: "MA" },
    areaServed: { "@type": "Country", name: "Morocco" },
    currenciesAccepted: "MAD",
    paymentAccepted: "Cash on delivery",
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "customer service",
      telephone: `+${STORE.whatsappNumber}`,
      email: STORE.email,
      availableLanguage: ["ar", "fr"],
      areaServed: "MA",
    },
    hasMerchantReturnPolicy: returnPolicy(),
  };
}

/** The website (home page): name and language, so Google shows "AFNAR" as the site name. */
export function websiteLd(lang: Locale) {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${STORE.url}/#website`,
    name: STORE.name,
    alternateName: [STORE.nameAr, "AFNAR Hijab"],
    url: `${STORE.url}/`,
    inLanguage: LOCALE_META[lang].htmlLang,
    publisher: { "@id": STORE_ID },
  };
}

/** Exchange policy (page /echange): free exchange within EXCHANGE.days days, in Morocco. */
function returnPolicy() {
  return {
    "@type": "MerchantReturnPolicy",
    applicableCountry: "MA",
    returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow",
    merchantReturnDays: EXCHANGE.days,
    returnMethod: "https://schema.org/ReturnByMail",
    returnFees: "https://schema.org/FreeReturn",
    refundType: "https://schema.org/ExchangeRefund", // exchange of size or colour, not a refund
    merchantReturnLink: absoluteUrl("/echange"),
  };
}

function shippingDetails() {
  const [minDays, maxDays] = SHIPPING.delayNationalHours.map((h) => Math.max(1, Math.round(h / 24)));
  return {
    "@type": "OfferShippingDetails",
    shippingRate: { "@type": "MonetaryAmount", value: SHIPPING.defaultFee, currency: "MAD" },
    shippingDestination: { "@type": "DefinedRegion", addressCountry: "MA" },
    deliveryTime: {
      "@type": "ShippingDeliveryTime",
      handlingTime: { "@type": "QuantitativeValue", minValue: 0, maxValue: 1, unitCode: "DAY" },
      transitTime: { "@type": "QuantitativeValue", minValue: minDays, maxValue: maxDays, unitCode: "DAY" },
    },
  };
}

/**
 * A product page: name, photos, price in MAD, stock, delivery and exchange terms, and the rating from
 * the published reviews that name this product (Google can show stars and price in its results).
 */
export function productLd(p: Product, lang: Locale, category: Category | undefined, reviews: Review[]) {
  const lp = localizeProduct(p, lang);
  const url = absoluteUrl(localePath(lang, `/produit/${p.slug}`));
  const images = productImages(p).map(absoluteUrl);
  const own = reviews.filter((r) => r.product?.slug === p.slug);
  const withText = own.filter((r) => r.text?.trim());
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    "@id": `${url}#product`,
    name: lp.name,
    description: lp.description || lp.shortDescription || `${lp.name} من ${STORE.nameAr}.`,
    url,
    sku: p.slug,
    ...(images.length ? { image: images } : { image: absoluteUrl(OG_IMAGE.url) }),
    brand: { "@type": "Brand", name: STORE.name },
    ...(category ? { category: categoryName(category, lang) } : {}),
    ...(lp.fabric ? { material: lp.fabric } : {}),
    color: p.colors.map((c) => c.nameAr || c.name).join(" / "),
    size: p.sizes.join(" / "),
    offers: {
      "@type": "Offer",
      url,
      price: p.price.toFixed(2),
      priceCurrency: "MAD",
      availability: isProductAvailable(p) ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      itemCondition: "https://schema.org/NewCondition",
      seller: { "@id": STORE_ID, "@type": "OnlineStore", name: STORE.name },
      shippingDetails: shippingDetails(),
      hasMerchantReturnPolicy: returnPolicy(),
    },
    ...(own.length
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: (own.reduce((s, r) => s + r.rating, 0) / own.length).toFixed(1),
            reviewCount: own.length,
            bestRating: 5,
            worstRating: 1,
          },
          review: withText.slice(0, 5).map((r) => ({
            "@type": "Review",
            author: { "@type": "Person", name: r.name },
            datePublished: r.date,
            reviewBody: r.text,
            inLanguage: r.lang,
            reviewRating: { "@type": "Rating", ratingValue: r.rating, bestRating: 5, worstRating: 1 },
          })),
        }
      : {}),
  };
}

/** Breadcrumb trail shown by Google under the page title. Items: [name, path]. */
export function breadcrumbLd(lang: Locale, items: [string, string][]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map(([name, path], i) => ({
      "@type": "ListItem",
      position: i + 1,
      name,
      item: absoluteUrl(localePath(lang, path)),
    })),
  };
}

/** The products listed on a shop page, in order (helps Google find and group them). */
export function itemListLd(lang: Locale, products: Product[]) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    itemListElement: products.map((p, i) => ({
      "@type": "ListItem",
      position: i + 1,
      url: absoluteUrl(localePath(lang, `/produit/${p.slug}`)),
      name: localizeProduct(p, lang).name,
    })),
  };
}
