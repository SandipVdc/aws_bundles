import { json } from "@remix-run/node";
import prisma from "../db.server";

/**
 * POST /api/break-subscribe
 * Body: { shop, customerId, lines: [{ productVariantId (GID), quantity, currentPrice }], currencyCode }
 * Creates a subscription contract via Shopify SubscriptionContract API.
 * Requires customerId; uses customer's default payment method and address when possible.
 */
export async function action({ request }) {
  if (request.method !== "POST") {
    return json({ success: false, message: "Method not allowed" }, { status: 405 });
  }

  try {
    const body = await request.json();
    const { shop, customerId, lines, currencyCode = "USD" } = body;

    if (!shop) {
      return json({ success: false, message: "shop is required" }, { status: 400 });
    }
    if (!customerId) {
      return json({ success: false, message: "customerId is required. Please log in to subscribe." }, { status: 400 });
    }
    if (!lines || !Array.isArray(lines) || lines.length === 0) {
      return json({ success: false, message: "lines (variant IDs, quantity, price) are required" }, { status: 400 });
    }

    const session = await prisma.session.findFirst({ where: { shop } });
    if (!session?.accessToken) {
      return json({ success: false, message: "Shop session not found" }, { status: 401 });
    }

    const customerGid = String(customerId).startsWith("gid://") ? customerId : `gid://shopify/Customer/${customerId}`;
    const apiUrl = `https://${shop}/admin/api/2025-01/graphql.json`;

    const getCustomer = await fetch(apiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Shopify-Access-Token": session.accessToken,
      },
      body: JSON.stringify({
        query: `query getCustomer($id: ID!) {
          customer(id: $id) {
            id
            defaultAddress {
              firstName lastName address1 address2 city province country zip
            }
            paymentMethods(first: 5) {
              nodes { id }
            }
          }
        }`,
        variables: { id: customerGid },
      }),
    });
    const customerData = await getCustomer.json();
    const customer = customerData?.data?.customer;
    if (!customer) {
      return json({ success: false, message: "Customer not found" }, { status: 400 });
    }

    const paymentMethodId = customer.paymentMethods?.nodes?.[0]?.id;
    const addr = customer.defaultAddress;
    if (!paymentMethodId) {
      return json({ success: false, message: "Please add a payment method in your account to subscribe." }, { status: 400 });
    }
    if (!addr?.address1 || !addr?.country) {
      return json({ success: false, message: "Please add a default shipping address in your account to subscribe." }, { status: 400 });
    }

    const nextBilling = new Date();
    nextBilling.setMonth(nextBilling.getMonth() + 1);
    const nextBillingDate = nextBilling.toISOString().slice(0, 10);

    const subscriptionLines = lines.map((l) => ({
      line: {
        productVariantId: String(l.productVariantId || l.id).startsWith("gid://") ? l.productVariantId || l.id : `gid://shopify/ProductVariant/${l.id}`,
        quantity: parseInt(l.quantity, 10) || 1,
        currentPrice: parseFloat(l.currentPrice) || 0,
      },
    }));

    const mutation = `mutation subscriptionContractAtomicCreate($input: SubscriptionContractAtomicCreateInput!) {
      subscriptionContractAtomicCreate(input: $input) {
        contract { id }
        userErrors { field message }
      }
    }`;

    const input = {
      customerId: customerGid,
      currencyCode: currencyCode.toUpperCase(),
      nextBillingDate,
      lines: subscriptionLines,
      contract: {
        status: "ACTIVE",
        paymentMethodId,
        billingPolicy: { interval: "MONTH", intervalCount: 1 },
        deliveryPolicy: { interval: "MONTH", intervalCount: 1 },
        deliveryPrice: "0",
        deliveryMethod: {
          shipping: {
            address: {
              firstName: addr.firstName || "",
              lastName: addr.lastName || "",
              address1: addr.address1 || "",
              address2: addr.address2 || "",
              city: addr.city || "",
              province: addr.province || "",
              country: addr.country || "",
              zip: addr.zip || "",
            },
          },
        },
      },
    };

    const res = await fetch(apiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Shopify-Access-Token": session.accessToken,
      },
      body: JSON.stringify({ query: mutation, variables: { input } }),
    });
    const data = await res.json();
    const payload = data?.data?.subscriptionContractAtomicCreate;

    if (payload?.userErrors?.length) {
      return json({
        success: false,
        message: payload.userErrors.map((e) => e.message).join("; "),
        userErrors: payload.userErrors,
      }, { status: 422 });
    }
    if (payload?.contract?.id) {
      return json({ success: true, contractId: payload.contract.id, message: "Subscription created." });
    }
    return json({ success: false, message: "Subscription creation failed." }, { status: 500 });
  } catch (err) {
    console.error("Break subscribe API error:", err);
    return json({ success: false, message: err.message || "Server error" }, { status: 500 });
  }
}
