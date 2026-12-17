# AFNAR — Maison d'abayas

Online store for abayas in the Moroccan market, built with **Next.js 16 (App Router), TypeScript and Tailwind CSS v4**.

- **In Arabic (right-to-left)**, written for Muslim women. Prices in **درهم**, a list of Moroccan cities, and validation for Moroccan mobile numbers (06/07…)
- **Cash on delivery only**: no online payment
- **Orders are sent to the store's Telegram in the background**: the customer confirms on the site and goes straight to the thank-you page. Each Telegram order has a one-tap link to the customer's WhatsApp, with a confirmation message already written in their language.
- Colour and size selection on the product page. Unavailable products, colours and sizes are **grayed out and crossed with a red line**
- Minimalist luxury design: Cormorant Garamond + Jost, Moroccan arch frames, zellige star motif, hover and scroll animations

## Getting started

```bash
npm install
cp .env.example .env.local   # then fill it in: database, admin password, Telegram (see below)
npm run dev                  # shop: http://localhost:3000 · admin: http://localhost:3000/admin
```

Production: `npm run build && npm start`. Online at **afnarhijab.com**: hosted on Netlify (free plan), database on Neon Postgres, uploaded photos/videos/voice notes on Cloudflare R2 (served from `media.afnarhijab.com`).

## Admin dashboard (`/admin`)

Products, categories, reviews and orders are managed at **`/admin`** (in French, works on phone and computer), protected by one password.

- **Commandes:** every order placed on the site, newest first. Filter by status, search by reference, name, phone or city. On an order: one tap to confirm the customer on WhatsApp (pre-filled in her language), call her, move the order through *Nouvelle → Confirmée → Expédiée → Livrée*, or mark it *Annulée / Retournée*, and keep a private note.
- **Stock follows the orders:** a new order takes its pieces out of stock. *Annulée*, *Retournée* or deleting the order puts them back.
- **Produits:** create or edit products. Names and descriptions are in French and Arabic. Set the price and an optional crossed-out old price, the sizes, and the colours with their photos and stock per size. A product can be put online or hidden, featured on the home page, or given a "Nouveau" badge.
- **Catégories:** add, rename, reorder and delete. Each category can have a photo, otherwise an illustration is shown.
- **Avis:** add customer reviews with text, photos, a voice note or any mix. They can be published or kept as a draft.
- Every change appears on the shop immediately.

### Putting it online (once)

Everything below is free except the domain (about $10–11 a year).

1. **Domain:** create a Cloudflare account and buy **afnarhijab.com** in *Domain Registration*. Its DNS is then managed in Cloudflare.
2. **Media storage (Cloudflare R2):** *R2* → enable it (Cloudflare asks for a card; nothing is charged under 10 GB) → create the bucket **`afnar-media`**.
   - *Bucket → Settings → Custom Domains* → add `media.afnarhijab.com`.
   - *Bucket → Settings → CORS policy*:
     ```json
     [{ "AllowedOrigins": ["https://afnarhijab.com", "https://www.afnarhijab.com", "http://localhost:3000"],
        "AllowedMethods": ["PUT"], "AllowedHeaders": ["content-type"], "MaxAgeSeconds": 3600 }]
     ```
   - *R2 → Manage API tokens* → create a token with **Object Read & Write** on `afnar-media` only. Note the *Access Key ID*, *Secret Access Key* and your *Account ID*.
3. **Database:** keep the Neon project (neon.tech). Copy its pooled connection string.
4. **Hosting (Netlify):** sign up with GitHub → *Add new project* → import this repository. In *Project configuration → Environment variables* add:
   `DATABASE_URL`, `ADMIN_PASSWORD`, `ADMIN_SESSION_SECRET`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`, `NEXT_PUBLIC_WHATSAPP_NUMBER`, `SITE_URL=https://afnarhijab.com`, `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET=afnar-media`, `R2_PUBLIC_URL=https://media.afnarhijab.com`, and `SECRETS_SCAN_OMIT_KEYS=NEXT_PUBLIC_WHATSAPP_NUMBER,R2_PUBLIC_URL,SITE_URL,R2_BUCKET` (these values are public and appear in the pages; without this, Netlify's secret scanning stops the build). Then deploy.
5. **Connect the domain:** Netlify → *Domain management* → add `afnarhijab.com` (and `www`). In Cloudflare → *DNS*, add the records Netlify shows (a `CNAME` for the root, which Cloudflare flattens, and one for `www`, both pointing to `<your-site>.netlify.app`) with the proxy **off (grey cloud, "DNS only")**, so Netlify can issue the HTTPS certificate.
6. **Email (optional, free):** Cloudflare → *Email Routing* → forward `contact@afnarhijab.com` to your Gmail.

