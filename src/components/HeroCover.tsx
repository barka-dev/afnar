import Image from "next/image";
import Link from "next/link";
import { ArrowIcon } from "./Icons";

/**
 * Home hero: a full-width cover photo with the title, text and buttons over it.
 * To change the photo, replace public/hero/cover.jpg (portrait or landscape, about 1800px wide is plenty;
 * keep the abayas in the middle: the text side is darkened). Adjust the crop with the object-[x_y] classes.
 * Any photo works, light or dark: the overlays below guarantee the text contrast, so don't lighten them.
 */
export default function HeroCover({
  eyebrow,
  title1,
  title2,
  text,
  cta,
  cta2,
  ctaHref,
  cta2Href,
  image,
}: {
  eyebrow: string;
  title1: string;
  title2: string;
  text: string;
  cta: string;
  cta2: string;
  ctaHref: string;
  cta2Href: string;
  image: string;
}) {
  return (
    <section className="relative h-[min(88svh,52rem)] min-h-[34rem] overflow-hidden bg-ink text-ivory">
      <Image src={image} alt="" fill priority sizes="100vw" className="object-cover object-[50%_30%] md:object-[50%_40%]" />

      {/* Legibility, whatever the photo (three layers):
          1. a light tint over the whole photo, so no part of it is pure white;
          2. a gradient, dark on the text side (right in Arabic; from the bottom on phones);
          3. a soft dark glow right behind the text block, which follows the text on every screen size.
          Together they keep at least ~85% darkness under the text, enough for 4.5:1 contrast for the light gold
          and ~7:1 for the ivory text, even on a white background. */}
      <div className="absolute inset-0 bg-ink/25" />
      <div className="absolute inset-0 bg-gradient-to-t from-ink/90 via-ink/65 to-ink/10 md:bg-gradient-to-l md:from-ink/85 md:via-ink/55 md:to-transparent" />

      <div className="relative mx-auto flex h-full max-w-7xl items-end px-4 pb-14 sm:px-5 md:items-center md:px-10 md:pb-0">
        <div className="relative isolate max-w-xl [text-shadow:0_1px_14px_rgb(26_23_20/0.55)]">
          <div aria-hidden className="pointer-events-none absolute -inset-x-10 -inset-y-12 -z-10 rounded-[4rem] bg-ink/70 blur-3xl md:-inset-x-16" />
          <p className="eyebrow animate-fade-in !text-gold-light">{eyebrow}</p>
          <h1
            className="mt-5 animate-fade-in font-serif text-[2.9rem] font-light leading-[1.05] sm:mt-6 sm:text-6xl md:text-7xl rtl:leading-[1.3]"
            style={{ animationDelay: "120ms" }}
          >
            {title1}
            <br />
            <em className="text-gold-light">{title2}</em>
          </h1>
          <p className="mt-6 max-w-md animate-fade-in leading-relaxed text-ivory/85 sm:mt-8" style={{ animationDelay: "240ms" }}>
            {text}
          </p>
          <div className="mt-8 flex flex-col gap-3 animate-fade-in sm:mt-10 sm:flex-row sm:flex-wrap sm:gap-4" style={{ animationDelay: "360ms" }}>
            <Link href={ctaHref} className="btn btn-primary w-full !border-ivory !bg-ivory !text-ink sm:w-auto">
              {cta} <ArrowIcon className="h-4 w-4 rtl:-scale-x-100" />
            </Link>
            <Link href={cta2Href} className="btn btn-light w-full sm:w-auto">
              {cta2}
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
