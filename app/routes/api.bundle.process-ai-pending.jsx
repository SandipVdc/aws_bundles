import { json } from "@remix-run/node";
import shopify from "../shopify.server";
import prisma from "../db.server";
import { createBundleDiscount } from "../utils/discountUtils";

/**
 * POST /api/bundle/process-ai-pending
 * Body: { bundleId: number }
 * Completes Shopify product + discount for an AI bundle row created without shopifyBundleProductId
 * (used after bulk AI create: first bundle finishes in the form action, rest via sequential client POSTs).
 */
export async function action({ request }) {
  try {
    const { admin, session } = await shopify.authenticate.admin(request);

    if (request.method !== "POST") {
      return json({ success: false, error: "Method not allowed" }, { status: 405 });
    }

    const shop = session?.shop;
    if (!shop) {
      return json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    let body = {};
    try {
      body = await request.json();
    } catch (_) {
      return json({ success: false, error: "Invalid JSON body" }, { status: 400 });
    }

    const bundleId = parseInt(body?.bundleId, 10);
    if (!Number.isFinite(bundleId) || bundleId < 1) {
      return json({ success: false, error: "Invalid bundleId" }, { status: 400 });
    }

    const bundle = await prisma.bundle.findFirst({
      where: { id: bundleId, shop },
      include: { products: true },
    });

    if (!bundle) {
      return json({ success: false, error: "Bundle not found" }, { status: 404 });
    }

    if (bundle.bundleType !== "ai") {
      return json({ success: false, error: "Not an AI bundle" }, { status: 400 });
    }

    if (bundle.shopifyBundleProductId) {
      return json({
        success: true,
        title: bundle.title,
        alreadyDone: true,
      });
    }

    const ok = await createBundleDiscount(admin, bundle);
    if (!ok) {
      return json(
        { success: false, error: "Could not create Shopify product or discount for this bundle" },
        { status: 500 }
      );
    }

    const updated = await prisma.bundle.findUnique({
      where: { id: bundleId },
      include: { products: true },
    });

    return json({
      success: true,
      title: updated?.title || bundle.title,
    });
  } catch (e) {
    console.error("api.bundle.process-ai-pending:", e);
    return json(
      { success: false, error: e?.message || "Server error" },
      { status: 500 }
    );
  }
}
