import { json } from "@remix-run/node";
import { PrismaClient } from "@prisma/client";
import { validateProxySignature } from "./utils/verifyProxy";

const prisma = new PrismaClient();

export async function loader({ request }) {
  const url = new URL(request.url);
  const shop = url.searchParams.get("shop");
  const title = url.searchParams.get("title");

  if (!validateProxySignature(url)) {
    return json(
      { error: "Invalid signature" },
      { status: 403 }
    );
  }

  let breakCollection = null;
  let bundleCollection = null;

  try {
    if (title === "breakCollection") {
      breakCollection = await prisma.breakCollection.findMany({
        where: { shop },
        include: {
          breaks: {
            include: {
              products: {
                include: { quantities: true }
              }
            }
          }
        }
      });
    } else if (title === "bundleCollection") {
      bundleCollection = await prisma.bundleCollection.findMany({
        where: { shop },
        include: {
          bundles: {
            include: {
              products: true
            }
          }
        }
      });
    }
  } catch (error) {
    console.error("Database fetch error:", error);
    return json(
      { error: "Database fetch failed" },
      { status: 500 }
    );
  }

  // Empty response handle
  if (title === "breakCollection" && (!breakCollection || breakCollection.length === 0)) {
    return json({ data: [], message: "No break collections found" });
  }

  if (title === "bundleCollection" && (!bundleCollection || bundleCollection.length === 0)) {
    return json({ data: [], message: "No bundle collections found" });
  }

  // Successful response
  return json({
    shop,
    type: title,
    data: title === "breakCollection" ? breakCollection : bundleCollection
  });
}
