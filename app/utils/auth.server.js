// File: app/utils/auth.server.js
import { json } from "@remix-run/node";
import shopify from "../shopify.server";

export const getAllProductData = async (request) => {
  
  try {
    const { admin } = await shopify.authenticate.admin(request);
    
    if (!admin) {
      console.log('getAllProductData: No admin access');
      throw new Response("Unauthorized", { status: 401 });
    }

    const QUERY = `
      query getAllProducts {
        products(first: 100) {
          nodes {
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
      }
    `;

    const result = await admin.graphql(QUERY);
    
    const parsed = await result.json();
    
    if (result.errors?.length) {
      console.error('getAllProductData: GraphQL errors:', result.errors);
      throw new Response("Failed to fetch product data", { status: 500 });
    }

    const products = parsed.data.products.nodes || [];

    // Fix: Assign the mapped result to a variable
    const transformedProducts = products.map(product => {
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
        primaryImage: images[0]?.url || "https://via.placeholder.com/300x300", // Added default image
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
    });

    return transformedProducts;
  } catch (error) {
    console.error('getAllProductData: Error occurred:', error);
    throw error;
  }
};