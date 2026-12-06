import { NextResponse } from "next/server";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { randomBytes } from "node:crypto";
import { isAdmin } from "@/lib/server/auth";
import { hasStorage, presignUpload, publicUrl } from "@/lib/server/storage";

/**
 * Uploads for the admin (product / category photos, product videos, review photos and voice notes).
 *  - With the R2_* variables (Cloudflare R2): the browser sends {folder, name, type, size} as JSON; this route checks
 *    them and returns a short-lived presigned URL, and the browser PUTs the file straight to R2. No size limit from
 *    the server function.
 *  - Without them, in development only: the file is posted here and saved in public/uploads.
 */

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif", "image/gif"];
const AUDIO_TYPES = ["audio/mpeg", "audio/mp4", "audio/x-m4a", "audio/aac", "audio/ogg", "audio/opus", "audio/webm", "audio/wav", "audio/x-wav"];
/** Product videos (product folder only). MOV is what iPhones record. */
const VIDEO_TYPES = ["video/mp4", "video/webm", "video/quicktime"];
const MAX_BYTES = 25 * 1024 * 1024;
const MAX_VIDEO_BYTES = 100 * 1024 * 1024;
const FOLDER = /^(products|categories|reviews)$/;

const mode = () => (hasStorage() ? "r2" : process.env.NODE_ENV !== "production" ? "local" : "none");

/** Same checks for both modes. Returns an error message, or "" when the file is accepted. */
function checkFile(folder: string, type: string, size: number): string {
  if (!FOLDER.test(folder)) return "Dossier invalide.";
  const isVideo = folder === "products" && VIDEO_TYPES.includes(type);
  if (!isVideo && ![...IMAGE_TYPES, ...AUDIO_TYPES].includes(type)) return `Type de fichier non accepté (${type || "inconnu"}).`;
  if (!(size > 0) || size > (isVideo ? MAX_VIDEO_BYTES : MAX_BYTES)) return `Fichier trop lourd (${isVideo ? 100 : 25} Mo max).`;
  return "";
}

/** Unique file name: <time>-<random>.<ext> */
function fileName(original: string, type: string): string {
  const ext = (original.match(/\.([a-z0-9]{2,5})$/i)?.[1] ?? type.split("/")[1] ?? "bin").toLowerCase();
  return `${Date.now().toString(36)}-${randomBytes(4).toString("hex")}.${ext}`;
}

export async function GET() {
  if (!(await isAdmin())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  return NextResponse.json({ mode: mode() });
}

export async function POST(request: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const m = mode();
  if (m === "none") {
    return NextResponse.json({ error: "Les envois de fichiers ne sont pas configurés : ajoutez les variables R2_* (Cloudflare R2)." }, { status: 503 });
  }

  if (m === "r2") {
    const body = (await request.json().catch(() => null)) as { folder?: unknown; name?: unknown; type?: unknown; size?: unknown } | null;
    const folder = String(body?.folder ?? "");
    const type = String(body?.type ?? "");
    const size = Number(body?.size);
    const error = checkFile(folder, type, size);
    if (error) return NextResponse.json({ error }, { status: 400 });
    const key = `${folder}/${fileName(String(body?.name ?? ""), type)}`;
    return NextResponse.json({ uploadUrl: await presignUpload(key, type, size), url: publicUrl(key) });
  }

  // Local development: save into public/uploads
  const form = await request.formData();
  const file = form.get("file");
  const folder = String(form.get("folder") ?? "");
  if (!(file instanceof File)) return NextResponse.json({ error: "Fichier manquant." }, { status: 400 });
  const error = checkFile(folder, file.type, file.size);
  if (error) return NextResponse.json({ error }, { status: 400 });

  const name = fileName(file.name, file.type);
  const dir = join(process.cwd(), "public", "uploads", folder);
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, name), Buffer.from(await file.arrayBuffer()));
  return NextResponse.json({ url: `/uploads/${folder}/${name}` });
}
