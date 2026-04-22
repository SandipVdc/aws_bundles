import { json } from "@remix-run/node";
import shopify from "../shopify.server";
import { getAIRecommendedProducts } from "../utils/discountUtils";

/**
 * API for Bundle AI preview: returns AI-recommended products based on
 * selected products + AI strategies (Related, Recently viewed, FBT, Trending).
 */
export async function loader({ request }) {
  const url = new URL(request.url);
  const selectedItemsParam = url.searchParams.get("selectedItems");
  const strategiesParam = url.searchParams.get("strategies");
  const placement = url.searchParams.get("placement") || null;

  if (!selectedItemsParam || !strategiesParam) {
    return json({
      success: false,
      products: [],
      message: "selectedItems and strategies are required",
    });
  }

  let selectedItems = [];
  let strategies = [];
  try {
    selectedItems = JSON.parse(selectedItemsParam);
    strategies = JSON.parse(strategiesParam);
  } catch (e) {
    return json({
      success: false,
      products: [],
      message: "Invalid selectedItems or strategies JSON",
    });
  }

  if (!Array.isArray(selectedItems) || !Array.isArray(strategies) || strategies.length === 0) {
    return json({
      success: true,
      products: [],
      message: "Select at least one product and one AI strategy",
    });
  }

  // "Maximum Bundles to Generate" should NOT control how many products go into `bundleAiProduct`.
  // For preview, we return a random product-count (2..5) so UI shows variable sizes.
  const productLimit = 5;

  try {
    const { admin } = await shopify.authenticate.admin(request);
    const productIds = selectedItems.map((id) =>
      String(id).startsWith("gid://") ? id : `gid://shopify/Product/${id}`
    );
    const products = await getAIRecommendedProducts(
      admin,
      strategies,
      placement,
      productIds,
      productLimit
    );
    const available = Array.isArray(products) ? products.length : 0;
    const minCount = Math.min(2, available);
    const randomCount =
      available <= minCount
        ? available
        : Math.floor(Math.random() * (available - minCount + 1)) + minCount;

    const picked = Array.isArray(products) ? products.slice(0, randomCount) : [];

    const list = picked.map((p) => ({
      id: p.id,
      title: p.title,
      shopifyId: p.id,
      productId: p.id,
    }));
    return json({ success: true, products: list });
  } catch (error) {
    console.error("api.ai-bundle-products error:", error);
    return json({
      success: false,
      products: [],
      message: error?.message || "Failed to fetch AI products",
    });
  }
}
