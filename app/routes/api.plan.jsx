import { json } from "@remix-run/node";
import prisma from "../db.server";
import shopify from "../shopify.server";

/**
 * GET: Return current shop plan (free | pro) and trial info.
 * Creates ShopPlan with plan "free" if none exists.
 */
export async function loader({ request }) {
  try {
    const { session } = await shopify.authenticate.admin(request);
    if (!session?.shop) {
      return json({ error: "Shop not found" }, { status: 401 });
    }
    const shop = session.shop;

    let shopPlan = await prisma.shopPlan.findUnique({
      where: { shop },
    });

    if (!shopPlan) {
      shopPlan = await prisma.shopPlan.create({
        data: { shop, plan: "free" },
      });
    }

    const now = new Date();
    const isPro = shopPlan.plan === "pro";
    const trialEndsAt = shopPlan.trialEndsAt ? new Date(shopPlan.trialEndsAt) : null;
    const inTrial = trialEndsAt && trialEndsAt > now;
    const canUseAi = isPro || inTrial;

    return json({
      plan: shopPlan.plan,
      trialEndsAt: shopPlan.trialEndsAt,
      canUseAi,
      inTrial,
    });
  } catch (err) {
    console.error("api.plan loader:", err);
    return json({ error: "Failed to load plan" }, { status: 500 });
  }
}

/**
 * POST: Set plan, start trial, or cancel plan.
 * Body: { plan?: "free" | "pro", startTrial?: boolean, cancelPlan?: boolean }
 * - startTrial: true → plan "pro", trialEndsAt = now + 14 days.
 * - cancelPlan: true → plan "free", trialEndsAt = null.
 * - plan: "free" | "pro" → set plan (free clears trialEndsAt).
 */
export async function action({ request }) {
  if (request.method !== "POST") {
    return json({ error: "Method not allowed" }, { status: 405 });
  }
  try {
    const { session } = await shopify.authenticate.admin(request);
    if (!session?.shop) {
      return json({ error: "Shop not found" }, { status: 401 });
    }
    const shop = session.shop;

    const body = await request.json().catch(() => ({}));
    const { plan, startTrial, cancelPlan } = body;

    let shopPlan = await prisma.shopPlan.findUnique({
      where: { shop },
    });

    if (!shopPlan) {
      shopPlan = await prisma.shopPlan.create({
        data: { shop, plan: "free" },
      });
    }

    if (startTrial === true) {
      const trialEndsAt = new Date();
      trialEndsAt.setDate(trialEndsAt.getDate() + 14);
      shopPlan = await prisma.shopPlan.update({
        where: { shop },
        data: { plan: "pro", trialEndsAt },
      });
      return json({
        success: true,
        plan: shopPlan.plan,
        trialEndsAt: shopPlan.trialEndsAt,
      });
    }

    if (cancelPlan === true || plan === "free") {
      shopPlan = await prisma.shopPlan.update({
        where: { shop },
        data: { plan: "free", trialEndsAt: null },
      });
      return json({
        success: true,
        plan: shopPlan.plan,
        trialEndsAt: shopPlan.trialEndsAt,
        cancelled: true,
      });
    }

    if (plan === "pro") {
      shopPlan = await prisma.shopPlan.update({
        where: { shop },
        data: { plan: "pro", trialEndsAt: shopPlan.trialEndsAt },
      });
      return json({
        success: true,
        plan: shopPlan.plan,
        trialEndsAt: shopPlan.trialEndsAt,
      });
    }

    return json({ error: "Invalid body: use plan, startTrial, or cancelPlan" }, { status: 400 });
  } catch (err) {
    console.error("api.plan action:", err);
    return json({ error: "Failed to update plan" }, { status: 500 });
  }
}
