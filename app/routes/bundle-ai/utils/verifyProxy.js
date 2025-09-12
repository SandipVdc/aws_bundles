import crypto from "crypto";

export function buildMessage(url) {
  const rawQuery = url.search.startsWith("?") ? url.search.slice(1) : url.search;
  return rawQuery
    .split("&")
    .filter((kv) => !kv.startsWith("signature="))
    .join("&");
}

export function validateProxySignature(url) {
  const secret = process.env.SHOPIFY_API_SECRET;
  const signature = url.searchParams.get("signature");
  if (!signature) return false;
  const message = buildMessage(url);

  const digest = crypto
    .createHmac("sha256", secret)
    .update(message, "utf8")
    .digest("hex");

  if (message && signature && digest && digest.length === signature.length) {
    return true;
  } else {
    return false;
  }
} 