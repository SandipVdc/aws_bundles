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

export function formatPrice(price, currency = 'USD', locale = 'en-US') {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: currency,
  }).format(price || 0);
}

// Get shop currency from Shopify - checks URL params first, then shop default
export async function getShopCurrency(request, shop) {
  try {
    // First, check URL parameters for currency (customer may have selected a currency)
    if (request) {
      const url = new URL(request.url);
      const currencyParam = url.searchParams.get('currency');
      if (currencyParam) {
        return currencyParam.toUpperCase();
      }
    }

    const session = await prisma.session.findFirst({
      where: { shop: shop }
    });

    if (!session || !session.accessToken) {
      return 'USD'; // Default fallback
    }

    // Try to get market currency first (presentment currency)
    const MARKET_QUERY = `
      query {
        markets(first: 1) {
          nodes {
            currencyCode
          }
        }
        shop {
          currencyCode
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
      body: JSON.stringify({ query: MARKET_QUERY })
    });

    if (!response.ok) {
      return 'USD';
    }

    const result = await response.json();
    
    // Try market currency first, fallback to shop currency
    const marketCurrency = result?.data?.markets?.nodes?.[0]?.currencyCode;
    const shopCurrency = result?.data?.shop?.currencyCode;
    
    return marketCurrency || shopCurrency || 'USD';
  } catch (error) {
    console.error('Error fetching shop currency:', error);
    return 'USD';
  }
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

    const PRODUCT_QUERY = `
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
          options { name values }
          sellingPlanGroups(first: 5) { nodes { sellingPlans(first: 10) { nodes { id name } } } }
        }
      }
    `;

    const VARIANTS_QUERY = `
      query getProductVariants($id: ID!, $after: String) {
        product(id: $id) {
          variants(first: 100, after: $after) {
            pageInfo { hasNextPage endCursor }
            nodes {
              id
              title
              availableForSale
              price
              compareAtPrice
              selectedOptions { name value }
            }
          }
        }
      }
    `;

    const apiUrl = `https://${shop}/admin/api/2025-01/graphql.json`;

    async function shopifyGraphql(query, variables) {
      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Shopify-Access-Token': session.accessToken,
        },
        body: JSON.stringify({ query, variables }),
      });
      if (!response.ok) return { data: null, errors: [{ message: response.statusText || 'Request failed' }] };
      return await response.json();
    }

    const productRes = await shopifyGraphql(PRODUCT_QUERY, { id: productId });
    if (productRes?.errors?.length) return getFallbackProduct(productId);
    const product = productRes?.data?.product;
    if (!product) return getFallbackProduct(productId);

    // Fetch ALL variants (pagination). Shopify caps at 250 variants per product in many stores,
    // but we guard anyway.
    let variants = [];
    let after = null;
    for (let page = 0; page < 10; page++) {
      const vRes = await shopifyGraphql(VARIANTS_QUERY, { id: productId, after });
      if (vRes?.errors?.length) break;
      const vConn = vRes?.data?.product?.variants;
      const nodes = vConn?.nodes || [];
      variants = variants.concat(nodes);
      if (!vConn?.pageInfo?.hasNextPage) break;
      after = vConn?.pageInfo?.endCursor || null;
      if (!after) break;
      if (variants.length >= 500) break;
    }

    const images = product.images?.nodes || [];
    const primaryVariant = variants[0] || {};
    const sellingPlanGroups = product.sellingPlanGroups?.nodes || [];
    const firstSellingPlan = sellingPlanGroups[0]?.sellingPlans?.nodes?.[0] || null;

    const primaryVariantId = primaryVariant.id || null;
    const primaryVariantNumericId = primaryVariantId ? String(primaryVariantId).split('/').pop() : null;

    const normalizedVariants = variants.map((v) => {
      const selectedOptions = v.selectedOptions || [];
      const optionLabel = selectedOptions
        .filter((o) => o && o.name && o.name !== 'Title')
        .map((o) => o.value)
        .filter(Boolean)
        .join(' / ');
      return {
        id: v.id,
        title: v.title,
        optionLabel: optionLabel || v.title,
        availableForSale: !!v.availableForSale,
        price: v.price,
        compareAtPrice: v.compareAtPrice,
        selectedOptions,
      };
    });

    const inStock = normalizedVariants.some((v) => v.availableForSale);

    return {
      id: product.id,
      title: product.title,
      price: primaryVariant.price || "0.00",
      primaryImage: images[0]?.url || "https://cdn.shopify.com/s/files/1/0757/9955/files/placeholder-images-product-1_large.png",
      handle: product.handle,
      status: product.status,
      variantId: primaryVariantId,
      variantNumericId: primaryVariantNumericId,
      sellingPlanId: firstSellingPlan?.id || null,

      // Extra fields used by storefront bundle/break rendering
      variants: normalizedVariants,
      options: product.options || [],
      inStock,
    };
  } catch (error) {
    return getFallbackProduct(productId);
  }
}

// Fetch product collections from Shopify
export async function fetchProductCollections(request, productId, shop) {
  try {
    if (!productId) {
      return [];
    }

    const session = await prisma.session.findFirst({
      where: { shop: shop }
    });

    if (!session || !session.accessToken) {
      return [];
    }

    // Normalize product ID to GID format if needed
    let normalizedProductId = productId;
    if (!productId.includes('gid://')) {
      // If it's just a numeric ID, convert to GID format
      normalizedProductId = `gid://shopify/Product/${productId}`;
    }

    const QUERY = `
      query getProductCollections($id: ID!) {
        product(id: $id) {
          id
          collections(first: 250) {
            edges {
              node {
                id
                title
                handle
              }
            }
          }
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
        variables: { id: normalizedProductId }
      })
    });

    if (!response.ok) {
      console.error('Error fetching product collections:', response.statusText);
      return [];
    }

    const result = await response.json();
    if (result.errors?.length) {
      console.error('GraphQL errors fetching product collections:', result.errors);
      return [];
    }

    const product = result?.data?.product;
    if (!product || !product.collections) {
      return [];
    }

    // Return array of collection IDs
    return product.collections.edges.map(edge => edge.node.id) || [];
  } catch (error) {
    console.error('Error fetching product collections:', error);
    return [];
  }
} 