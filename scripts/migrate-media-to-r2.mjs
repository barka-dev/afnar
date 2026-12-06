// One-time move of uploaded media to Cloudflare R2, then rewrite of the links in the database.
//
//   npm run media:migrate -- --dry-run     list what would be copied, change nothing
//   npm run media:migrate                  copy the files to R2, then rewrite the links in the database
//
// Moves two kinds of links:
//  - Vercel Blob files (https://….public.blob.vercel-storage.com/…), downloaded from their public address:
//    run it BEFORE deleting the Vercel Blob store;
//  - local development uploads (/uploads/<folder>/<file>), read from public/uploads on this computer.
// Needs in .env.local: DATABASE_URL and the R2_* variables (see .env.example).
// Every text / jsonb column of every table is scanned (product colours, set photos, category images,
// review photos and voice notes, the home cover photo in settings...), so no media link is missed.
// Safe to run again: links already moved point to R2, so they are skipped.

import { createHash, createHmac } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import postgres from "postgres";

const DRY = process.argv.includes("--dry-run");
const env = (k) => process.env[k]?.trim() ?? "";
const need = ["DATABASE_URL", ...(DRY ? [] : ["R2_ACCOUNT_ID", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_BUCKET", "R2_PUBLIC_URL"])];
const missing = need.filter((k) => !env(k));
if (missing.length) {
  console.error(`Missing in .env.local: ${missing.join(", ")}`);
  process.exit(1);
}

const BLOB_URL = /https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\/[^"'\s\\<>)]+/gi;
const LOCAL_URL = /\/uploads\/(?:products|categories|reviews)\/[\w.-]+/g;
const MARKERS = ["blob.vercel-storage.com", "/uploads/"];

const TYPES = {
  jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", avif: "image/avif", gif: "image/gif",
  mp4: "video/mp4", webm: "video/webm", mov: "video/quicktime",
  mp3: "audio/mpeg", m4a: "audio/mp4", aac: "audio/aac", ogg: "audio/ogg", opus: "audio/opus", wav: "audio/wav",
};

// ——— R2 upload (AWS Signature V4, presigned PUT) ———
const rfc3986 = (s) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
const encodePath = (key) => key.split("/").map(rfc3986).join("/");
const hmac = (key, msg) => createHmac("sha256", key).update(msg).digest();

function presignPut(key, contentType) {
  const host = `${env("R2_ACCOUNT_ID")}.r2.cloudflarestorage.com`;
  const path = `/${rfc3986(env("R2_BUCKET"))}/${encodePath(key)}`;
  const amzDate = new Date().toISOString().replace(/[:-]|\.\d{3}/g, "");
  const day = amzDate.slice(0, 8);
  const scope = `${day}/auto/s3/aws4_request`;
  const signedHeaders = "content-type;host";
  const query = [
    ["X-Amz-Algorithm", "AWS4-HMAC-SHA256"],
    ["X-Amz-Credential", `${env("R2_ACCESS_KEY_ID")}/${scope}`],
    ["X-Amz-Date", amzDate],
    ["X-Amz-Expires", "600"],
    ["X-Amz-SignedHeaders", signedHeaders],
  ]
    .map(([k, v]) => `${rfc3986(k)}=${rfc3986(v)}`)
    .sort()
    .join("&");
  const canonical = ["PUT", path, query, `content-type:${contentType}\nhost:${host}\n`, signedHeaders, "UNSIGNED-PAYLOAD"].join("\n");
  const toSign = ["AWS4-HMAC-SHA256", amzDate, scope, createHash("sha256").update(canonical).digest("hex")].join("\n");
  let k = hmac(`AWS4${env("R2_SECRET_ACCESS_KEY")}`, day);
  for (const part of ["auto", "s3", "aws4_request"]) k = hmac(k, part);
  return `https://${host}${path}?${query}&X-Amz-Signature=${hmac(k, toSign).toString("hex")}`;
}

const publicUrl = (key) => `${env("R2_PUBLIC_URL").replace(/\/$/, "")}/${encodePath(key)}`;
/** R2 key for a link: the Blob path, or <folder>/<file> for a local upload */
const keyOf = (url) => (url.startsWith("/uploads/") ? url.slice("/uploads/".length) : decodeURIComponent(new URL(url).pathname.slice(1)));
const mb = (n) => `${(n / 1024 / 1024).toFixed(1)} MB`;

/** File bytes and content type, from Blob (download) or public/uploads (disk). */
async function load(url) {
  if (url.startsWith("/uploads/")) {
    const body = await readFile(join(process.cwd(), "public", url));
    const ext = url.split(".").pop().toLowerCase();
    return { body, type: TYPES[ext] ?? "application/octet-stream" };
  }
  const res = await fetch(url);
  if (!res.ok) throw new Error(`download ${res.status}`);
  return { body: Buffer.from(await res.arrayBuffer()), type: res.headers.get("content-type") || "application/octet-stream" };
}

// ——— 1. Find every link to move ———
const sql = postgres(env("DATABASE_URL"), { prepare: false, max: 1, onnotice: () => {} });

const columns = await sql`
  select table_name, column_name, data_type from information_schema.columns
  where table_schema = 'public' and data_type in ('text', 'jsonb', 'json', 'character varying')
  order by table_name, column_name`;

const where = []; // columns that hold links to move
const urls = new Set();
for (const c of columns) {
  const rows = await sql`
    select ${sql(c.column_name)}::text as v from ${sql(c.table_name)}
    where position(${MARKERS[0]} in ${sql(c.column_name)}::text) > 0 or position(${MARKERS[1]} in ${sql(c.column_name)}::text) > 0`;
  let found = 0;
  for (const r of rows) for (const u of [...(r.v.match(BLOB_URL) ?? []), ...(r.v.match(LOCAL_URL) ?? [])]) urls.add(u), found++;
  if (!found) continue;
  where.push({ table: c.table_name, column: c.column_name, type: c.data_type });
  console.log(`  ${c.table_name}.${c.column_name}: ${rows.length} row(s)`);
}

console.log(`\n${urls.size} file(s) to move to R2.`);
if (!urls.size) {
  console.log("Nothing to move.");
  await sql.end();
  process.exit(0);
}
if (DRY) {
  for (const u of urls) console.log(`  ${u}\n    -> ${env("R2_PUBLIC_URL") ? publicUrl(keyOf(u)) : `<R2_PUBLIC_URL>/${keyOf(u)}`}`);
  console.log("\nDry run: nothing copied, nothing changed.");
  await sql.end();
  process.exit(0);
}

// ——— 2. Copy each file to R2 ———
const moved = new Map(); // old url -> new url
let i = 0;
for (const url of urls) {
  i++;
  const key = keyOf(url);
  try {
    const { body, type } = await load(url);
    const put = await fetch(presignPut(key, type), { method: "PUT", headers: { "Content-Type": type }, body });
    if (!put.ok) throw new Error(`R2 ${put.status} ${(await put.text()).slice(0, 200)}`);
    moved.set(url, publicUrl(key));
    console.log(`[${i}/${urls.size}] ok  ${key} (${mb(body.length)})`);
  } catch (err) {
    console.error(`[${i}/${urls.size}] FAILED ${url}: ${err.message}`);
  }
}

// ——— 3. Rewrite the links (one transaction; only for files copied successfully) ———
// Longest links first, so a link that is a prefix of another is never replaced inside it.
const pairs = [...moved].sort((a, b) => b[0].length - a[0].length);
await sql.begin(async (tx) => {
  for (const { table, column, type } of where) {
    for (const [from, to] of pairs) {
      const t = tx(table);
      const c = tx(column);
      // Local links are matched with their closing quote, so "/uploads/x" never matches inside an R2 address
      const [a, b] = from.startsWith("/uploads/") ? [`"${from}"`, `"${to}"`] : [from, to];
      if (type === "jsonb") await tx`update ${t} set ${c} = replace(${c}::text, ${a}, ${b})::jsonb where position(${a} in ${c}::text) > 0`;
      else if (type === "json") await tx`update ${t} set ${c} = replace(${c}::text, ${a}, ${b})::json where position(${a} in ${c}::text) > 0`;
      else if (from.startsWith("/uploads/")) await tx`update ${t} set ${c} = ${to} where ${c} = ${from}`;
      else await tx`update ${t} set ${c} = replace(${c}, ${from}, ${to}) where position(${from} in ${c}) > 0`;
    }
  }
});

const failed = urls.size - moved.size;
console.log(`\nDone: ${moved.size} file(s) moved and their links rewritten${failed ? `, ${failed} failed (run again to retry)` : ""}.`);
console.log("If the site is already online, save any product in /admin once so the shop cache picks up the new links.");
await sql.end();
