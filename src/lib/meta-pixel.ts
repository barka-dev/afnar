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

/** A unique id for one event. Meta asks for an event id on every event (deduplication with the Conversions API). */
export function newEventId(): string {
  return `${Date.now().toString(36)}.${Math.random().toString(36).slice(2, 12)}`;
}

/** Sends a pixel event. Without an explicit eventID (the order ref for Purchase), a unique one is generated. */
export function track(event: string, params?: Record<string, unknown>, eventID: string = newEventId()) {
  if (typeof window === "undefined") return;
  const fbq = (window as unknown as { fbq?: Fbq }).fbq;
  if (fbq) {
    fbq("track", event, params ?? {}, { eventID });
  } else if (process.env.NODE_ENV === "development") {
    console.debug("[meta-pixel]", event, params ?? {}, eventID);
  }
}

/**
 * Meta's loader snippet, only on the real domain. Rendered before the page becomes interactive (root layout),
 * so the queueing `fbq` exists before any component sends an event; fbevents.js itself loads asynchronously.
 * Meta's automatic page-change tracking is off (disablePushState): <MetaPixel /> sends those PageViews.
 *
 * Before the pixel, the site writes Meta's own first-party cookies itself (as Meta documents for the
 * Conversions API), so the server's Purchase carries them even when fbevents.js is blocked or slow:
 * - `_fbc` (click id) from `?fbclid=` on the landing page, format fb.1.<ms>.<fbclid>
 * - `_fbp` (browser id) if missing, format fb.1.<ms>.<random>; the pixel reuses an existing one
 * - `afnar_vid`: a random visitor id (64 hex chars, nothing personal) given to Meta as external_id by the
 *   pixel and by the server. It already looks like a SHA-256, so neither side hashes it again and they match.
 */
export const VISITOR_COOKIE = "afnar_vid";

export const PIXEL_LOADER = `if(${PIXEL_HOST_RE}.test(location.hostname)){
var afnarVid;try{(function(d){
var get=function(n){var p=('; '+d.cookie).split('; '+n+'=');return p.length>1?p.pop().split(';')[0]:''};
var dom=location.hostname.replace(/^www\\./,'');
var set=function(n,v,days){d.cookie=n+'='+v+';max-age='+days*86400+';path=/;domain=.'+dom+';SameSite=Lax;Secure'};
var now=Date.now(),id=new URLSearchParams(location.search).get('fbclid');
if(id&&get('_fbc').split('.').slice(3).join('.')!==id)set('_fbc','fb.1.'+now+'.'+id,90);
if(!get('_fbp'))set('_fbp','fb.1.'+now+'.'+Math.floor(Math.random()*2147483647),90);
afnarVid=get('${VISITOR_COOKIE}');
if(!/^[0-9a-f]{64}$/.test(afnarVid)){var r=crypto.getRandomValues(new Uint8Array(32));afnarVid='';for(var i=0;i<32;i++)afnarVid+=(r[i]<16?'0':'')+r[i].toString(16)}
set('${VISITOR_COOKIE}',afnarVid,365);
})(document)}catch(e){}
!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?
n.callMethod.apply(n,arguments):n.queue.push(arguments)};
if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
n.queue=[];t=b.createElement(e);t.async=!0;
t.src=v;s=b.getElementsByTagName(e)[0];
s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
fbq.disablePushState=true;
fbq('init','${META_PIXEL_ID}',afnarVid?{external_id:afnarVid}:{});
fbq('track','PageView',{},{eventID:Date.now().toString(36)+'.'+Math.random().toString(36).slice(2,12)});
}`;
