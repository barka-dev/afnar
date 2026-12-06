import { StarMotif } from "./Icons";
import MarqueeToggle from "./MarqueeToggle";
import { getDictionary, shippingText, type Locale } from "@/i18n";

export default function AnnouncementBar({ locale }: { locale: Locale }) {
  const t = getDictionary(locale);
  const messages = t.announcement(shippingText(locale));
  const row = (hidden: boolean) => (
    <ul className="flex shrink-0 flex-wrap items-center justify-center" aria-hidden={hidden || undefined}>
      {messages.map((m) => (
        <li key={m} className="flex items-center gap-10 px-5">
          <span>{m}</span>
          <StarMotif className="h-3 w-3 text-gold" />
        </li>
      ))}
    </ul>
  );
  // The ticker moves for more than 5 seconds, so it has a pause button (WCAG 2.2.2).
  // With "reduce motion" it stands still and wraps instead (globals.css).
  return (
    <section aria-label={t.nav.announcementsAria} className="relative flex items-center bg-ink text-[0.62rem] uppercase tracking-[0.28em] text-ivory/90">
      <div className="min-w-0 flex-1 overflow-hidden py-2.5">
        <div className="marquee-track flex w-max animate-marquee hover:[animation-play-state:paused] rtl:animate-marquee-rtl">
          {row(false)}
          {row(true)}
        </div>
      </div>
      <MarqueeToggle pauseLabel={t.nav.pauseAnnouncements} playLabel={t.nav.playAnnouncements} />
    </section>
  );
}
