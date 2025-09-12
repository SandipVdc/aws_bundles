import {shopify} from "../shopify.server";

export async function fetchProducts(request) {
  const { admin } = await shopify.authenticate.admin(request);
  const url = new URL(request.url);
  const search = url.searchParams.get("q") || "";

  const response = await admin.graphql(`
    {
      products(first: 10, query: "${search}") {
        nodes {
          id
          title
        }
      }
    }
  `);

  const parsed = await response.json();
  return parsed.data.products.nodes;
}
