import { json, redirect } from "@remix-run/node";
import { useLoaderData } from "@remix-run/react";
import { useEffect } from "react";
import shopify from "../shopify.server";
import prisma from "../db.server.js";

/**
 * Handle billing/charge flow for Pro plan using Shopify REST API
 * GET with charge_id: Activate the charge
 * GET without charge_id: Check charge status or create new charge
 * 
 * Note: Currently in TEST MODE - charges won't bill merchants
 */
export async function loader({ request }) {
  try {
    const { session } = await shopify.authenticate.admin(request);
    if (!session?.shop || !session?.accessToken) {
      return json({ error: "Shop not found" }, { status: 401 });
    }
    const shop = session.shop;
    const accessToken = session.accessToken;
    const url = new URL(request.url);
    const chargeId = url.searchParams.get("charge_id");
    const planParam = url.searchParams.get("plan"); // may be missing in embedded redirects

    let shopPlan = await prisma.shopPlan.findUnique({
      where: { shop },
    });

    if (!shopPlan) {
      shopPlan = await prisma.shopPlan.create({
        data: { shop, plan: "free" },
      });
    }

    // =============================
    // Pricing knobs (easy to change)
    // =============================
    // In the future, set different prices:
    //   const STARTER_PRICE = "x.xx";
    //   const PRO_PRICE = "y.yy";
    const STARTER_PRICE = "9.00";
    const PRO_PRICE = "9.00";
    const TRIAL_DAYS = 14;

    // If `plan` query param is missing (common in embedded redirects),
    // fall back to the plan stored in DB (set by /app/plan action before redirect).
    const planType =
      planParam ||
      (shopPlan.plan === "starter" || shopPlan.plan === "pro" ? shopPlan.plan : "pro");
    const isStarter = planType === "starter";
    // Both Starter and Pro are billed $9/month (AI access still differs elsewhere in app)
    const planName = isStarter ? "Starter Plan - Bundles Curator" : "Pro Plan - Bundles Curator AI";
    const planPrice = isStarter ? STARTER_PRICE : PRO_PRICE;
    const desiredPlan = isStarter ? "starter" : "pro";

    // Case 1: charge_id in URL - Confirm the charge
    if (chargeId) {
      try {
        // For API versions >= 2021-01, Shopify auto-activates recurring charges after merchant approval.
        // Calling /activate can error with "The charge must be pending" if it's already active/cancelled.
        const checkResponse = await fetch(
          `https://${shop}/admin/api/2024-01/recurring_application_charges/${chargeId}.json`,
          {
            method: "GET",
            headers: {
              "Content-Type": "application/json",
              "X-Shopify-Access-Token": accessToken,
            },
          }
        );
        const checkData = await checkResponse.json();
        const charge = checkData?.recurring_application_charge;

        if (!charge) {
          return json({ error: "Charge not found" }, { status: 404 });
        }

        if (charge.status === "active") {
          // Prefer plan stored in DB (set when creating the charge) to avoid relying on return_url params.
          const latest = await prisma.shopPlan.findUnique({ where: { shop } });
          const planToSet =
            latest?.plan === "starter" || latest?.plan === "pro"
              ? latest.plan
              : desiredPlan;
          await prisma.shopPlan.update({
            where: { shop },
            data: {
              chargeId: String(chargeId),
              plan: planToSet,
              trialEndsAt: null,
            },
          });
          return redirect("/app/plan");
        }

        // If not active yet, show a helpful message (merchant may not have approved, or status propagation delay).
        return json(
          {
            error: `Charge is not active yet (status: ${charge.status}). Please return to the app after approving the charge.`,
            errors: checkData?.errors || null,
          },
          { status: 400 }
        );
      } catch (error) {
        console.error("Error confirming charge:", error);
        return json({ error: "Failed to confirm charge" }, { status: 500 });
      }
    }

    // Case 2: No charge_id - Check existing charge or create new one
    if (shopPlan.chargeId) {
      // Check charge status
      try {
        const checkResponse = await fetch(
          `https://${shop}/admin/api/2024-01/recurring_application_charges/${shopPlan.chargeId}.json`,
          {
            method: "GET",
            headers: {
              "Content-Type": "application/json",
              "X-Shopify-Access-Token": accessToken,
            },
          }
        );

        const checkData = await checkResponse.json();
        const charge = checkData?.recurring_application_charge;

        if (charge && charge.status === "active") {
          // Charge is active.
          // If user is trying to switch plans (starter <-> pro), cancel existing charge first,
          // then fall through to create a new charge for the requested planType.
          const desiredPlan = isStarter ? "starter" : "pro";
          const currentPlan = shopPlan.plan || "pro";
          if (currentPlan !== desiredPlan) {
            try {
              await fetch(
                `https://${shop}/admin/api/2024-01/recurring_application_charges/${shopPlan.chargeId}.json`,
                {
                  method: "DELETE",
                  headers: {
                    "Content-Type": "application/json",
                    "X-Shopify-Access-Token": accessToken,
                  },
                }
              );
            } catch (e) {
              console.error("Error cancelling existing charge for plan switch:", e);
            }
            await prisma.shopPlan.update({
              where: { shop },
              data: { chargeId: null, plan: "free" },
            });
            shopPlan.chargeId = null;
            shopPlan.plan = "free";
            // Fall through to create new charge
          } else {
            // Already subscribed to the desired plan — nothing to do.
            return redirect("/app/plan");
          }
        } else {
          // Charge is not active (cancelled or expired), clear it
          await prisma.shopPlan.update({
            where: { shop },
            data: { chargeId: null, plan: "free" },
          });
          // Fall through to create new charge
        }
      } catch (error) {
        console.error("Error checking charge status:", error);
        // Clear invalid charge ID
        await prisma.shopPlan.update({
          where: { shop },
          data: { chargeId: null },
        });
      }
    }

    // Case 3: Create new recurring charge
    try {
      const appUrl = process.env.SHOPIFY_APP_URL || url.origin;
      const returnUrl = `${appUrl}/app/billing?charge_id={charge_id}&plan=${planType}`;
      
      console.log("Creating charge with return_url:", returnUrl);
      
      const createResponse = await fetch(
        `https://${shop}/admin/api/2024-01/recurring_application_charges.json`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Shopify-Access-Token": accessToken,
          },
          body: JSON.stringify({
            recurring_application_charge: {
              name: planName,
              price: planPrice,
              return_url: returnUrl,
              trial_days: TRIAL_DAYS,
              test: true,
            },
          }),
        }
      );

      const createData = await createResponse.json();
      console.log("Charge creation response:", JSON.stringify(createData, null, 2));

      if (createData.errors) {
        console.error("Charge creation errors:", createData.errors);
        return json({ 
          error: "Failed to create charge",
          errors: createData.errors 
        }, { status: 400 });
      }

      const newCharge = createData?.recurring_application_charge;
      
      if (!newCharge) {
        console.error("No charge object in response:", createData);
        return json({ error: "Failed to create charge - no charge object" }, { status: 500 });
      }
      
      if (newCharge?.confirmation_url) {
        console.log("Charge created, confirmation_url:", newCharge.confirmation_url);
        
        // Store charge ID before redirecting
        try {
          await prisma.shopPlan.update({
            where: { shop },
            // Persist chosen plan immediately so UI reflects selection
            // and activation can trust DB over query params.
            data: { chargeId: String(newCharge.id), plan: desiredPlan },
          });
        } catch (dbError) {
          console.error("Error storing charge ID:", dbError);
          // Continue anyway, we can still redirect
        }

        // Return JSON with confirmation URL - let client handle redirect
        return json({ 
          confirmationUrl: newCharge.confirmation_url,
          chargeId: String(newCharge.id)
        });
      }

      console.error("No confirmation_url in charge response:", newCharge);
      return json({ 
        error: "Failed to create charge - no confirmation URL",
        charge: newCharge 
      }, { status: 500 });
    } catch (error) {
      console.error("Error creating charge:", error);
      return json({ 
        error: "Failed to create charge",
        message: error.message,
        stack: error.stack 
      }, { status: 500 });
    }
  } catch (error) {
    console.error("Billing loader error:", error);
    return json({ error: "Billing service error" }, { status: 500 });
  }
}

