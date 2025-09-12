import { json } from "@remix-run/node";
import crypto from "crypto";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

function buildMessage(url) {
  // keep exact order as received
  const rawQuery = url.search.startsWith("?") ? url.search.slice(1) : url.search;
  return rawQuery
    .split("&")
    .filter((kv) => !kv.startsWith("signature="))
    .join("&");
}

function validateProxySignature(url) {
  const secret = process.env.SHOPIFY_API_SECRET;
  const signature = url.searchParams.get("signature");
  if (!signature) return false;
  const message = buildMessage(url);

  const digest = crypto
    .createHmac("sha256", secret)
    .update(message, "utf8")
    .digest("hex");
  
  if(message && signature && digest && digest.length === signature.length){
    return true;
  }else{
    return false;
  }
}

export async function loader({ request }) {
  
  const url = new URL(request.url);

  if (validateProxySignature(url) == false) {
    
    return json({ error: "invalid signature" }, { status: 403 });
  }
  
  const shop = url.searchParams.get("shop");
  const bundles = await prisma.bundle.findMany(); // adjust model name
      return json({ bundles });
  return json({ ok: true, shop });
}