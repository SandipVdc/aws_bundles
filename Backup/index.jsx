import { json } from "@remix-run/node";
import { PrismaClient } from "@prisma/client";
import { validateProxySignature } from "./utils/verifyProxy";
import { generateBreakCollectionHTML } from "./sections/breakCollection";
import { generateBundleCollectionHTML } from "./sections/bundleCollection";
import { COLLECTION_STYLES } from "./assets/styles";
import { COLLECTION_SCRIPT } from "./assets/script";

const prisma = new PrismaClient();

async function generateHTML(request, shop, title, breakCollection, bundleCollection) {
  let content = '';
  
  if (title === "breakCollection") {
    content = await generateBreakCollectionHTML(request, shop, breakCollection);
  } else if (title === "bundleCollection") {
    content = await generateBundleCollectionHTML(request, shop, bundleCollection);
  } else {
    content = `
      <div class="no-data">
        <h2>No Data Available</h2>
        <p>Shop: ${shop}</p>
        <p>Title: ${title}</p>
        <p>No collections found for the specified parameters.</p>
      </div>
    `;
  }

  return `
      <style>${COLLECTION_STYLES}</style>
    <body>
      ${content}
      <script>${COLLECTION_SCRIPT}</script>
  `;
}

export async function loader({ request }) {
  
  const url = new URL(request.url);
  const shop = url.searchParams.get("shop");
  const title = url.searchParams.get("title");
  
  if (validateProxySignature(url) == false) {
    return new Response("Invalid signature", { 
      status: 403,
      headers: { "Content-Type": "text/html" }
    });
  }
  
  let breakCollection = null;
  let bundleCollection = null;

  // Only fetch break collection data if title parameter is "breakCollection"
  if (title === "breakCollection") {
    try {
      breakCollection = await prisma.breakCollection.findMany({
        where: {
          shop: shop,
        },
        include: {
          breaks: {
            include: {
              products: {
                include: {
                  quantities: true
                }
              }
            }
          }
        }
      });
    } catch (error) {
      console.error('Error fetching break collection:', error);
      breakCollection = null;
    }
  }

  // Only fetch bundle collection data if title parameter is "bundleCollection"
  if (title === "bundleCollection") {
    try {
      bundleCollection = await prisma.bundleCollection.findMany({
        where: {
          shop: shop,
        },
        include: {
          bundles: {
            include: {
              products: true
            }
          }
        }
      });
    } catch (error) {
      console.error('Error fetching bundle collection:', error);
      bundleCollection = null;
    }
  }
  
  if (title === "breakCollection" && (!breakCollection || breakCollection.length === 0)) {
    return new Response(null, {
      status: 200,
      headers: {
        "Content-Type": "application/json",
      },
    });
  }

  if (title === "bundleCollection" && (!bundleCollection || bundleCollection.length === 0)) {
    return new Response(null, {
      status: 200,
      headers: {
        "Content-Type": "application/json",
      },
    });
  }

  const html = await generateHTML(request, shop, title, breakCollection, bundleCollection);
  
  return new Response(html, {
    headers: {
      "Content-Type": "text/html",
    },
  });
  
}
