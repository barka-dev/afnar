import type { Metadata } from "next";
import CheckoutForm from "./CheckoutForm";
import { getDictionary, hasLocale } from "@/i18n";
import { pageMeta } from "@/lib/seo";

export async function generateMetadata({ params }: PageProps<"/[lang]/commande">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const t = getDictionary(lang);
  return pageMeta(lang, { title: t.meta.checkoutTitle, description: t.meta.checkoutDescription, path: "/commande", noindex: true });
}

export default function CheckoutPage() {
  return <CheckoutForm />;
}
