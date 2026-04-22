/**
 * Serves temporarily uploaded images. No auth required so Shopify can fetch them
 * for productCreateMedia(originalSource: url).
 * Files are stored in temp-uploads/ and cleaned up periodically.
 */
import { readFile } from "fs/promises";
import path from "path";
import { createReadStream, existsSync } from "fs";

const TEMP_UPLOAD_DIR = path.join(process.cwd(), "temp-uploads");
const ALLOWED_EXT = [".jpg", ".jpeg", ".png", ".gif", ".webp"];
const MIME = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".gif": "image/gif", ".webp": "image/webp" };

export async function loader({ params, request }) {
  const id = params.id;
  if (!id || typeof id !== "string") {
    return new Response("Not found", { status: 404 });
  }

  const ext = path.extname(id).toLowerCase();
  if (!ALLOWED_EXT.includes(ext)) {
    return new Response("Not found", { status: 404 });
  }

  const filepath = path.join(TEMP_UPLOAD_DIR, path.basename(id));
  if (!existsSync(filepath)) {
    return new Response("Not found", { status: 404 });
  }

  const mime = MIME[ext] || "image/jpeg";
  const stream = createReadStream(filepath);
  return new Response(stream, {
    headers: {
      "Content-Type": mime,
      "Cache-Control": "public, max-age=3600",
    },
  });
}
