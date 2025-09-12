import { json } from "@remix-run/node";
import shopify  from "../shopify.server";

const DEFAULT_IMAGE_URL = "https://via.placeholder.com/200";

const fetchProductData = async (request, params) => {
  const { admin } = await shopify.authenticate.admin(request);
  if (!admin) {
    throw new Response("Unauthorized", { status: 401 });
  }

  const { id } = params;
  if (!id || typeof id !== "string") {
    throw new Response("Product ID is required and must be a string", { status: 400 });
  }

  const decodedId = decodeURIComponent(id);

  const QUERY = `
    query getProduct($id: ID!) {
      product(id: $id) {
        id
        title
        description
        handle
        status
        productType
        vendor
        tags
        images(first: 5) {
          nodes {
            url
            altText
            width
            height
          }
        }
        variants(first: 10) {
          nodes {
            id
            title
            availableForSale
            price
            compareAtPrice
            selectedOptions {
              name
              value
            }
          }
        }
        options {
          name
          values
        }
      }
    }
  `;

  const result = await admin.graphql(QUERY, { variables: { id: decodedId } });

  if (result.errors?.length) {
    throw new Response("Failed to fetch product data", { status: 500 });
  }

  const product = result?.data?.product;

  if (!product) {
    throw new Response("Product not found:", { status: 404 });
  }

  const images = product.images?.nodes || [];
  const variants = product.variants?.nodes || [];
  const primaryVariant = variants[0] || {};

  return {
    id: product.id,
    title: product.title,
    description: product.description,
    handle: product.handle,
    status: product.status,
    vendor: product.vendor,
    productType: product.productType,
    tags: product.tags,
    images: images.map(img => ({
      url: img.url,
      altText: img.altText,
      width: img.width,
      height: img.height,
    })),
    primaryImage: images[0]?.url || DEFAULT_IMAGE_URL,
    variants: variants.map(variant => ({
      id: variant.id,
      title: variant.title,
      availableForSale: variant.availableForSale,
      price: variant.price || "0.00",
      compareAtPrice: variant.compareAtPrice || null,
      selectedOptions: variant.selectedOptions || [],
    })),
    options: product.options || [],
    available: primaryVariant.availableForSale || false,
    price: primaryVariant.price || "0.00",
    compareAtPrice: primaryVariant.compareAtPrice || null,
  };
};

export const loader = async ({ request, params }) => {
  try {
    const data = await fetchProductData(request, params);
    return json(data);
  } catch (error) {
    console.error("Loader error:", error);
    if (error instanceof Response) throw error;
    return json({ error: "Internal server error", details: error.message }, { status: 500 });
  }
};

export const action = async ({ request, params }) => {
  try {
    const data = await fetchProductData(request, params);
    return json(data);
  } catch (error) {
    console.error("API error fetching product:", error);
    return json({ error: "Internal server error", details: error.message }, { status: 500 });
  }
};