The tables are created automatically on first start, and the original catalogue is imported if the database is empty.

**Moving photos to R2 (once):** photos uploaded during local development (`public/uploads/`) or to the old Vercel Blob store are moved by `npm run media:migrate`. With the **production** `DATABASE_URL` and the `R2_*` variables in `.env.local`, run `npm run media:migrate -- --dry-run` (lists the files), then `npm run media:migrate`. It copies every file to R2 and rewrites the links in the database. Do it **before** deleting the Vercel project or its Blob store. Afterwards, save any product once in `/admin` so the shop refreshes.

**Netlify free plan = 300 credits a month.** A production deploy uses 15, and page traffic uses a little (photos come from R2 and cost nothing). Push to `master` in batches, test on another branch first (previews are free), and check *Usage* in Netlify now and then. If the credits run out, the site pauses until the next month.

**For local development**, put `DATABASE_URL`, `ADMIN_PASSWORD` and the `R2_*` variables in `.env.local`.
- Use a separate Neon branch (e.g. `dev`) so tests don't touch real orders.
- Without the `R2_*` variables, local uploads are saved in `public/uploads/`. That folder is only for testing; online, R2 is required.

Changing `ADMIN_PASSWORD` logs out every open session.

## Being found on Google (once, after the site is online)

The site already gives search engines what they need: a sitemap (`https://afnarhijab.com/sitemap.xml`), titles and descriptions for every page, and product details (price, stock, reviews) that Google can show in its results. What is left needs your Google account:

1. **Google Search Console** (free): go to search.google.com/search-console, *Add property* → **Domain** → `afnarhijab.com`. Google shows a `TXT` record: add it in Cloudflare → DNS (type TXT, name `@`), then click *Verify*.
2. In Search Console → *Sitemaps*, submit `sitemap.xml`. Then *URL inspection* → paste `https://afnarhijab.com` → *Request indexing* (do the same for the shop and a few products).
3. **Bing Webmaster Tools** (bing.com/webmasters): sign in and choose *Import from Google Search Console*. Bing also feeds DuckDuckGo and Yahoo.
4. **Google Business Profile** (business.google.com): create the AFNAR profile as an online store / service-area business in Morocco, with the website, WhatsApp number and photos. This helps people searching in Google Maps and "near me".
5. Link the site from Instagram and Facebook (bio link `https://afnarhijab.com`).

Results come in weeks, not days. What helps most afterwards: an Arabic description for every product and category in the admin (it becomes the text Google shows), real photos, and reviews linked to their product (they show as stars in Google).

## Meta Pixel (Facebook / Instagram ads)

The site sends the **AFNAR Pixel** (id `3037139066652455`) what visitors do, so ads can be measured and optimized for orders: page views, product views, add to cart, checkout opened, and **Purchase** when an order is placed (value = order total in MAD). It only runs on `afnarhijab.com`: localhost and Netlify previews send nothing. The admin is never tracked.

To finish the setup (once):

1. **Conversions API** (strongly recommended): Events Manager → *AFNAR Pixel* → *Settings* → *Conversions API* → *Generate access token*. Put it in Netlify as `META_CAPI_TOKEN` (it is secret: never paste it in the code or in a chat). The server then also reports each order to Meta, so purchases blocked in the browser (ad blockers, iPhone) are still counted. Meta sees the same order id from both sides and counts it once.
2. **Verify the domain**: Business Settings → *Brand safety* → *Domains* → add `afnarhijab.com` → DNS TXT method → add the record in Cloudflare → DNS.
3. **Check it works**: Events Manager → *Test events* → open the site; you should see PageView, ViewContent… To test the server events, put the test code shown there in Netlify as `META_CAPI_TEST_CODE`, place a test order, then **remove** the variable (and cancel the test order in the admin).

## Configuration

| What | Where |
|---|---|
| Store WhatsApp (contact links) | `NEXT_PUBLIC_WHATSAPP_NUMBER` in `.env.local` (format `2126XXXXXXXX`) |
| Database, uploads, admin password | `DATABASE_URL`, `R2_*`, `ADMIN_PASSWORD` in `.env.local` / Netlify |
| Where orders are sent (Telegram bot) | `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` in `.env.local` |
| Meta Pixel id / Conversions API | `src/lib/meta-pixel.ts`; `META_CAPI_TOKEN` in Netlify |
| Telegram message and the customer's confirmation text | `src/lib/server/telegram.ts` |
| Delivery fees, free-delivery threshold, delivery times | `src/lib/config.ts` → `SHIPPING` |
| Products, categories, stock, reviews | Admin dashboard → `/admin` |
| Cities | `src/lib/cities.ts` |
| UI text (Arabic) | `src/i18n/dictionaries/ar.ts` |
| Colours and fonts | `src/app/globals.css` → `@theme` |

