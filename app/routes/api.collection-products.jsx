
// app/routes/api.collection-products.jsx
import { json } from "@remix-run/node";
import prisma from "../db.server";

export async function loader({ request }) {
  const url = new URL(request.url);
  const collectionId = url.searchParams.get("collectionId");
  const shop = url.searchParams.get("shop");
  
  console.log("📥 API received:", { collectionId, shop });
  
  if (!collectionId) {
    return json({ success: false, message: "Collection ID required" }, { status: 400 });
  }

  try {
    // Try admin auth first, then fallback to shop param + DB session
    let accessToken = null;
    let shopDomain = shop;
    
    try {
      const { authenticate } = await import("../shopify.server");
      const { admin } = await authenticate.admin(request);
      // If admin auth works, use it (admin client handles token internally)
      const formattedId = collectionId.startsWith('gid://shopify/Collection/') 
        ? collectionId 
        : `gid://shopify/Collection/${collectionId}`;
      
      const response = await admin.graphql(
        `#graphql
          query getCollectionProducts($id: ID!) {
            collection(id: $id) {
              id
              title
              products(first: 250) {
                edges {
                  node {
                    id
                    title
                    handle
                  } 
                }
              }
            }
          }
        `,
        { variables: { id: formattedId } }
      );
      const data = await response.json();
      
      if (data.errors) {
        throw new Error(data.errors[0]?.message || "GraphQL error");
      }
      
      if (!data.data?.collection) {
        return json({ success: false, message: "Collection not found" }, { status: 404 });
      }

      const products = data.data.collection.products.edges.map(edge => ({
        id: edge.node.id.split('/').pop(),
        title: edge.node.title,
        handle: edge.node.handle
      }));

      return json({ 
        success: true, 
        products,
        collectionTitle: data.data.collection.title
      });
    } catch (authError) {
      // Admin auth failed - try shop param + DB session
      if (!shop) {
        return json({ 
          success: false, 
          message: "Authentication failed and shop param not provided" 
        }, { status: 401 });
      }
      
      const session = await prisma.session.findFirst({ where: { shop } });
      if (!session?.accessToken) {
        return json({ 
          success: false, 
          message: "No session found for shop" 
        }, { status: 401 });
      }
      
      accessToken = session.accessToken;
      shopDomain = shop;
      console.log("✅ Using session from DB for shop:", shop);
    }

    // Use direct GraphQL API call with accessToken (fallback when admin auth fails)
    const formattedId = collectionId.startsWith('gid://shopify/Collection/') 
      ? collectionId 
      : `gid://shopify/Collection/${collectionId}`;
    
    const apiUrl = `https://${shopDomain}/admin/api/2025-01/graphql.json`;
    const response = await fetch(apiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Shopify-Access-Token": accessToken,
      },
      body: JSON.stringify({
        query: `
          query getCollectionProducts($id: ID!) {
            collection(id: $id) {
              id
              title
              products(first: 250) {
                edges {
                  node {
                    id
                    title
                    handle
                  } 
                }
              }
            }
          }
        `,
        variables: { id: formattedId }
      }),
    });

    const data = await response.json();
    
    if (data.errors) {
      console.error("❌ GraphQL Errors:", data.errors);
      return json({ 
        success: false, 
        message: data.errors[0]?.message || "GraphQL error occurred" 
      }, { status: 400 });
    }
    
    if (!data.data || !data.data.collection) {
      console.warn("⚠️ Collection not found");
      return json({ success: false, message: "Collection not found" }, { status: 404 });
    }

    const products = data.data.collection.products.edges.map(edge => ({
      id: edge.node.id.split('/').pop(),
      title: edge.node.title,
      handle: edge.node.handle
    }));

    console.log("✅ Returning products:", products.length);

    return json({ 
      success: true, 
      products,
      collectionTitle: data.data.collection.title
    });
  } catch (error) {
    console.error("💥 Error:", error);
    return json({ 
      success: false, 
      message: error.message || "Failed to fetch collection products" 
    }, { status: 500 });
  }
}