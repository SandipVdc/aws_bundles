// app/routes/api.shopify.jsx
import { json } from "@remix-run/node";
import { authenticate } from "~/shopify.server";

export async function loader() {
  return json({ message: "Use POST for GraphQL requests." });
}

export async function action({ request }) {
  try {
    const { admin } = await authenticate.admin(request);
    const { query, variables } = await request.json();

    if (!query) {
      return json({ error: "Missing GraphQL query or mutation" }, { status: 400 });
    }

    // Send to Shopify
    const response = await admin.graphql(query, { variables });
    const data = await response.json();

    // Handle Shopify GraphQL user errors or top-level errors
    if (data.errors) {
      return json({ success: false, errors: data.errors }, { status: 400 });
    }

    return json({ success: true, data: data.data });
  } catch (error) {
    console.error("Shopify GraphQL Error:", error);
    return json({ success: false, error: error.message }, { status: 500 });
  }
}
