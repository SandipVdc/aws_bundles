import { json } from "@remix-run/node";
import shopify from "../shopify.server";

export async function loader({ request }) {
  try {
    const { admin } = await shopify.authenticate.admin(request);

    const filesQuery = `
      query {
        files(query: "media_type:IMAGE", first: 50) {
          edges {
            node {
              id
              ... on MediaImage {
                image { url width height }
                alt
              }
            }
          }
        }
      }
    `;

    const resp = await admin.graphql(filesQuery);
    const data = await resp.json();
    const edges = data?.data?.files?.edges || [];

    const files = edges
      .map((e) => e.node)
      .filter((n) => n?.image?.url)
      .map((n) => ({
        id: n.id,
        url: n.image.url,
        width: n.image.width,
        height: n.image.height,
        alt: n.alt || "",
      }));

    return json({ success: true, files });
  } catch (error) {
    console.error("api.shopify-files error:", error);
    return json({ success: false, files: [], error: error?.message }, { status: 500 });
  }
}
