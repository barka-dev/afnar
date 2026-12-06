import "server-only";

/**
 * Media storage on Cloudflare R2 (S3-compatible), for files uploaded from the admin.
 * The browser uploads straight to R2 with a short-lived presigned PUT URL that this server signs
 * (AWS Signature V4, done with Web Crypto: no SDK needed). Files are served from R2_PUBLIC_URL
 * (the bucket's custom domain, e.g. https://media.afnarhijab.com).
 */

const env = (k: string) => process.env[k]?.trim() ?? "";

export const hasStorage = () =>
  !!(env("R2_ACCOUNT_ID") && env("R2_ACCESS_KEY_ID") && env("R2_SECRET_ACCESS_KEY") && env("R2_BUCKET") && env("R2_PUBLIC_URL"));

/** Public address of a stored file. */
export const publicUrl = (key: string) => `${env("R2_PUBLIC_URL").replace(/\/$/, "")}/${encodePath(key)}`;

const enc = new TextEncoder();
const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
const sha256 = async (s: string) => hex(await crypto.subtle.digest("SHA-256", enc.encode(s)));
async function hmac(key: ArrayBuffer | Uint8Array<ArrayBuffer>, msg: string): Promise<ArrayBuffer> {
  const k = await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return crypto.subtle.sign("HMAC", k, enc.encode(msg));
}
/** RFC 3986 encoding, as SigV4 requires */
const rfc3986 = (s: string) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
const encodePath = (key: string) => key.split("/").map(rfc3986).join("/");

/**
 * Presigned PUT URL for `key`. The content type and size are part of the signature, so the browser
 * can only upload a file of exactly that type and size.
 */
export async function presignUpload(key: string, contentType: string, size: number, expiresSeconds = 600): Promise<string> {
  const host = `${env("R2_ACCOUNT_ID")}.r2.cloudflarestorage.com`;
  const path = `/${rfc3986(env("R2_BUCKET"))}/${encodePath(key)}`;
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, ""); // YYYYMMDDTHHMMSSZ
  const day = amzDate.slice(0, 8);
  const scope = `${day}/auto/s3/aws4_request`;
  const signedHeaders = "content-length;content-type;host";

  const query = [
    ["X-Amz-Algorithm", "AWS4-HMAC-SHA256"],
    ["X-Amz-Credential", `${env("R2_ACCESS_KEY_ID")}/${scope}`],
    ["X-Amz-Date", amzDate],
    ["X-Amz-Expires", String(expiresSeconds)],
    ["X-Amz-SignedHeaders", signedHeaders],
  ]
    .map(([k, v]) => `${rfc3986(k)}=${rfc3986(v)}`)
    .sort()
    .join("&");

  const canonicalRequest = [
    "PUT",
    path,
    query,
    `content-length:${size}\ncontent-type:${contentType}\nhost:${host}\n`,
    signedHeaders,
    "UNSIGNED-PAYLOAD",
  ].join("\n");
  const stringToSign = ["AWS4-HMAC-SHA256", amzDate, scope, await sha256(canonicalRequest)].join("\n");

  let signingKey: ArrayBuffer = await hmac(new Uint8Array(enc.encode(`AWS4${env("R2_SECRET_ACCESS_KEY")}`)), day);
  for (const part of ["auto", "s3", "aws4_request"]) signingKey = await hmac(signingKey, part);
  const signature = hex(await hmac(signingKey, stringToSign));

  return `https://${host}${path}?${query}&X-Amz-Signature=${signature}`;
}