### Stock and availability
Each colour has a stock number for each size, edited in **Admin → Produits**.
- A **size** at 0 is crossed out for that colour.
- A **colour** with no stock in any size is crossed out and can't be selected.
- A **product** with no stock at all shows as "Épuisé" (sold out), crossed out and sorted to the end of the shop.

### Product photos
Add photos per colour in **Admin → Produits**. They are resized automatically before upload. The first photo is the front view; the second is the detail view, which also appears on hover in the shop. Until a colour has photos, the shop shows an illustration tinted in that colour.

## Language
The shop is **in Arabic only** (right-to-left), at clean addresses: `afnarhijab.com/boutique`, `afnarhijab.com/produit/...`.

- **Old links:** `/ar/...` and `/fr/...` links (from the time the site was bilingual) are permanently redirected to the same page at its clean address by `src/proxy.ts`, with filters kept.
- **UI text:** `src/i18n/dictionaries/ar.ts`. Its keys are listed in `types.ts` (TypeScript checks that none is missing).
- **Product and category text:** fill in the **Arabic fields** in the admin forms: they are what customers see. The French fields stay as your internal reference (dashboard, Telegram) and are only shown if an Arabic field is left empty. City names in Arabic are in `src/lib/cities.ts`.
- **For the team, French stays:** the admin dashboard and the Telegram order notice are in French. The WhatsApp confirmation sent to the customer is in Arabic.
- **Fonts:** Arabic text uses Amiri (titles) and Tajawal (body); the AFNAR logo and numbers keep Cormorant Garamond and Jost.
- **SEO:** each page declares its canonical URL.

## Pages
- `/`: home (hero, trust points, collections, featured pieces, La Maison, how to order)
- `/boutique`: shop with category filter (`?categorie=<category slug>`), sorting and an "in stock only" filter
- `/produit/[slug]`: product page (gallery, colours, sizes, size guide, quantity)
- `/commande`: checkout (cash on delivery + WhatsApp)
- `/merci`: order confirmation
- `/avis`: customer reviews (text, photos, voice notes)

And `/admin` for the dashboard (see above).

## How orders reach you (Telegram)
1. The customer fills in the checkout and taps **Confirmer la commande**.
2. The browser sends the cart and the customer details to `POST /api/order` ([src/app/api/order/route.ts](src/app/api/order/route.ts)).
3. The server checks everything again against the catalogue: prices, stock, city and Moroccan phone number. Prices sent by the browser are never trusted.
4. Your Telegram bot sends you the order ([src/lib/server/telegram.ts](src/lib/server/telegram.ts)):
   - the customer's phone number is a **wa.me link**,
   - a **✅ Confirmer sur WhatsApp** button sits under the message.

   Both open WhatsApp with the customer, with a confirmation message already written in Arabic: their name, the reference, the items, the total and the address. Tap Send and you're done.
5. The customer sees the thank-you page. If sending fails, they stay on the checkout with their cart, see a message and can try again. The full order is also written to the server logs.

Basic protection: 5 orders per 10 minutes per visitor, plus a hidden anti-spam field.

### Setting up the bot (once, about 3 minutes)
1. In Telegram, open **@BotFather**, send `/newbot`, choose a name (e.g. "AFNAR Commandes") and a username ending in `bot`. Copy the **token**.
2. Put it in `.env.local`: `TELEGRAM_BOT_TOKEN=...`
3. Open your new bot (link given by BotFather) and press **Start**.
4. Run `npm run telegram:chat-id`. It prints your id. Put it in `.env.local`: `TELEGRAM_CHAT_ID=...`
   - `npm run telegram:chat-id -- --test` also sends you a test message.
   - For a team: add the bot to a Telegram group, write in the group, run the command again and use the group's id (it starts with `-`). Several ids can be separated by commas.
5. Restart the site. When you deploy, add the same two variables in your hosting provider's settings (Netlify → Project configuration → Environment variables).

Keep the token secret. Anyone who has it can send messages as your bot. If it leaks, use `/revoke` in @BotFather.
