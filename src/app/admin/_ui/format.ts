import { formatDH } from "@/lib/format";

export const dh = formatDH;

const DT = new Intl.DateTimeFormat("fr-FR", { timeZone: "Africa/Casablanca", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const D = new Intl.DateTimeFormat("fr-FR", { timeZone: "Africa/Casablanca", day: "numeric", month: "long", year: "numeric" });

/** "19 nov., 20:15" (Morocco time) */
export const dateTime = (iso: string) => DT.format(new Date(iso));
export const longDate = (iso: string) => D.format(new Date(iso));

const DAY_KEY = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Casablanca" });
const DAY_LONG = new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" });
const DAY_LONG_YEAR = new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long", year: "numeric" });

/** Day of a timestamp in Morocco, "YYYY-MM-DD" */
export const dayKey = (iso: string) => DAY_KEY.format(new Date(iso));

/** "Aujourd'hui", "Hier", or "vendredi 5 décembre" (with the year if not the current one). `today` is a dayKey. */
export function dayLabel(key: string, today: string): string {
  const yesterday = DAY_KEY.format(new Date(Date.parse(`${today}T12:00:00Z`) - 86_400_000));
  if (key === today) return "Aujourd'hui";
  if (key === yesterday) return "Hier";
  const d = new Date(`${key}T12:00:00Z`);
  const s = (key.slice(0, 4) === today.slice(0, 4) ? DAY_LONG : DAY_LONG_YEAR).format(d);
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** 0612345678 -> "06 12 34 56 78" */
export const phone = (p: string) => p.replace(/(\d{2})(?=\d)/g, "$1 ");
export const waLink = (p: string) => `https://wa.me/212${p.replace(/^0/, "")}`;
