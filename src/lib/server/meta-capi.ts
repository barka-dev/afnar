import "server-only";
import { createHash } from "node:crypto";
import { STORE } from "@/lib/config";
import { CURRENCY, META_PIXEL_ID, VISITOR_COOKIE } from "@/lib/meta-pixel";
import type { OrderPayload } from "@/lib/order";

/**
 * Meta Conversions API: the server tells Meta about each order, so purchases are counted even when the
 * browser pixel is blocked (ad blockers, iPhone privacy settings). Off until META_CAPI_TOKEN is set
 * (Events Manager → the AFNAR dataset → Settings → Conversions API → Generate access token).
 *
 * The event id is the order ref, the same as the browser's Purchase, so Meta counts each order once.
 * Customer details are sent hashed (SHA-256), as Meta requires; they only help Meta match the order to an ad.
 */

const GRAPH_VERSION = "v24.0";
const TIMEOUT_MS = 5_000;

const sha256 = (v: string) => createHash("sha256").update(v).digest("hex");
/** Lowercase, no spaces or punctuation (Meta's normalisation for names and cities) */
const norm = (v: string) => v.toLowerCase().normalize("NFC").replace(/[\s\p{P}]+/gu, "");

function cookie(header: string | null, name: string): string | undefined {
  const m = header?.match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`));
  return m ? decodeURIComponent(m[1]) : undefined;
}

export function metaCapiEnabled(): boolean {
  return !!process.env.META_CAPI_TOKEN;
}

export async function sendPurchaseToMeta(order: OrderPayload, request: Request): Promise<void> {
  const token = process.env.META_CAPI_TOKEN;
  if (!token) return;

  const h = request.headers;
  const [first, ...rest] = order.customer.fullName.trim().split(/\s+/);
  const ip = h.get("x-nf-client-connection-ip") || h.get("x-forwarded-for")?.split(",")[0].trim();
  const ua = h.get("user-agent");
  const fbp = cookie(h.get("cookie"), "_fbp");
  const fbc = cookie(h.get("cookie"), "_fbc");
  // Random visitor id written by PIXEL_LOADER; the pixel sends the same value, so Meta links the two sides
  const vid = cookie(h.get("cookie"), VISITOR_COOKIE);
  const externalId = vid && /^[0-9a-f]{64}$/.test(vid) ? vid : undefined;

  const user_data: Record<string, unknown> = {
    // 0612345678 → 212612345678
    ph: [sha256(`212${order.customer.phone.replace(/^0/, "")}`)],
    fn: first ? [sha256(norm(first))] : undefined,
    ln: rest.length ? [sha256(norm(rest.join(" ")))] : undefined,
    ct: [sha256(norm(order.customer.city))],
    country: [sha256("ma")],
    ...(ip ? { client_ip_address: ip } : {}),
    ...(ua ? { client_user_agent: ua } : {}),
    ...(fbp ? { fbp } : {}),
    ...(fbc ? { fbc } : {}),
    ...(externalId ? { external_id: [externalId] } : {}),
  };

  const body = {
    data: [
      {
        event_name: "Purchase",
        event_time: Math.floor(Date.now() / 1000),
        event_id: order.ref,
        action_source: "website",
        event_source_url: h.get("referer") || `${STORE.url}/commande`,
        user_data,
        custom_data: {
          currency: CURRENCY,
          value: order.total,
          content_type: "product",
          content_ids: order.lines.map((l) => l.slug ?? l.name),
          contents: order.lines.map((l) => ({ id: l.slug ?? l.name, quantity: l.qty, item_price: l.unitPrice })),
          num_items: order.lines.reduce((n, l) => n + l.qty, 0),
          order_id: order.ref,
        },
      },
    ],
    // Optional: shows the events under "Test events" in Events Manager instead of counting them
    ...(process.env.META_CAPI_TEST_CODE ? { test_event_code: process.env.META_CAPI_TEST_CODE } : {}),
  };

  try {
    const res = await fetch(`https://graph.facebook.com/${GRAPH_VERSION}/${META_PIXEL_ID}/events?access_token=${encodeURIComponent(token)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) console.error(`[meta-capi] ${order.ref} rejected (${res.status}): ${(await res.text()).slice(0, 300)}`);
  } catch (err) {
    console.error(`[meta-capi] ${order.ref} not sent:`, err);
  }
}
