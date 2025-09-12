import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

function getFallbackProduct(productId) {
  return {
    id: productId,
    title: `Product ${productId}`,
    price: "29.99",
    primaryImage: "https://cdn.shopify.com/s/files/1/0757/9955/files/placeholder-images-product-1_large.png",
    handle: `product-${productId}`,
    status: "ACTIVE"
  };
}

export function formatPrice(price) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(price || 0);
}

export function calculateDiscountedPrice(originalPrice, quantity, discount, discountType) {
  let discountedPrice = originalPrice;
  if (discountType === "fixed") {
    discountedPrice = Math.max(0, originalPrice - parseFloat(discount || 0));
  } else if (discountType === "percent") {
    discountedPrice = originalPrice * (1 - parseFloat(discount || 0) / 100);
  }
  return discountedPrice * parseInt(quantity || 1);
}

export async function fetchProductDetails(request, productId, shop) {
  try {
    if (!productId) {
      return getFallbackProduct(productId);
    }

    const session = await prisma.session.findFirst({
      where: { shop: shop }
    });

    if (!session || !session.accessToken) {
      return getFallbackProduct(productId);
    }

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
          images(first: 5) { nodes { url altText width height } }
          variants(first: 10) { nodes { id title availableForSale price compareAtPrice selectedOptions { name value } } }
          options { name values }
          sellingPlanGroups(first: 5) { nodes { sellingPlans(first: 10) { nodes { id name } } } }
        }
      }
    `;

    const apiUrl = `https://${shop}/admin/api/2025-01/graphql.json`;

    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Shopify-Access-Token': session.accessToken,
      },
      body: JSON.stringify({
        query: QUERY,
        variables: { id: productId }
      })
    });

    if (!response.ok) {
      return getFallbackProduct(productId);
    }

    const result = await response.json();
    if (result.errors?.length) {
      return getFallbackProduct(productId);
    }

    const product = result?.data?.product;
    if (!product) {
      return getFallbackProduct(productId);
    }

    const images = product.images?.nodes || [];
    const variants = product.variants?.nodes || [];
    const primaryVariant = variants[0] || {};
    const sellingPlanGroups = product.sellingPlanGroups?.nodes || [];
    const firstSellingPlan = sellingPlanGroups[0]?.sellingPlans?.nodes?.[0] || null;

    const primaryVariantId = primaryVariant.id || null;
    const primaryVariantNumericId = primaryVariantId ? String(primaryVariantId).split('/').pop() : null;

    return {
      id: product.id,
      title: product.title,
      price: primaryVariant.price || "0.00",
      primaryImage: images[0]?.url || "https://cdn.shopify.com/s/files/1/0757/9955/files/placeholder-images-product-1_large.png",
      handle: product.handle,
      status: product.status,
      variantId: primaryVariantId,
      variantNumericId: primaryVariantNumericId,
      sellingPlanId: firstSellingPlan?.id || null
    };
  } catch (error) {
    return getFallbackProduct(productId);
  }
} 