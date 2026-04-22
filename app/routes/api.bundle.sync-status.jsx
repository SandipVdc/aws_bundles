import { json } from "@remix-run/node";
import shopify from "../shopify.server";
import prisma from "../db.server";
import { syncBundleStatusToShopify } from "../utils/discountUtils";

/**
 * API endpoint to manually sync bundle status from Prisma to Shopify
 * Useful when bundles are updated directly in Prisma Studio
 * 
 * Usage:
 * POST /api/bundle/sync-status
 * Body: { bundleId: number } or { bundleIds: number[] }
 */
export async function action({ request }) {
  try {
    // Authenticate Shopify admin
    const { admin } = await shopify.authenticate.admin(request);

    if (request.method !== "POST") {
      return json({ success: false, message: "Method not allowed" }, { status: 405 });
    }

    const body = await request.json();
    const { bundleId, bundleIds } = body;

    // Support both single bundle ID and array of bundle IDs
    const idsToSync = bundleIds || (bundleId ? [bundleId] : []);

    if (idsToSync.length === 0) {
      return json({ 
        success: false, 
        message: "bundleId or bundleIds is required" 
      }, { status: 400 });
    }

    const results = [];

    for (const id of idsToSync) {
      try {
        // Fetch bundle from Prisma
        const bundle = await prisma.bundle.findUnique({
          where: { id: parseInt(id) }
        });

        if (!bundle) {
          results.push({
            bundleId: id,
            success: false,
            message: `Bundle with ID ${id} not found`
          });
          continue;
        }

        if (!bundle.shopifyBundleProductId) {
          results.push({
            bundleId: id,
            success: false,
            message: `Bundle ${id} has no Shopify product ID`
          });
          continue;
        }

        // Sync status to Shopify
        await syncBundleStatusToShopify(admin, bundle);

        results.push({
          bundleId: id,
          success: true,
          message: `Status synced successfully for bundle ${id}`
        });

      } catch (error) {
        console.error(`Error syncing bundle ${id}:`, error);
        results.push({
          bundleId: id,
          success: false,
          message: error.message || `Failed to sync bundle ${id}`
        });
      }
    }

    const allSuccess = results.every(r => r.success);
    
    return json({
      success: allSuccess,
      results,
      message: allSuccess 
        ? `Successfully synced ${results.length} bundle(s)` 
        : `Synced ${results.filter(r => r.success).length} of ${results.length} bundle(s)`
    }, { status: allSuccess ? 200 : 207 }); // 207 Multi-Status for partial success

  } catch (error) {
    console.error("Error in sync-status endpoint:", error);
    return json({ 
      success: false, 
      message: "Failed to sync bundle status",
      error: error.message 
    }, { status: 500 });
  }
}

// Also support GET for single bundle sync via query param
export async function loader({ request }) {
  try {
    const { admin } = await shopify.authenticate.admin(request);
    const url = new URL(request.url);
    const bundleId = url.searchParams.get("bundleId");

    if (!bundleId) {
      return json({ 
        success: false, 
        message: "bundleId query parameter is required" 
      }, { status: 400 });
    }

    const bundle = await prisma.bundle.findUnique({
      where: { id: parseInt(bundleId) }
    });

    if (!bundle) {
      return json({ 
        success: false, 
        message: `Bundle with ID ${bundleId} not found` 
      }, { status: 404 });
    }

    if (!bundle.shopifyBundleProductId) {
      return json({ 
        success: false, 
        message: `Bundle ${bundleId} has no Shopify product ID` 
      }, { status: 400 });
    }

    await syncBundleStatusToShopify(admin, bundle);

    return json({
      success: true,
      message: `Status synced successfully for bundle ${bundleId}`
    });

  } catch (error) {
    console.error("Error in sync-status loader:", error);
    return json({ 
      success: false, 
      message: "Failed to sync bundle status",
      error: error.message 
    }, { status: 500 });
  }
}

