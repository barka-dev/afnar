# CLAUDE.md

AFNAR: an Arabic-only (RTL) abaya store for Morocco, with a French admin dashboard. Cash on delivery only; orders are saved in Postgres and pushed to the owner's Telegram. `README.md` is the owner-facing guide (setup, Telegram bot, Netlify + Cloudflare R2 + domain); this file is for working on the code.

**Brand:** this repo sits in the AFNAR workspace; the shared brand rules are in `../branding/` (core in `../branding/BRAND.md`, loaded via `../CLAUDE.md`). All shop copy follows `../branding/voice-and-tone.md` and all UI follows `../branding/visual-identity.md`. If you change design tokens in `globals.css` or values in `src/lib/config.ts` (fees, delays, exchange, contacts), update the matching section in `../branding/` in the same change.

## Stack

- **Next.js 16** (App Router), **React 19**, **TypeScript 7** (strict), **Tailwind CSS v4** (configured in CSS via `@theme` in `src/app/globals.css`; there is no `tailwind.config`).
- **Postgres** via the `postgres` npm package (Neon). No ORM, no migration tool.
- **Cloudflare R2** for uploaded photos, videos and voice notes, served from `R2_PUBLIC_URL` (`https://media.afnarhijab.com`). `src/lib/server/storage.ts` signs presigned PUT URLs itself (SigV4 with Web Crypto, no SDK); the browser uploads straight to R2.
- **Hosting: Netlify free plan** (`netlify.toml`; Netlify's built-in Next.js adapter). Production deploys cost 15 of 300 monthly credits, so batch pushes to `master`. Domain `afnarhijab.com`, DNS on Cloudflare. Vercel is no longer used (its free plan forbids commercial use).
- Path alias: `@/*` → `src/*`.

## Commands

```bash
npm run dev                 # shop: http://localhost:3000, admin: /admin
npm run build               # production build
npm run lint                # = tsc --noEmit (the only check; there are no tests and no ESLint)
npm run telegram:chat-id    # prints the Telegram chat id for TELEGRAM_BOT_TOKEN (add `-- --test` to send a test message)
npm run media:migrate       # one-time copy of Vercel Blob files and local public/uploads files to R2 + link rewrite in the DB (add `-- --dry-run` first)
```

Run `npm run lint` after changes. Use npm (`package-lock.json`); there is no pnpm lockfile, so Netlify installs with npm.

### Windows gotchas
- **Run `next build` from PowerShell, not Git Bash.** From Bash the cwd gets a lowercase `c:\`, React is loaded twice, and prerendering fails with "Invalid hook call / reading 'useContext'". Use: `Set-Location C:\Users\abdel\Downloads\afnar-store\afnar; $env:NODE_ENV='production'; npx next build`.
- Source files are UTF-8 with lots of accented and Arabic text. Windows PowerShell 5.1 `Get-Content` shows mojibake unless you pass `-Encoding utf8`. When editing, keep the file UTF-8.

## Environment (`.env.local`, see `.env.example`)

| Variable | Notes |
|---|---|
| `DATABASE_URL` | Required. Without it, `db()` throws `DatabaseNotConfigured`. Use a separate Neon branch for development. |
| `ADMIN_PASSWORD` | Admin login. Also the session signing key unless `ADMIN_SESSION_SECRET` is set, so changing it logs everyone out. |
| `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`, `R2_PUBLIC_URL` | Uploads (Cloudflare R2). Without them, dev saves to `public/uploads/` (gitignored); production refuses uploads. The bucket needs a CORS rule allowing `PUT` with `content-type` from the site's origins. |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` | Order notifications; chat id can be a comma-separated list. If unset: dev logs orders to the terminal, production refuses them. |
| `NEXT_PUBLIC_WHATSAPP_NUMBER` | Store WhatsApp for contact links (`2126XXXXXXXX`). |
| `SECRETS_SCAN_OMIT_KEYS` | Netlify only: `NEXT_PUBLIC_WHATSAPP_NUMBER,R2_PUBLIC_URL,SITE_URL,R2_BUCKET`. These public values end up in the built pages; without this, Netlify's secret scanning fails the build ("Build script returned non-zero exit code: 2"). Add any new public env var here. |
| `GOOGLE_SITE_VERIFICATION`, `BING_SITE_VERIFICATION` | Optional: search-console ownership `<meta>` tags. Prefer the DNS TXT method in Cloudflare instead; if you use these, add them to `SECRETS_SCAN_OMIT_KEYS` (they end up in the pages). |
| `META_CAPI_TOKEN`, `META_CAPI_TEST_CODE` | Optional: Meta Conversions API (server-side Purchase). Secret token; without it only the browser pixel reports. The test code routes events to Events Manager → Test events; remove it after testing. |
| `SITE_URL` | Base for the dashboard link in Telegram messages (`https://afnarhijab.com`); falls back to Netlify's `URL`. |

## Layout

```
src/
  proxy.ts                 Next 16 "proxy" (formerly middleware): admin auth gate + clean-address rewrite
  app/
    [lang]/                The shop. Public addresses are clean (/boutique); the proxy rewrites them to /ar/...
      layout.tsx           Root <html lang="ar-MA" dir="rtl">; loads catalogue from DB into CatalogProvider
      page.tsx             Home
      boutique/            Shop (?categorie=<slug>, sorting, in-stock filter)
      produit/[slug]/      Product page
      commande/            Checkout (CheckoutForm → POST /api/order)
      merci/               Thank-you page (reads last order from sessionStorage)
      avis/                Reviews
      echange/             Exchange policy (uses EXCHANGE in lib/config.ts)
      [...rest]/           Catch-all → localized 404
    admin/                 Dashboard (French only, no [lang])
      (dash)/              Authenticated pages: commandes, produits, categories, avis + dashboard charts
      login/
      actions.ts           ALL admin mutations, as server actions
      _ui/                 Shared admin UI, formatting, client upload helper
    api/order/route.ts     Public order endpoint
    api/admin/upload/      Presigned R2 upload URL, or local-file upload (dev)
  components/              Shop UI (Header, Footer, CartDrawer, ProductCard, reviews/…)
  context/                 CartContext (localStorage "afnar-cart-v1"), CatalogContext
  i18n/                    config.ts (locale), index.ts (helpers), I18nProvider (useI18n), dictionaries/ (ar.ts + types.ts)
  lib/                     Shared types & pure helpers (client-safe)
    config.ts              STORE, SHIPPING (fees, free threshold, delays), EXCHANGE
    products.ts            Catalogue types, SIZES, CUTS, stock helpers, size guide
    order.ts, order-status.ts, cities.ts, format.ts, reviews.ts
    server/                Server-only modules (`import "server-only"`)
      db.ts                Connection + schema creation + first-run seeding
      catalog.ts           Row mappers, uncached reads (admin), cached reads (shop)
      orders.ts            Order CRUD and stock reservation
      auth.ts, session.ts  Admin session (HMAC-signed cookie, Web Crypto)
      telegram.ts          Telegram message + customer WhatsApp confirmation text
      storage.ts           Cloudflare R2: presigned upload URLs, public URLs
      seed-data.ts         Original catalogue, imported into an empty database
```

## How things work

### Database
- No migrations: `migrate()` in `src/lib/server/db.ts` runs `create table if not exists …` on first `db()` call, under a Postgres advisory lock, and seeds from `seed-data.ts` if `categories` is empty. **To change the schema, edit `migrate()`** and make it idempotent (e.g. `alter table … add column if not exists`), since existing databases already have the tables.
- Tables: `categories`, `products`, `reviews`, `orders`. Nested data is `jsonb`: product `colors` (each with `name`, `nameAr`, `hex`, `images`, optional `videos` (up to 3, shown in the product gallery after the photos; uploads accept MP4/WebM/MOV up to 100 MB in the `products/` folder), `stock` per size), `sizes`, `details`, `ar` (Arabic copy); order `lines` and `history`.
- Always `await db()` to get the `sql` tag. Map rows with `toProduct` / `toCategory` / `toReview` / `toOrder`; DB columns are snake_case, TS types camelCase.
- `prepare: false` is required for Neon's pooler; keep it.

### Caching
- The shop reads through `getProducts` / `getCategories` / `getReviews` (`unstable_cache`, tags `TAGS.catalog` and `TAGS.reviews` in `catalog.ts`). The admin uses the uncached `read*` functions.
- The cache keys are versioned (`categories-v3`, `products-v3`). Bump them when the shape of cached data changes: the host (Netlify) keeps this cache across deployments.
- After any mutation that affects the shop, call `refreshShop([...tags])` in `admin/actions.ts` (it calls `updateTag` and `revalidatePath("/", "layout")`). The order API calls `revalidateTag(TAGS.catalog)` because stock changes.

### Stock
- Stock lives per colour per size inside `products.colors[].stock`. A colour's French `name` is its id in the cart and in orders.
- Sizes are free strings. The product form offers the store's size list, saved in the `settings` table (key `size_options`, `readSizeOptions` / `saveSizeOptions`; defaults to `STANDARD_SIZES` = `S`, `M`, `L`, `XL`, `XXL`). The admin can remove any size from that list or add custom ones (`M/L`, `XL/XXL`…; checked by `isValidSize`, cleaned by `normalizeSize`, ordered by `sortSizes`), or `TU` alone (one size, khimars; `ONE_SIZE`, shown «مقاس موحّد» / "Taille unique" via `sizeLabel` / `teamSize`). Until November 2026 sizes were lengths 52–60; `db.ts` converted them once (`LENGTH_TO_LETTER`, 52→S … 60→XXL, recorded in the `app_migrations` table). Old orders keep their numeric size.
- `createOrder` reserves stock in a transaction (`moveStock`, rows locked `for update`). Moving an order to `cancelled` / `returned` (`RELEASES_STOCK`) or deleting it gives the stock back; leaving those states takes it again.

### Categories and sets (الأطقم)
- Three main categories: `abayas`, `khimars`, `ensembles`. `regroupCategories()` in `db.ts` created them once (merging the old abaya cut categories); it only runs while none of the three exists.
- A set is a product with `bundle = { abaya: {slug, color}, khimar: {slug, color} }`, created in Admin → Produits → « Nouvel ensemble » (`EnsembleForm`, `saveEnsemble`). It has no stock of its own: `resolveBundles()` in `catalog.ts` gives it the abaya's sizes, one colour "<abaya colour> + <khimar colour>", stock per size = min(abaya, khimar), and the pieces' photos if it has none (`bundleImages` = its own). The crossed-out price defaults to the two pieces' prices.
- An order line for a set records `parts` (abaya in the chosen size + khimar `TU`); `moveStock` moves the parts' stock, so cancelling returns exactly those pieces. Renaming a piece's colour or deleting the piece makes the set unavailable.
- Categories without any shop product show «قريبًا» (`comingSoonSlugs`) on the home page, the shop filter and the footer.

### Orders (`POST /api/order`)
The browser sends only slugs, colours, sizes, quantities and customer details. The server re-validates everything against the DB (prices, stock, city in `MOROCCAN_CITIES`, Moroccan phone via `normalizeMoroccanPhone`), computes shipping with `shippingFee`, saves the order, then notifies Telegram. It succeeds if either the DB save or the Telegram send works. Spam protection: honeypot field `website` plus an in-memory rate limit (5 per 10 min per IP). **Never trust client prices.**

### Admin auth
- `src/proxy.ts` redirects unauthenticated `/admin/*` requests to `/admin/login`, and sets `noindex` / `no-store` headers.
- The proxy alone is not enough: every server action goes through `guarded()`, which calls `assertAdmin()`, and API routes check `isAdmin()`. Keep that pattern for new mutations.
- Admin UI text is French only (`STATUS_LABEL` etc.); it does not use the i18n dictionaries.

### Language (Arabic only)
- The shop has one locale, `ar` (RTL), in `src/i18n/config.ts`. French was removed in November 2026.
- **Clean addresses:** visitors see `/boutique`, `/produit/x`, `/`. `src/proxy.ts` rewrites them to `/ar/...` (the `[lang]` folder) without changing the address bar, and 308-redirects old `/ar/...` and `/fr/...` links to the clean address. `localePath()` / `href()` return the clean path, so **never hard-code `/ar/` in links**. The i18n plumbing (`[lang]`, `useI18n`, `localePath`) is kept so pages stay unchanged.
- UI text lives in `dictionaries/ar.ts`, typed by `dictionaries/types.ts` (`Dictionary`). **For a new string, add the key to `types.ts`, then its text to `ar.ts`.** Some entries are functions for interpolation, e.g. `t.shipping.hours(n)`. Tone: feminine Arabic, Islamic expressions where natural (see `../branding/voice-and-tone.md`).
- Server components: `getDictionary(lang)`. Client components: `const { t, locale, dir, price, href } = useI18n()`.
- Internal links: `href("/boutique")` on the client, `localePath(locale, path)` on the server. Pages set `alternates(lang, "/path")` in `generateMetadata` for canonical URLs.
- Product and category copy shown in the shop: `nameAr`, `descriptionAr` and the `ar` jsonb object. The French fields (`name`, `description`…) remain in the DB as internal reference and fallback when an Arabic field is empty (`localizeProduct` & co. in `lib/products.ts`). A colour's French `name` and a city's French name are still the ids stored in carts and orders.
- The team side stays French: admin UI, Telegram order notice, `formatDH` in `lib/format.ts`. The customer's WhatsApp confirmation is Arabic. A review's `lang` is the language the customer wrote in (can still be `fr`), not the shop language.
- Prices and dates go through `formatPrice` / `formatDate` (deterministic, so no hydration mismatch). Don't use `toLocaleString`.
- RTL: prefer logical Tailwind utilities (`ms-`, `me-`, `ps-`, `pe-`, `start-`, `end-`, `text-start`) over `ml-` / `left-`.

### Next 16 conventions used here
- `params` and `searchParams` are Promises: `const { lang } = await params`. Pages and layouts use the global `PageProps<"/[lang]/…">` / `LayoutProps<"/[lang]">` types.
- Every `[lang]` page validates with `hasLocale(lang)` and calls `notFound()` otherwise.
- Middleware is `src/proxy.ts` (exported `proxy` function), not `middleware.ts`.

### Styling
- Design tokens are in `@theme` in `globals.css`: colours `ivory`, `sand`, `stone`, `ink`, `muted`, `gold`, `gold-dark`, `gold-light`, `cream`, `sold` (red for sold out); the logo is gold: `text-gold-dark` on light backgrounds, `text-gold-light` on dark ones; fonts `font-serif` (Cormorant Garamond / Amiri) and `font-sans` (Jost / Tajawal). Fonts are self-hosted with `@fontsource`, imported in `[lang]/layout.tsx`.
- Products without photos fall back to an SVG illustration (`AbayaArt`), picked by `cut` and tinted with the colour's `hex`.
- `next.config.ts`: `images.unoptimized: true` (photos are already resized to 2000px WebP in the browser before upload; optimizing on Netlify would cost credits). Remote images: the `R2_PUBLIC_URL` host, plus the old `*.public.blob.vercel-storage.com` until the media migration has run in production.

### SEO
- The public domain is `STORE.url` in `src/lib/config.ts` (`https://afnarhijab.com`): `metadataBase`, canonical links, sitemap and JSON-LD use it, never the request host.
- Every indexable page sets its metadata with `pageMeta(lang, { title, description, path, images?, noindex? })` from `src/lib/seo.ts` (title, description, canonical, Open Graph, X card). The layout gives defaults only (no canonical, so a 404 never claims "/"). Default share picture: `public/og-image.jpg` (1200×630).
- Structured data (`<JsonLd>`, builders in `seo.ts`): home `OnlineStore` + `WebSite`; shop and each category `BreadcrumbList` + `ItemList`; product `Product` (price MAD, stock, delivery, exchange policy, rating from the reviews linked to it) + `BreadcrumbList`. Keep it in step with what the page shows (price, stock), as Google requires.
- Categories are indexable pages: `/boutique?categorie=<slug>` has its own title, description and canonical.
- `src/app/sitemap.ts` (home, shop, categories with products, every product with its photos, reviews, exchange; revalidated hourly), `robots.ts` (blocks `/admin`, `/api/`, `/commande`, `/merci`), `manifest.ts`. `/commande` and `/merci` are `noindex`; `proxy.ts` sends `X-Robots-Tag: noindex` on `*.netlify.app` (deploy previews).
- A new public page: add it to `sitemap.ts` and give it `pageMeta`.

### Meta Pixel (ads tracking)
- Pixel id `META_PIXEL_ID` in `src/lib/meta-pixel.ts` (public; `NEXT_PUBLIC_META_PIXEL_ID` overrides it, and would then need adding to `SECRETS_SCAN_OMIT_KEYS`). The loader (`PIXEL_LOADER`) is a `beforeInteractive` `<Script>` in `[lang]/layout.tsx`, so the admin is never tracked. It only runs when the host is `afnarhijab.com` (`PIXEL_HOST_RE`): dev and deploy previews send nothing (dev logs events to the console).
- Meta's automatic SPA tracking is off (`fbq.disablePushState`); `components/MetaPixel.tsx` sends a PageView on each client navigation.
- Events: `ViewContent` + `AddToCart` (ProductDetail), `InitiateCheckout` (CheckoutForm, once per visit), `Purchase` when the order is accepted (CheckoutForm), currency `MAD`, content ids = product slugs. Send events with `track()` from `lib/meta-pixel.ts`, never `window.fbq` directly. Every browser event carries an `eventID` (`track()` generates one with `newEventId()` unless given; the loader's first PageView too), as Meta's deduplication diagnostics ask.
- The order API also sends `Purchase` server-side (`lib/server/meta-capi.ts`, inside `after()`), with hashed phone/name/city plus the `_fbp`, `_fbc` and `afnar_vid` (external_id) cookies, when `META_CAPI_TOKEN` is set. `PIXEL_LOADER` writes those three cookies itself before fbevents.js (so they exist even if the pixel is blocked) and passes `afnar_vid` to the pixel as external_id. Both sides use the order ref as event id, so Meta deduplicates them: keep it that way.
- Cash on delivery: a Purchase is counted when the order is placed, not when it is delivered (the owner's choice, December 2026).

### Accessibility (WCAG 2.2 AA)
- Text contrast at least 4.5:1 (3:1 for large text and icons). Gold text on light backgrounds is `text-gold-dark` (`#7d6138`); `gold` and `gold-logo` (`#8c6d3f`, the logo) are for lines, icons and the logo only. Grey text: `text-muted` at its lightest. On ink: `text-ivory/60` or stronger, gold as `gold-light`.
- Focus: the global 2px `:focus-visible` outline in `globals.css`; don't remove outlines without a visible replacement. Skip link («الانتقال إلى المحتوى») targets `<main id="main">`.
- Overlays (menu, cart, size guide) are `role="dialog" aria-modal="true"` with `tabIndex={-1}` and `useDialogFocus(open, ref)` (`src/lib/useDialogFocus.ts`: moves focus in, keeps Tab inside, gives it back) plus Escape to close.
- Motion: the announcement ticker has a pause button (`MarqueeToggle`) and stands still under `prefers-reduced-motion`. New animations must stop or shorten under that media query too.
- Every icon-only button needs an `aria-label`; several `<nav>`s need distinct `aria-label`s. Pages must not scroll sideways at 320 px (grid columns: `minmax(0,1fr)` when a child scrolls horizontally).

## Where to change common things

| Change | File |
|---|---|
| Delivery fees, free-delivery threshold, delays | `src/lib/config.ts` → `SHIPPING` |
| Exchange policy numbers | `src/lib/config.ts` → `EXCHANGE` (wording in the dictionaries' `exchange` block) |
| Cities and their Arabic names | `src/lib/cities.ts` |
| Shop UI text | `src/i18n/dictionaries/ar.ts` (keys typed in `types.ts`) |
| Telegram / WhatsApp message formats | `src/lib/server/telegram.ts` |
| Order statuses and their labels | `src/lib/order-status.ts` |
| Available sizes, size guide | `src/lib/products.ts` |
| Products, categories, reviews, stock | Data in the DB, edited through `/admin`, not in code |
