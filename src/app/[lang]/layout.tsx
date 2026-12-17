import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { notFound } from "next/navigation";
import "@fontsource/cormorant-garamond/300.css";
import "@fontsource/cormorant-garamond/400.css";
import "@fontsource/cormorant-garamond/500.css";
import "@fontsource/cormorant-garamond/400-italic.css";
import "@fontsource/jost/300.css";
import "@fontsource/jost/400.css";
// Arabic glyphs only (unicode-range), so Latin text keeps Cormorant / Jost
import "@fontsource/amiri/arabic-400.css";
import "@fontsource/amiri/arabic-700.css";
import "@fontsource/tajawal/arabic-300.css";
import "@fontsource/tajawal/arabic-400.css";
import "@fontsource/tajawal/arabic-500.css";
import "../globals.css";
import { CartProvider } from "@/context/CartContext";
import { I18nProvider } from "@/i18n/I18nProvider";
import { LOCALES, LOCALE_META, getDictionary, hasLocale } from "@/i18n";
import { STORE } from "@/lib/config";
import { pageMeta } from "@/lib/seo";
import AnnouncementBar from "@/components/AnnouncementBar";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import CartDrawer from "@/components/CartDrawer";
import WhatsAppFloat from "@/components/WhatsAppFloat";
import MetaPixel from "@/components/MetaPixel";
import { PIXEL_LOADER } from "@/lib/meta-pixel";
import { CatalogProvider } from "@/context/CatalogContext";
import { getCategories, getProducts } from "@/lib/server/catalog";
import { comingSoonSlugs } from "@/lib/products";

export function generateStaticParams() {
  return LOCALES.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: LayoutProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const t = getDictionary(lang);
  // Defaults for every page. No canonical / og:url here: each page sets its own (a 404 must not claim "/").
  const { alternates: _a, ...home } = pageMeta(lang, { description: t.meta.description, path: "/" });
  return {
    ...home,
    // Relative links in metadata (canonical, share images) resolve against the public domain
    metadataBase: new URL(STORE.url),
    title: { default: t.meta.title, template: `%s · ${STORE.name}` },
    applicationName: STORE.name,
    openGraph: { ...home.openGraph, url: undefined, description: t.meta.ogDescription },
    robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 } },
    formatDetection: { telephone: false, email: false, address: false },
    // Ownership proof for Google Search Console / Bing Webmaster Tools (set in Netlify when you sign up)
    verification: {
      ...(process.env.GOOGLE_SITE_VERIFICATION ? { google: process.env.GOOGLE_SITE_VERIFICATION } : {}),
      ...(process.env.BING_SITE_VERIFICATION ? { other: { "msvalidate.01": process.env.BING_SITE_VERIFICATION } } : {}),
    },
  };
}

export const viewport: Viewport = {
  themeColor: "#f8f5f0",
  width: "device-width",
  initialScale: 1,
  // lets fixed bars use env(safe-area-inset-*) on iPhones with a notch / home indicator
  viewportFit: "cover",
};

export default async function RootLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const meta = LOCALE_META[lang];
  const [products, categories] = await Promise.all([getProducts(), getCategories()]);

  return (
    <html lang={meta.htmlLang} dir={meta.dir}>
      <body className="min-h-screen">
        {/* Meta Pixel (ads): loads only on afnarhijab.com, see src/lib/meta-pixel.ts */}
        <Script id="meta-pixel" strategy="beforeInteractive">
          {PIXEL_LOADER}
        </Script>
        <MetaPixel />
        <I18nProvider locale={lang}>
          <CatalogProvider products={products} categories={categories}>
            <CartProvider>
              <a href="#main" className="skip-link">{getDictionary(lang).nav.skipToContent}</a>
              <AnnouncementBar locale={lang} />
              <Header />
              <main id="main" tabIndex={-1} className="outline-none">{children}</main>
              <Footer locale={lang} categories={categories} comingSoon={[...comingSoonSlugs(categories, products)]} />
              <CartDrawer />
              <WhatsAppFloat />
            </CartProvider>
          </CatalogProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
