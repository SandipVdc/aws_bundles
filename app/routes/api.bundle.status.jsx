import { json } from "@remix-run/node";
import shopify from "../shopify.server";
import prisma from "../db.server";
import { syncBundleStatusToShopify } from "../utils/discountUtils";

/**
 * API endpoint to update bundle status
 * 
 * POST /api/bundle/status
 * Body: {
 *   bundleId: number,
 *   status: "Active" | "Draft" | "Inactive" | "Scheduled",
 *   startDate?: string (optional, for Scheduled),
 *   endDate?: string (optional, for Scheduled)
 * }
 */
export async function action({ request }) {
  try {
    const { admin } = await shopify.authenticate.admin(request);

    if (request.method !== "POST" && request.method !== "PUT") {
      return json({ success: false, message: "Method not allowed" }, { status: 405 });
    }

    const body = await request.json();
    const { bundleId, status, startDate, endDate } = body;

    if (!bundleId) {
      return json({ 
        success: false, 
        message: "bundleId is required" 
      }, { status: 400 });
    }

    if (!status) {
      return json({ 
        success: false, 
        message: "status is required. Valid values: Active, Draft, Inactive, Scheduled" 
      }, { status: 400 });
    }

    // Validate status
    const validStatuses = ["Active", "Draft", "Inactive", "Scheduled"];
    if (!validStatuses.includes(status)) {
      return json({ 
        success: false, 
        message: `Invalid status. Must be one of: ${validStatuses.join(", ")}` 
      }, { status: 400 });
    }

    // Fetch bundle from Prisma
    const bundle = await prisma.bundle.findUnique({
      where: { id: parseInt(bundleId) }
    });

    if (!bundle) {
      return json({ 
        success: false, 
        message: `Bundle with ID ${bundleId} not found` 
      }, { status: 404 });
    }

    // Update bundle status in Prisma
    const updateData = {
      status: status
    };

    // Add dates if provided
    if (startDate) {
      updateData.startDate = new Date(startDate);
    }
    if (endDate) {
      updateData.endDate = new Date(endDate);
    }

    const updatedBundle = await prisma.bundle.update({
      where: { id: parseInt(bundleId) },
      data: updateData
    });

    // Sync status to Shopify if bundle has Shopify product ID
    if (updatedBundle.shopifyBundleProductId) {
      try {
        console.log(`\n🔄 ===== SYNCING BUNDLE STATUS VIA API =====`);
        console.log(`📦 Bundle ID: ${bundleId}`);
        console.log(`📊 Updated Status in Prisma: "${updatedBundle.status}"`);
        console.log(`🆔 Shopify Product ID: ${updatedBundle.shopifyBundleProductId}`);
        
        const syncResult = await syncBundleStatusToShopify(admin, updatedBundle);
        
        if (syncResult.success) {
          console.log(`✅ Bundle ${bundleId}: Status successfully synced to Shopify`);
          console.log(`📊 Shopify Status: "${syncResult.shopifyStatus}"`);
        } else {
          console.error(`❌ Bundle ${bundleId}: Status sync failed: ${syncResult.message}`);
        }
      } catch (syncError) {
        console.error(`❌ Bundle ${bundleId}: Failed to sync status to Shopify:`, syncError);
        console.error(`Error details:`, {
          message: syncError.message,
          stack: syncError.stack,
          bundleId: bundleId,
          bundleStatus: updatedBundle.status
        });
        // Don't fail the request if Shopify sync fails, but log it clearly
      }
    } else {
      console.warn(`⚠️ Bundle ${bundleId}: No Shopify product ID, skipping status sync`);
      console.warn(`Bundle details:`, {
        id: updatedBundle.id,
        title: updatedBundle.title,
        status: updatedBundle.status,
        shopifyBundleProductId: updatedBundle.shopifyBundleProductId
      });
    }

    return json({
      success: true,
      message: `Bundle status updated to ${status}`,
      bundle: {
        id: updatedBundle.id,
        title: updatedBundle.title,
        status: updatedBundle.status,
        startDate: updatedBundle.startDate,
        endDate: updatedBundle.endDate
      }
    });

  } catch (error) {
    console.error("Error updating bundle status:", error);
    return json({ 
      success: false, 
      message: "Failed to update bundle status",
      error: error.message 
    }, { status: 500 });
  }
}

/**
 * GET endpoint to retrieve bundle status
 * GET /api/bundle/status?bundleId=<bundle_id>
 */
export async function loader({ request }) {
  try {
    const url = new URL(request.url);
    const bundleId = url.searchParams.get("bundleId");

    if (!bundleId) {
      return json({ 
        success: false, 
        message: "bundleId query parameter is required" 
      }, { status: 400 });
    }

    const bundle = await prisma.bundle.findUnique({
      where: { id: parseInt(bundleId) },
      select: {
        id: true,
        title: true,
        status: true,
        startDate: true,
        endDate: true
      }
    });

    if (!bundle) {
      return json({ 
        success: false, 
        message: `Bundle with ID ${bundleId} not found` 
      }, { status: 404 });
    }

    return json({
      success: true,
      bundle: {
        id: bundle.id,
        title: bundle.title,
        status: bundle.status,
        startDate: bundle.startDate,
        endDate: bundle.endDate
      }
    });

  } catch (error) {
    console.error("Error fetching bundle status:", error);
    return json({ 
      success: false, 
      message: "Failed to fetch bundle status",
      error: error.message 
    }, { status: 500 });
  }
}

