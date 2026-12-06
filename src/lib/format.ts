// Shop prices are formatted with formatPrice in src/i18n (Arabic: "1 290 درهم").

/**
 * 1290 -> "1 290", grouped with a NO-BREAK SPACE (U+00A0), never a normal space.
 * In right-to-left (Arabic) text, a normal space between digit groups splits the number into two "words",
 * which the browser lays out right to left: 1 000 showed as "000 1". The no-break space is a number
 * separator for the bidi algorithm (like "," or "."), so the number stays one left-to-right unit,
 * and it never wraps in the middle. Use this for every grouped number shown to anyone.
 */
const NBSP = String.fromCharCode(0xa0); // no-break space (see above), written as a code so it is never mistaken for a normal space

export function groupThousands(value: number): string {
  return Math.round(value).toString().replace(/\B(?=(\d{3})+(?!\d))/g, NBSP);
}

/** 1290 -> "1 290 DH": for the store team (admin dashboard, Telegram), which works in French. */
export function formatDH(value: number): string {
  return `${groupThousands(value)}${NBSP}DH`;
}

/** "XL" -> "XL", "TU" -> "Taille unique", old length "56" -> "T56": sizes as the store team reads them (admin, Telegram). */
export function teamSize(size: string): string {
  return size === "TU" ? "Taille unique" : /^\d+$/.test(size) ? `T${size}` : size;
}

/** Normalises a Moroccan mobile number to 06XXXXXXXX / 07XXXXXXXX, or null if invalid. */
export function normalizeMoroccanPhone(input: string): string | null {
  const digits = input.replace(/[\s.\-()]/g, "");
  const match = digits.match(/^(?:\+212|00212|212|0)([5-7]\d{8})$/);
  return match ? `0${match[1]}` : null;
}

export function generateOrderRef(): string {
  const d = new Date();
  const yy = String(d.getFullYear()).slice(2);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `AF-${yy}${mm}${dd}-${rand}`;
}
