/**
 * Meta Pixel (Facebook / Instagram ads): browser-side events.
 * The pixel only loads on the real domain (afnarhijab.com), never on localhost or Netlify deploy previews,
 * so testing does not pollute the ad statistics. Elsewhere, events are printed in the browser console in development.
 * The order's Purchase is also sent by the server (Conversions API, src/lib/server/meta-capi.ts) with the
 * same event id (the order ref), so Meta counts it once.
 */

/** Pixel / dataset id from Meta Events Manager ("AFNAR Pixel"). Public: it appears in every page. */
export const META_PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID || "3037139066652455";

/** Hosts where the pixel runs */
export const PIXEL_HOST_RE = /^(www\.)?afnarhijab\.com$/;

export const CURRENCY = "MAD";

type Fbq = (cmd: "track", event: string, params?: Record<string, unknown>, options?: { eventID?: string }) => void;

export interface PixelContent {
  id: string;
  quantity: number;
  item_price: number;
}

export function track(event: string, params?: Record<string, unknown>, eventID?: string) {
  if (typeof window === "undefined") return;
  const fbq = (window as unknown as { fbq?: Fbq }).fbq;
  if (fbq) {
    fbq("track", event, params, eventID ? { eventID } : undefined);
  } else if (process.env.NODE_ENV === "development") {
    console.debug("[meta-pixel]", event, params ?? {}, eventID ?? "");
  }
}

/**
 * Meta's loader snippet, only on the real domain. Rendered before the page becomes interactive (root layout),
 * so the queueing `fbq` exists before any component sends an event; fbevents.js itself loads asynchronously.
 * Meta's automatic page-change tracking is off (disablePushState): <MetaPixel /> sends those PageViews.
 */
export const PIXEL_LOADER = `if(${PIXEL_HOST_RE}.test(location.hostname)){
!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?
n.callMethod.apply(n,arguments):n.queue.push(arguments)};
if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
n.queue=[];t=b.createElement(e);t.async=!0;
t.src=v;s=b.getElementsByTagName(e)[0];
s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
fbq.disablePushState=true;
fbq('init','${META_PIXEL_ID}');
fbq('track','PageView');
}`;