// Client component to handle redirect
export default function BillingPage() {
  const data = useLoaderData();
  
  useEffect(() => {
    if (data?.confirmationUrl) {
      // Use multiple methods to ensure redirect works
      const url = data.confirmationUrl;
      
      // Method 1: Try window.top.location (for embedded apps)
      try {
        if (window.top && window.top !== window.self) {
          window.top.location.href = url;
          return;
        }
      } catch (e) {
        console.warn("Cannot access window.top:", e);
      }
      
      // Method 2: Fallback to window.location
      window.location.href = url;
    }
  }, [data?.confirmationUrl]);
  
  if (data?.confirmationUrl) {
    return (
      <div style={{ padding: "50px", textAlign: "center", fontFamily: "sans-serif" }}>
        <h1>Redirecting to Payment Confirmation...</h1>
        <p>Please wait while we redirect you.</p>
        <p>If you are not redirected, <a href={data.confirmationUrl}>click here</a>.</p>
      </div>
    );
  }
  
  if (data?.error) {
    const errorItems = Array.isArray(data.errors)
      ? data.errors
      : (data.errors ? [data.errors] : []);
    return (
      <div style={{ padding: "50px", textAlign: "center", fontFamily: "sans-serif" }}>
        <h1>Error</h1>
        <p>{data.error}</p>
        {errorItems.length > 0 && (
          <ul>
            {errorItems.map((err, i) => (
              <li key={i}>{JSON.stringify(err)}</li>
            ))}
          </ul>
        )}
      </div>
    );
  }
  
  return (
    <div style={{ padding: "50px", textAlign: "center", fontFamily: "sans-serif" }}>
      <h1>Processing...</h1>
    </div>
  );
}
