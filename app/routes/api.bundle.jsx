import { json } from "@remix-run/node";
import prisma from "../db.server.js";
import shopify from "../shopify.server";
import {
  deleteShopifyAutomaticDiscountsForBundle,
  deleteShopifyProduct,
  deleteBundleDiscount,
  deleteBundleSubscriptionSellingPlan,
} from "../utils/discountUtils";

export async function action({ request }) {
  if (request.method.toLowerCase() !== "delete") {
    return json({ success: false, message: "Method not allowed" }, { status: 405 });
  }

  try {
    const { admin } = await shopify.authenticate.admin(request);
    const formData = await request.formData();
    const bundleId = parseInt(formData.get("id"), 10);

    if (isNaN(bundleId)) {
      return json({ success: false, message: "Invalid bundle ID" }, { status: 400 });
    }

    const bundleToDelete = await prisma.bundle.findUnique({
      where: { id: bundleId },
      select: {
        bundleCollectionID: true,
        shopifyBundleProductId: true,
        bundleType: true,
        bundleAiProduct: true,
        subscribeEnabled: true,
      },
    });

    if (!bundleToDelete) {
      return json({ success: false, message: "Bundle not found" }, { status: 404 });
    }

    const collectionId = bundleToDelete.bundleCollectionID;
    const shopifyProductId = bundleToDelete.shopifyBundleProductId;

    // Delete from Shopify first (discounts + subscription selling plan + product)
    await deleteShopifyAutomaticDiscountsForBundle(admin, bundleId);
    await deleteBundleSubscriptionSellingPlan(admin, bundleId, bundleToDelete);
    if (shopifyProductId) {
      await deleteShopifyProduct(admin, shopifyProductId);
    }
    await deleteBundleDiscount(bundleId);

    await prisma.bundle.delete({
      where: { id: bundleId }
    });

    if (collectionId) {
      const remainingBundles = await prisma.bundle.count({
        where: { bundleCollectionID: collectionId }
      });
      if (remainingBundles === 0) {
        await prisma.bundleCollection.delete({
          where: { id: collectionId }
        });
      }
    }

    return json({ success: true, message: "Bundle deleted successfully" });
  } catch (error) {
    console.error("Error deleting bundle:", error);
    return json({ success: false, message: "Failed to delete bundle" }, { status: 500 });
  }
} 