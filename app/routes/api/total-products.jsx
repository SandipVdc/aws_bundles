// /app/routes/api/total-products.jsx
import { json } from "@remix-run/node";
import { authenticate } from "~/shopify.server";

export async function loader({ request }) {
  const { admin } = await authenticate.admin(request);

  const response = await admin.rest.get({ path: "products/count" });

  return json({ count: response.body.count });
}
