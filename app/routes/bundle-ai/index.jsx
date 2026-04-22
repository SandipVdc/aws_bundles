import { json } from "@remix-run/node";
import crypto from "crypto";
import { shopifyApi, LATEST_API_VERSION } from "@shopify/shopify-api";
import { PrismaClient } from "@prisma/client";
import shopify from "../../shopify.server";
import plusImage from "../../routes/bundle-ai/assets/Plus2x.png";


const prisma = new PrismaClient();

function buildMessage(url) {
  // keep exact order as received
  const rawQuery = url.search.startsWith("?") ? url.search.slice(1) : url.search;
  return rawQuery
    .split("&")
    .filter((kv) => !kv.startsWith("signature="))
    .join("&");
}

function validateProxySignature(url) {
  const secret = process.env.SHOPIFY_API_SECRET;
  const signature = url.searchParams.get("signature");
  if (!signature) return false;
  const message = buildMessage(url);

  const digest = crypto
    .createHmac("sha256", secret)
    .update(message, "utf8")
    .digest("hex");

  if (message && signature && digest && digest.length === signature.length) {
    return true;
  } else {
    return false;
  }
}


async function fetchProductDetails(request, productId) {
  const url = new URL(request.url);
  const shop = url.searchParams.get("shop");

  try {
    const session = await prisma.session.findFirst({ where: { shop } });
    if (!session?.accessToken) {
      console.warn(`No token found for shop: ${shop}`);
      return getFallbackProduct(productId);
    }

    const apiUrl = `https://${shop}/admin/api/2025-01/graphql.json`;

    async function shopifyGraphql(query, variables) {
      const response = await fetch(apiUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Shopify-Access-Token": session.accessToken,
        },
        body: JSON.stringify({ query, variables }),
      });
      return await response.json();
    }

    const PRODUCT_QUERY = `
      query getProductBase($id: ID!) {
        product(id: $id) {
          id
          title
          handle
          status
          images(first: 5) { nodes { url altText } }
          sellingPlanGroups(first: 5) {
            nodes { sellingPlans(first: 10) { nodes { id name } } }
          }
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
              sku
              price
              compareAtPrice
              availableForSale
              inventoryQuantity
              selectedOptions { name value }
            }
          }
        }
      }
    `;

    const baseRes = await shopifyGraphql(PRODUCT_QUERY, { id: productId });
    const product = baseRes?.data?.product;
    if (!product) return getFallbackProduct(productId);

    const image = product.images?.nodes?.[0];

    let allVariants = [];
    let after = null;
    for (let page = 0; page < 10; page++) {
      const vRes = await shopifyGraphql(VARIANTS_QUERY, { id: productId, after });
      const conn = vRes?.data?.product?.variants;
      const nodes = conn?.nodes || [];
      allVariants = allVariants.concat(nodes);
      if (!conn?.pageInfo?.hasNextPage) break;
      after = conn?.pageInfo?.endCursor || null;
      if (!after) break;
      if (allVariants.length >= 500) break;
    }

    // ⭐ Convert Shopify variant GIDs → numeric variant IDs; use selectedOptions for product-specific option label
    const variants = allVariants.map((v) => {
      const selectedOptions = v.selectedOptions || [];
      const optionLabel = selectedOptions.length > 0
        ? selectedOptions.map((o) => o.value).join(" / ")
        : (v.title || "Default");
      return {
        id: v.id,
        variantNumericId: v.id.replace("gid://shopify/ProductVariant/", ""),
        title: v.title,
        optionLabel,
        selectedOptions,
        sku: v.sku,
        price: Number(v.price || 0),
        compareAtPrice: Number(v.compareAtPrice || 0),
        availableForSale: v.availableForSale,
        inventoryQuantity: v.inventoryQuantity,
      };
    }) || [];

    const firstVariant = variants[0] || {};
    const sellingPlanGroups = product.sellingPlanGroups?.nodes || [];
    const firstSellingPlan = sellingPlanGroups[0]?.sellingPlans?.nodes?.[0] || null;
    const sellingPlanId = firstSellingPlan?.id || null;

    // ⭐ FINAL RETURN OBJECT
    return {
      id: product.id,
      productNumericId: product.id.replace("gid://shopify/Product/", ""),

      title: product.title,
      handle: product.handle,
      status: product.status,

      // ⭐ Real price will now show
      price: Number(firstVariant.price || 0),
      compareAtPrice: Number(firstVariant.compareAtPrice || 0),

      // ⭐ Full variant list included — FREE GIFT 
      variants,
      firstVariantNumericId: firstVariant.variantNumericId || null,
      sellingPlanId,

      primaryImage:
        image?.url ||
        "https://cdn.shopify.com/s/files/1/0757/9955/files/placeholder-images-product-1_large.png",
    };

  } catch (error) {
    console.error("Error fetching product details:", error);
    return getFallbackProduct(productId);
  }
}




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

function formatPrice(price, currency = 'USD', locale = 'en-US') {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: currency,
  }).format(price || 0);
}

// Get shop currency helper - checks URL params first, then market, then shop default
async function getShopCurrency(request, shop) {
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
      return 'USD';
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

function calculateDiscountedPrice(originalPrice, quantity, discount, discountType) {
  let discountedPrice = originalPrice;

  if (discountType === "fixed") {
    discountedPrice = Math.max(0, originalPrice - parseFloat(discount || 0));
  } else if (discountType === "percent") {
    discountedPrice = originalPrice * (1 - parseFloat(discount || 0) / 100);
  }

  return discountedPrice * parseInt(quantity || 1);
}


async function generateBreakCollectionHTML(request, shop, breakCollection, currency = 'USD', currentProductId = null) {
  if (!breakCollection || breakCollection.length === 0) {
    return `
      <div class="no-data">
        <h2>No Break Collections Found</h2>
        <p>Shop: ${shop}</p>
        <p>No break collections available for this shop.</p>
      </div>
    `;
  }

  // Helper function to normalize collection/product ID (extract numeric part from GID)
  const normalizeId = (id) => {
    if (!id) return null;
    const idStr = String(id).trim();
    if (idStr.includes('/Collection/')) {
      return idStr.split('/Collection/')[1].trim();
    }
    if (idStr.includes('/Product/')) {
      return idStr.split('/Product/')[1].trim();
    }
    return idStr;
  };

  // Helper function to fetch collection products from API
  const fetchCollectionProductsFromAPI = async (collectionId) => {
    try {
      const url = new URL(request.url);
      const baseUrl = `${url.protocol}//${url.host}`;
      const shopParam = url.searchParams.get("shop") || shop;
      const apiUrl = `${baseUrl}/api/collection-products?collectionId=${encodeURIComponent(collectionId)}&shop=${encodeURIComponent(shopParam)}`;
      
      const headers = new Headers();
      request.headers.forEach((value, key) => {
        headers.set(key, value);
      });
      
      const response = await fetch(apiUrl, {
        method: 'GET',
        headers: headers
      });
      
      if (!response.ok) {
        console.error(`Failed to fetch collection products for ${collectionId}:`, response.status, response.statusText);
        return [];
      }
      
      const data = await response.json();
      if (data.success && data.products) {
        const productIds = data.products.map(p => normalizeId(p.id));
        console.log(`✅ Fetched ${productIds.length} products from collection ${collectionId}`);
        return productIds;
      }
      console.warn(`⚠️ No products found in collection ${collectionId}`);
      return [];
    } catch (error) {
      console.error(`Error fetching collection products for ${collectionId}:`, error);
      return [];
    }
  };

  return `
    <style>
      .carousel-container {
        position: relative;
        overflow-x: hidden;
        overflow-y: visible;
        padding: 0 20px;
      }
      
      .carousel-wrapper {
        overflow-x: hidden;
        overflow-y: visible;
        padding-top: 14px;
      }
      
      .carousel-track {
        display: flex;
        transition: transform 0.3s ease !important;
        margin: 0;
        padding: 0;
        width: 100%;
        flex-wrap: nowrap;
      }
      
      .carousel-item {
        flex: 0 0 100% !important;
        min-width: 0;
        margin: 0;
        box-sizing: border-box;
        width: 100% !important;
        max-width: 100% !important;
      }
      
      .carousel-btn {
        position: absolute;
        top: 50%;
        transform: translateY(-50%);
        background: white;
        border: 1px solid #e1e3e5;
        border-radius: 50%;
        width: 40px;
        height: 40px;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        z-index: 10;
        box-shadow: 0 2px 8px rgba(0,0,0,0.1);
      }
      
      .carousel-btn:hover {
        background: #f5f5f5;
      }
      
      .carousel-btn.disabled {
        opacity: 0.3;
        cursor: not-allowed;
      }
      
      .carousel-btn-prev {
        left: 0;
      }
      
      .carousel-btn-next {
        right: 0;
      }
      
      /* Responsive styling for break items */
      .break-item {
        --card-pad: 10px;
        padding: var(--card-pad);
      }
      
      .break-header h4 {
        font-size: 18px;
        margin: 0 0 4px 0;
        line-height: 1.3;
      }
      
     
      .product-details {
        display: flex;
        gap: 12px;
        align-items: flex-start;
      }
      
      .product-thumbnail {
        width: 60px;
        height: 60px;
        object-fit: cover;
        border-radius: 6px;
        flex-shrink: 0;
      }
      
      .product-info {
        flex: 1;
        min-width: 0;
      }
      
      .product-info h6 {
        font-size: 14px;
        margin: 0 0 6px 0;
        line-height: 1.3;
        overflow: hidden;
        text-overflow: ellipsis;
        display: -webkit-box;
        -webkit-line-clamp: 2;
        -webkit-box-orient: vertical;
      }
      
      .price-section {
        display: flex;
        flex-direction:column-reverse;
        flex-wrap: wrap;
        gap: 6px;
        align-items: start;
        margin-bottom: 8px;
        font-size: 13px;
      }
      
      .discount-badge {
        font-size: 11px;
        padding: 2px 6px;
        border-radius: 4px;
        white-space: nowrap;
      }
      
      .discounted-price {
        font-weight: 600;
        font-size: 14px;
      }
      
      .original-price {
        text-decoration: line-through;
        opacity: 0.6;
        font-size: 12px;
      }
      
      .price {
        font-weight: 600;
        font-size: 14px;
      }
      
      .variants-dropdown select,
      .variant-select {
        width: 100%;
        padding: 6px 8px;
        font-size: 13px;
        border: 1px solid #ddd;
        border-radius: 4px;
        background: white;
        margin-bottom: 4px;
      }
      
      .status-badge {
        font-size: 12px;
        padding: 4px 8px;
        border-radius: 4px;
        white-space: nowrap;
      }
      
.status-badge-label{
        font-size: 12px;
        padding: 4px 8px;
        white-space: nowrap;
}
      .free-shipping-banner-break{
        padding: 0px 12px;
        /* Make banner full-width inside padded card */
        margin: 8px calc(-1 * var(--card-pad, 0px));
        width: calc(100% + (2 * var(--card-pad, 0px)));
        box-sizing: border-box;
        font-size: 13px;
        font-weight: 500;
       
      }
      
      .quantity-offers-list {
        font-size: 12px;
        line-height: 1.4;
      }
      
      @media (max-width: 1200px) {
        .carousel-item {
          flex: 0 0 100%;
        }
      }
      
      @media (max-width: 873px) {
        .carousel-container {
          padding: 0 44px;
        }
        
        .carousel-item {
          flex: 0 0 100%;
          margin: 0;
        }
        
        .carousel-btn {
          width: 32px;
          height: 32px;
        }
        
        .break-item {
          padding: 10px;
        }
        
        .break-header h4 {
          font-size: 16px;
        }
        
        .product-thumbnail {
          width: 50px;
          height: 50px;
        }
        
        .product-info h6 {
          font-size: 13px;
        }
        
        .price-section {
          font-size: 12px;
        }
        
        .discounted-price {
          font-size: 13px;
        }
        
        .variants-dropdown select,
        .variant-select {
          font-size: 12px;
          padding: 5px 6px;
        }
        
        .quantity-offers-list {
          font-size: 11px;
        }
          
      }
      
      @media (max-width: 480px) {
        .break-header h4 {
          font-size: 15px;
        }
        
        .product-thumbnail {
          width: 45px;
          height: 45px;
        }
        
        .product-info h6 {
          font-size: 11px;
        }
        
        .price-section {
          font-size: 11px;
        }
        
        .discount-badge {
          font-size: 10px;
          padding: 2px 4px;
        }
        
        .add-to-cart-btn {
          font-size: 13px !important;
          padding: 6px 12px !important;
        }
        
        .quantity-offers-list {
          font-size: 10px;
        }
      }
    /* Add these media queries to both files (after the existing @media queries) */

/* Extra small mobile devices (320px) */
@media (max-width: 360px) {
  .carousel-container {
    padding: 0 38px;
  }
  
  .carousel-btn {
    width: 28px;
    height: 28px;
  }
  
  .carousel-btn svg {
    width: 16px;
    height: 16px;
  }
  
  /* Break/Bundle items */
  .break-item,
  .bundle-item {
    padding: 8px;
  }
  
  .break-header h4,
  .bundle-header h4 {
    font-size: 14px;
    margin-bottom: 3px;
  }
  
  .bundle-header .subtitle {
    font-size: 12px;
  }
  
  .status-badge, .status-badge-label {
    font-size: 10px;
    padding: 3px 6px;
  }
  
  /* Product items */
  .product-item {
    padding: 8px;
  }
  
  .product-thumbnail {
    width: 40px;
    height: 40px;
  }
  
  .product-info h6 {
    font-size: 11px;
    margin-bottom: 4px;
  }
  
  .price-section {
    font-size: 10px;
    gap: 4px;
    margin-bottom: 6px;
  }
  
  .discounted-price {
    font-size: 12px;
  }
  
  .original-price {
    font-size: 10px;
  }
  
  .price {
    font-size: 12px;
  }
  
  .discount-badge {
    font-size: 9px;
    padding: 2px 4px;
  }
  
  /* Variants dropdown */
  .variants-dropdown select,
  .variant-select {
    font-size: 11px;
    padding: 4px 6px;
  }
  
  /* Banners */
  .free-shipping-banner,
  .free-gift-banner {
    padding: 6px 8px;
    margin-top:15px;
    font-size: 11px;
  }
  
  /* Quantity offers */
  .quantity-offers-list {
    font-size: 9px;collections-container
    padding: 6px 10px !important;
    border-radius: 4px !important;
  }
  
  /* Bottom section with total and button */
  .break-item > div:last-child,
  .bundle-item > div:last-child {
    gap: 8px !important;
    margin-top: 6px !important;
  }
  
  .break-item > div:last-child span:first-child,
  .bundle-item > div:last-child span:first-child {
    font-size: 14px !important;
  }
  
  /* Subscribe section */
  .break-item > div:nth-last-child(1) div,
  .bundle-item > div:nth-last-child(1) div {
    gap: 8px !important;
  }
  
  .subscribe-btn {
    font-size: 12px !important;
    padding: 6px 10px !important;
  }
  
  /* Plus icon between products - matches preview style */
  .plus-icon svg {
    width: 20px;
    height: 20px;
  }
  
  .product-details {
    gap: 8px;
  }
}

/* Ultra small devices (320px and below) */
@media (max-width: 320px) {
  .carousel-container {
    padding: 0 16px;
  }
  
  .carousel-btn {
    width: 24px;
    height: 24px;
  }
  
  .carousel-btn svg {
    width: 14px;
    height: 14px;
  }
  
  .break-header h4,
  .bundle-header h4 {
    font-size: 13px;
  }
  
  .product-info h6 {
    font-size: 10px;
  }
  
  .add-to-cart-btn {
    font-size: 11px !important;
    padding: 5px 8px !important;
  }
  
  .product-thumbnail {
    width: 35px;
    height: 35px;
  }
}
    </style>
    
    <div class="collections-container">
      <h1 class="page-title">Break Collections</h1>
      ${await Promise.all(breakCollection.map(async (collection) => {
    const colorSettings = collection.colorSettings || {};
    const placement = collection.placement || 'allProducts';
    const selectedItemIds = collection.selectedItemIds || [];
    const selectedItemIdsJson = JSON.stringify(selectedItemIds);
    
    // For "selectedCollections" placement: fetch products from selected collections
    let allowedProductIds = null; // null = API failed or no check needed, let client-side handle
    if (placement === 'selectedCollections') {
      if (!currentProductId) {
        console.log(`❌ BreakCollection ${collection.id}: selectedCollections requires product ID, hiding`);
        return '';
      }
      if (!selectedItemIds.length) {
        console.log(`❌ BreakCollection ${collection.id}: No selected collections, hiding`);
        return '';
      }
      console.log(`🔍 BreakCollection ${collection.id}: Fetching products from selected collections`, {
        selectedItemIds
      });
      
      try {
        const allCollectionProducts = await Promise.all(
          selectedItemIds.map(collectionId => fetchCollectionProductsFromAPI(collectionId))
        );
        allowedProductIds = [...new Set(allCollectionProducts.flat())].map(id => String(id).trim()).filter(Boolean);
        console.log(`✅ BreakCollection ${collection.id}: Fetched ${allowedProductIds.length} products from collections`);
        
        if (allowedProductIds.length === 0) {
          console.log(`⚠️ BreakCollection ${collection.id}: No products in collections (API might have failed), letting client-side handle`);
          allowedProductIds = null; // Let client-side filter
        } else {
          const normalizedCurrentProductId = normalizeId(currentProductId);
          if (!normalizedCurrentProductId) {
            console.log(`❌ BreakCollection ${collection.id}: Could not normalize currentProductId, hiding`);
            return '';
          }
          const norm = String(normalizedCurrentProductId).trim();
          const isIn = allowedProductIds.some((id) => {
            const a = String(id).trim();
            if (a === norm) return true;
            const na = parseInt(a, 10);
            const nb = parseInt(norm, 10);
            return !isNaN(na) && !isNaN(nb) && na === nb;
          });
          if (!isIn) {
            console.log(`❌ BreakCollection ${collection.id}: Current product not in selected collections, hiding`);
            return '';
          }
          console.log(`✅ BreakCollection ${collection.id}: Current product found in selected collections`);
        }
      } catch (e) {
        console.error(`⚠️ BreakCollection ${collection.id}: Error fetching collections, letting client-side handle:`, e.message);
        allowedProductIds = null; // On error, let client-side handle
      }
    }
    
    const colors = {
      cardBg: colorSettings.cardBg || "#ffffff",
      cardBorder: colorSettings.cardBorder || "#e1e3e5",
      titleColor: colorSettings.titleColor || "#000000",
      bundleLabelBg: colorSettings.bundleLabelBg || "#f0f0f0",
      bundleLabelColor: colorSettings.bundleLabelColor || "#000000",
      productCardBg: colorSettings.productCardBg || "#ffffff",
      productCardBorder: colorSettings.productCardBorder || "#e1e3e5",
      productLabelColor: colorSettings.productLabelColor || "#000000",
      productPriceColor: colorSettings.productPriceColor || "#000000",
      productDiscountColor: colorSettings.productDiscountColor || "#ff0000",
      productDiscountBg: colorSettings.productDiscountBg || "#fff5f5",
      freeShippingCardBg: colorSettings.freeShippingCardBg || "#f0f8ff",
      freeShippingLabelColor: colorSettings.freeShippingLabelColor || "#0066cc",
      buttonLabelColor: colorSettings.buttonLabelColor || "#ffffff",
      buttonBgLabelColor: colorSettings.buttonBgLabelColor || "#0066cc"
    };

    const breaksHTML = await Promise.all(collection.breaks?.map(async (breakItem, breakIndex) => {
      // IMPORTANT: radio groups are determined by the `name` attribute globally.
      // When multiple break bundles render on the same page, names must be unique per break item instance.
      const breakRadioScope = String(
        'break-' +
          (collection.id ?? 'c') +
          '-' +
          (breakItem?.id ?? breakItem?.shopifyBreakProductId ?? breakIndex),
      ).replace(/[^a-zA-Z0-9-_]/g, '_');
      let filteredBreakProducts = breakItem.products || [];
      console.log(`✅ Break ${breakItem.id || breakItem.title}: Showing all ${filteredBreakProducts.length} products (no filtering for break products)`);

      const breakColorSettings = breakItem.colorSettings || {};
      const breakColors = {
        cardBg: breakColorSettings.cardBg || colors.cardBg,
        cardBorder: breakColorSettings.cardBorder || colors.cardBorder,
        titleColor: breakColorSettings.titleColor || colors.titleColor,
        productCardBg: breakColorSettings.productCardBg || colors.productCardBg,
        productCardBorder: breakColorSettings.productCardBorder || colors.productCardBorder,
        productLabelColor: breakColorSettings.productLabelColor || colors.productLabelColor,
        productPriceColor: breakColorSettings.productPriceColor || colors.productPriceColor,
        productDiscountColor: breakColorSettings.productDiscountColor || colors.productDiscountColor,
        productDiscountBg: breakColorSettings.productDiscountBg || colors.productDiscountBg,
        freeShippingCardBg: breakColorSettings.freeShippingCardBg || colors.freeShippingCardBg,
        freeShippingLabelColor: breakColorSettings.freeShippingLabelColor || colors.freeShippingLabelColor,
        buttonLabelColor: breakColorSettings.buttonLabelColor || colors.buttonLabelColor,
        buttonBgLabelColor: breakColorSettings.buttonBgLabelColor || colors.buttonBgLabelColor
      };
      const labelMap = { most: 'Most Popular', best: 'Best Value' };
      const labelText = breakItem.labelOption === 'custom'
        ? (breakItem.customLabel?.trim() || null)
        : (labelMap[breakItem.labelOption] || null);
      const breakVariantIds = Array.isArray(breakItem.shopifyBundleProductVariantIds) ? breakItem.shopifyBundleProductVariantIds : [];
      const breakProductId = breakItem.shopifyBreakProductId || '';
      const breakVariantIdsAttr = breakVariantIds.length ? JSON.stringify(breakVariantIds).replace(/"/g, '&quot;') : '[]';

      let breakBundleVariants = [];
      let breakBundleDetails = null;
      if (breakProductId) {
        try {
          const productIdForFetch = String(breakProductId).startsWith('gid://') ? breakProductId : `gid://shopify/Product/${breakProductId}`;
          breakBundleDetails = await fetchProductDetails(request, productIdForFetch);
          breakBundleVariants = breakBundleDetails.variants || [];
        } catch (e) {
          console.warn('Break bundle product fetch failed:', e);
        }
      }
      const optionNamesFromVariants = breakBundleVariants.length > 0
        ? [...new Set(breakBundleVariants.flatMap((v) => (v.selectedOptions || []).map((o) => o.name)))].filter((n) => n && n !== 'Title')
        : [];
      const breakBundleOptions = optionNamesFromVariants.length > 0
        ? optionNamesFromVariants.map((optName) => ({
            name: optName,
            values: [...new Set(breakBundleVariants.flatMap((v) => (v.selectedOptions || []).filter((o) => o.name === optName).map((o) => o.value)))].filter(Boolean),
          })).filter((o) => o.values.length > 0)
        : [];
      const useOptionWiseBreak = breakBundleOptions.length > 0;
      const variantOptionsForRadios = !useOptionWiseBreak && breakBundleVariants.length > 0
        ? breakBundleVariants.map((v) => ({ id: v.id, label: (v.optionLabel ?? v.title) || 'Variant' }))
        : !useOptionWiseBreak ? breakVariantIds.map((gid, i) => ({ id: gid, label: 'Variant ' + (i + 1) })) : [];
      const breakVariantsForResolve = breakBundleVariants.map((v) => ({ id: v.id, selectedOptions: v.selectedOptions || [] }));
      const breakVariantsAttr = JSON.stringify(breakVariantsForResolve).replace(/"/g, '&quot;');
      const firstVariantForBreakOptions = breakBundleVariants[0] || {};
      const firstSelectedBreakOptions = (firstVariantForBreakOptions.selectedOptions || []).reduce((acc, so) => { acc[so.name] = so.value; return acc; }, {});

      const productDetailsList = await Promise.all(filteredBreakProducts.map(async (product) => {
        const productDetails = await fetchProductDetails(request, product.shopifyId);
        const quantities = product.quantities || [];
        return { product, productDetails, quantities };
      }));

      const allQuantities = [...new Set(productDetailsList.flatMap(({ quantities }) => quantities.map((q) => q.quantity)))].filter(Boolean).sort((a, b) => a - b);
      const quantityTiers = allQuantities.map((qty) => {
        const first = productDetailsList.find((p) => p.quantities.some((q) => q.quantity === qty));
        const q = first?.quantities.find((x) => x.quantity === qty);
        return { quantity: qty, discount: q?.discount ?? 0, discountType: q?.discountType || 'percent' };
      });

      const totalsByTier = {};
      quantityTiers.forEach((tier) => {
        const isFixedTier = ['fixed', 'fixed_amount', 'flat'].includes((tier.discountType || 'percent').toLowerCase());
        const discountVal = parseFloat(tier.discount || 0);
        let originalSum = 0;
        for (let i = 0; i < tier.quantity; i++) {
          const idx = i % productDetailsList.length;
          originalSum += Number(productDetailsList[idx].productDetails?.price || 0);
        }
        const total = isFixedTier
          ? Math.max(0, originalSum - discountVal)
          : originalSum * (1 - discountVal / 100);
        totalsByTier[tier.quantity] = total;
      });

      const defaultTier = quantityTiers[0];
      const defaultTotal = defaultTier ? (totalsByTier[defaultTier.quantity] ?? 0) : 0;
      const maxTierQty = Math.max(8, ...(allQuantities.length ? allQuantities : [1]));
      const quantityTiersAttr = JSON.stringify(quantityTiers).replace(/"/g, '&quot;');
      const totalsByTierAttr = JSON.stringify(totalsByTier).replace(/"/g, '&quot;');
      function breakFooterDiscountLabel(tier) {
        if (!tier || tier.discount == null) return 'Break total';
        const t = (tier.discountType || 'percent').toLowerCase();
        const isFixed = t === 'fixed' || t === 'fixed_amount' || t === 'flat';
        return isFixed ? '$' + Number(tier.discount).toFixed(2) + ' off' : tier.discount + '% off';
      }
      const defaultDiscountLabel = defaultTier ? breakFooterDiscountLabel(defaultTier) : 'Break total';

      const productNamesForRows = productDetailsList.map((p) => (p.productDetails?.title || p.product?.name || '+Product').replace(/</g, '&lt;').replace(/"/g, '&quot;'));
      const variantDropdownsHtml = useOptionWiseBreak
        ? Array.from({ length: maxTierQty }, (_, idx) => {
            const name = productNamesForRows[idx] || productNamesForRows[idx % productNamesForRows.length] || ('Item ' + (idx + 1));
            const rowLabel = (idx + 1) + '. ' + name;
            const visible = defaultTier && idx < defaultTier.quantity ? '' : ' style="display:none"';
            const optionsHtml = breakBundleOptions.map((opt) => {
              const defaultVal = firstSelectedBreakOptions[opt.name] || (opt.values[0] || '');
              const safeOptName = (opt.name || '').replace(/"/g, '&quot;');
              const radioName = 'break-bundle-option-' + breakRadioScope + '-' + idx + '-' + safeOptName.replace(/[^a-zA-Z0-9-_]/g, '_');
              const radios = (opt.values || []).map((val) => {
                const v = String(val).replace(/"/g, '&quot;').replace(/</g, '&lt;');
                const checked = defaultVal === val ? ' checked' : '';
                return '<label class="break-bundle-variant-radio-label bundle-option-radio-label" style="display:flex;align-items:center;gap:4px;padding:4px 8px;border:1px solid ' + breakColors.cardBorder + ';border-radius:4px;cursor:pointer;font-size:12px;color:' + breakColors.productLabelColor + ';background:transparent;"><input type="radio" class="variant-select break-bundle-option" name="' + radioName + '" data-option-name="' + safeOptName + '" data-row-index="' + idx + '" value="' + v + '"' + checked + ' style="accent-color:' + breakColors.productDiscountColor + ';cursor:pointer;margin:0;">' + v + '</label>';
              }).join('');
              const optLabel = (opt.name || '').replace(/</g, '&lt;');
              return '<div class="break-bundle-option-group" style="display:flex;flex-direction:column;gap:4px;"><span style="font-size:12px;font-weight:500;color:' + breakColors.productLabelColor + '">' + optLabel + ':</span><div style="display:flex;flex-wrap:wrap;gap:6px;">' + radios + '</div></div>';
            }).join('');
            const plusHtml = idx > 0 ? '<div class="plus-icon" style="display:flex;justify-content:center;align-items:center;margin:8px 0;"><svg width="24" height="24" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><circle cx="12" cy="12" r="10" fill="#6e6e6e"/><rect x="11" y="6" width="2" height="12" fill="#ffffff"/><rect x="6" y="11" width="12" height="2" fill="#ffffff"/></svg></div>' : '';
            return '<div class="break-variant-wrapper"' + visible + '>' + plusHtml + '<div class="break-bundle-variant-row" data-variant-index="' + idx + '" data-break-variants="' + breakVariantsAttr + '"><span style="font-size:12px;font-weight:500;color:' + breakColors.productLabelColor + ';margin-bottom:4px;display:block;">' + rowLabel + '</span><div class="break-bundle-options-row" style="display:flex;flex-wrap:wrap;gap:10px 12px;align-items:flex-start;"> ' + optionsHtml + '</div></div></div>';
          }).join('')
: variantOptionsForRadios.length > 0 ? Array.from({ length: maxTierQty }, (_, idx) => {
    const name = productNamesForRows[idx] || productNamesForRows[idx % productNamesForRows.length] || ('Item ' + (idx + 1));
    const rowLabel = (idx + 1) + '. ' + name;
    const visible = defaultTier && idx < defaultTier.quantity ? '' : ' style="display:none"';
    
    // Generate plus icon HTML (but not for the first item)
    const plusIconHtml = idx > 0 ? '<div class="plus-icon" style="display:flex;justify-content:center;align-items:center;margin:8px 0;"><svg width="24" height="24" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><circle cx="12" cy="12" r="10" fill="#6e6e6e"/><rect x="11" y="6" width="2" height="12" fill="#ffffff"/><rect x="6" y="11" width="12" height="2" fill="#ffffff"/></svg></div>' : '';
    
    const radioName = 'break-bundle-variant-' + breakRadioScope + '-' + idx;
    const radios = variantOptionsForRadios.map((v, i) => {
      const vId = (v.id || '').replace(/"/g, '&quot;');
      const safeLabel = String(v.label).replace(/</g, '&lt;').replace(/"/g, '&quot;');
      const checked = i === 0 ? ' checked' : '';
      return '<label class="break-bundle-variant-radio-label bundle-option-radio-label" style="display:flex;align-items:center;gap:4px;padding:4px 8px;border:1px solid ' + breakColors.cardBorder + ';border-radius:4px;cursor:pointer;font-size:12px;color:' + breakColors.productLabelColor + ';background:transparent;"><input type="radio" class="variant-select break-bundle-variant" name="' + radioName + '" data-index="' + idx + '" value="' + vId + '"' + checked + ' style="accent-color:' + breakColors.productDiscountColor + ';cursor:pointer;margin:0;">' + safeLabel + '</label>';
    }).join('');
    
    return '<div class="break-variant-wrapper"' + visible + '>' + plusIconHtml + '<div class="break-bundle-variant-row" data-variant-index="' + idx + '"><span style="font-size:12px;font-weight:500;color:' + breakColors.productLabelColor + ';margin-bottom:4px;display:block;">' + rowLabel + '</span><div style="display:flex;flex-wrap:wrap;gap:6px;">' + radios + '</div></div></div>';
  }).join('') 
// Add this CSS to your existing style section
        : variantOptionsForRadios.length > 0 ? Array.from({ length: maxTierQty }, (_, idx) => {
            const name = productNamesForRows[idx] || productNamesForRows[idx % productNamesForRows.length] || ('Item ' + (idx + 1));
            const rowLabel = (idx + 1) + '. ' + name;
            const visible = defaultTier && idx < defaultTier.quantity ? '' : ' style="display:none"';
            const radioName = 'break-bundle-variant-' + breakRadioScope + '-' + idx;
            const radios = variantOptionsForRadios.map((v, i) => {
              const vId = (v.id || '').replace(/"/g, '&quot;');
              const safeLabel = String(v.label).replace(/</g, '&lt;').replace(/"/g, '&quot;');
              const checked = i === 0 ? ' checked' : '';
              return '<label class="break-bundle-variant-radio-label bundle-option-radio-label" style="display:flex;align-items:center;gap:4px;padding:4px 8px;border:1px solid ' + breakColors.cardBorder + ';border-radius:4px;cursor:pointer;font-size:12px;color:' + breakColors.productLabelColor + ';background:transparent;"><input type="radio" class="variant-select break-bundle-variant" name="' + radioName + '" data-index="' + idx + '" value="' + vId + '"' + checked + ' style="accent-color:' + breakColors.productDiscountColor + ';cursor:pointer;margin:0;">' + safeLabel + '</label>';
            }).join('');
            const plusHtml = idx > 0 ? '<div class="plus-icon" style="display:flex;justify-content:center;align-items:center;margin:8px 0;"><svg width="24" height="24" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><circle cx="12" cy="12" r="10" fill="#6e6e6e"/><rect x="11" y="6" width="2" height="12" fill="#ffffff"/><rect x="6" y="11" width="12" height="2" fill="#ffffff"/></svg></div>' : '';
            return '<div class="break-variant-wrapper"' + visible + '>' + plusHtml + '<div class="break-bundle-variant-row" data-variant-index="' + idx + '"><span style="font-size:12px;font-weight:500;color:' + breakColors.productLabelColor + ';margin-bottom:4px;display:block;">' + rowLabel + '</span><div style="display:flex;flex-wrap:wrap;gap:6px;">' + radios + '</div></div></div>';
          }).join('') : '';

      const tierRadiosHtml = quantityTiers.length > 0 ? quantityTiers.map((tier, i) => {
        const checked = i === 0 ? ' checked' : '';
        const totalForTier = totalsByTier[tier.quantity] ?? 0;
        const t = (tier.discountType || 'percent').toLowerCase();
        const isFixed = t === 'fixed' || t === 'fixed_amount' || t === 'flat';
        const tierLabel = 'Buy ' + tier.quantity + ' get ' + (isFixed ? '$' + Number(tier.discount).toFixed(2) : tier.discount + '%') + ' off';
        return '<label class="break-tier-radio-label" style="display:flex;align-items:center;gap:6px;padding:6px 10px;border:1px solid ' + breakColors.cardBorder + ';border-radius:4px;cursor:pointer;font-size:13px;color:' + breakColors.productLabelColor + ';background:transparent;"><input type="radio" name="break-tier-' + breakRadioScope + '" class="break-tier-radio" value="' + tier.quantity + '" data-tier-total="' + totalForTier + '"' + checked + ' style="accent-color:' + breakColors.productDiscountColor + ';cursor:pointer;margin:0;">' + tierLabel + '</label>';
      }).join('') : '';

      const productsSectionHtml = productDetailsList.map(({ productDetails, quantities }, index) => {
        const productImage = productDetails.primaryImage || "https://cdn.shopify.com/s/files/1/0757/9955/files/placeholder-images-product-1_large.png";
        const basePrice = Number(productDetails.price || 0);
        const firstQty = quantities[0];
        const qtyForCalc = firstQty?.quantity || 1;
        const isFixedFirst = firstQty && ['fixed', 'fixed_amount', 'flat'].includes((firstQty.discountType || 'percent').toLowerCase());
        let originalForProduct, discountedForTotal;
        if (!firstQty) {
          originalForProduct = basePrice * qtyForCalc;
          discountedForTotal = originalForProduct;
        } else if (isFixedFirst) {
          const fixedAmount = parseFloat(firstQty.discount || 0);
          const tierQty = Math.max(1, firstQty.quantity);
          if (productDetailsList.length === 1) {
            originalForProduct = basePrice * tierQty;
            discountedForTotal = Math.max(0, originalForProduct - fixedAmount);
          } else {
            originalForProduct = basePrice;
            const productsInTier = tierQty;
            discountedForTotal = Math.max(0, basePrice - (fixedAmount / productsInTier));
          }
        } else {
          originalForProduct = basePrice * qtyForCalc;
          discountedForTotal = calculateDiscountedPrice(basePrice, firstQty.quantity, firstQty.discount, firstQty.discountType);
        }
        const productNum = index + 1;
        return `
                          ${index > 0 ? `<div class="plus-icon" style="display:flex;justify-content:center;align-items:center;margin:8px 0;"><svg width="24" height="24" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><circle cx="12" cy="12" r="10" fill="#6e6e6e"/><rect x="11" y="6" width="2" height="12" fill="#ffffff"/><rect x="6" y="11" width="12" height="2" fill="#ffffff"/></svg></div>` : ''}
                          <div class="product-item" style="background-color: ${breakColors.productCardBg}; border: 1px solid ${breakColors.productCardBorder}; position: relative;">
                            
                            <div class="product-details">
                              <img src="${productImage}" alt="${productDetails.title || 'Product'}" class="product-thumbnail">
                              <div class="product-info">
                                <h6 style="color: ${breakColors.productLabelColor};">${productDetails.title || 'No title'}</h6>
                                <div class="price-section">
                                  ${quantities.length > 0 ? `
                                    
                                    <span class="discounted-price" style="color: ${breakColors.productDiscountColor};" data-price="${discountedForTotal}">${formatPrice(discountedForTotal, currency)}</span>
                                    <span class="original-price" style="color: ${breakColors.productPriceColor};" data-price="${originalForProduct}">${formatPrice(originalForProduct, currency)}</span>
                                  ` : `<span class="price" style="color: ${breakColors.productPriceColor};" data-price="${basePrice}">${formatPrice(basePrice, currency)}</span>`}
                                </div>
                                ${quantities.length > 1 ? `<div class="quantity-offers-list" style="margin-top:8px;">${quantities.map((q) => { const qt = (q.discountType || 'percent').toLowerCase(); const qFixed = qt === 'fixed' || qt === 'fixed_amount' || qt === 'flat'; return `<div style="font-size:12px;color:${breakColors.productLabelColor};">Buy ${q.quantity}, save ${qFixed ? '$' + Number(q.discount).toFixed(2) : q.discount + '%'}</div>`; }).join('')}</div>` : ''}
                              </div>
                            </div>
                          </div>`;
      }).join('');

      return `
        <div class="break-item-main" style="min-width: 100%;  max-width: 100%;">
                  <div class="break-item carousel-item" data-break-product-id="${breakProductId}" data-break-variant-ids="${breakVariantIdsAttr}" data-break-tiers="${quantityTiersAttr}" data-break-tier-totals="${totalsByTierAttr}" data-break-selected-tier="${defaultTier ? defaultTier.quantity : ''}" data-break-percent-savings="${breakItem.percentSavings ?? 0}" data-currency="${currency}" style="position:relative; background-color: ${breakColors.cardBg};border: 1px solid black; --break-tier-selected-bg: ${breakColors.productDiscountBg || '#ffebee'}; --break-tier-selected-color: ${breakColors.productDiscountColor || '#b71c1c'};">
                   
                  <span 
                    class="status-badge-label"
                    style="
                      position: absolute;
                      top: 12px;
                      right: 12px;
                      transform: translateY(-100%);
                      color:${breakColors.titleColor};
                      background:${breakColors.productDiscountBg};
                      padding:6px 10px;
                      font-size:12px;
                      font-weight:600;                            
                      border:1px solid ${breakColors.productDiscountBg};
                      line-height:1;
                      z-index:3;
                    ">
                    ${labelText}
                  </span> 
                  <style>
                  .status-badge-label {
                    position: absolute;
                  }

                  /* LEFT TRIANGLE */
                  .status-badge-label::before {
                    content: "";
                    position: absolute;
                    left: -8px;
                    top: 0;
                    width: 0;
                    height: 0;
                    border-top: 12px solid transparent;
                    border-bottom: 0 solid transparent;
                    border-right: 8px solid #575757; /* triangle color */
                  }


                  </style>
                                    <div class="break-header">
                                    ${defaultTier ? `
                      <span class="discount-header"
                        style="
                      ;
                          color: ${breakColors.productLabelColor};
                                      
                          font-size:12px;
                          padding:4px 8px;
                          border-radius:4px;
                          font-weight:600;
                          white-space:nowrap;
                        ">
                        Buy ${defaultTier.quantity}, save ${
                          ['fixed','fixed_amount','flat'].includes((defaultTier.discountType || 'percent').toLowerCase())
                            ? '$' + Number(defaultTier.discount).toFixed(2)
                            : defaultTier.discount + '%'
                        }
                      </span>
                    ` : ''}

                    </div>
                    
                   ${breakItem.freeShipping ? `
                    <div class="free-shipping-banner-break"
                        style="display:flex;
                                align-items:center;
                                justify-content:center;
                                gap:6px;
                                background-color:${breakColors.freeShippingCardBg};
                                color:${breakColors.freeShippingLabelColor};
                                padding:0px 10px;">

                      <span>Free Shipping</span>

                      <svg 
                        xmlns="http://www.w3.org/2000/svg" 
                        viewBox="0 0 16 16" 
                        width="16" 
                        height="16" 
                        fill="currentColor">
                        <path fill-rule="evenodd" 
                          d="M2 3.25a.75.75 0 0 1 .75-.75h6.991c1.228 0 2.307.814 2.645 1.995l.427 1.494a.25.25 0 0 0 .18.173l1.681.421A1.75 1.75 0 0 1 16 8.276v1.219c0 .71-.424 1.323-1.032 1.597.021.13.032.266.032.403a2.5 2.5 0 1 1-4.988-.25H6.988c.008.082.012.165.012.25a2.5 2.5 0 1 1-4.792-1H1.75a.75.75 0 0 1 0-1.5h2.5c.03 0 .059.002.088.005a2.49 2.49 0 0 1 1.947.745h4.43a2.5 2.5 0 0 1 1.785-.75c.698 0 1.33.286 1.783.748a.25.25 0 0 0 .217-.248v-1.22a.25.25 0 0 0-.19-.242l-1.682-.42a1.75 1.75 0 0 1-1.258-1.217l-.427-1.494a1.25 1.25 0 0 0-1.202-.907H2.75a.75.75 0 0 1-.75-.75zm2.5 9.25a1 1 0 1 0 0-2 1 1 0 0 0 0 2zm8 0a1 1 0 1 0 0-2 1 1 0 0 0 0 2"/>
                        <path d="M1.25 6a.75.75 0 0 0 0 1.5h5a.75.75 0 0 0 0-1.5z"/>
                      </svg>

                    </div>
                        <h4 style="color: ${breakColors.titleColor};">${breakItem.title || 'Untitled Break'}</h4> 
                  ` : ''}                   
                      <div class="products-section">${productsSectionHtml}</div>
                      ${(useOptionWiseBreak || variantOptionsForRadios.length > 0) && quantityTiers.length > 0 ? `
                      <div class="break-tier-and-variants" style="padding:8px 0;border-top:1px solid ${breakColors.cardBorder};margin-top:8px;">
                        
                        <div style="font-weight:600;font-size:13px;color:${breakColors.productLabelColor};margin:10px 0 6px;">Select variants</div>
                        <div class="break-bundle-variants" style="display:flex;flex-direction:column;gap:6px;">${variantDropdownsHtml}</div>
                      </div>
                      ` : ''}
                    </div>
                     
     <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding-top:8px;margin-top:8px">
                        <span class="break-total-span" style="font-weight:700;color:${breakColors.productPriceColor}" data-price="${defaultTotal}">${formatPrice(defaultTotal, currency)}</span>
                        ${defaultTotal > 0 ? `<span class="status-badge break-footer-discount-badge" style="background:${breakColors.productDiscountBg};color:${breakColors.productDiscountColor}">${defaultDiscountLabel}</span>` : '<span></span>'}
                        <button class="add-to-cart-btn break-add-to-cart" style="background:${breakColors.buttonBgLabelColor};color:${breakColors.buttonLabelColor};padding:8px 16px;border-radius:6px;border:none;font-size:14px;font-weight:500;cursor:pointer;">Add to cart</button>
                      </div>
                    ${(() => {
                      const subscribeEnabled = breakItem.subscribeEnabled && (breakItem.percentSavings || 0) > 0;
                      const subscribeReady = subscribeEnabled && breakBundleDetails?.sellingPlanId;
                      if (!subscribeEnabled) return '';
                      if (subscribeReady) {
                        const subTotal = defaultTotal;
                        const afterSavings = subTotal - (subTotal * (parseFloat(breakItem.percentSavings) || 0) / 100);
                        const subPct = Number(parseFloat(breakItem.percentSavings) || 0);
                        return `<div style="padding-top:10px"><div style="display:flex;align-items:center;justify-content:space-between;gap:12px;">
                          <span class="break-subscribe-total-span" style="font-weight:700;font-size:16px;color:${breakColors.productPriceColor}" data-price="${afterSavings}">${formatPrice(afterSavings, currency)}</span>
                          <span class="break-subscribe-discount-badge" style="background:${breakColors.productDiscountBg};color:${breakColors.productDiscountColor};padding:2px 6px;border-radius:4px;font-size:12px;font-weight:600;white-space:nowrap;display:inline-block;">${subPct.toFixed(0)}% Off</span>
                          <button class="add-to-cart-btn subscribe-btn" style="background:${breakColors.buttonBgLabelColor};color:${breakColors.buttonLabelColor};padding:8px 8px;border-radius:6px;border:none;font-size:14px;font-weight:500;cursor:pointer;" data-selling-plan-id="${breakBundleDetails.sellingPlanId}" data-quantity="1" data-break-subscribe="true">Subscribe </button>
                        </div></div>`;
                      }
                      return `<div style="padding-top:10px"><span style="font-size:12px;color:${breakColors.productDiscountColor || '#6d7175'};" title="Add a selling plan to the break product in Shopify admin to enable subscription">Subscribe — not available yet</span></div>`;
                    })()}
                </div>
                `;
    }) || []);

    return `
          <div class="collection-item"
               data-collection-id="${collection.id}"
               data-placement="${placement}"
               data-selected-items='${selectedItemIdsJson}'
               data-shop="${shop}"
               style="background-color: ${colors.cardBg}; border: 1px solid ${colors.cardBorder};">
            <div class="collection-header">
              <h2 style="color: ${colors.titleColor};">${collection.title || 'Untitled Collection'}</h2>
            </div>
            
          
              <div class="carousel-container">
              ${breaksHTML.filter(Boolean).length > 1 ? `
              <button class="carousel-btn carousel-btn-prev" onclick="moveCarousel(this, -1)">
                <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                  <path d="M12 16L6 10L12 4" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                </svg>
              </button>
              ` : ''}
              
              <div class="carousel-wrapper">
                <div class="carousel-track">
                  ${breaksHTML.join('')}
                </div>
              </div>
              
              ${breaksHTML.filter(Boolean).length > 1 ? `
              <button class="carousel-btn carousel-btn-next" onclick="moveCarousel(this, 1)">
                <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                  <path d="M8 4L14 10L8 16" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                </svg>
              </button>
              ` : ''}
            </div>
          </div>
        `;
  }))}
    </div>
    
    <script>
      document.addEventListener('DOMContentLoaded', function() {
        if (!window.bundleBreakCartSetup) {
          window.bundleBreakCartSetup = { bundle: false, break: false };
        }
        function getBreakContainerFromButtonInline(el) {
          if (!el || typeof el.closest !== 'function') return null;
          var direct = el.closest('.break-item');
          if (direct) return direct;
          var wrap = el.closest('.break-item-main');
          if (wrap) {
            var inner = wrap.querySelector('.break-item');
            if (inner) return inner;
          }
          return null;
        }
        function initBreakTierRadios() {
          document.querySelectorAll('.break-item').forEach(function(breakContainer) {
            const radios = breakContainer.querySelectorAll('.break-tier-radio');
            const totalsAttr = breakContainer.getAttribute('data-break-tier-totals');
            const totalSpan = breakContainer.querySelector('.break-total-span');
            if (!radios.length || !totalsAttr || !totalSpan) return;
            try {
              const totalsByTier = JSON.parse(totalsAttr.replace(/&quot;/g, '"'));
              const variantRows = breakContainer.querySelectorAll('.break-variant-wrapper');
              radios.forEach(function(radio) {
                if (radio.dataset.tierListener === 'true') return;
                radio.dataset.tierListener = 'true';
                radio.addEventListener('change', function() {
                  var qty = parseInt(this.value, 10);
                  breakContainer.setAttribute('data-break-selected-tier', qty);
                  variantRows.forEach(function(row, i) {
                    row.style.display = i < qty ? '' : 'none';
                  });
                  var total = totalsByTier[qty];
                  var cur = breakContainer.getAttribute('data-currency') || 'USD';
                  var sym = cur === 'USD' ? '$' : cur;
                  var format = (typeof formatPrice !== 'undefined' ? function(v) { return formatPrice(v, cur); } : function(v) { return sym + (Math.round(v * 100) / 100).toFixed(2); });
                  if (total != null) {
                    totalSpan.setAttribute('data-price', total);
                    totalSpan.textContent = format(total);
                  }
                  var discountBadge = breakContainer.querySelector('.break-footer-discount-badge');
                  if (discountBadge) {
                    var tiersJson = breakContainer.getAttribute('data-break-tiers') || '[]';
                    var tiers = []; try { tiers = JSON.parse(tiersJson.replace(/&quot;/g, '"')); } catch (e) {}
                    var selectedTier = tiers.find(function(t) { return t.quantity === qty; });
                    if (selectedTier && selectedTier.discount != null) {
                      var dt = (selectedTier.discountType || 'percent').toLowerCase();
                      var isFixed = dt === 'fixed' || dt === 'fixed_amount' || dt === 'flat';
                      discountBadge.textContent = isFixed ? '$' + Number(selectedTier.discount).toFixed(2) + ' off' : selectedTier.discount + '% off';
                    } else {
                      discountBadge.textContent = 'Break total';
                    }
                  }
                  var subscribeTotalSpan = breakContainer.querySelector('.break-subscribe-total-span');
                  if (subscribeTotalSpan && total != null) {
                    var pct = parseFloat(breakContainer.getAttribute('data-break-percent-savings') || '0') || 0;
                    var afterSavings = total - (total * pct / 100);
                    subscribeTotalSpan.setAttribute('data-price', afterSavings);
                    subscribeTotalSpan.textContent = format(afterSavings);
                  }
                });
              });
            } catch (e) { console.warn('Break tier init:', e); }
          });
        }
        initBreakTierRadios();
        if (!window.bundleBreakCartSetup.break) {
          const breakButtons = document.querySelectorAll('.break-add-to-cart');
          if (breakButtons && breakButtons.length > 0) {
            breakButtons.forEach((btn) => {
              if (btn.dataset.listenerAttached === 'true') return;
              btn.addEventListener('click', async function(e) {
                e.preventDefault();
                const breakContainer = getBreakContainerFromButtonInline(e.currentTarget);
                if (!breakContainer) { console.warn('Break container not found'); return; }
                const selectedTier = parseInt(breakContainer.getAttribute('data-break-selected-tier'), 10) || 1;
                function getBreakRowVariantId(row) {
                  var optionInputs = row.querySelectorAll('input.break-bundle-option:checked');
                  if (optionInputs.length > 0) {
                    var selected = {};
                    optionInputs.forEach(function(inp) { selected[inp.getAttribute('data-option-name')] = inp.value; });
                    var variantsAttr = row.getAttribute('data-break-variants');
                    if (variantsAttr) {
                      try {
                        var variants = JSON.parse(variantsAttr.replace(/&quot;/g, '"'));
                        var found = variants.find(function(v) { return (v.selectedOptions || []).every(function(so) { return selected[so.name] === so.value; }); });
                        if (found) return found.id;
                      } catch (e) {}
                    }
                    return null;
                  }
                  var radio = row.querySelector('input.break-bundle-variant:checked');
                  return radio ? radio.value : null;
                }
                const items = [];
                for (var i = 0; i < selectedTier; i++) {
                  var row = breakContainer.querySelector('.break-bundle-variant-row[data-variant-index="' + i + '"]');
                  if (row) {
                    var variantGid = getBreakRowVariantId(row);
                    if (variantGid) items.push({ id: variantGid.split('/').pop(), gid: variantGid, quantity: 1 });
                  }
                }
                if (items.length === 0 && breakContainer.getAttribute('data-break-product-id')) {
                  try {
                    const variantIds = JSON.parse((breakContainer.getAttribute('data-break-variant-ids') || '[]').replace(/&quot;/g, '"'));
                    const firstVariantGid = Array.isArray(variantIds) && variantIds.length > 0 ? variantIds[0] : null;
                    if (firstVariantGid) {
                      const numericId = firstVariantGid.split('/').pop();
                      for (var j = 0; j < selectedTier; j++) items.push({ id: numericId, gid: firstVariantGid, quantity: 1 });
                    }
                  } catch (err) { console.warn('Break fallback:', err); }
                }
                if (items.length === 0) {
                  alert('Please select quantity and variants for this break bundle.');
                  return;
                }
                var breakTiersJson = breakContainer.getAttribute('data-break-tiers') || '[]';
                var breakTiers = []; try { breakTiers = JSON.parse(breakTiersJson.replace(/&quot;/g, '"')); } catch (e) {}
                var d2 = 0, d3 = 0, d4 = 0, type2 = 'percent', type3 = 'percent', type4 = 'percent';
                breakTiers.forEach(function(t) {
                  if (t.quantity === 2) { d2 = t.discount ?? 0; type2 = (t.discountType || 'percent').toLowerCase(); }
                  if (t.quantity === 3) { d3 = t.discount ?? 0; type3 = (t.discountType || 'percent').toLowerCase(); }
                  if (t.quantity === 4) { d4 = t.discount ?? 0; type4 = (t.discountType || 'percent').toLowerCase(); }
                });
                var breakBundleId = 'break_' + Date.now() + '_' + Math.random().toString(36).slice(2, 9);
                var breakProps = { _bundle_id: breakBundleId, _bundle_type: 'break' };
                if (d2) { breakProps._bundle_discount_2 = String(d2); breakProps._bundle_discount_2_type = (type2 === 'fixed' || type2 === 'fixed_amount' || type2 === 'flat') ? 'fixed' : 'percent'; }
                if (d3) { breakProps._bundle_discount_3 = String(d3); breakProps._bundle_discount_3_type = (type3 === 'fixed' || type3 === 'fixed_amount' || type3 === 'flat') ? 'fixed' : 'percent'; }
                if (d4) { breakProps._bundle_discount_4 = String(d4); breakProps._bundle_discount_4_type = (type4 === 'fixed' || type4 === 'fixed_amount' || type4 === 'flat') ? 'fixed' : 'percent'; }
                var itemsToSend = items.map(function(it) { return { id: it.id, quantity: it.quantity, properties: breakProps }; });
                try {
                  const response = await fetch('/cart/add.js', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
                    body: JSON.stringify({ items: itemsToSend })
                  });
                  const data = await response.json();
                  console.log('Break bundle added:', data);
                  alert('Break bundle added to cart!');
                  (window.top || window).location.href = '/cart';
                } catch (err) {
                  console.error('Break add-to-cart error:', err);
                }
              });
              btn.dataset.listenerAttached = 'true';
            });
            window.bundleBreakCartSetup.break = true;
          }
        }
      });
    </script>
    
    <script>
      function moveCarousel(btn, direction) {
        const container = btn.closest('.carousel-container');
        const track = container.querySelector('.carousel-track');
        const items = track.querySelectorAll('.carousel-item');
        const itemsPerView = 1;
        
        if (!track.dataset.currentIndex) {
          track.dataset.currentIndex = '0';
        }
        
        let currentIndex = parseInt(track.dataset.currentIndex);
        const maxIndex = Math.max(0, items.length - itemsPerView);
        
        currentIndex = Math.max(0, Math.min(maxIndex, currentIndex + direction));
        track.dataset.currentIndex = currentIndex;
        
        // Use actual offsetLeft so responsive gap/margins stay correct
        const target = items[currentIndex];
        const offsetLeft = target ? target.offsetLeft : 0;
        track.style.transform = 'translateX(' + (-offsetLeft) + 'px)';
        
        // Update button states (buttons may be missing for single-item carousels)
        const prevBtn = container.querySelector('.carousel-btn-prev');
        const nextBtn = container.querySelector('.carousel-btn-next');
        if (prevBtn) prevBtn.classList.toggle('disabled', currentIndex === 0);
        if (nextBtn) nextBtn.classList.toggle('disabled', currentIndex === maxIndex);
      }
      
      // Initialize carousel on load and resize
      window.addEventListener('load', initCarousels);
      window.addEventListener('resize', initCarousels);
      
      function initCarousels() {
        document.querySelectorAll('.carousel-container').forEach(container => {
          const track = container.querySelector('.carousel-track');
          const items = track ? track.querySelectorAll('.carousel-item') : [];
          const prevBtn = container.querySelector('.carousel-btn-prev');
          const nextBtn = container.querySelector('.carousel-btn-next');
          const itemsPerView = 1;
          
          if (track) track.dataset.currentIndex = '0';
          if (track) track.style.transform = 'translateX(0px)';
          
          if (prevBtn) prevBtn.classList.add('disabled');
          if (nextBtn) nextBtn.classList.toggle('disabled', items.length <= itemsPerView);
        });
      }
    </script>
  `;
}

async function generateBundleCollectionHTML(request, shop, bundleCollection, currency = 'USD') {
  if (!bundleCollection || bundleCollection.length === 0) {
    return `
      <div class="no-data">
        <h2>No Bundle Collections Found</h2>
        <p>Shop: ${shop}</p>
        <p>No bundle collections available for this shop.</p>
      </div>
    `;
    
  }

  return `
    <style>
      .carousel-container {
        position: relative;
        overflow-x: hidden;
        overflow-y: visible;
      }

      .carousel-wrapper {
        overflow-x: hidden;
        overflow-y: visible;
        padding-top: 14px;
      }
      
      .carousel-track {
        display: flex;
        transition: transform 0.3s ease !important;
        gap: 9px;
        margin: 0;
        padding: 0;
        justify-content: flex-start;
        width: 100%;
        flex-wrap: nowrap;
      }
      
      .carousel-item {
        flex: 0 0 100% !important;
        min-width: 0;
        margin: 0;
        box-sizing: border-box;
        width: 100% !important;
        max-width: 100% !important;
      }
      
      .carousel-btn {
        position: absolute;
        top: 50%;
        transform: translateY(-50%);
        background: white;
        border: 1px solid #e1e3e5;
        border-radius: 50%;
        width: 40px;
        height: 40px;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        z-index: 10;
        box-shadow: 0 2px 8px rgba(0,0,0,0.1);
      }
      
      .carousel-btn:hover {
        background: #f5f5f5;
      }
      
      .carousel-btn.disabled {
        opacity: 0.3;
        cursor: not-allowed;
      }
      
      .carousel-btn-prev {
        left: 0;
      }
      
      .carousel-btn-next {
        right: 0;
      }
      
      /* Responsive styling for bundle items */
     
      
      .bundle-header h4 {
        font-size: 18px;
        margin: 0 0 4px 0;
        line-height: 1.3;
      }
      
      .bundle-header .subtitle {
        font-size: 14px;
        margin: 0;
        line-height: 1.4;
      }
      
      .product-item {
        padding: 20px;
       
      }
      
      .product-details {
        display: flex;
        gap: 12px;
        align-items: flex-start;
      }
      
      .product-thumbnail {
        width: 60px;
        height: 60px;
        object-fit: cover;
        border-radius: 6px;
        flex-shrink: 0;
      }
      
      .product-info {
        flex: 1;
        min-width: 0;
      }
      
      .product-info h6 {
        font-size: 14px;
        margin: 0 0 6px 0;
        line-height: 1.3;
        overflow: hidden;
        text-overflow: ellipsis;
        display: -webkit-box;
        -webkit-line-clamp: 2;
        -webkit-box-orient: vertical;
      }
      
     
      .discount-badge {
        font-size: 11px;
        padding: 2px 6px;
        border-radius: 4px;
        white-space: nowrap;
      }
      
      .discounted-price {
        font-weight: 600;
        font-size: 14px;
      }
      
      .original-price {
        text-decoration: line-through;
        opacity: 0.6;
        font-size: 12px;
      }
      
      .price {
        font-weight: 600;
        font-size: 14px;
      }
      
      .variants-dropdown select {
        width: 100%;
        padding: 6px 8px;
        font-size: 13px;
        border: 1px solid #ddd;
        border-radius: 4px;
        background: white;
      }
      .bundle-option-radio-label:has(input:checked) {
        background-color: var(--bundle-option-selected-bg, #e8f4e8) !important;
        color: var(--bundle-option-selected-color, #1a5f1a) !important;
        border-color: var(--bundle-option-selected-color, #1a5f1a) !important;
      }
      .free-gift-radio-label:has(input:checked) {
        background-color: var(--bundle-option-selected-bg, #e8f4e8) !important;
        color: var(--bundle-option-selected-color, #1a5f1a) !important;
        border-color: var(--bundle-option-selected-color, #1a5f1a) !important;
      }
      .break-item .break-bundle-variant-radio-label:has(input:checked) {
        background-color: var(--break-tier-selected-bg, #ffebee) !important;
        color: var(--break-tier-selected-color, #b71c1c) !important;
        border-color: var(--break-tier-selected-color, #b71c1c) !important;
      }
      .break-item .break-tier-radio-label:has(input:checked) {
        background-color: var(--break-tier-selected-bg, #ffebee) !important;
        color: var(--break-tier-selected-color, #b71c1c) !important;
        border-color: var(--break-tier-selected-color, #b71c1c) !important;
      }
      
      .status-badge {
        font-size: 12px;
        padding: 4px 8px;
        border-radius: 4px;
        white-space: nowrap;
      }
      
      .free-gift-banner {
        padding: 8px 12px;
        margin: 8px 0;
        border-radius: 6px;
        font-size: 13px;
        font-weight: 500;
      }
      
      @media (max-width: 1200px) {
        .carousel-item {
          flex: 0 0 100%;
        }
      }
      
      @media (max-width: 873px) {
        /* intentionally no extra carousel-container padding on this breakpoint */
           
      .status-badge {
        font-size: 11px;
        padding: 1px 4px;
        border-radius: 4px;
        white-space: nowrap;
      }
      
        
        .carousel-item {
          flex: 0 0 100%;
        }
        
        .carousel-btn {
          width: 32px;
          height: 32px;
        }
        
        /* intentionally no extra bundle-item padding on this breakpoint */
        .bundle-header h4 {
          font-size: 16px;
        }
        
        .bundle-header .subtitle {
          font-size: 13px;
        }
        
        .product-thumbnail {
          width: 50px;
          height: 50px;
        }
        
        .product-info h6 {
          font-size: 13px;
        }
        
        .price-section {
          font-size: 12px;
        }
        
        .discounted-price {
          font-size: 13px;
        }
        
        .variants-dropdown select {
          font-size: 12px;
          padding: 5px 6px;
        }
      }
      
      @media (max-width: 480px) {
        .bundle-header h4 {
          font-size: 15px;
        }
        
        .product-thumbnail {
          width: 45px;
          height: 45px;
        }
        
        .product-info h6 {
          font-size: 12px;
        }
        
        .price-section {
          font-size: 11px;
        }
        
        .discount-badge {
          font-size: 10px;
          padding: 2px 4px;
        }
        
        .add-to-cart-btn {
          font-size: 13px !important;
          padding: 6px 12px !important;
        }
      }
    </style>
    
    <div class="collections-container">
    <h1 class="page-title">Bundle Collections</h1>
      ${await Promise.all(bundleCollection.map(async (collection) => {
    const colorSettings = collection.colorSettings || {};
    const colors = {
      cardBg: colorSettings.cardBg || "#ffffff",
      cardBorder: colorSettings.cardBorder || "#e1e3e5",
      titleColor: colorSettings.titleColor || "#000000",
      subtitleColor: colorSettings.subtitleColor || "#666666",
      bundleLabelBg: colorSettings.bundleLabelBg || "#f0f0f0",
      bundleLabelColor: colorSettings.bundleLabelColor || "#000000",
      productCardBg: colorSettings.productCardBg || "#ffffff",
      productCardBorder: colorSettings.productCardBorder || "#e1e3e5",
      productLabelColor: colorSettings.productLabelColor || "#000000",
      productPriceColor: colorSettings.productPriceColor || "#000000",
      productDiscountColor: colorSettings.productDiscountColor || "#ff0000",
      productDiscountBg: colorSettings.productDiscountBg || "#fff5f5",
      freeShippingCardBg: colorSettings.freeShippingCardBg || "#f0f8ff",  
      freeShippingLabelColor: colorSettings.freeShippingLabelColor || "#0066cc",  
      freeGiftCardBg: colorSettings.freeGiftCardBg || "#f0f8ff",
      freeGiftLabelColor: colorSettings.freeGiftLabelColor || "#0066cc",
      buttonLabelColor: colorSettings.buttonLabelColor || "#ffffff",
      buttonBgLabelColor: colorSettings.buttonBgLabelColor || "#0066cc"
    };

    const bundlesHTML = await Promise.all(collection.bundles?.map(async (bundle, bundleIndex) => {
      console.log('bundle', bundle);
      // IMPORTANT: radio groups are determined by the `name` attribute globally.
      // When multiple bundles render on the same page, names must be unique per bundle instance.
      const bundleRadioScope = String(
        'bundle-' +
          (collection.id ?? 'c') +
          '-' +
          (bundle?.id ?? bundle?.shopifyBundleProductId ?? bundle?.title ?? bundleIndex),
      ).replace(/[^a-zA-Z0-9-_]/g, '_');
      const bundleColorSettings = bundle.colorSettings || {};
      const bundleColors = {
        cardBg: bundleColorSettings.cardBg || colors.cardBg,
        cardBorder: bundleColorSettings.cardBorder || colors.cardBorder,
        titleColor: bundleColorSettings.titleColor || colors.titleColor,
        productCardBg: bundleColorSettings.productCardBg || colors.productCardBg,
        productCardBorder: bundleColorSettings.productCardBorder || colors.productCardBorder,
        productLabelColor: bundleColorSettings.productLabelColor || colors.productLabelColor,
        productPriceColor: bundleColorSettings.productPriceColor || colors.productPriceColor,
        productDiscountColor: bundleColorSettings.productDiscountColor || colors.productDiscountColor,
        productDiscountBg: bundleColorSettings.productDiscountBg || colors.productDiscountBg,
        freeShippingCardBg: bundleColorSettings.freeShippingCardBg || colors.freeShippingCardBg,  
        freeShippingLabelColor: bundleColorSettings.freeShippingLabelColor || colors.freeShippingLabelColor, 
        freeGiftCardBg: bundleColorSettings.freeGiftCardBg || colors.freeGiftCardBg,
        freeGiftLabelColor: bundleColorSettings.freeGiftLabelColor || colors.freeGiftLabelColor,
        buttonLabelColor: bundleColorSettings.buttonLabelColor || colors.buttonLabelColor,
        buttonBgLabelColor: bundleColorSettings.buttonBgLabelColor || colors.buttonBgLabelColor
      };

      const labelMap = { most: 'Most Popular', best: 'Best Value' };
      const labelText = bundle.labelOption === 'custom'
        ? (bundle.customLabel?.trim() || null)
        : (labelMap[bundle.labelOption] || null);
      let totalOriginal = 0;
      let totalDiscounted = 0;
      let firstVariantNumericId = null;
      let firstSellingPlanId = null;
      let useBundleContainerProduct = false;
      let bundleProductVariants = [];
      let bundleProductOptions = [];

      // When bundle has a Shopify container product, use its variants and price for dropdown and Add to cart
      let bundleProductDetails = null;
      if (bundle.shopifyBundleProductId) {
        try {
          const bundleProductGid = String(bundle.shopifyBundleProductId).startsWith('gid://')
            ? bundle.shopifyBundleProductId
            : `gid://shopify/Product/${bundle.shopifyBundleProductId}`;
          bundleProductDetails = await fetchProductDetails(request, bundleProductGid, shop);
          if (bundleProductDetails?.firstVariantNumericId) {
            firstVariantNumericId = bundleProductDetails.firstVariantNumericId;
            useBundleContainerProduct = true;
            bundleProductVariants = bundleProductDetails.variants || [];
            const optionNames = [];
            const optionValuesMap = {};
            for (const v of bundleProductVariants) {
              for (const so of (v.selectedOptions || [])) {
                if (so.name && !optionNames.includes(so.name)) optionNames.push(so.name);
                if (so.name && so.value !== undefined) {
                  if (!optionValuesMap[so.name]) optionValuesMap[so.name] = [];
                  if (!optionValuesMap[so.name].includes(so.value)) optionValuesMap[so.name].push(so.value);
                }
              }
            }
            bundleProductOptions = optionNames.map((name) => ({ name, values: optionValuesMap[name] || [] }));
          }
          if (bundle.subscribeEnabled && (bundle.percentSavings || 0) > 0 && bundleProductDetails?.sellingPlanId) {
            firstSellingPlanId = bundleProductDetails.sellingPlanId;
          }
        } catch (e) {
          console.warn('Could not fetch bundle product:', e);
        }
      }

      // For AI bundles: convert bundleAiProduct to products array if products is empty
      let productsToRender = bundle.products;
      let allAiProductsWithDetails = null; // Store all products with details for rotation
      
      if ((!productsToRender || !Array.isArray(productsToRender) || productsToRender.length === 0) && bundle.bundleType === 'ai' && bundle.bundleAiProduct) {
        let aiProducts = [];
        try {
          if (Array.isArray(bundle.bundleAiProduct)) {
            aiProducts = bundle.bundleAiProduct;
          } else if (typeof bundle.bundleAiProduct === 'string') {
            aiProducts = JSON.parse(bundle.bundleAiProduct || '[]');
          } else if (bundle.bundleAiProduct && typeof bundle.bundleAiProduct === 'object') {
            aiProducts = Array.isArray(bundle.bundleAiProduct) ? bundle.bundleAiProduct : [bundle.bundleAiProduct];
          }
        } catch (e) {
          console.warn('Failed to parse bundleAiProduct for bundle', bundle.id, e);
        }
        const discount2 = bundle.discount2 ?? 0;
        const discount3 = bundle.discount3 ?? 0;
        const discount4 = bundle.discount4 ?? 0;
        const maxBundlesValue = bundle.maxBundles ? Math.min(Math.max(1, parseInt(bundle.maxBundles)), 10) : 4;
        
        // Fetch all product details for rotation
        // AI: Discount applies to TOTAL only, not per-product
        allAiProductsWithDetails = await Promise.all(aiProducts.map(async (p) => {
          const shopifyId = p.id || p.shopifyId || p.productId;
          const productDetails = await fetchProductDetails(request, shopifyId, shop);
          return {
            shopifyId: shopifyId,
            name: p.title || p.name || productDetails.title || 'Product',
            productDetails: productDetails // Store full details for rotation
          };
        }));
        
        // Show products based on maxBundles setting (not hardcoded 4)
        const displayCount = Math.min(allAiProductsWithDetails.length, maxBundlesValue);
        productsToRender = allAiProductsWithDetails.slice(0, displayCount).map((p) => ({
          shopifyId: p.shopifyId,
          name: p.name,
          discountType: 'percent'
        }));
        
        console.log(`✅ Inline HTML: Converted AI bundle products for bundle ${bundle.id}:`, allAiProductsWithDetails.length, 'total products, showing', displayCount);
      }

      const productResults = await Promise.all((productsToRender || []).map(async (product, index) => {
        const productDetails = await fetchProductDetails(request, product.shopifyId, shop);
        const optionNames = [...new Set((productDetails.variants || []).flatMap((v) => (v.selectedOptions || []).map((o) => o.name)))].filter(Boolean);
        const productTitle = (productDetails.title || product.name || '').trim();
        return { product, productDetails, index, optionNames, productTitle };
      }));

      let optionGroups = [];
      if (useBundleContainerProduct && bundleProductOptions.length > 0 && productResults.length > 0) {
        optionGroups = productResults.map((r) =>
          bundleProductOptions.filter((opt) => {
            if (r.optionNames.includes(opt.name)) return true;
            if (opt.name && r.productTitle && opt.name.indexOf(r.productTitle) >= 0) return true;
            return false;
          })
        );
      }
      const firstVariantForOptions = bundleProductVariants[0] || {};
      const firstSelectedForOptions = (firstVariantForOptions.selectedOptions || []).reduce((acc, so) => { acc[so.name] = so.value; return acc; }, {});

      const productsHtml = (productResults || []).map((r) => {
        const { product, productDetails, index } = r;
        const productImage = productDetails.primaryImage || "https://cdn.shopify.com/s/files/1/0757/9955/files/placeholder-images-product-1_large.png";
        // For AI bundles, render per-product variants (avoid showing bundle-container variants on each card).
        const useContainerForCart = useBundleContainerProduct && bundle.bundleType !== 'ai';
        // Per product row: always use that product's Shopify price (each AI line item has its own price)
        let originalPrice, discounted;
        originalPrice = parseFloat(productDetails.price) || 0;
        discounted = originalPrice;
        if (bundle.bundleType !== 'ai') {
          if (product.discountType === 'fixed') {
            discounted = Math.max(0, originalPrice - parseFloat(product.discount || 0));
          } else if (product.discountType === 'percent') {
            discounted = originalPrice * (1 - parseFloat(product.discount || 0) / 100);
          }
        }
        totalOriginal += originalPrice;
        totalDiscounted += discounted;

        // if (!firstVariantNumericId && (bundle.bundleType === 'ai' ? bundleProductDetails?.firstVariantNumericId : productDetails.variantNumericId)) {
        //   firstVariantNumericId = bundle.bundleType === 'ai' ? bundleProductDetails.firstVariantNumericId : productDetails.variantNumericId;
        // }
        // if (!firstSellingPlanId && (bundle.bundleType === 'ai' ? bundleProductDetails?.sellingPlanId : productDetails.sellingPlanId)) {
        //   firstSellingPlanId = bundle.bundleType === 'ai' ? bundleProductDetails.sellingPlanId : productDetails.sellingPlanId;
        // }
        // NAYA
if (!firstVariantNumericId) {
  firstVariantNumericId = productDetails.variantNumericId || bundleProductDetails?.firstVariantNumericId || null;
}
if (!firstSellingPlanId) {
  // AI bundle: particular product ka sellingPlanId pehle check karo
  firstSellingPlanId = productDetails.sellingPlanId || bundleProductDetails?.sellingPlanId || null;
}

        // AI: Never show per-product discount in cards; discount only in footer on total
        const hasDiscount = bundle.bundleType === 'ai' ? false : (discounted < originalPrice);
        const optionsForThisProduct = optionGroups[index] || [];
        const productOptionsHtml = optionsForThisProduct.length > 0
          ? '<div class="bundle-variant-options" style="display:flex;flex-wrap:wrap;gap:10px 12px;align-items:flex-start;flex-direction:column">' +
            optionsForThisProduct.map((opt) => {
              const defaultVal = firstSelectedForOptions[opt.name];
              const safeName = (opt.name || '').replace(/[^a-zA-Z0-9-_]/g, '_');
              const radioName = 'bundle-option-' + bundleRadioScope + '-' + safeName;
              const rawOptName = String(opt.name || 'Variant');
              const optLabelText = rawOptName.includes(' - ')
                ? rawOptName.split(' - ').pop()
                : rawOptName;
              const optLabel = optLabelText.replace(/</g, '&lt;');
              const radios = (opt.values || []).map((val) => {
                const v = String(val).replace(/"/g, '&quot;').replace(/</g, '&lt;');
                const checked = defaultVal === val ? ' checked' : '';
                const labelVal = String(val).replace(/</g, '&lt;');
                return '<label class="bundle-option-radio-label" style="display:flex;align-items:center;gap:4px;padding:4px 8px;border:1px solid ' + bundleColors.cardBorder + ';border-radius:4px;cursor:pointer;font-size:12px;color:' + bundleColors.productLabelColor + ';background:transparent;" data-option-name="' + (opt.name || '').replace(/"/g, '&quot;') + '" data-value="' + v + '"><input type="radio" class="variant-select bundle-container-option" name="' + radioName + '" data-option-name="' + (opt.name || '').replace(/"/g, '&quot;') + '" value="' + v + '"' + checked + ' style="accent-color:' + bundleColors.productDiscountColor + ';cursor:pointer;margin:0;">' + labelVal + '</label>';
              }).join('');
              return '<div class="bundle-option-group" style="display:flex;flex-direction:column;gap:4px;"><span style="font-size:12px;font-weight:500;color:' + bundleColors.productLabelColor + '">' + optLabel + ':</span><div style="display:flex;flex-wrap:wrap;gap:6px;">' + radios + '</div></div>';
            }).join('') +
            '</div>'
          : '';

        return (index > 0 ? `
                  <div class="plus-icon-between" style="display:flex;justify-content:center;align-items:center;margin:8px 0;">
                    <div class="plus-icon">
                       <svg width="20" height="20" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                        <!-- Circle -->
                        <circle cx="12" cy="12" r="10" fill="#6e6e6e"/>
                        
                        <!-- Plus -->
                        <rect x="11" y="6" width="2" height="12" fill="#ffffff"/>
                        <rect x="6" y="11" width="12" height="2" fill="#ffffff"/>
                      </svg>
                    </div>
                  </div>
                ` : '') + `  
                  <div class="product-item" >
          <div class="product-details">
            <img src="${productImage}" alt="${productDetails.title || 'Product'}" class="product-thumbnail">
            <div class="product-info">
              <h6 style="color: ${bundleColors.productLabelColor};">
                ${productDetails.title || 'No title'}   
              </h6>
               <div class="price-section">                 
               ${hasDiscount ? `<span class="discounted-price" style="color:${bundleColors.productDiscountColor};" data-price="${discounted}">${formatPrice(discounted, currency)}</span>` : ''}
                <span class="${hasDiscount ? 'original-price' : 'price'}" style="color:${bundleColors.productPriceColor};" data-price="${originalPrice}">${formatPrice(originalPrice, currency)}</span>
               </div>
   
         <div class="variants-dropdown">
${
  useContainerForCart
    ? (productOptionsHtml || '<div class="variant-placeholder" style="font-size:12px;color:' + bundleColors.productLabelColor + ';opacity:0.9;">Included in bundle</div>')
    : productDetails.variants?.length > 0
    ? `
         <div class="main-product-variant-options" style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;">
           ${productDetails.variants
             .map((v, i) => {
               const label = (v.optionLabel ?? v.title) || 'Variant';
               const checked = i === 0 ? ' checked' : '';
               const vId = (v.id || '').replace(/"/g, '&quot;');
               const labelEsc = String(label).replace(/</g, '&lt;');
               const radioName = 'main-product-variant-' + bundleRadioScope + '-' + index;
               return '<label class="bundle-option-radio-label" style="display:flex;align-items:center;gap:4px;padding:4px 8px;border:1px solid ' + bundleColors.cardBorder + ';border-radius:4px;cursor:pointer;font-size:12px;color:' + bundleColors.productLabelColor + ';background:transparent;"><input type="radio" class="variant-select main-product" name="' + radioName + '" value="' + vId + '" data-selling-plan-id="' + (productDetails.sellingPlanId || '') + '"' + checked + ' style="accent-color:' + bundleColors.productDiscountColor + ';cursor:pointer;margin:0;">' + labelEsc + '</label>';
             })
             .join("")}
         </div>
       `
    : '<div>No variants available</div>'
}
</div>

            </div>  
          </div>
        </div>

                  `;
      }).join('');

      // AI: pick one active tier from actual AI product count (not display slice)
      const aiProductCountForTier =
        bundle.bundleType === 'ai'
          ? (allAiProductsWithDetails?.length ||
             (Array.isArray(bundle.products) && bundle.products.length > 0 ? bundle.products.length : (productsToRender?.length || 0)))
          : 0;
      const aiTierDiscount =
        aiProductCountForTier <= 2
          ? parseFloat(bundle.discount2 || 0)
          : aiProductCountForTier === 3
            ? parseFloat(bundle.discount3 || 0)
            : parseFloat(bundle.discount4 || 0);
      const aiTierLabel = aiProductCountForTier <= 2 ? 'Buy 2' : (aiProductCountForTier === 3 ? 'Buy 3' : 'Buy 4');

      // AI: Apply discount to TOTAL only (not per-product)
      if (bundle.bundleType === 'ai' && productsToRender?.length) {
        totalDiscounted = totalOriginal * (1 - (aiTierDiscount > 0 ? aiTierDiscount : 0) / 100);
      }

      const ids = Array.isArray(bundle.freeGiftId)
        ? bundle.freeGiftId
        : [bundle.freeGiftId];

      const FreeGiftHtml = (await Promise.all(ids?.map(async (product, index) => {
        const productDetails = await fetchProductDetails(request, product, shop);
        const productImage = productDetails.primaryImage || "https://cdn.shopify.com/s/files/1/0757/9955/files/placeholder-images-product-1_large.png";

        const discounted = 0;
        const hasDiscount = true;
        const discountBadge = 'Free';

        const variants = productDetails.variants || [];
        const firstVariantId = variants[0]?.id || '';
        const firstVariantIdEsc = (firstVariantId || '').replace(/"/g, '&quot;');
        const variantsJson = JSON.stringify(variants.map((v) => ({ id: v.id, variantNumericId: v.variantNumericId || v.id?.replace?.('gid://shopify/ProductVariant/', ''), selectedOptions: v.selectedOptions || [] }))).replace(/"/g, '&quot;');

        let optionWiseHtml = '';
        if (variants.length > 0) {
          const optionNames = [];
          const optionValuesMap = {};
          for (const v of variants) {
            for (const so of (v.selectedOptions || [])) {
              if (so.name && !optionNames.includes(so.name)) optionNames.push(so.name);
              if (so.name && so.value !== undefined) {
                if (!optionValuesMap[so.name]) optionValuesMap[so.name] = [];
                if (!optionValuesMap[so.name].includes(so.value)) optionValuesMap[so.name].push(so.value);
              }
            }
          }
          if (optionNames.length > 0) {
            optionWiseHtml = optionNames.map((optName) => {
              const values = optionValuesMap[optName] || [];
              const safeName = String(optName).replace(/</g, '&lt;').replace(/"/g, '&quot;');
              const radios = values.map((val, vi) => {
                const valEsc = String(val).replace(/</g, '&lt;').replace(/"/g, '&quot;');
                const checked = vi === 0 ? ' checked' : '';
                return '<label class="free-gift-radio-label bundle-option-radio-label" style="display:flex;align-items:center;gap:4px;padding:4px 8px;border:1px solid ' + bundleColors.cardBorder + ';border-radius:4px;cursor:pointer;font-size:12px;color:' + bundleColors.productLabelColor + ';background:transparent;"><input type="radio" class="variant-select free-gift-option" name="free-gift-option-' + bundleRadioScope + '-' + index + '-' + safeName.replace(/[^a-zA-Z0-9-_]/g, '_') + '" data-free-gift-index="' + index + '" data-option-name="' + safeName + '" value="' + valEsc + '"' + checked + ' style="accent-color:' + bundleColors.productDiscountColor + ';cursor:pointer;margin:0;">' + valEsc + '</label>';
              }).join('');
              return '<div class="free-gift-option-group" style="margin-top:8px;"><span style="font-size:12px;font-weight:500;color:' + bundleColors.productLabelColor + ';margin-right:6px;">' + safeName + ':</span><div style="display:flex;flex-wrap:wrap;gap:6px;">' + radios + '</div></div>';
            }).join('');
          } else {
            const radios = variants.map((v, i) => {
              const label = (v.optionLabel ?? v.title) || 'Variant';
              const checked = i === 0 ? ' checked' : '';
              const vId = (v.id || '').replace(/"/g, '&quot;');
              const labelEsc = String(label).replace(/</g, '&lt;');
              return '<label class="free-gift-radio-label bundle-option-radio-label" style="display:flex;align-items:center;gap:4px;padding:4px 8px;border:1px solid ' + bundleColors.cardBorder + ';border-radius:4px;cursor:pointer;font-size:12px;color:' + bundleColors.productLabelColor + ';background:transparent;"><input type="radio" class="variant-select free-gift" name="free-gift-variant-' + bundleRadioScope + '-' + index + '" data-free-gift-index="' + index + '" value="' + vId + '"' + checked + ' style="accent-color:' + bundleColors.productDiscountColor + ';cursor:pointer;margin:0;">' + labelEsc + '</label>';
            }).join('');
            optionWiseHtml = '<div class="free-gift-variant-options" style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;"><span style="font-size:12px;font-weight:500;color:' + bundleColors.productLabelColor + ';margin-right:4px;">Variant:</span><div style="display:flex;flex-wrap:wrap;gap:6px;">' + radios + '</div></div>';
          }
        }

        return (index > 0 ? `
      <div class="plus-icon-between" style="display:flex;justify-content:center;align-items:center;margin:8px 0;">
        <div class="plus-icon">
          <svg width="20" height="20" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                        <!-- Circle -->
                        <circle cx="12" cy="12" r="10" fill="#6e6e6e"/>
                        
                        <!-- Plus -->
                        <rect x="11" y="6" width="2" height="12" fill="#ffffff"/>
                        <rect x="6" y="11" width="12" height="2" fill="#ffffff"/>
                      </svg>
        </div>
      </div>
    ` : '') + `
    <div class="product-item free-gift-product" style=" data-free-gift-index="${index}" data-free-gift-variants="${variantsJson}">
      <input type="hidden" class="free-gift-selected-variant-id" name="free-gift-selected-${bundleRadioScope}-${index}" data-free-gift-index="${index}" value="${firstVariantIdEsc}">
      <div class="product-details">
        <img src="${productImage}" alt="${productDetails.title || 'Product'}" class="product-thumbnail">
        <div class="product-info">
          <h6 style="color: ${bundleColors.productLabelColor};">${productDetails.title || 'No title'}</h6>
          <div class="price-section">
            <span class="discount-badge" style="background-color:${bundleColors.productDiscountBg};color:${bundleColors.productDiscountColor};">${discountBadge}</span>
            <span class="discounted-price" style="color:${bundleColors.productDiscountColor};" data-price="0">${formatPrice(0, currency)}</span>
          </div>

          <div class="variants-dropdown">
            ${optionWiseHtml || '<div>No variants available</div>'}
          </div>
        </div>
      </div>
    </div>
  `;
      }) || [])).join('');

      // let subscribeRow = '';
      // const subscribeEnabled = bundle.subscribeEnabled && (bundle.percentSavings || 0) > 0;
      // const subscribeReady = subscribeEnabled && firstSellingPlanId;
      // let subscribeBlockInRow = '';
      // if (subscribeEnabled) {
      //   if (subscribeReady) {
      //     const subTotalForSubscribe = totalDiscounted > 0 ? totalDiscounted : totalOriginal;
      //     const subscribePriceVal = subTotalForSubscribe - (subTotalForSubscribe * (parseFloat(bundle.percentSavings) || 0) / 100);
      //     const pct = parseFloat(bundle.percentSavings) || 0;
      //     const pctBadge = pct > 0
      //       ? `<span class="status-badge" style="background:${bundleColors.productDiscountBg};color:${bundleColors.productDiscountColor};padding:2px 6px;border-radius:4px;font-size:12px;margin-left:8px;">Save ${pct}%</span>`
      //       : '';
      //     subscribeBlockInRow = `<span class="bundle-subscribe-price" data-price="${subscribePriceVal}" data-currency="${currency}" style="font-weight:700;font-size:16px;color:${bundleColors.productPriceColor};">${formatPrice(subscribePriceVal, currency)}</span>${pctBadge}<button class="add-to-cart-btn subscribe-btn" style="background:${bundleColors.buttonBgLabelColor};color:${bundleColors.buttonLabelColor};padding:8px 8px;border-radius:6px;border:none;font-size:14px;font-weight:bold;cursor:pointer;margin-left:10px;" data-variant-id="${firstVariantNumericId || ''}" data-selling-plan-id="${firstSellingPlanId || ''}" data-quantity="1" ${useBundleContainerProduct ? 'data-bundle-container-variant="true"' : ''}>Subscribe</button>`;
      //   } else {
      //     subscribeBlockInRow = `<span style="font-size:12px;color:${bundleColors.productDiscountPriceColor || '#6d7175'};" title="Save this bundle in Shopify admin to enable subscription">Subscribe — not available yet</span>`;
      //   }
      // } else {
      //   subscribeBlockInRow = `<span style="font-size:11px;color:${bundleColors.productDiscountPriceColor || '#6d7175'};">One-time purchase only</span>`;
      // }
      let subscribeRow = '';
const subscribeEnabled = bundle.subscribeEnabled && (bundle.percentSavings || 0) > 0;
const subscribeReady = subscribeEnabled && firstSellingPlanId;
const useContainerForSubscribe = useBundleContainerProduct && bundle.bundleType !== 'ai';
let subscribeBlockInRow = '';

if (subscribeEnabled) {
  if (subscribeReady) {
    const subTotalForSubscribe = totalDiscounted > 0 ? totalDiscounted : totalOriginal;
    const subscribePriceVal = subTotalForSubscribe - (subTotalForSubscribe * (parseFloat(bundle.percentSavings) || 0) / 100);
    const pct = parseFloat(bundle.percentSavings) || 0;
    const pctBadge = pct > 0
      ? `<span class="status-badge" style="background:${bundleColors.productDiscountBg};color:${bundleColors.productDiscountColor};padding:2px 6px;border-radius:4px;font-size:12px;margin-left:8px;">Save ${pct}%</span>`
      : '';
    subscribeBlockInRow = `<span class="bundle-subscribe-price" data-price="${subscribePriceVal}" data-currency="${currency}" style="font-weight:700;font-size:16px;color:${bundleColors.productPriceColor};">${formatPrice(subscribePriceVal, currency)}</span>${pctBadge}<button class="add-to-cart-btn subscribe-btn" style="background:${bundleColors.buttonBgLabelColor};color:${bundleColors.buttonLabelColor};padding:8px 8px;border-radius:6px;border:none;font-size:14px;font-weight:bold;cursor:pointer;margin-left:10px;" data-variant-id="${firstVariantNumericId || ''}" data-selling-plan-id="${firstSellingPlanId || ''}" data-quantity="1" ${useContainerForSubscribe ? 'data-bundle-container-variant="true"' : ''}>Subscribe</button>`;
  } else {
    subscribeBlockInRow = `<span style="font-size:12px;color:${bundleColors.productDiscountPriceColor || '#6d7175'};" title="Save this bundle in Shopify admin to enable subscription">Subscribe — not available yet</span>`;
  }
} else {
  subscribeBlockInRow = `<span style="font-size:11px;color:${bundleColors.productDiscountPriceColor || '#6d7175'};">One-time purchase only</span>`;
}

      // Bundle AI: no rotation - show only created Bundle AI products/variants (useBundleContainerProduct)
      const allAiProductsJson = '';
      
      return `  
          <div class="main" style="min-width: 100%;
  max-width: 100%;">
                  <div class="bundle-item carousel-item" 
                       data-bundle-id="${bundle.shopifyBundleProductId || bundle.title || ''}" 
                       data-bundle-type="${bundle.bundleType || 'static'}" 
                       data-discount-2="${bundle.discount2 ?? ''}" 
                       data-discount-3="${bundle.discount3 ?? ''}" 
                       data-discount-4="${bundle.discount4 ?? ''}"
                       ${useBundleContainerProduct && bundleProductVariants.length > 0 ? 'data-bundle-variants="' + JSON.stringify(bundleProductVariants.map((v) => ({ id: v.id, variantNumericId: v.variantNumericId || v.id.split('/').pop(), selectedOptions: v.selectedOptions || [] }))).replace(/"/g, '&quot;') + '"' : ''}
                       data-max-bundles="${bundle.maxBundles ?? 4}"
                       ${allAiProductsJson ? `data-all-ai-products='${allAiProductsJson}'` : ''}
                       data-currency="${currency}"
                     style="
                            position: relative;
                            background-color: ${bundleColors.cardBg}; 
                            // background-color:#fff;
                            border: 1px solid; 
                            border-radius:8px;
                            --bundle-option-selected-bg:${bundleColors.productDiscountBg || '#e8f4e8'};
                            --bundle-option-selected-color:${bundleColors.productDiscountColor || '#1a5f1a'};
                          "
                          >   <span 
                          class="status-badge-label"
                          style="
                            position: absolute;
                            top: 12px;
                            right: 12px;
                            transform: translateY(-100%);
                            background:${bundleColors.productDiscountBg};
                            color:${bundleColors.titleColor};
                            padding:6px 10px;
                            font-size:12px;
                            font-weight:600;                            
                            border:1px solid ${bundleColors.productDiscountBg};
                            line-height:1;
                            z-index:3;
                          ">
                          ${labelText}
                        </span>
                    ${bundle.bundleType === 'ai' && aiTierDiscount > 0 ? `
                    <div class="bundle-ai-discount-tiers" style="display:flex;flex-wrap:wrap;gap:8px 12px;margin:10px 0;padding:8px 12px;};">
                      <span style="font-size:12px;color:${bundleColors.productDiscountColor || '#1a5f1a'};font-weight:500;">${aiTierLabel} get ${aiTierDiscount}% off</span>
                    </div>
                    ` : ''}
                  <div class="free-shipping-banner" 
                        style="display:flex;
                                align-items:center;
                                justify-content:center;
                                box-sizing: border-box;                  
                                gap:6px;
                                background-color:${bundleColors.freeShippingCardBg};
                                color:${bundleColors.freeShippingLabelColor};
                                padding:0px 10px;">

                  <span>Free Shipping</span>

                  <svg 
                    xmlns="http://www.w3.org/2000/svg" 
                    viewBox="0 0 16 16" 
                    width="16" 
                    height="16" 
                    fill="currentColor">
                    <path fill-rule="evenodd" 
                      d="M2 3.25a.75.75 0 0 1 .75-.75h6.991c1.228 0 2.307.814 2.645 1.995l.427 1.494a.25.25 0 0 0 .18.173l1.681.421A1.75 1.75 0 0 1 16 8.276v1.219c0 .71-.424 1.323-1.032 1.597.021.13.032.266.032.403a2.5 2.5 0 1 1-4.988-.25H6.988c.008.082.012.165.012.25a2.5 2.5 0 1 1-4.792-1H1.75a.75.75 0 0 1 0-1.5h2.5c.03 0 .059.002.088.005a2.49 2.49 0 0 1 1.947.745h4.43a2.5 2.5 0 0 1 1.785-.75c.698 0 1.33.286 1.783.748a.25.25 0 0 0 .217-.248v-1.22a.25.25 0 0 0-.19-.242l-1.682-.42a1.75 1.75 0 0 1-1.258-1.217l-.427-1.494a1.25 1.25 0 0 0-1.202-.907H2.75a.75.75 0 0 1-.75-.75zm2.5 9.25a1 1 0 1 0 0-2 1 1 0 0 0 0 2zm8 0a1 1 0 1 0 0-2 1 1 0 0 0 0 2"/>
                    <path d="M1.25 6a.75.75 0 0 0 0 1.5h5a.75.75 0 0 0 0-1.5z"/>
                  </svg>

                </div>
                    <div class="bundle-header" style="position:relative;padding-left: 10px; padding-top: 10px;">
                    
                      <div>
                      
                        <h4 style="color: ${bundleColors.titleColor};">${bundle.title || 'Bundle'} </h4>
                        </div>

                      <style>
                      .status-badge-label {
                        position: absolute;
                      }

                      /* LEFT TRIANGLE */
                      .status-badge-label::before {
                        content: "";
                        position: absolute;
                        left: -8px;
                        top: 0;
                        width: 0;
                        height: 0;
                        border-top: 12px solid transparent;
                        border-bottom: 0 solid transparent;
                        border-right: 8px solid #575757; /* triangle color */
                      }


                      </style>
                    </div>
                        ${bundle.subtitle ? `<p class="subtitle" style="padding-left: 10px;color:${bundleColors.productDiscountColor}">${bundle.subtitle}</p>` : ''}
                      
                    
         

                      <div class="products-section">
                        ${productsHtml}
                      </div>
                      <div class = "new" style="background-color:${bundleColors.freeShippingCardBg}; border-radius:6px;">
                ${bundle.bundleType !== 'ai' && (bundle.bundleType !== 'static' || (bundle.freeGiftEnabled && bundle.freeGiftId)) ? `
                  <div style="
                      border:1px solid black;
                      margin-top:15px;
                      margin-bottom:15px;   
                      position: relative;
                      text-align: center;

                    ">
                      ${bundle.freeGiftEnabled && bundle.freeGiftId ? `
                        <span style="
                          position: absolute;
                          top: 50%;
                          left: 50%;
                          transform: translate(-50%, -50%);
                          background-color: ${bundleColors.freeGiftCardBg};
                          color: ${bundleColors.freeGiftLabelColor};
                          font-size: 12px;
                          font-weight: 600;
                          padding: 3px 14px;
                          border:1px solid ${bundleColors.freeGiftLabelColor};
                          border-radius: 4px;
                          white-space: nowrap;
                        ">Free Gift</span>
                      ` : ''}
                    </div>

                    ${bundle.freeGiftEnabled && bundle.freeGiftId ? `
                      <div class="products-section">
                        ${FreeGiftHtml}
                      </div>
                    ` : ''}
                ` : ''}
                      </div>
                    </div>
                    <div class="bundle-footer" style="margin-top:12px;">
                       
                        ${!optionGroups.some((g) => g.length > 0) && useBundleContainerProduct && bundle.bundleType !== 'ai' && bundleProductVariants.length > 0 ? `
                        <div class="bundle-variant-row" style="padding:12px 0 0 0;">
                          <label style="font-size:13px;color:${bundleColors.productLabelColor};margin-right:8px;">Variant</label>
                          <select class="variant-select bundle-container-variant" style="min-width:160px;padding:6px 10px;border-radius:6px;border:1px solid ${bundleColors.cardBorder};">
                            ${bundleProductVariants.map((v) => `<option value="${v.id}" data-numeric-id="${v.variantNumericId || v.id.split('/').pop()}">${(v.optionLabel ?? v.title) || 'Default'}</option>`).join('')}
                          </select>
                        </div>
                       ` : ''}
                       <div class="bundle-footer-row" style="display:flex;align-items:center;justify-content:space-between;gap:16px;padding:16px 0 0 0;flex-direction:column;">
                        <div style="display:flex;align-items:center;gap:16px;">
                          <div style="display:flex;align-items:center;gap:20px;margin-right:0px;">
                          
                          ${(() => {
                            const addToCartPrice = totalDiscounted > 0 ? totalDiscounted : totalOriginal;
                            return `
                            <span style="font-weight:700;font-size:16px;color:${bundleColors.productPriceColor}" data-price="${addToCartPrice}">${formatPrice(addToCartPrice, currency)}</span>
                          `;
                          })()}
                          ${(() => {
                            // Match BundlePreview.jsx: compute discount from totals so it's always accurate.
                            const o = parseFloat(totalOriginal) || 0;
                            const d = parseFloat(totalDiscounted) || 0;
                            const showBadge = o > 0 && d > 0 && o > d;
                            if (!showBadge) return '<span></span>';
                            const pct = (((o - d) / o) * 100).toFixed(0);
                            return `<span class="status-badge" style="background:${bundleColors.productDiscountBg};color:${bundleColors.productDiscountColor};padding:2px 6px;border-radius:4px;font-size:12px;display:inline-block;white-space:nowrap;">Save ${pct}% </span>`;
                          })()}
                          </div>
                          <button class="add-to-cart-btn bundle-add-to-cart" style="background:${bundleColors.buttonBgLabelColor};color:${bundleColors.buttonLabelColor};padding:8px 16px;border-radius:6px;border:none;font-size:14px;font-weight:bold;cursor:pointer;" data-variant-id="${firstVariantNumericId || ''}" data-selling-plan-id="${firstSellingPlanId || ''}" data-quantity="1" ${(useBundleContainerProduct && bundle.bundleType !== 'ai') ? 'data-bundle-container-variant="true"' : ''}>Add to cart</button>
                        </div>
                        <div style="display:flex;align-items:center;gap:16px;">
                          ${subscribeBlockInRow}
                        </div>
                      </div>
                    </div>
                  </div>
                `;
    }) || []);

    return `
          <div class="collection-item" style="background-color: ${colors.cardBg}; border: 1px solid ${colors.cardBorder};">
            <div class="collection-header">
              <h2 style="color: ${colors.titleColor};">${collection.title || 'Untitled Collection'}</h2>
            </div>
                
            <div class="carousel-container">
              ${bundlesHTML.filter(Boolean).length > 1 ? `
              <button class="carousel-btn carousel-btn-prev" onclick="moveCarousel(this, -1)">
                <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                  <path d="M12 16L6 10L12 4" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                </svg>
              </button>
              ` : ''}
              
              <div class="carousel-wrapper">
                <div class="carousel-track">
                  ${bundlesHTML.join('')}
                </div>
              </div>
              
              ${bundlesHTML.filter(Boolean).length > 1 ? `
              <button class="carousel-btn carousel-btn-next" onclick="moveCarousel(this, 1)">
                <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                  <path d="M8 4L14 10L8 16" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                </svg>
              </button>
              ` : ''}
            </div>


            <script>
            document.addEventListener('DOMContentLoaded', function() {
            
              // This script is redundant now - main script handles it
              // Keeping for backward compatibility but it will be skipped if main script already ran
              if (!window.bundleBreakCartSetup) {
                window.bundleBreakCartSetup = {
                  bundle: false,
                  break: false
                };
              }
            
              // Skip if already set up by main script
              if (window.bundleBreakCartSetup.bundle) return;
            
              function getNumericId(gid) {
                return gid?.split("/").pop();
              }
              function getFreeGiftVariantIds(container) {
                const ids = [];
                const hiddenInputs = container.querySelectorAll('.free-gift-selected-variant-id');
                hiddenInputs.forEach(function(h) { if (h.value) ids.push(getNumericId(h.value)); });
                if (ids.length > 0) return ids;
                const select = container.querySelector('select.variant-select.free-gift');
                if (select && select.value) { ids.push(getNumericId(select.value)); return ids; }
                container.querySelectorAll('.variant-select.free-gift:checked').forEach(function(r) { if (r.value) ids.push(getNumericId(r.value)); });
                return ids;
              }
              document.addEventListener('change', function(e) {
                if (!e.target.matches('.free-gift-option')) return;
                const radio = e.target;
                const productEl = radio.closest('.free-gift-product');
                if (!productEl) return;
                const idx = radio.getAttribute('data-free-gift-index');
                const variantsJson = productEl.getAttribute('data-free-gift-variants');
                if (!variantsJson) return;
                try {
                  const variants = JSON.parse(variantsJson.replace(/&quot;/g, '"'));
                  const optionRadios = productEl.querySelectorAll('.free-gift-option:checked');
                  const selected = {};
                  optionRadios.forEach(function(r) { selected[r.getAttribute('data-option-name')] = r.value; });
                  const found = variants.find(function(v) { return (v.selectedOptions || []).every(function(so) { return selected[so.name] === so.value; }); });
                  const hidden = productEl.querySelector('.free-gift-selected-variant-id');
                  if (found && hidden) hidden.value = found.id || found.variantNumericId || '';
                } catch (err) { console.warn('Free gift option sync:', err); }
              });
              
              // Generate unique bundle instance ID
              function generateUniqueBundleId(baseId) {
                const timestamp = Date.now();
                const random = Math.floor(Math.random() * 10000);
                return baseId + '_' + timestamp + '_' + random;
              }

              function getBundleContainerFromButton(button) {
                const mainWrap = button.closest('.main');
                const el = (mainWrap && mainWrap.querySelector('.bundle-item')) || button.closest('.bundle-item');
                if (el && typeof el.getAttribute === 'function') return el;
                return null;
              }
            
              // Bundle Collection - Add to cart per bundle item
              const bundleButtons = document.querySelectorAll('.bundle-add-to-cart:not([data-listener-attached])');
              if (bundleButtons && bundleButtons.length > 0) {
                bundleButtons.forEach((btn) => {
                  btn.dataset.listenerAttached = 'true';
                  
                  btn.addEventListener('click', async function(e) {
                      e.preventDefault();
                      const button = e.currentTarget;
                      const bundleContainer = getBundleContainerFromButton(button);
                      if (!bundleContainer) { console.warn('Bundle container not found (add-to-cart)'); return; }
                      const baseBundleId = bundleContainer.getAttribute('data-bundle-id') || '';
                      const bundleType = bundleContainer.getAttribute('data-bundle-type') || 'static';
                      const discount2 = bundleContainer.getAttribute('data-discount-2') || '';
                      const discount3 = bundleContainer.getAttribute('data-discount-3') || '';
                      const discount4 = bundleContainer.getAttribute('data-discount-4') || '';
                      const uniqueBundleId = generateUniqueBundleId(baseBundleId);
                      const items = [];
                      if (button.getAttribute('data-bundle-container-variant') === 'true') {
                        let variantId = null;
                        const optionSelects = bundleContainer.querySelectorAll('.variant-select.bundle-container-option');
                        if (optionSelects.length > 0) {
                          const selected = {};
                          optionSelects.forEach(function(s) {
                            if (s.type === 'radio' && !s.checked) return;
                            selected[s.getAttribute('data-option-name')] = s.value;
                          });
                          const variantsJson = bundleContainer.getAttribute('data-bundle-variants');
                          if (variantsJson) {
                            try {
                              const variants = JSON.parse(variantsJson.replace(/&quot;/g, '"'));
                              const found = variants.find(function(v) { return (v.selectedOptions || []).every(function(so) { return selected[so.name] === so.value; }); });
                              if (found) variantId = parseInt(found.variantNumericId || getNumericId(found.id), 10);
                            } catch (e) { console.warn('Parse bundle variants:', e); }
                          }
                        }
                        if (!variantId) {
                          const singleSelect = bundleContainer.querySelector('.variant-select.bundle-container-variant');
                          const raw = singleSelect?.value || button.getAttribute('data-variant-id');
                          variantId = raw ? parseInt(getNumericId(raw), 10) : null;
                        }
                        if (!variantId) { alert('Bundle variant not available.'); return; }
                        const singleItem = { id: variantId, quantity: 1 };
                        const sellingPlanId = button.getAttribute('data-selling-plan-id');
                        if (sellingPlanId) singleItem.selling_plan = parseInt(sellingPlanId, 10);
                        if (baseBundleId) {
                          singleItem.properties = {
                            _bundle_id: uniqueBundleId,
                            _bundle_base_id: baseBundleId,
                            _instance_id: uniqueBundleId,
                            _bundle_timestamp: Date.now().toString()
                          };
                          if (bundleType === 'ai') {
                            singleItem.properties._bundle_type = 'ai';
                            if (discount2 !== '') singleItem.properties._bundle_discount_2 = discount2;
                            if (discount3 !== '') singleItem.properties._bundle_discount_3 = discount3;
                            if (discount4 !== '') singleItem.properties._bundle_discount_4 = discount4;
                          }
                        }
                        items.push(singleItem);
                        getFreeGiftVariantIds(bundleContainer).forEach(function(id) {
                          items.push({ id: id, quantity: 1, properties: { _free_gift: "true", _bundle_price: "0", _bundle_id: uniqueBundleId, _bundle_base_id: baseBundleId, _bundle_role: 'gift', _instance_id: uniqueBundleId, _bundle_timestamp: Date.now().toString() } });
                        });
                      } else {
                        const mainSelects = bundleContainer.querySelectorAll('.variant-select.main-product');
                        mainSelects.forEach((mainSelect) => {
                          if (mainSelect.type === 'radio' && !mainSelect.checked) return;
                          const variantId = mainSelect.value;
                          if (!variantId) return;
                          const mainItem = { id: getNumericId(variantId), quantity: 1 };
                          if (baseBundleId) {
                            mainItem.properties = {
                              _bundle_id: uniqueBundleId,
                              _bundle_base_id: baseBundleId,
                              _bundle_role: 'main',
                              _instance_id: uniqueBundleId,
                              _bundle_timestamp: Date.now().toString()
                            };
                            if (bundleType === 'ai') {
                              mainItem.properties._bundle_type = 'ai';
                              if (discount2 !== '') mainItem.properties._bundle_discount_2 = discount2;
                              if (discount3 !== '') mainItem.properties._bundle_discount_3 = discount3;
                              if (discount4 !== '') mainItem.properties._bundle_discount_4 = discount4;
                            }
                          }
                          items.push(mainItem);
                        });
                        getFreeGiftVariantIds(bundleContainer).forEach(function(id) {
                          items.push({ id: id, quantity: 1, properties: { _free_gift: "true", _bundle_price: "0", _bundle_id: uniqueBundleId, _bundle_base_id: baseBundleId, _bundle_role: 'gift', _instance_id: uniqueBundleId, _bundle_timestamp: Date.now().toString() } });
                        });
                      }
                      if (items.length === 0) {
                        alert('No variants selected for this bundle.');
                        return;
                      }
                      try {
                        const response = await fetch('/cart/add.js', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
                          body: JSON.stringify({ items })
                        });
                        const data = await response.json();
                        console.log("Bundle added with unique ID:", uniqueBundleId, data);
                        alert("Bundle added to cart!");
                        (window.top || window).location.href = '/cart';
                      } catch (err) {
                        console.error("Cart error:", err);
                      }
                  });
                });
                window.bundleBreakCartSetup.bundle = true;
              }
            
              // AI Bundle Product Rotation
              function initAIBundleRotation() {
                const aiBundles = document.querySelectorAll('.bundle-item[data-bundle-type="ai"][data-all-ai-products]');
                
                aiBundles.forEach((bundleContainer) => {
                  const allProductsJson = bundleContainer.getAttribute('data-all-ai-products');
                  if (!allProductsJson) return;
                  
                  try {
                    const allProducts = JSON.parse(allProductsJson);
                    const maxBundlesAttr = bundleContainer.getAttribute('data-max-bundles');
                    const displayCount = maxBundlesAttr ? Math.min(Math.max(1, parseInt(maxBundlesAttr)), 10) : 4; // Use maxBundles value
                    
                    // Only rotate if we have more products than display count
                    if (allProducts.length <= displayCount) {
                      console.log('AI Bundle rotation skipped: Not enough products', {
                        bundleId: bundleContainer.getAttribute('data-bundle-id'),
                        totalProducts: allProducts.length,
                        displayCount
                      });
                      return;
                    }
                    
                    let rotationIndex = 0;
                    const discount2 = parseFloat(bundleContainer.getAttribute('data-discount-2') || '0');
                    const discount3 = parseFloat(bundleContainer.getAttribute('data-discount-3') || '0');
                    const discount4 = parseFloat(bundleContainer.getAttribute('data-discount-4') || '0');
                    
                    console.log('Starting AI bundle rotation', {
                      bundleId: bundleContainer.getAttribute('data-bundle-id'),
                      totalProducts: allProducts.length,
                      displayCount
                    });
                    
                    function formatPrice(price, currency = 'USD') {
                      return new Intl.NumberFormat('en-US', {
                        style: 'currency',
                        currency: currency,
                      }).format(price || 0);
                    }
                    
                    function rotateProducts() {
                      const startIndex = rotationIndex;
                      const endIndex = Math.min(startIndex + displayCount, allProducts.length);
                      
                      // Get products for current rotation
                      let rotatedProducts = allProducts.slice(startIndex, endIndex);
                      
                      // If we're near the end and need more products, wrap around
                      if (rotatedProducts.length < displayCount && allProducts.length > displayCount) {
                        const remaining = displayCount - rotatedProducts.length;
                        rotatedProducts = [...rotatedProducts, ...allProducts.slice(0, remaining)];
                      }
                      
                      // AI: Discount applies to TOTAL only - products show original price
                      const productsWithDiscount = rotatedProducts.map((p) => ({
                        ...p,
                        discounted: p.price
                      }));
                      const productCount = productsWithDiscount.length;
                      const bundleDiscount = productCount <= 2 ? discount2 : productCount === 3 ? discount3 : discount4;
                      const totalOriginalRotated = productsWithDiscount.reduce((s, p) => s + p.price, 0);
                      const totalDiscountedRotated = totalOriginalRotated * (1 - bundleDiscount / 100);
                      
                      // Update HTML
                      const productsSection = bundleContainer.querySelector('.products-section');
                      if (!productsSection) return;
                      
                      try {
                        const currency = bundleContainer.getAttribute('data-currency') || 'USD';
                        const bundleColors = {
                          productCardBg: bundleContainer.style.backgroundColor || '#ffffff',
                          productCardBorder: bundleContainer.style.borderColor || '#e1e3e5',
                          productLabelColor: '#202223',
                          productPriceColor: '#202223',
                          productDiscountColor: '#bf0711',
                          productDiscountBg: '#ff6b35',
                          productDiscountPriceColor: '#bf0711'
                        };
                        
                        // Generate new HTML for products - AI: show original price only
                        let newProductsHtml = '';
                        
                        for (let i = 0; i < productsWithDiscount.length; i++) {
                          const product = productsWithDiscount[i];
                          
                          newProductsHtml += (i > 0 ? \`
                            <div class="plus-icon-between" style="display:flex;justify-content:center;align-items:center;margin:8px 0;">
                              <div class="plus-icon">
                                <svg width="20" height="20" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                        <!-- Circle -->
                        <circle cx="12" cy="12" r="10" fill="#6e6e6e"/>
                        
                        <!-- Plus -->
                        <rect x="11" y="6" width="2" height="12" fill="#ffffff"/>
                        <rect x="6" y="11" width="12" height="2" fill="#ffffff"/>
                      </svg>
                              </div>
                            </div>
                          \` : '') + \`
                            <div class="product-item" style="background-color: \${bundleColors.productCardBg}; border: 1px solid \${bundleColors.productCardBorder};">
                              <div class="product-details">
                                <img src="\${product.image}" alt="\${product.title || 'Product'}" class="product-thumbnail">
                                <div class="product-info">
                                  <h6 style="color: \${bundleColors.productLabelColor};">
                                    \${product.title || 'No title'} 
                                  </h6>
                                  <div class="price-section">
                                      
                                    <span class="price" style="color:\${bundleColors.productPriceColor};" data-price="\${product.price}">\${formatPrice(product.price, '\${currency}')}</span>
                                  </div>
                                  <div class="variants-dropdown">
                                    \${product.variants?.length > 0 
                                      ? \`<select class="variant-select main-product" data-selling-plan-id="\${product.sellingPlanId || ''}">
                                          \${product.variants.map((v) => \`<option value="\${v.id}" data-variant-price="\${parseFloat(v.price || product.price || 0)}">\${v.title || 'Default'}<\/option>\`).join('')}
                                        </select>\`
                                      : \`<select class="variant-select main-product" data-selling-plan-id="\${product.sellingPlanId || ''}">
                                          <option value="">No variants</option>
                                        </select>\`}
                                  </div>
                                </div>
                              </div>
                            </div>
                          \`;
                        }
                        
                        // Update products section
                        productsSection.innerHTML = newProductsHtml;
                        
                        // Update total price in footer - AI: use totalDiscountedRotated (discount on total)
                        const footerPrice = bundleContainer.querySelector('.bundle-footer [data-price]');
                        if (footerPrice) {
                          footerPrice.setAttribute('data-price', totalDiscountedRotated > 0 ? totalDiscountedRotated : totalOriginalRotated);
                          footerPrice.textContent = formatPrice(totalDiscountedRotated > 0 ? totalDiscountedRotated : totalOriginalRotated, currency);
                        }
                        
                        // Update discount badge - use discount2/3/4 based on product count
                        const discountBadge = bundleContainer.querySelector('.bundle-footer .status-badge');
                        if (discountBadge && totalDiscountedRotated > 0 && totalOriginalRotated > totalDiscountedRotated && parseFloat(bundleDiscount) > 0) {
                          discountBadge.textContent = parseFloat(bundleDiscount) + '% Off';
                          discountBadge.style.display = '';
                        } else if (discountBadge && parseFloat(bundleDiscount) <= 0) {
                          discountBadge.style.display = 'none';
                        }
                        
                        console.log('Rotated AI bundle products', {
                          bundleId: bundleContainer.getAttribute('data-bundle-id'),
                          rotationIndex: startIndex,
                          productsCount: rotatedProducts.length
                        });
                        
                      } catch (error) {
                        console.error('Error rotating AI bundle products:', error);
                      }
                      
                      // Update rotation index for next rotation
                      rotationIndex = (rotationIndex + displayCount) % allProducts.length;
                    }
                    
                    // Start rotation immediately, then every 5 seconds
                    rotateProducts();
                    const rotationInterval = setInterval(rotateProducts, 5000);
                    
                    // Clean up interval when bundle is removed from DOM
                    const observer = new MutationObserver((mutations) => {
                      if (!document.contains(bundleContainer)) {
                        clearInterval(rotationInterval);
                        observer.disconnect();
                      }
                    });
                    observer.observe(document.body, { childList: true, subtree: true });
                    
                  } catch (error) {
                    console.error('Error initializing AI bundle rotation:', error);
                  }
                });
              }
              
              // Initialize rotation when DOM is ready
              if (document.readyState === 'loading') {
                document.addEventListener('DOMContentLoaded', initAIBundleRotation);
              } else {
                initAIBundleRotation();
              }
            
              // Break bundle "Add to cart" - separate initialization
              // Skip if already set up by main script
              if (window.bundleBreakCartSetup.break) return;
              
              const breakButtons = document.querySelectorAll('.break-add-to-cart:not([data-listener-attached])');
              if (breakButtons && breakButtons.length > 0) {
                breakButtons.forEach((btn) => {
                  btn.dataset.listenerAttached = 'true';
                  
                  btn.addEventListener('click', async function(e) {
                      e.preventDefault();
                      var breakEl = e.currentTarget.closest('.break-item');
                      if (!breakEl) {
                        var w = e.currentTarget.closest('.break-item-main');
                        if (w) breakEl = w.querySelector('.break-item');
                      }
                      const breakContainer = breakEl;
                      if (!breakContainer) { console.warn('Break container not found'); return; }
                      const selectedTier = parseInt(breakContainer.getAttribute('data-break-selected-tier'), 10) || 1;
                      function getBreakRowVariantId2(row) {
                        var optionInputs = row.querySelectorAll('input.break-bundle-option:checked');
                        if (optionInputs.length > 0) {
                          var selected = {};
                          optionInputs.forEach(function(inp) { selected[inp.getAttribute('data-option-name')] = inp.value; });
                          var variantsAttr = row.getAttribute('data-break-variants');
                          if (variantsAttr) {
                            try {
                              var variants = JSON.parse(variantsAttr.replace(/&quot;/g, '"'));
                              var found = variants.find(function(v) { return (v.selectedOptions || []).every(function(so) { return selected[so.name] === so.value; }); });
                              if (found) return found.id;
                            } catch (e) {}
                          }
                          return null;
                        }
                        var radio = row.querySelector('input.break-bundle-variant:checked');
                        return radio ? radio.value : null;
                      }
                      const items = [];
                      for (var i = 0; i < selectedTier; i++) {
                        var row = breakContainer.querySelector('.break-bundle-variant-row[data-variant-index="' + i + '"]');
                        if (row) {
                          var variantGid = getBreakRowVariantId2(row);
                          if (variantGid) items.push({ id: variantGid.split('/').pop(), gid: variantGid, quantity: 1 });
                        }
                      }
                      if (items.length === 0 && breakContainer.getAttribute('data-break-product-id')) {
                        try {
                          const variantIds = JSON.parse((breakContainer.getAttribute('data-break-variant-ids') || '[]').replace(/&quot;/g, '"'));
                          const firstVariantGid = Array.isArray(variantIds) && variantIds.length > 0 ? variantIds[0] : null;
                          if (firstVariantGid) {
                            const numericId = firstVariantGid.split('/').pop();
                            for (var j = 0; j < selectedTier; j++) items.push({ id: numericId, gid: firstVariantGid, quantity: 1 });
                          }
                        } catch (err) { console.warn('Break fallback:', err); }
                      }
                      if (items.length === 0) { alert('Please select quantity and variants for this break bundle.'); return; }
                      var breakTiersJson2 = breakContainer.getAttribute('data-break-tiers') || '[]';
                      var breakTiers2 = []; try { breakTiers2 = JSON.parse(breakTiersJson2.replace(/&quot;/g, '"')); } catch (e) {}
                      var d2b = 0, d3b = 0, d4b = 0, type2b = 'percent', type3b = 'percent', type4b = 'percent';
                      breakTiers2.forEach(function(t) {
                        if (t.quantity === 2) { d2b = t.discount ?? 0; type2b = (t.discountType || 'percent').toLowerCase(); }
                        if (t.quantity === 3) { d3b = t.discount ?? 0; type3b = (t.discountType || 'percent').toLowerCase(); }
                        if (t.quantity === 4) { d4b = t.discount ?? 0; type4b = (t.discountType || 'percent').toLowerCase(); }
                      });
                      var breakBundleId2 = 'break_' + Date.now() + '_' + Math.random().toString(36).slice(2, 9);
                      var breakProps2 = { _bundle_id: breakBundleId2, _bundle_type: 'break' };
                      if (d2b) { breakProps2._bundle_discount_2 = String(d2b); breakProps2._bundle_discount_2_type = (type2b === 'fixed' || type2b === 'fixed_amount' || type2b === 'flat') ? 'fixed' : 'percent'; }
                      if (d3b) { breakProps2._bundle_discount_3 = String(d3b); breakProps2._bundle_discount_3_type = (type3b === 'fixed' || type3b === 'fixed_amount' || type3b === 'flat') ? 'fixed' : 'percent'; }
                      if (d4b) { breakProps2._bundle_discount_4 = String(d4b); breakProps2._bundle_discount_4_type = (type4b === 'fixed' || type4b === 'fixed_amount' || type4b === 'flat') ? 'fixed' : 'percent'; }
                      var itemsToSend2 = items.map(function(it) { return { id: it.id, quantity: it.quantity, properties: breakProps2 }; });
                      try {
                        const response = await fetch('/cart/add.js', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' }, body: JSON.stringify({ items: itemsToSend2 }) });
                        const data = await response.json();
                        console.log('Break bundle added:', data);
                        alert('Break bundle added to cart!');
                        (window.top || window).location.href = '/cart';
                      } catch (err) { console.error('Break add-to-cart error:', err); }
                  });
                });
                window.bundleBreakCartSetup.break = true;
              }
            });
            </script>

          </div>
        `;
  }))}
    </div>
    
    <script>
    
      function moveCarousel(btn, direction) {
        const container = btn.closest('.carousel-container');
        const track = container.querySelector('.carousel-track');
        const items = track.querySelectorAll('.carousel-item');
        const itemsPerView = 1;
        
        if (!track.dataset.currentIndex) {
          track.dataset.currentIndex = '0';
        }
        
        let currentIndex = parseInt(track.dataset.currentIndex);
        const maxIndex = Math.max(0, items.length - itemsPerView);
        
        currentIndex = Math.max(0, Math.min(maxIndex, currentIndex + direction));
        track.dataset.currentIndex = currentIndex;
        
        // Use actual DOM offset so responsive gap/margin stays correct
        const target = items[currentIndex];
        const offsetLeft = target ? target.offsetLeft : 0;
        track.style.transform = 'translateX(' + (-offsetLeft) + 'px)';
        
        // Buttons may be missing for single-item carousels
        const prevBtn = container.querySelector('.carousel-btn-prev');
        const nextBtn = container.querySelector('.carousel-btn-next');
        if (prevBtn) prevBtn.classList.toggle('disabled', currentIndex === 0);
        if (nextBtn) nextBtn.classList.toggle('disabled', currentIndex === maxIndex);
      }
      
      window.addEventListener('load', initCarousels);
      window.addEventListener('resize', initCarousels);
      
      function initCarousels() {
        document.querySelectorAll('.carousel-container').forEach(container => {
          const track = container.querySelector('.carousel-track');
          const items = track ? track.querySelectorAll('.carousel-item') : [];
          const prevBtn = container.querySelector('.carousel-btn-prev');
          const nextBtn = container.querySelector('.carousel-btn-next');
          const itemsPerView = 1;
          
          if (track) track.dataset.currentIndex = '0';
          if (track) track.style.transform = 'translateX(0px)';
          
          if (prevBtn) prevBtn.classList.add('disabled');
          if (nextBtn) nextBtn.classList.toggle('disabled', items.length <= itemsPerView);
        });
      }
    </script>
  `;
}

async function generateHTML(request, shop, title, breakCollection, bundleCollection, currency = 'USD', currentProductId = null) {
  // We want to show BundleCollection first and BreakCollection just below it,
  // using the same page and same design.
  let content = "";

  if (bundleCollection && bundleCollection.length > 0) {
    content += await generateBundleCollectionHTML(request, shop, bundleCollection, currency, currentProductId);
  }

  if (breakCollection && breakCollection.length > 0) {
    content += await generateBreakCollectionHTML(request, shop, breakCollection, currency, currentProductId);
  }

  // Return empty/minimal HTML if no collections found (don't show "No Data Available" message)
  if (!content) {
    // Return minimal blank HTML instead of showing "No Data Available"
    return '<html><body></body></html>';
  }

  return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Collection Preview - ${shop}</title>
      <style>
        * {
          margin: 0;
          padding: 0;
          box-sizing: border-box;
        }
        
        body {
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
          background-color: none !important;
          color: #333;
          line-height: 1.6;
        }
        
        .collections-container {
          max-width: 1200px;
          margin: 0 auto;
          padding: 20px;
        }
        
        .page-title {
          font-size: 2rem;
          font-weight: 600;
          color: #24292e;
          margin-bottom: 30px;
          text-align: center;
        }
        
        .collection-item {
          border-radius: 8px;
          padding: 5px;
          margin-bottom: 30px;
          box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
        }
        
        .collection-header {
          margin-bottom: 20px;
        }
        
        .collection-header h2 {
          font-size: 1.5rem;
          font-weight: 600;
          margin-bottom: 10px;
        }
        
        .subtitle {
          font-size: 1rem;
          margin-bottom: 5px;
          opacity: 0.8;
        }
        
        .collection-meta {
          display: flex;
          gap: 15px;
          align-items: center;
          flex-wrap: wrap;
        }
        
        .status-badge {
          padding: 4px 12px;
          border-radius: 4px;
          font-size: 0.875rem;
          font-weight: 500;
          align-items: center;
          justify-content: center;
          display: flex;
        }
        .status-badge-label{
         padding: 4px 12px;
         
          font-size: 0.875rem;
          font-weight: 500;
          align-items: center;
          justify-content: center;
          display: flex;
          align-items: center;
          justify-content: center;
          text-align: center;
          width: fit-content;
          margin: 0 auto;
          position: absolute;
          top: -5px;
          right: -5px;        
        }

        .created-date, .bundle-type {
          font-size: 0.875rem;
          color: #666;
        }
        
        .breaks-section, .bundles-section {
          margin-top: 20px;
          display: flex;
          gap: 20px;
        }
        
        .breaks-section h3, .bundles-section h3 {
          font-size: 1.25rem;
          font-weight: 600;
          color: #0366d6;
          margin-bottom: 15px;
        }
        
        .break-item {
          border-radius: 6px;
          padding: 15px;
          margin: 15px 0;
          box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);
        }
    .bundle-item {
          border-radius: 6px;
          margin: 15px 0;
          box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);
        }
        
        .break-header, .bundle-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 0px;
          flex-wrap: wrap;
          gap: 10px;
        }
        
        .break-header h4, .bundle-header h4 {
          font-size: 1.125rem;
          font-weight: 600;
          margin: 0;
        }
        
        .bundle-meta {
          display: flex;
          gap: 10px;
          align-items: center;
        }
        .free-shipping-banner{
        padding: 0px 12px;
          
          font-size: 0.875rem;
          font-weight: 500;
          margin-top: 15px;
          text-align: center;
        }
       .free-gift-banner {
          padding: 0px 12px;
          
          font-size: 0.875rem;
          font-weight: 500;
          margin-bottom: 15px;
          text-align: center;
        }
        @media (max-width: 768px) {
        .collections-container{
          max-width: 360px;
        }
        // .main {
        //   max-width: 65% !important;
        //   min-width: 50% !important; 
        //   }
        }
        @media (min-width: 1024px) {
        .main , .break-item-main{
          max-width: 33.33% !important;
          min-width: 32.33% !important;
        }
        //  .carousel-btn.disabled{
        //   display:none;
        //   }
          // .carousel-btn-next{
          // display:none !important;
          // }
        // .carousel-track{
        //   justify-content: center !important;
        // }
 
        }
        /* Full-width banners inside padded cards (product + cart contexts) */
        .bundle-item .free-shipping-banner,
        .bundle-item .free-gift-banner {
          margin-left: calc(-1 * var(--card-pad, 0px));
          margin-right: calc(-1 * var(--card-pad, 0px));
          width: calc(100% + (2 * var(--card-pad, 0px)));
          box-sizing: border-box;
        }
        
       
        .products-section h5 {
          font-size: 1rem;
          font-weight: 600;
          color: #0366d6;
          margin-bottom: 15px;
        }
        
        .product-item {
          border-radius: 4px;
          padding: 12px;
          position: relative;
          background-clip:padding-box;
        }
        
        .plus-icon {
          display: flex;
          justify-content: center;
          align-items: center;
        }
        
    // @media (max-width: 768px) {
    //   .plus-icon {
    //     top: -15%;
    //   }
    // }
        .quantity-offer {
          border-radius: 4px;
          padding: 12px;
          margin-bottom: 10px;
        }
        
        .offer-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 10px;
        }
        
        .discount-badge {
          padding: 2px 8px;
          border-radius: 3px;
          font-size: 0.75rem;
          font-weight: 600;
          width:fit-content;
        }
        
        .product-details {
          display: flex;
          gap: 12px;
          align-items: flex-start;
        }
        
        .product-thumbnail {
          width: 60px;
          height: 60px;
          object-fit: cover;
          border-radius: 4px;
          border: 1px solid #e1e5e9;
        }
        
        .product-info {
          flex: 1;
        }
        
        .product-info h6 {
          font-size: 0.875rem;
          font-weight: 500;
          margin-bottom: 5px;
          line-height: 1.4;
        }
        
        .price-section {
          display: flex;
          flex-direction:column-reverse;
        }
        
        .price, .original-price {
          font-size: 0.875rem;
          font-weight: 600;
        }
        
        .discounted-price {
          font-size: 0.875rem;
          font-weight: 600;
        }
        
        .original-price {
          text-decoration: line-through;
          opacity: 0.7;
        }
        
        .no-data {
          text-align: center;
          padding: 60px 20px;
          color: #586069;
        }
        
        .no-data h2 {
          font-size: 1.5rem;
          margin-bottom: 15px;
        }
               @media (max-width: 1024px) and (min-width: 767px) {
  .carousel-container {
    padding: 0 23px !important;
  }
}
        
        @media (max-width: 768px) {
          .collections-container {
            padding: 0px ;
          }
          .bundle-footer {
            gap: 0px !important;
          }
          .page-title {
            font-size: 1.5rem;
          }
          
          .collection-meta {
            flex-direction: column;
            align-items: flex-start;
            gap: 8px;
          }
          
          .break-header, .bundle-header {
            flex-direction: column;
            align-items: flex-start;
          }
          
          .product-details {
            flex-direction: row;
            gap: 8px;
          }
          
          .product-thumbnail {
            width: 80px;
            height: 80px;
          }
        }
              
      </style>
    </head>
    <body>
      ${content}
    <script>
      // Shared Add to Cart Script - Always runs regardless of which collections exist
      (function() {
        // Initialize setup flags if not exists
        if (!window.bundleBreakCartSetup) {
          window.bundleBreakCartSetup = {
            bundle: false,
            break: false,
            subscribe: false
          };
        }
        
        function getNumericId(gid) {
          if (!gid) return null;
          const s = String(gid).trim();
          return s.split("/").pop() || s;
        }
        function getFreeGiftVariantIds(container) {
          const ids = [];
          const hiddenInputs = container.querySelectorAll('.free-gift-selected-variant-id');
          hiddenInputs.forEach(function(h) { if (h.value) ids.push(getNumericId(h.value)); });
          if (ids.length > 0) return ids;
          const select = container.querySelector('select.variant-select.free-gift');
          if (select && select.value) { ids.push(getNumericId(select.value)); return ids; }
          container.querySelectorAll('.variant-select.free-gift:checked').forEach(function(r) { if (r.value) ids.push(getNumericId(r.value)); });
          return ids;
        }

        function getBundleContainerFromButton(button) {
          if (!button || typeof button.closest !== 'function') return null;
          const mainWrap = button.closest('.main');
          const el = (mainWrap && mainWrap.querySelector('.bundle-item')) || button.closest('.bundle-item');
          if (el && typeof el.getAttribute === 'function') return el;
          return null;
        }
        /** Break footer buttons may sit inside .break-item-main; resolve the .break-item that holds data-* attrs */
        function getBreakContainerFromButton(button) {
          if (!button || typeof button.closest !== 'function') return null;
          var direct = button.closest('.break-item');
          if (direct) return direct;
          var wrap = button.closest('.break-item-main');
          if (wrap) {
            var inner = wrap.querySelector('.break-item');
            if (inner) return inner;
          }
          return null;
        }
        document.addEventListener('change', function(e) {
          if (!e.target.matches('.free-gift-option')) return;
          const radio = e.target;
          const productEl = radio.closest('.free-gift-product');
          if (!productEl) return;
          const variantsJson = productEl.getAttribute('data-free-gift-variants');
          if (!variantsJson) return;
          try {
            const variants = JSON.parse(variantsJson.replace(/&quot;/g, '"'));
            const optionRadios = productEl.querySelectorAll('.free-gift-option:checked');
            const selected = {};
            optionRadios.forEach(function(r) { selected[r.getAttribute('data-option-name')] = r.value; });
            const found = variants.find(function(v) { return (v.selectedOptions || []).every(function(so) { return selected[so.name] === so.value; }); });
            const hidden = productEl.querySelector('.free-gift-selected-variant-id');
            if (found && hidden) hidden.value = found.id || found.variantNumericId || '';
          } catch (err) { console.warn('Free gift option sync:', err); }
        });
        
        function generateUniqueBundleId(baseId) {
          const timestamp = Date.now();
          const random = Math.floor(Math.random() * 10000);
          return baseId + '_' + timestamp + '_' + random;
        }
        
        function setupSubscribeAddToCart() {
          const subscribeButtons = document.querySelectorAll('.subscribe-btn:not([data-listener-attached])');
          if (!subscribeButtons || subscribeButtons.length === 0) return;
          subscribeButtons.forEach((btn) => {
            btn.dataset.listenerAttached = 'true';
            btn.addEventListener('click', async function(e) {
              e.preventDefault();
              const button = e.currentTarget;
              const breakContainer = getBreakContainerFromButton(button);
              if (breakContainer && button.getAttribute('data-break-subscribe') === 'true') {
                const sellingPlanIdRaw = button.getAttribute('data-selling-plan-id') || '';
                const sellingPlanNumeric = getNumericId(sellingPlanIdRaw);
                if (!sellingPlanNumeric) {
                  alert('Subscription is not available for this break.');
                  return;
                }
                const selectedTier = parseInt(breakContainer.getAttribute('data-break-selected-tier'), 10) || 1;
                function getBreakRowVariantIdSub(row) {
                  var optionInputs = row.querySelectorAll('input.break-bundle-option:checked');
                  if (optionInputs.length > 0) {
                    var selected = {};
                    optionInputs.forEach(function(inp) { selected[inp.getAttribute('data-option-name')] = inp.value; });
                    var variantsAttr = row.getAttribute('data-break-variants');
                    if (variantsAttr) {
                      try {
                        var variants = JSON.parse(variantsAttr.replace(/&quot;/g, '"'));
                        var found = variants.find(function(v) { return (v.selectedOptions || []).every(function(so) { return selected[so.name] === so.value; }); });
                        if (found) return found.id;
                      } catch (e) {}
                    }
                    return null;
                  }
                  var radio = row.querySelector('input.break-bundle-variant:checked');
                  return radio ? radio.value : null;
                }
                const items = [];
                for (var i = 0; i < selectedTier; i++) {
                  var row = breakContainer.querySelector('.break-bundle-variant-row[data-variant-index="' + i + '"]');
                  if (row) {
                    var variantGid = getBreakRowVariantIdSub(row);
                    if (variantGid) items.push({ id: parseInt(getNumericId(variantGid), 10), quantity: 1, selling_plan: parseInt(sellingPlanNumeric, 10) });
                  }
                }
                if (items.length === 0) {
                  alert('Please select quantity and variants for this break bundle.');
                  return;
                }
                var breakTiersSub = []; try { breakTiersSub = JSON.parse((breakContainer.getAttribute('data-break-tiers') || '[]').replace(/&quot;/g, '"')); } catch (e) {}
                var d2s = 0, d3s = 0, d4s = 0, type2s = 'percent', type3s = 'percent', type4s = 'percent';
                breakTiersSub.forEach(function(t) {
                  if (t.quantity === 2) { d2s = t.discount ?? 0; type2s = (t.discountType || 'percent').toLowerCase(); }
                  if (t.quantity === 3) { d3s = t.discount ?? 0; type3s = (t.discountType || 'percent').toLowerCase(); }
                  if (t.quantity === 4) { d4s = t.discount ?? 0; type4s = (t.discountType || 'percent').toLowerCase(); }
                });
                var breakPropsSub = { _bundle_id: 'break_' + Date.now() + '_' + Math.random().toString(36).slice(2, 9), _bundle_type: 'break' };
                if (d2s) { breakPropsSub._bundle_discount_2 = String(d2s); breakPropsSub._bundle_discount_2_type = (type2s === 'fixed' || type2s === 'fixed_amount' || type2s === 'flat') ? 'fixed' : 'percent'; }
                if (d3s) { breakPropsSub._bundle_discount_3 = String(d3s); breakPropsSub._bundle_discount_3_type = (type3s === 'fixed' || type3s === 'fixed_amount' || type3s === 'flat') ? 'fixed' : 'percent'; }
                if (d4s) { breakPropsSub._bundle_discount_4 = String(d4s); breakPropsSub._bundle_discount_4_type = (type4s === 'fixed' || type4s === 'fixed_amount' || type4s === 'flat') ? 'fixed' : 'percent'; }
                var itemsWithProps = items.map(function(it) { return Object.assign({}, it, { properties: breakPropsSub }); });
                try {
                  const response = await fetch('/cart/add.js', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
                    body: JSON.stringify({ items: itemsWithProps })
                  });
                  const data = await response.json();
                  if (data.description || data.message) console.warn('Subscribe add to cart:', data.message || data.description);
                  if (response.ok && !data.status) {
                    alert('Bundle added to cart as a subscription (recurring delivery at the discounted price). Go to checkout to complete your subscription.');
                    (window.top || window).location.href = '/cart';
                    return;
                  }
                  if (data.status && data.status === 422) {
                    alert(data.description || 'Could not add subscription to cart.');
                    return;
                  }
                  alert('Bundle added to cart as a subscription. Go to checkout to complete.');
                } catch (err) {
                  console.error('Subscribe cart error:', err);
                  alert('Could not add to cart. Please try again.');
                }
                return;
              }
              const bundleContainer = getBundleContainerFromButton(button);
              if (!bundleContainer) { console.warn('Bundle container not found (subscribe)'); return; }
              const baseBundleId = bundleContainer.getAttribute('data-bundle-id') || '';
              const bundleType = bundleContainer.getAttribute('data-bundle-type') || 'static';
              const discount2 = bundleContainer.getAttribute('data-discount-2') || '';
              const discount3 = bundleContainer.getAttribute('data-discount-3') || '';
              const discount4 = bundleContainer.getAttribute('data-discount-4') || '';
              const sellingPlanIdRaw = button.getAttribute('data-selling-plan-id') || '';
              const sellingPlanNumeric = getNumericId(sellingPlanIdRaw);
              if (!sellingPlanNumeric && button.getAttribute('data-bundle-container-variant') === 'true') {
                alert('Subscription is not available for this bundle.');
                return;
              }
              const uniqueBundleId = generateUniqueBundleId(baseBundleId);
              const items = [];
              if (button.getAttribute('data-bundle-container-variant') === 'true') {
                let variantIdSub = null;
                const optionSelectsSub = bundleContainer.querySelectorAll('.variant-select.bundle-container-option');
                if (optionSelectsSub.length > 0) {
                  const selectedSub = {};
                  optionSelectsSub.forEach(function(s) {
                    if (s.type === 'radio' && !s.checked) return;
                    selectedSub[s.getAttribute('data-option-name')] = s.value;
                  });
                  const variantsJsonSub = bundleContainer.getAttribute('data-bundle-variants');
                  if (variantsJsonSub) {
                    try {
                      const variantsSub = JSON.parse(variantsJsonSub.replace(/&quot;/g, '"'));
                      const foundSub = variantsSub.find(function(v) { return (v.selectedOptions || []).every(function(so) { return selectedSub[so.name] === so.value; }); });
                      if (foundSub) variantIdSub = parseInt(foundSub.variantNumericId || getNumericId(foundSub.id), 10);
                    } catch (e) { console.warn('Parse bundle variants:', e); }
                  }
                }
                if (!variantIdSub) {
                  const singleSelectSub = bundleContainer.querySelector('.variant-select.bundle-container-variant');
                  const rawSub = singleSelectSub?.value || button.getAttribute('data-variant-id');
                  variantIdSub = rawSub ? parseInt(getNumericId(rawSub), 10) : null;
                }
                if (!variantIdSub) { alert('Bundle variant not available.'); return; }
                const singleItem = {
                  id: variantIdSub,
                  quantity: 1,
                  selling_plan: parseInt(sellingPlanNumeric, 10)
                };
                if (baseBundleId) {
                  singleItem.properties = {
                    _bundle_id: uniqueBundleId,
                    _bundle_base_id: baseBundleId,
                    _instance_id: uniqueBundleId,
                    _bundle_timestamp: Date.now().toString(),
                    _subscription: 'true'
                  };
                  if (bundleType === 'ai') {
                    singleItem.properties._bundle_type = 'ai';
                    if (discount2 !== '') singleItem.properties._bundle_discount_2 = discount2;
                    if (discount3 !== '') singleItem.properties._bundle_discount_3 = discount3;
                    if (discount4 !== '') singleItem.properties._bundle_discount_4 = discount4;
                  }
                }
                items.push(singleItem);
                getFreeGiftVariantIds(bundleContainer).forEach(function(id) {
                  items.push({ id: id, quantity: 1, properties: { _free_gift: "true", _bundle_price: "0", _bundle_id: uniqueBundleId, _bundle_base_id: baseBundleId, _bundle_role: 'gift', _instance_id: uniqueBundleId, _bundle_timestamp: Date.now().toString() } });
                });
              } else {
                const mainSelects = bundleContainer.querySelectorAll('.variant-select.main-product');
                let missingSubscriptionPlan = false;
                mainSelects.forEach((mainSelect) => {
                  if (mainSelect.type === 'radio' && !mainSelect.checked) return;
                  const variantId = mainSelect.value;
                  if (!variantId) return;
                  const numericVariantId = getNumericId(variantId);
                  if (!numericVariantId) return;
                  const perLineSellingPlanRaw = mainSelect.getAttribute('data-selling-plan-id') || sellingPlanIdRaw || '';
                  const perLineSellingPlanNumeric = getNumericId(perLineSellingPlanRaw);
                  if (!perLineSellingPlanNumeric) {
                    missingSubscriptionPlan = true;
                    return;
                  }
                  const mainItem = {
                    id: parseInt(numericVariantId, 10),
                    quantity: 1,
                    selling_plan: parseInt(perLineSellingPlanNumeric, 10)
                  };
                  if (baseBundleId) {
                    mainItem.properties = {
                      _bundle_id: uniqueBundleId,
                      _bundle_base_id: baseBundleId,
                      _bundle_role: 'main',
                      _instance_id: uniqueBundleId,
                      _bundle_timestamp: Date.now().toString(),
                      _subscription: 'true'
                    };
                    if (bundleType === 'ai') {
                      mainItem.properties._bundle_type = 'ai';
                      if (discount2 !== '') mainItem.properties._bundle_discount_2 = discount2;
                      if (discount3 !== '') mainItem.properties._bundle_discount_3 = discount3;
                      if (discount4 !== '') mainItem.properties._bundle_discount_4 = discount4;
                    }
                  }
                  items.push(mainItem);
                });
                if (missingSubscriptionPlan) {
                  alert('Subscription percentage is not available for all selected products in this bundle.');
                  return;
                }
                if (items.length === 0) {
                  alert('Subscription is not available for one or more products in this bundle.');
                  return;
                }
                getFreeGiftVariantIds(bundleContainer).forEach(function(id) {
                  items.push({ id: id, quantity: 1, properties: { _free_gift: "true", _bundle_price: "0", _bundle_id: uniqueBundleId, _bundle_base_id: baseBundleId, _bundle_role: 'gift', _instance_id: uniqueBundleId, _bundle_timestamp: Date.now().toString() } });
                });
              }
              if (items.length === 0) {
                alert('No variants selected for this bundle.');
                return;
              }
              try {
                const response = await fetch('/cart/add.js', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
                  body: JSON.stringify({ items })
                });
                const data = await response.json();
                if (data.description || data.message) {
                  console.warn('Subscribe add to cart:', data.message || data.description);
                }
                if (response.ok && !data.status) {
                  alert('Bundle added to cart as a subscription (recurring delivery at the discounted price). Go to checkout to complete your subscription.');
                  (window.top || window).location.href = '/cart';
                  return;
                }
                if (data.status && data.status === 422) {
                  alert(data.description || 'Could not add subscription to cart.');
                  return;
                }
                console.log('Subscribe added:', data);
                alert('Bundle added to cart as a subscription. Go to checkout to complete.');
              } catch (err) {
                console.error('Subscribe cart error:', err);
                alert('Could not add to cart. Please try again.');
              }
            });
          });
        }
        
        function setupBundleAddToCart() {
          if (window.bundleBreakCartSetup.bundle) return;
          
          const bundleButtons = document.querySelectorAll('.bundle-add-to-cart:not([data-listener-attached])');
          if (bundleButtons && bundleButtons.length > 0) {
            bundleButtons.forEach((btn) => {
              btn.dataset.listenerAttached = 'true';
              
              btn.addEventListener('click', async function(e) {
                e.preventDefault();
                const button = e.currentTarget;
                const bundleContainer = getBundleContainerFromButton(button);
                if (!bundleContainer) { console.warn('Bundle container not found (setupBundleAddToCart)'); return; }
                const baseBundleId = bundleContainer.getAttribute('data-bundle-id') || '';
                const bundleType = bundleContainer.getAttribute('data-bundle-type') || 'static';
                const discount2 = bundleContainer.getAttribute('data-discount-2') || '';
                const discount3 = bundleContainer.getAttribute('data-discount-3') || '';
                const discount4 = bundleContainer.getAttribute('data-discount-4') || '';
                const uniqueBundleId = generateUniqueBundleId(baseBundleId);
                const items = [];
                if (button.getAttribute('data-bundle-container-variant') === 'true') {
                  let variantIdBtn = null;
                  const optionSelectsBtn = bundleContainer.querySelectorAll('.variant-select.bundle-container-option');
                  if (optionSelectsBtn.length > 0) {
                    const selectedBtn = {};
                    optionSelectsBtn.forEach(function(s) {
                      if (s.type === 'radio' && !s.checked) return;
                      selectedBtn[s.getAttribute('data-option-name')] = s.value;
                    });
                    const variantsJsonBtn = bundleContainer.getAttribute('data-bundle-variants');
                    if (variantsJsonBtn) {
                      try {
                        const variantsBtn = JSON.parse(variantsJsonBtn.replace(/&quot;/g, '"'));
                        const foundBtn = variantsBtn.find(function(v) { return (v.selectedOptions || []).every(function(so) { return selectedBtn[so.name] === so.value; }); });
                        if (foundBtn) variantIdBtn = parseInt(foundBtn.variantNumericId || getNumericId(foundBtn.id), 10);
                      } catch (e) { console.warn('Parse bundle variants:', e); }
                    }
                  }
                  if (!variantIdBtn) {
                    const singleSelectBtn = bundleContainer.querySelector('.variant-select.bundle-container-variant');
                    const rawBtn = singleSelectBtn?.value || button.getAttribute('data-variant-id');
                    variantIdBtn = rawBtn ? parseInt(getNumericId(rawBtn), 10) : null;
                  }
                  if (!variantIdBtn) { alert('Bundle variant not available.'); return; }
                  const singleItem = { id: variantIdBtn, quantity: 1 };
                  const sellingPlanId = button.getAttribute('data-selling-plan-id');
                  if (sellingPlanId) singleItem.selling_plan = parseInt(sellingPlanId, 10);
                  if (baseBundleId) {
                    singleItem.properties = {
                      _bundle_id: uniqueBundleId,
                      _bundle_base_id: baseBundleId,
                      _instance_id: uniqueBundleId,
                      _bundle_timestamp: Date.now().toString()
                    };
                    if (bundleType === 'ai') {
                      singleItem.properties._bundle_type = 'ai';
                      if (discount2 !== '') singleItem.properties._bundle_discount_2 = discount2;
                      if (discount3 !== '') singleItem.properties._bundle_discount_3 = discount3;
                      if (discount4 !== '') singleItem.properties._bundle_discount_4 = discount4;
                    }
                  }
                  items.push(singleItem);
                  getFreeGiftVariantIds(bundleContainer).forEach(function(id) {
                    items.push({ id: id, quantity: 1, properties: { _free_gift: "true", _bundle_price: "0", _bundle_id: uniqueBundleId, _bundle_base_id: baseBundleId, _bundle_role: 'gift', _instance_id: uniqueBundleId, _bundle_timestamp: Date.now().toString() } });
                  });
                } else {
                  const mainSelects = bundleContainer.querySelectorAll('.variant-select.main-product');
                  mainSelects.forEach((mainSelect) => {
                    if (mainSelect.type === 'radio' && !mainSelect.checked) return;
                    const variantId = mainSelect.value;
                    if (!variantId) return;
                    const mainItem = { id: getNumericId(variantId), quantity: 1 };
                    if (baseBundleId) {
                      mainItem.properties = {
                        _bundle_id: uniqueBundleId,
                        _bundle_base_id: baseBundleId,
                        _bundle_role: 'main',
                        _instance_id: uniqueBundleId,
                        _bundle_timestamp: Date.now().toString()
                      };
                      if (bundleType === 'ai') {
                        mainItem.properties._bundle_type = 'ai';
                        if (discount2 !== '') mainItem.properties._bundle_discount_2 = discount2;
                        if (discount3 !== '') mainItem.properties._bundle_discount_3 = discount3;
                        if (discount4 !== '') mainItem.properties._bundle_discount_4 = discount4;
                      }
                    }
                    items.push(mainItem);
                  });
                  getFreeGiftVariantIds(bundleContainer).forEach(function(id) {
                    items.push({ id: id, quantity: 1, properties: { _free_gift: "true", _bundle_price: "0", _bundle_id: uniqueBundleId, _bundle_base_id: baseBundleId, _bundle_role: 'gift', _instance_id: uniqueBundleId, _bundle_timestamp: Date.now().toString() } });
                  });
                }
                if (items.length === 0) {
                  alert('No variants selected for this bundle.');
                  return;
                }
                try {
                  const response = await fetch('/cart/add.js', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
                    body: JSON.stringify({ items })
                  });
                  const data = await response.json();
                  console.log("Bundle added with unique ID:", uniqueBundleId, data);
                  alert("Bundle added to cart!");
                  (window.top || window).location.href = '/cart';
                } catch (err) {
                  console.error("Cart error:", err);
                }
              });
            });
            window.bundleBreakCartSetup.bundle = true;
          }
        }
        
        function setupBreakAddToCart() {
          if (window.bundleBreakCartSetup.break) return;
          
          const breakButtons = document.querySelectorAll('.break-add-to-cart:not([data-listener-attached])');
          if (breakButtons && breakButtons.length > 0) {
            breakButtons.forEach((btn) => {
              btn.dataset.listenerAttached = 'true';
              
              btn.addEventListener('click', async function(e) {
                e.preventDefault();
                const breakContainer = getBreakContainerFromButton(e.currentTarget);
                if (!breakContainer) { console.warn('Break container not found'); return; }
                const selectedTier = parseInt(breakContainer.getAttribute('data-break-selected-tier'), 10) || 1;
                function getBreakRowVariantId3(row) {
                  var optionInputs = row.querySelectorAll('input.break-bundle-option:checked');
                  if (optionInputs.length > 0) {
                    var selected = {};
                    optionInputs.forEach(function(inp) { selected[inp.getAttribute('data-option-name')] = inp.value; });
                    var variantsAttr = row.getAttribute('data-break-variants');
                    if (variantsAttr) {
                      try {
                        var variants = JSON.parse(variantsAttr.replace(/&quot;/g, '"'));
                        var found = variants.find(function(v) { return (v.selectedOptions || []).every(function(so) { return selected[so.name] === so.value; }); });
                        if (found) return found.id;
                      } catch (e) {}
                    }
                    return null;
                  }
                  var radio = row.querySelector('input.break-bundle-variant:checked');
                  return radio ? radio.value : null;
                }
                const items = [];
                for (var i = 0; i < selectedTier; i++) {
                  var row = breakContainer.querySelector('.break-bundle-variant-row[data-variant-index="' + i + '"]');
                  if (row) {
                    var variantGid = getBreakRowVariantId3(row);
                    if (variantGid) items.push({ id: variantGid.split('/').pop(), gid: variantGid, quantity: 1 });
                  }
                }
                if (items.length === 0 && breakContainer.getAttribute('data-break-product-id')) {
                  try {
                    const variantIds = JSON.parse((breakContainer.getAttribute('data-break-variant-ids') || '[]').replace(/&quot;/g, '"'));
                    const firstVariantGid = Array.isArray(variantIds) && variantIds.length > 0 ? variantIds[0] : null;
                    if (firstVariantGid) {
                      const numericId = firstVariantGid.split('/').pop();
                      for (var j = 0; j < selectedTier; j++) items.push({ id: numericId, gid: firstVariantGid, quantity: 1 });
                    }
                  } catch (err) { console.warn('Break fallback:', err); }
                }
                if (items.length === 0) { alert('Please select quantity and variants for this break bundle.'); return; }
                var breakTiersJson3 = breakContainer.getAttribute('data-break-tiers') || '[]';
                var breakTiers3 = []; try { breakTiers3 = JSON.parse(breakTiersJson3.replace(/&quot;/g, '"')); } catch (e) {}
                var d2c = 0, d3c = 0, d4c = 0, type2c = 'percent', type3c = 'percent', type4c = 'percent';
                breakTiers3.forEach(function(t) {
                  if (t.quantity === 2) { d2c = t.discount ?? 0; type2c = (t.discountType || 'percent').toLowerCase(); }
                  if (t.quantity === 3) { d3c = t.discount ?? 0; type3c = (t.discountType || 'percent').toLowerCase(); }
                  if (t.quantity === 4) { d4c = t.discount ?? 0; type4c = (t.discountType || 'percent').toLowerCase(); }
                });
                var breakBundleId3 = 'break_' + Date.now() + '_' + Math.random().toString(36).slice(2, 9);
                var breakProps3 = { _bundle_id: breakBundleId3, _bundle_type: 'break' };
                if (d2c) { breakProps3._bundle_discount_2 = String(d2c); breakProps3._bundle_discount_2_type = (type2c === 'fixed' || type2c === 'fixed_amount' || type2c === 'flat') ? 'fixed' : 'percent'; }
                if (d3c) { breakProps3._bundle_discount_3 = String(d3c); breakProps3._bundle_discount_3_type = (type3c === 'fixed' || type3c === 'fixed_amount' || type3c === 'flat') ? 'fixed' : 'percent'; }
                if (d4c) { breakProps3._bundle_discount_4 = String(d4c); breakProps3._bundle_discount_4_type = (type4c === 'fixed' || type4c === 'fixed_amount' || type4c === 'flat') ? 'fixed' : 'percent'; }
                var itemsToSend3 = items.map(function(it) { return { id: it.id, quantity: it.quantity, properties: breakProps3 }; });
                try {
                  const response = await fetch('/cart/add.js', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' }, body: JSON.stringify({ items: itemsToSend3 }) });
                  const data = await response.json();
                  console.log('Break bundle added:', data);
                  alert('Break bundle added to cart!');
                  (window.top || window).location.href = '/cart';
                } catch (err) { console.error('Break add-to-cart error:', err); }
              });
            });
            window.bundleBreakCartSetup.break = true;
          }
        }
        
        // Setup on DOM ready
        if (document.readyState === 'loading') {
          document.addEventListener('DOMContentLoaded', function() {
            setupBundleAddToCart();
            setupBreakAddToCart();
            setupSubscribeAddToCart();
          });
        } else {
          setupBundleAddToCart();
          setupBreakAddToCart();
          setupSubscribeAddToCart();
        }
        
        // Also setup for dynamically added elements
        const observer = new MutationObserver(function() {
          setupBundleAddToCart();
          setupBreakAddToCart();
          setupSubscribeAddToCart();
        });
        observer.observe(document.body, { childList: true, subtree: true });
      })();
    </script>
    <script>
      // Filter bundle collections based on placement and current product
      (function() {
        function getCurrentProductId() {
          // Try multiple methods to get current product ID
          
          // Method 1: ShopifyAnalytics (most common on product pages)
          if (window.ShopifyAnalytics && window.ShopifyAnalytics.meta && window.ShopifyAnalytics.meta.product) {
            const productId = window.ShopifyAnalytics.meta.product.id;
            if (productId) {
              // Convert to GID format if needed
              return productId.toString().startsWith('gid://') ? productId : 'gid://shopify/Product/' + productId;
            }
          }
          
          // Method 2: Data attributes on product form or container
          const productForm = document.querySelector('form[action*="/cart/add"]');
          if (productForm) {
            const productId = productForm.getAttribute('data-product-id') || 
                            productForm.querySelector('[data-product-id]')?.getAttribute('data-product-id');
            if (productId) {
              return productId.toString().startsWith('gid://') ? productId : 'gid://shopify/Product/' + productId;
            }
          }
          
          // Method 3: Check for product ID in URL or meta tags
          const productIdMeta = document.querySelector('meta[property="product:id"]') || 
                               document.querySelector('meta[name="product-id"]');
          if (productIdMeta && productIdMeta.content) {
            const productId = productIdMeta.content;
            return productId.toString().startsWith('gid://') ? productId : 'gid://shopify/Product/' + productId;
          }
          
          // Method 4: Extract from JSON-LD structured data
          const jsonLd = document.querySelector('script[type="application/ld+json"]');
          if (jsonLd) {
            try {
              const data = JSON.parse(jsonLd.textContent);
              if (data['@type'] === 'Product' && data.productID) {
                const productId = data.productID;
                return productId.toString().startsWith('gid://') ? productId : 'gid://shopify/Product/' + productId;
              }
            } catch(e) {}
          }
          
          return null;
        }
        
        function normalizeProductId(id) {
          if (!id) return null;
          const idStr = String(id);
          // Extract numeric part if it's a GID (for products or collections)
          if (idStr.includes('/Product/')) {
            return idStr.split('/Product/')[1];
          }
          if (idStr.includes('/Collection/')) {
            return idStr.split('/Collection/')[1];
          }
          return idStr;
        }
        
        function isPreviewOrAdminPage() {
          // Check if we're on a preview/admin page (not a product page)
          // Preview pages usually don't have product data
          const hasProductForm = document.querySelector('form[action*="/cart/add"]');
          const hasShopifyProduct = window.ShopifyAnalytics && window.ShopifyAnalytics.meta && window.ShopifyAnalytics.meta.product;
          const urlParams = new URLSearchParams(window.location.search);
          const isPreview = urlParams.get('title') === 'bundleCollection' || 
                          urlParams.get('title') === 'breakCollection' ||
                          window.location.pathname.includes('bundle-ai');
          
          // If no product form and no Shopify product data, likely a preview page
          return isPreview || (!hasProductForm && !hasShopifyProduct);
        }
        
        function isCartPage() {
          // Check if we're on cart or checkout page
          const pathname = window.location.pathname.toLowerCase();
          return pathname.includes('/cart') || pathname.includes('/checkout');
        }
        
        async function getProductCollections(productId) {
          // Try to get product collections from page data
          // Shopify themes often expose this in JSON-LD or data attributes
          try {
            // Method 1: Check JSON-LD structured data
            const jsonLd = document.querySelector('script[type="application/ld+json"]');
            if (jsonLd) {
              const data = JSON.parse(jsonLd.textContent);
              if (data['@type'] === 'Product' && data.category) {
                // Collections might be in category field
                return Array.isArray(data.category) ? data.category : [data.category];
              }
            }
            
            // Method 2: Check for collection links in breadcrumbs or navigation
            const collectionLinks = document.querySelectorAll('a[href*="/collections/"]');
            const collections = Array.from(collectionLinks).map(function(link) {
              const href = link.getAttribute('href');
              const match = href.match(/\/collections\/([^\/]+)/);
              return match ? match[1] : null;
            }).filter(Boolean);
            
            if (collections.length > 0) {
              return collections;
            }
            
            // Method 3: Check meta tags
            const collectionMeta = document.querySelector('meta[property="product:collection"]');
            if (collectionMeta && collectionMeta.content) {
              return [collectionMeta.content];
            }
          } catch(e) {
            console.error('Error getting product collections:', e);
          }
          
          return [];
        }
        
        // Helper function to fetch products from a collection using API
        async function fetchCollectionProductsFromAPI(collectionId) {
          try {
            // Normalize collection ID - handle both GID format and numeric format
            let normalizedCollectionId = normalizeProductId(collectionId);
            
            // If still contains Collection path, extract it
            if (normalizedCollectionId && String(normalizedCollectionId).includes('/Collection/')) {
              normalizedCollectionId = String(normalizedCollectionId).split('/Collection/')[1];
            }
            
            // Get shop from current URL (proxy URL has shop param)
            const urlParams = new URLSearchParams(window.location.search);
            const shop = urlParams.get('shop') || '';
            
            const apiUrl = '/api/collection-products?collectionId=' + encodeURIComponent(normalizedCollectionId) + (shop ? '&shop=' + encodeURIComponent(shop) : '');
            
            console.log('🔍 Client-side: Fetching products from collection', {
              originalCollectionId: collectionId,
              normalizedCollectionId: normalizedCollectionId,
              shop: shop,
              apiUrl: apiUrl
            });
            
            const response = await fetch(apiUrl);
            
            if (!response.ok) {
              console.error('❌ Client-side: Failed to fetch collection products', {
                collectionId: normalizedCollectionId,
                status: response.status,
                statusText: response.statusText
              });
              return [];
            }
            
            const data = await response.json();
            
            if (!data.success) {
              console.error('❌ Client-side: API returned error', {
                collectionId: normalizedCollectionId,
                message: data.message || 'Unknown error'
              });
              return [];
            }
            
            if (data.products && Array.isArray(data.products)) {
              // Normalize product IDs (extract numeric part from GID format)
              const productIds = data.products.map(function(product) {
                const productId = product.id || product.shopifyId || product;
                return normalizeProductId(productId);
              }).filter(function(id) {
                return id !== null && id !== undefined;
              });
              
              console.log('✅ Client-side: Fetched ' + productIds.length + ' products from collection ' + normalizedCollectionId);
              
              return productIds;
            }
            
            console.warn('⚠️ Client-side: No products found in collection', {
              collectionId: normalizedCollectionId,
              responseData: data
            });
            return [];
          } catch (error) {
            console.error('💥 Client-side: Error fetching collection products', {
              collectionId: collectionId,
              error: error.message,
              stack: error.stack
            });
            return [];
          }
        }
        
        function isProductIdMatch(itemId, currentProductId) {
          if (!itemId || !currentProductId) return false;
          
          const normalizedItemId = normalizeProductId(itemId);
          const currentProductIdNormalized = normalizeProductId(currentProductId);
          
          // Primary check: normalized IDs match exactly
          if (normalizedItemId === currentProductIdNormalized) {
            return true;
          }
          
          // Fallback: string comparison
          const itemIdStr = String(itemId);
          const currentIdStr = String(currentProductId);
          
          if (itemIdStr === currentIdStr) {
            return true;
          }
          
          // Additional check: if normalized IDs are numeric, compare as numbers
          if (!isNaN(normalizedItemId) && !isNaN(currentProductIdNormalized)) {
            return parseInt(normalizedItemId) === parseInt(currentProductIdNormalized);
          }
          
          return false;
        }
        
        async function filterBundleCollections() {
          // Don't filter on preview/admin pages - show all collections
          if (isPreviewOrAdminPage()) {
            const collectionItems = document.querySelectorAll('.collection-item[data-placement]');
            collectionItems.forEach(function(item) {
              item.style.display = '';
            });
            return;
          }
          
          const currentProductId = getCurrentProductId();
          const currentProductIdNormalized = normalizeProductId(currentProductId);
          const cartPage = isCartPage();
          
          // Wait a bit for product ID to be available (in case page is still loading)
          if (!currentProductIdNormalized) {
            // Try again after a short delay
            setTimeout(function() {
              filterBundleCollections();
            }, 500);
            return;
          }
          
          // Get product collections if we have a product ID
          let productCollections = [];
          if (currentProductId) {
            productCollections = await getProductCollections(currentProductId);
          }
          
          const collectionItems = document.querySelectorAll('.collection-item[data-placement]');
          
          for (let i = 0; i < collectionItems.length; i++) {
            const item = collectionItems[i];
            const placement = item.getAttribute('data-placement');
            const selectedItemsJson = item.getAttribute('data-selected-items');
            
            if (!placement) {
              // No placement data, show by default
              item.style.display = '';
              continue;
            }
            
            try {
              let selectedItemIds = JSON.parse(selectedItemsJson || '[]');
              
              // Normalize selectedItemIds - extract numeric part from GID format
              selectedItemIds = selectedItemIds.map(function(itemId) {
                if (!itemId) return null;
                const idStr = String(itemId);
                // If it's a GID format, extract numeric part
                if (idStr.includes('/Product/')) {
                  return idStr.split('/Product/')[1];
                }
                if (idStr.includes('/Collection/')) {
                  return idStr.split('/Collection/')[1];
                }
                return idStr;
              }).filter(Boolean);
              
              // Debug logging
              if (placement === 'selectedProducts' && currentProductIdNormalized) {
                console.log('Filtering collection:', {
                  placement: placement,
                  currentProductId: currentProductId,
                  currentProductIdNormalized: currentProductIdNormalized,
                  selectedItemIds: selectedItemIds,
                  matches: selectedItemIds.some(function(itemId) {
                    return isProductIdMatch(itemId, currentProductId);
                  })
                });
              }
              
              // 1. "selectedProducts" - Show only on selected product pages
              if (placement === 'selectedProducts') {
                if (!currentProductIdNormalized) {
                  console.log('❌ Client-side: No product ID found, hiding bundle collection');
                  item.style.display = 'none';
                  continue;
                }
                
                // Normalize all selected item IDs for comparison
                const normalizedSelectedIds = selectedItemIds.map(function(itemId) {
                  return normalizeProductId(itemId);
                });
                
                const isProductSelected = normalizedSelectedIds.includes(currentProductIdNormalized);
                
                console.log('🔍 Client-side filtering:', {
                  collectionId: item.getAttribute('data-collection-id') || 'unknown',
                  placement: placement,
                  currentProductId: currentProductId,
                  currentProductIdNormalized: currentProductIdNormalized,
                  selectedItemIds: selectedItemIds,
                  normalizedSelectedIds: normalizedSelectedIds,
                  isProductSelected: isProductSelected
                });
                
                if (isProductSelected) {
                  console.log('✅ Client-side: Product match found, showing bundle collection');
                } else {
                  console.log('❌ Client-side: Product not in selectedItems, hiding bundle collection');
                }
                
                item.style.display = isProductSelected ? '' : 'none';
                continue;
              }
              
              // 2. "selectedCollections" - Show only if product belongs to selected collections
              if (placement === 'selectedCollections') {
                // Hide by default until we verify the product is in the collection
                item.style.display = 'none';
                
                if (!currentProductIdNormalized) {
                  console.log('❌ Client-side: No product ID found for selectedCollections, hiding bundle collection');
                  continue;
                }
                
                if (!selectedItemIds || selectedItemIds.length === 0) {
                  console.log('❌ Client-side: No selected collections for selectedCollections placement, hiding bundle collection');
                  continue;
                }
                
                // Fetch products from all selected collections and check if current product is in the list
                // This matches the server-side logic in bundleCollection.js
                const collectionIdAttr = item.getAttribute('data-collection-id') || 'unknown';
                console.log('🔍 Client-side: Checking selectedCollections for bundle collection ' + collectionIdAttr, {
                  selectedItemIds: selectedItemIds,
                  currentProductId: currentProductId,
                  currentProductIdNormalized: currentProductIdNormalized
                });
                
                try {
                  // Fetch products from all selected collections
                  const allCollectionProductsPromises = selectedItemIds.map(function(collectionId) {
                    return fetchCollectionProductsFromAPI(collectionId);
                  });
                  
                  const allCollectionProductsArrays = await Promise.all(allCollectionProductsPromises);
                  
                  // Flatten and get unique product IDs
                  const allowedProductIds = [...new Set(allCollectionProductsArrays.flat())];
                  
                  console.log('✅ Client-side: Fetched ' + allowedProductIds.length + ' products from selected collections', {
                    selectedItemIds: selectedItemIds,
                    allowedProductIds: allowedProductIds.slice(0, 10), // Log first 10 for readability
                    totalAllowedProducts: allowedProductIds.length,
                    currentProductIdNormalized: currentProductIdNormalized
                  });
                  
                  // Check if current product is in the fetched products
                  // Try both string and number comparison
                  const isCurrentProductInCollections = allowedProductIds.some(function(productId) {
                    // Normalize both for comparison
                    const normalizedFetchedId = String(productId).trim();
                    const normalizedCurrentId = String(currentProductIdNormalized).trim();
                    
                    // Exact match
                    if (normalizedFetchedId === normalizedCurrentId) {
                      return true;
                    }
                    
                    // Numeric comparison if both are numbers
                    if (!isNaN(normalizedFetchedId) && !isNaN(normalizedCurrentId)) {
                      return parseInt(normalizedFetchedId) === parseInt(normalizedCurrentId);
                    }
                    
                    return false;
                  });
                  
                  console.log('🔍 Client-side: Checking if current product is in selected collections', {
                    currentProductId: currentProductId,
                    currentProductIdNormalized: currentProductIdNormalized,
                    allowedProductIds: allowedProductIds.slice(0, 5),
                    isCurrentProductInCollections: isCurrentProductInCollections
                  });
                  
                  if (isCurrentProductInCollections) {
                    console.log('✅ Client-side: Current product found in selected collections, showing bundle collection');
                    item.style.display = '';
                  } else {
                    console.log('❌ Client-side: Current product NOT in selected collections, hiding bundle collection', {
                      currentProductIdNormalized: currentProductIdNormalized,
                      sampleAllowedIds: allowedProductIds.slice(0, 5)
                    });
                    item.style.display = 'none';
                  }
                } catch (error) {
                  console.error('💥 Client-side: Error checking selectedCollections:', error);
                  console.error('Error details:', {
                    error: error.message,
                    stack: error.stack,
                    selectedItemIds: selectedItemIds,
                    currentProductIdNormalized: currentProductIdNormalized
                  });
                  // On error, hide the collection to be safe
                  item.style.display = 'none';
                }
                continue;
              }
              
              // 3. "allButSelected" - Show on all products EXCEPT selected ones
              if (placement === 'allButSelected') {
                if (!currentProductIdNormalized) {
                  // No product ID, show it (could be collection page, etc.)
                  item.style.display = '';
                  continue;
                }
                const isProductSelected = selectedItemIds.some(function(itemId) {
                  return isProductIdMatch(itemId, currentProductId);
                });
                item.style.display = !isProductSelected ? '' : 'none';
                continue;
              }
              
              // 4. "allProducts" - Show on all product pages (but not cart)
              if (placement === 'allProducts') {
                if (cartPage) {
                  item.style.display = 'none';
                } else {
                  item.style.display = '';
                }
                continue;
              }
              
              // 5. "cart" - Show only on cart page
              if (placement === 'cart') {
                item.style.display = cartPage ? '' : 'none';
                continue;
              }
              
              // Default: show for unknown placements
              item.style.display = '';
            } catch(e) {
              console.error('Error filtering collection item:', e);
              // On error, show it (safer)
              item.style.display = '';
            }
          }
        }
        
        // Function to filter bundles within collections based on current product
        function filterBundlesWithinCollections() {
          const currentProductId = getCurrentProductId();
          const currentProductIdNormalized = normalizeProductId(currentProductId);
          
          if (!currentProductIdNormalized) {
            // No product ID, show all bundles
            return;
          }
          
          // Find all bundle items
          const bundleItems = document.querySelectorAll('.bundle-item[data-bundle-type="static"]');
          
          bundleItems.forEach(function(bundleItem) {
            const bundleProductsJson = bundleItem.getAttribute('data-bundle-products');
            if (!bundleProductsJson) {
              bundleItem.style.display = ''; // No product data, show it
              return;
            }
            
            try {
              const bundleProductIds = JSON.parse(bundleProductsJson);
              
              // Normalize bundle product IDs
              const normalizedBundleProductIds = bundleProductIds.map(function(productId) {
                return normalizeProductId(productId);
              });
              
              // Check if current product is in bundle's products
              const isProductInBundle = normalizedBundleProductIds.includes(currentProductIdNormalized);
              
              if (!isProductInBundle) {
                console.log('❌ Client-side: Hiding bundle - current product not in bundle products', {
                  currentProductId: currentProductId,
                  currentProductIdNormalized: currentProductIdNormalized,
                  bundleProductIds: bundleProductIds,
                  normalizedBundleProductIds: normalizedBundleProductIds
                });
                bundleItem.style.display = 'none';
              } else {
                console.log('✅ Client-side: Showing bundle - current product found in bundle products', {
                  currentProductId: currentProductId,
                  currentProductIdNormalized: currentProductIdNormalized,
                  bundleProductIds: bundleProductIds
                });
                bundleItem.style.display = '';
              }
            } catch (e) {
              console.error('Error parsing bundle products:', e);
              bundleItem.style.display = ''; // Show on error
            }
          });
        }
        
        // Run filter on page load
        if (document.readyState === 'loading') {
          document.addEventListener('DOMContentLoaded', async function() {
            await filterBundleCollections();
            filterBundlesWithinCollections();
          });
        } else {
          (async function() {
            await filterBundleCollections();
            filterBundlesWithinCollections();
          })();
        }
        
        // Also filter when DOM changes (for dynamic content)
        const filterObserver = new MutationObserver(async function() {
          await filterBundleCollections();
          filterBundlesWithinCollections();
        });
        filterObserver.observe(document.body, { childList: true, subtree: true });
      })();
    </script>
    <script>
      // Enhanced Currency detection and price update script
      (function() {
        function getCurrency() {
          // 1. Check localStorage (Shopify often stores currency here)
          try {
            const storedCurrency = localStorage.getItem('shopify_currency') || 
                                  localStorage.getItem('currency') ||
                                  localStorage.getItem('localization[currency]');
            if (storedCurrency) return storedCurrency.toUpperCase();
          } catch(e) {}

          // 2. Check cookies
          try {
            const cookies = document.cookie.split(';');
            for (let cookie of cookies) {
              const [key, value] = cookie.trim().split('=');
              if (key && (key.includes('currency') || key.includes('Currency'))) {
                return value.toUpperCase();
              }
            }
          } catch(e) {}

          // 3. Check meta tags
          try {
            const currencyMeta = document.querySelector('meta[name="currency"]') || 
                                document.querySelector('meta[property="currency"]');
            if (currencyMeta && currencyMeta.content) {
              return currencyMeta.content.toUpperCase();
            }
          } catch(e) {}

          // 4. Check Shopify global objects
          if (window.Shopify) {
            if (window.Shopify.currency && window.Shopify.currency.active) {
              return window.Shopify.currency.active.toUpperCase();
            }
            if (window.Shopify.locale && window.Shopify.locale.currency) {
              return window.Shopify.locale.currency.toUpperCase();
            }
            if (window.Shopify.money_format) {
              const match = window.Shopify.money_format.match(/\{\{amount\}\}\s*([A-Z]{3})/);
              if (match) return match[1];
            }
          }

          // 5. Check URL parameter
          const urlParams = new URLSearchParams(window.location.search);
          const currencyParam = urlParams.get('currency');
          if (currencyParam) return currencyParam.toUpperCase();

          // 6. Check if there's a currency selector on the page
          try {
            const currencySelect = document.querySelector('[name="currency"], select[data-currency], .currency-selector select, select.currency-picker');
            if (currencySelect && currencySelect.value) {
              return currencySelect.value.toUpperCase();
            }
          } catch(e) {}

          // 7. Check currency from header/locale display (e.g., "Algeria | DZD")
          try {
            // Check for currency in text content (e.g., "Algeria | DZD")
            const allText = document.body.innerText || document.body.textContent || '';
            const currencyMatch = allText.match(/\|\s*([A-Z]{3})\b/);
            if (currencyMatch && currencyMatch[1]) {
              const code = currencyMatch[1];
              // Validate it's a valid currency code (3 letters)
              if (code.length === 3 && /^[A-Z]{3}$/.test(code)) {
                return code;
              }
            }
            
            // Check data attributes
            const localeDisplay = document.querySelector('.localization-form, .currency-selector, [data-currency-code], [data-currency]');
            if (localeDisplay) {
              const currencyCode = localeDisplay.getAttribute('data-currency-code') || 
                                  localeDisplay.getAttribute('data-currency') ||
                                  localeDisplay.textContent.match(/\|\s*([A-Z]{3})/);
              if (currencyCode) {
                const code = Array.isArray(currencyCode) ? currencyCode[1] : currencyCode;
                if (code && code.length === 3 && /^[A-Z]{3}$/.test(code)) return code.toUpperCase();
              }
            }
          } catch(e) {}

          // 8. Check from Shopify theme's currency object
          try {
            if (window.Shopify && window.Shopify.currency) {
              if (window.Shopify.currency.rate) {
                // If rate exists, check active currency
                const active = window.Shopify.currency.active || window.Shopify.currency.currentCurrency;
                if (active) return active.toUpperCase();
              }
            }
          } catch(e) {}

          // Default fallback
          return '${currency}';
        }

        function getLocaleForCurrency(currency) {
          const localeMap = {
            'USD': 'en-US',
            'EUR': 'de-DE',
            'GBP': 'en-GB',
            'JPY': 'ja-JP',
            'CAD': 'en-CA',
            'AUD': 'en-AU',
            'INR': 'en-IN',
            'CNY': 'zh-CN',
            'MXN': 'es-MX',
            'BRL': 'pt-BR',
            'CHF': 'de-CH',
            'SEK': 'sv-SE',
            'NOK': 'nb-NO',
            'DKK': 'da-DK',
            'PLN': 'pl-PL',
            'RUB': 'ru-RU',
            'ZAR': 'en-ZA',
            'AED': 'ar-AE',
            'SGD': 'en-SG',
            'HKD': 'zh-HK',
            'NZD': 'en-NZ'
          };
          return localeMap[currency] || 'en-US';
        }

        function formatPrice(price, currency, locale) {
          try {
            return new Intl.NumberFormat(locale || getLocaleForCurrency(currency), {
              style: 'currency',
              currency: currency || 'USD',
            }).format(price || 0);
          } catch (e) {
            return (currency || 'USD') + ' ' + (price || 0).toFixed(2);
          }
        }

        function updatePrices() {
          const currentCurrency = getCurrency();
          const locale = getLocaleForCurrency(currentCurrency);
          
          console.log('Updating prices with currency:', currentCurrency);
          
          // Update all price elements - including nested ones
          document.querySelectorAll('[data-price]').forEach(function(el) {
            const price = parseFloat(el.getAttribute('data-price'));
            if (!isNaN(price) && price >= 0) {
              const formatted = formatPrice(price, currentCurrency, locale);
              // Update text content, preserving any child elements if needed
              if (el.children.length === 0) {
                el.textContent = formatted;
              } else {
                // If element has children, update only the text node
                const textNodes = Array.from(el.childNodes).filter(node => node.nodeType === 3);
                if (textNodes.length > 0) {
                  textNodes[0].textContent = formatted;
                } else {
                  el.textContent = formatted;
                }
              }
            }
          });
          
          // Also update any prices in bundle items and break items specifically
          document.querySelectorAll('.bundle-item [data-price], .break-item [data-price], .carousel-item [data-price]').forEach(function(el) {
            const price = parseFloat(el.getAttribute('data-price'));
            if (!isNaN(price) && price >= 0) {
              const formatted = formatPrice(price, currentCurrency, locale);
              if (el.children.length === 0) {
                el.textContent = formatted;
              } else {
                const textNodes = Array.from(el.childNodes).filter(node => node.nodeType === 3);
                if (textNodes.length > 0) {
                  textNodes[0].textContent = formatted;
                } else {
                  el.textContent = formatted;
                }
              }
            }
          });
        }

        // Override localStorage.setItem to detect currency changes
        const originalSetItem = Storage.prototype.setItem;
        Storage.prototype.setItem = function(key, value) {
          originalSetItem.apply(this, arguments);
          if (key && (key.includes('currency') || key.includes('Currency'))) {
            setTimeout(updatePrices, 100);
          }
        };

        // Listen for currency selector changes
        function setupCurrencyListeners() {
          // Listen for select changes
          document.querySelectorAll('select[name="currency"], select[data-currency], .currency-selector select, select.currency-picker, .localization-form select').forEach(function(select) {
            if (!select.dataset.listenerAttached) {
              select.dataset.listenerAttached = 'true';
              select.addEventListener('change', function() {
                console.log('Currency selector changed to:', select.value);
                setTimeout(updatePrices, 200);
              });
            }
          });

          // Listen for click events on currency buttons/links
          document.querySelectorAll('[data-currency], .currency-selector a, .currency-selector button, .localization-form a').forEach(function(el) {
            if (!el.dataset.listenerAttached) {
              el.dataset.listenerAttached = 'true';
              el.addEventListener('click', function() {
                console.log('Currency link/button clicked');
                setTimeout(updatePrices, 300);
              });
            }
          });

          // Listen for form submissions (currency might change via form)
          document.querySelectorAll('.localization-form, form[action*="currency"]').forEach(function(form) {
            if (!form.dataset.listenerAttached) {
              form.dataset.listenerAttached = 'true';
              form.addEventListener('submit', function() {
                setTimeout(updatePrices, 500);
              });
            }
          });
        }

        // Update prices on load
        if (document.readyState === 'loading') {
          document.addEventListener('DOMContentLoaded', function() {
            updatePrices();
            setupCurrencyListeners();
          });
        } else {
          updatePrices();
          setupCurrencyListeners();
        }

        // Listen for storage events
        window.addEventListener('storage', function(e) {
          if (e.key && (e.key.includes('currency') || e.key.includes('Currency'))) {
            updatePrices();
          }
        });

        // MutationObserver to detect DOM changes (currency selector might be added dynamically)
        const observer = new MutationObserver(function(mutations) {
          let shouldUpdate = false;
          mutations.forEach(function(mutation) {
            if (mutation.type === 'childList') {
              mutation.addedNodes.forEach(function(node) {
                if (node.nodeType === 1) {
                  if (node.matches && (node.matches('[data-currency]') || 
                      node.matches('.currency-selector') || 
                      node.matches('.localization-form') ||
                      node.querySelector('[data-currency], .currency-selector, .localization-form'))) {
                    shouldUpdate = true;
                    setupCurrencyListeners();
                  }
                }
              });
            }
            // Also check for attribute changes (currency might be stored as data attribute)
            if (mutation.type === 'attributes' && mutation.attributeName && 
                (mutation.attributeName.includes('currency') || mutation.attributeName === 'data-currency-code')) {
              shouldUpdate = true;
            }
          });
          if (shouldUpdate) {
            setTimeout(function() {
              setupCurrencyListeners();
              updatePrices();
            }, 200);
          }
        });

        observer.observe(document.body, {
          childList: true,
          subtree: true,
          attributes: true,
          attributeFilter: ['data-currency', 'data-currency-code', 'class']
        });

        // Poll for currency changes (fallback - check every 200ms for faster updates)
        let lastCurrency = getCurrency();
        console.log('Initial currency detected:', lastCurrency);
        
        // Force initial update
        updatePrices();
        
        setInterval(function() {
          const currentCurrency = getCurrency();
          if (currentCurrency !== lastCurrency) {
            console.log('Currency changed from', lastCurrency, 'to', currentCurrency);
            lastCurrency = currentCurrency;
            updatePrices();
            // Also re-setup listeners in case currency selector was added
            setupCurrencyListeners();
          }
        }, 200);
        
        // Also listen for page visibility changes (user might have changed currency in another tab)
        document.addEventListener('visibilitychange', function() {
          if (!document.hidden) {
            const newCurrency = getCurrency();
            if (newCurrency !== lastCurrency) {
              console.log('Currency changed while tab was hidden:', newCurrency);
              lastCurrency = newCurrency;
              updatePrices();
            }
          }
        });
      })();
    </script>
    </body>
    </html>
  `;
}

export async function loader({ request }) {
  const url = new URL(request.url);
  const shop = url.searchParams.get("shop");
  const title = url.searchParams.get("title");
  const context = url.searchParams.get("context");
  // Get current product ID from URL params (if available)
  const currentProductId = url.searchParams.get("product_id") || url.searchParams.get("productId") || null;

  if (!validateProxySignature(url)) {
    return json(
      { error: "Invalid signature" },
      { status: 403 }
    );
  }

  let breakCollection = null;
  let bundleCollection = null;

  try {
    // Always fetch both collections so we can render BundleCollection on top
    // and BreakCollection just below it on the same page.

    // 🔹 Fetch Break Collections
    breakCollection = await prisma.breakCollection.findMany({
      where: { shop },
      select: {
        id: true,
        title: true,
        name: true,
        headerText: true,
        placement: true,
        selectedItems: true,
        createdAt: true,
        breaks: {
          select: {
            id: true,
            title: true,
            status: true,
            startDate: true,
            endDate: true,
            labelOption: true,
            customLabel: true,
            freeShipping: true,
            subscribeEnabled: true,
            percentSavings: true,
            colorSettings: true,
            shopifyBreakProductId: true,
            shopifyBundleProductVariantIds: true,
            selectedVariantOptions: true,
            products: {
              select: {
                id: true,
                shopifyId: true,
                name: true,
                quantities: {
                  select: {
                    quantity: true,
                    discount: true,
                    discountType: true,
                  }
                }
              }
            }
          }
        }
      }
    });

    // Helper function to normalize product/collection IDs (extract numeric part from GID)
    const normalizeIdForStorage = (id) => {
      if (!id) return null;
      const idStr = String(id);
      if (idStr.includes('/Product/')) return idStr.split('/Product/')[1];
      if (idStr.includes('/Collection/')) return idStr.split('/Collection/')[1];
      return idStr;
    };

    // Fetch product IDs from selected collections (for server-side selectedCollections filter)
    // Note: This API requires admin auth, so when called from proxy (storefront) it may fail
    // In that case, we return null and let client-side handle the filtering
    const fetchCollectionProductIds = async (collectionIds) => {
      if (!collectionIds || collectionIds.length === 0) return null;
      const baseUrl = new URL(request.url).origin;
      const allIds = [];
      let hasError = false;
      for (const cid of collectionIds) {
        try {
          // Pass shop param so API can use DB session if admin auth fails
          const apiUrl = `${baseUrl}/api/collection-products?collectionId=${encodeURIComponent(cid)}&shop=${encodeURIComponent(shop)}`;
          const headers = new Headers();
          // Forward cookies/auth if available (for admin auth)
          const cookie = request.headers.get('cookie');
          if (cookie) headers.set('cookie', cookie);
          const auth = request.headers.get('authorization');
          if (auth) headers.set('authorization', auth);
          
          const res = await fetch(apiUrl, {
            method: 'GET',
            headers: headers
          });
          
          if (!res.ok) {
            console.warn(`⚠️ fetchCollectionProductIds: API ${res.status} for collection ${cid} (likely auth issue) - will use client-side`);
            hasError = true;
            continue; // Try other collections, but mark that we had errors
          }
          
          const data = await res.json();
          if (data.success && data.products && Array.isArray(data.products)) {
            data.products.forEach(p => {
              const n = normalizeIdForStorage(p.id);
              if (n) allIds.push(String(n).trim());
            });
          }
        } catch (e) {
          console.warn(`⚠️ fetchCollectionProductIds error for ${cid}:`, e.message);
          hasError = true;
        }
      }
      // If we had errors or got no products, return null to let client-side handle
      if (hasError || allIds.length === 0) {
        return null;
      }
      return [...new Set(allIds)];
    };

    // Helper function to check if break/bundle should be shown based on status and dates
    const shouldShowItem = (item) => {
      try {
        const status = (item.status || '').toLowerCase();
        const now = new Date();
        
        // Don't show Draft, Inactive, or Archived items
        if (status === 'draft' || status === 'inactive' || status === 'archived') {
          return false;
        }
        
        // For Scheduled items, only show if startDate has arrived
        if (status === 'scheduled') {
          if (item.startDate) {
            const startDate = new Date(item.startDate);
            // Show only if current date >= startDate
            return now >= startDate;
          }
          // If scheduled but no startDate, don't show
          return false;
        }
        
        // For Active items, also check startDate - only show if startDate has arrived
        if (status === 'active') {
          if (item.startDate) {
            const startDate = new Date(item.startDate);
            // Show only if current date >= startDate
            return now >= startDate;
          }
          // If active but no startDate, show it (backward compatibility)
          return true;
        }
        
        // Default: don't show unknown statuses
        return false;
      } catch (err) {
        console.error("Error checking item visibility:", err);
        return false;
      }
    };

    breakCollection = breakCollection.map((bc) => {
      // Filter breaks based on status and dates
      const filteredBreaks = (bc.breaks || []).filter(breakItem => shouldShowItem(breakItem));

      // Normalize selected items (can be strings or objects with id)
      let selectedItemIds = [];
      if (bc.selectedItems && Array.isArray(bc.selectedItems)) {
        selectedItemIds = bc.selectedItems.map((item) => {
          if (typeof item === 'string') return normalizeIdForStorage(item);
          if (item && typeof item === 'object' && item.id) return normalizeIdForStorage(item.id);
          return normalizeIdForStorage(item);
        }).filter(Boolean);
      }
      
      return {
        id: bc.id,
        title: bc.title,
        name: bc.name,
        headerText: bc.headerText,
        placement: bc.placement,
        selectedItemIds,
        createdAt: bc.createdAt,
        breaks: filteredBreaks, // Only include visible breaks
      };
    });

    // 🔹 Fetch Bundle Collections
    bundleCollection = await prisma.bundleCollection.findMany({
      where: { shop },
      select: {
        id: true,
        title: true,
        name: true,
        headerText: true,
        placement: true,
        selectedItems: true,
        bundles: {
          select: {
            id: true,
            title: true,
            subtitle: true,
            status: true,
            startDate: true,
            endDate: true,
            bundleType: true,
            labelOption: true,
            customLabel: true,
            freeShipping: true,
            freeGiftEnabled: true,
            freeGiftId: true,
            subscribeEnabled: true,
            percentSavings: true,
            products: true,
            bundleAiProduct: true,
            discount2: true,
            discount3: true,
            discount4: true,
            shopifyBundleProductId: true,
            shopifyBundleProductVariantIds: true,
            colorSettings: true
          }
        }
      }
    });

    bundleCollection = bundleCollection.map((bc) => {
      // Handle selectedItems - can be array of strings (IDs) or array of objects with id property
      let selectedItemIds = [];
      if (bc.selectedItems) {
        if (Array.isArray(bc.selectedItems)) {
          selectedItemIds = bc.selectedItems.map((item) => {
            let extractedId = null;
            // If item is a string, use it directly
            if (typeof item === 'string') {
              extractedId = item;
            }
            // If item is an object with id property, use the id
            else if (item && typeof item === 'object' && item.id) {
              extractedId = item.id;
            }
            // If item is an object with just the ID as value, try to extract it
            else {
              extractedId = item;
            }
            
            // Normalize the ID to extract numeric part from GID format
            return normalizeIdForStorage(extractedId);
          }).filter(Boolean);
        }
      }
      
      console.log(`BundleCollection ${bc.id} (${bc.title}):`, {
        placement: bc.placement,
        selectedItemsRaw: bc.selectedItems,
        selectedItemIdsNormalized: selectedItemIds
      });
      
      // Helper function to check if bundle should be shown based on status and dates
      const shouldShowBundle = (bundle) => {
        try {
          const status = (bundle.status || '').toLowerCase();
          const now = new Date();
          
          // Don't show Draft, Inactive, or Archived bundles
          if (status === 'draft' || status === 'inactive' || status === 'archived') {
            return false;
          }
          
          // For Scheduled bundles, only show if startDate has arrived
          if (status === 'scheduled') {
            if (bundle.startDate) {
              const startDate = new Date(bundle.startDate);
              // Show only if current date >= startDate
              return now >= startDate;
            }
            // If scheduled but no startDate, don't show
            return false;
          }
          
          // For Active bundles, also check startDate - only show if startDate has arrived
          if (status === 'active') {
            if (bundle.startDate) {
              const startDate = new Date(bundle.startDate);
              // Show only if current date >= startDate
              return now >= startDate;
            }
            // If active but no startDate, show it (backward compatibility)
            return true;
          }
          
          // Default: don't show unknown statuses
          return false;
        } catch (err) {
          console.error("Error checking bundle visibility:", err);
          return false;
        }
      };

      // Also normalize bundle products for consistent comparison and filter by status
      // For AI bundles: use bundleAiProduct (JSON) when products array is empty
      const normalizedBundles = bc.bundles
        ?.filter(bundle => shouldShowBundle(bundle)) // Filter bundles by status first
        ?.map(bundle => {
          let productsToUse = bundle.products;
          if ((!productsToUse || !Array.isArray(productsToUse) || productsToUse.length === 0) && bundle.bundleType === 'ai' && bundle.bundleAiProduct) {
            let aiProducts = [];
            try {
              if (Array.isArray(bundle.bundleAiProduct)) {
                aiProducts = bundle.bundleAiProduct;
              } else if (typeof bundle.bundleAiProduct === 'string') {
                aiProducts = JSON.parse(bundle.bundleAiProduct || '[]');
              } else if (bundle.bundleAiProduct && typeof bundle.bundleAiProduct === 'object') {
                aiProducts = Array.isArray(bundle.bundleAiProduct) ? bundle.bundleAiProduct : [bundle.bundleAiProduct];
              }
            } catch (e) {
              console.warn('Failed to parse bundleAiProduct for bundle', bundle.id, e);
            }
            const discount2 = bundle.discount2 ?? 0;
            const discount3 = bundle.discount3 ?? 0;
            const discount4 = bundle.discount4 ?? 0;
            productsToUse = aiProducts.map((p, index) => {
              const shopifyId = p.id || p.shopifyId || p.productId;
              const discount = index === 0 ? discount2 : index === 1 ? discount3 : index === 2 ? discount4 : discount4;
              return {
                shopifyId: shopifyId,
                name: p.title || p.name || 'Product',
                discount: discount,
                discountType: 'percent',
                normalizedShopifyId: normalizeIdForStorage(shopifyId)
              };
            });
          }
          if (productsToUse && Array.isArray(productsToUse)) {
            const normalizedProducts = productsToUse.map(product => ({
              ...product,
              normalizedShopifyId: product.normalizedShopifyId || normalizeIdForStorage(product.shopifyId)
            }));
            return {
              ...bundle,
              products: normalizedProducts,
              status: bundle.status || 'Active'
            };
          }
          return {
            ...bundle,
            status: bundle.status || 'Active'
          };
        });
      
      console.log(`📦 BundleCollection ${bc.id}: Bundles with status:`, 
        (normalizedBundles || bc.bundles)?.map(b => ({ 
          id: b.id, 
          title: b.title, 
          status: b.status 
        }))
      );
      
      return {
        id: bc.id,
        title: bc.title,
        name: bc.name,
        headerText: bc.headerText,
        placement: bc.placement,
        selectedItemIds: selectedItemIds,
        bundles: normalizedBundles || bc.bundles,
      };
    });

    // Helper function to normalize product/collection IDs (extract numeric part from GID)
    const normalizeId = (id) => {
      if (!id) return null;
      const idStr = String(id);
      // If it's a GID format (gid://shopify/Product/123456), extract the numeric part
      if (idStr.includes('/Product/')) {
        return idStr.split('/Product/')[1];
      }
      if (idStr.includes('/Collection/')) {
        return idStr.split('/Collection/')[1];
      }
      // If it's already numeric, return as is
      return idStr;
    };

    // Normalize currentProductId once for all comparisons
    const normalizedCurrentProductId = currentProductId ? normalizeId(currentProductId) : null;
    
    console.log('🔍 Product ID Filtering:', {
      originalCurrentProductId: currentProductId,
      normalizedCurrentProductId: normalizedCurrentProductId,
      totalBundleCollections: bundleCollection.length,
      bundleCollections: bundleCollection.map(bc => ({
        id: bc.id,
        title: bc.title,
        selectedItemIds: bc.selectedItemIds,
        bundlesCount: bc.bundles?.length || 0,
        bundleProducts: bc.bundles?.map(b => ({
          bundleId: b.title,
          products: b.products?.map(p => ({
            shopifyId: p.shopifyId,
            normalizedShopifyId: p.normalizedShopifyId || normalizeId(p.shopifyId)
          })) || []
        })) || []
      }))
    });

    // Helper function to check if product ID matches (strict matching)
    const isProductIdMatch = (itemId, currentProductIdToMatch) => {
      if (!itemId || !currentProductIdToMatch) return false;
      
      const normalizedItemId = normalizeId(itemId);
      const normalizedCurrentId = normalizeId(currentProductIdToMatch);
      
      // Primary check: normalized IDs match exactly
      if (normalizedItemId === normalizedCurrentId) {
        return true;
      }
      
      // Fallback: string comparison (for edge cases)
      const itemIdStr = String(itemId);
      const currentIdStr = String(currentProductIdToMatch);
      
      // Check if one contains the other (for partial matches)
      if (itemIdStr === currentIdStr) {
        return true;
      }
      
      // Additional check: if normalized IDs are numeric, compare as numbers
      if (!isNaN(normalizedItemId) && !isNaN(normalizedCurrentId)) {
        return parseInt(normalizedItemId) === parseInt(normalizedCurrentId);
      }
      
      return false;
    };

    // 🔹 Filter Bundle Collections based on placement and current product
    // Note: Don't filter on preview/admin pages - show all collections there
    // Preview pages are identified by: no product ID AND (specific title OR no title)
    const isPreviewPage = !currentProductId && (
      title === 'bundleCollection' || 
      title === 'breakCollection' || 
      title === null || 
      title === undefined ||
      title === ''
    );
    
    // Get current page type from URL
    const urlPath = new URL(request.url).pathname;
    const isCartPage = urlPath.includes('/cart') || urlPath.includes('/checkout');
    
    if (!isPreviewPage) {
      // Async filter: selectedCollections needs server-side collection membership check
      const filteredBundleCollection = [];
      for (const bc of bundleCollection) {
        // 1. "selectedProducts" - Show only on selected product pages
        if (bc.placement === "selectedProducts") {
          if (currentProductId && normalizedCurrentProductId) {
            const isProductSelected = bc.selectedItemIds.some((itemId) => {
              const normalizedItemId = normalizeId(itemId);
              return normalizedItemId === normalizedCurrentProductId;
            });
            if (!isProductSelected) continue;
          } else {
            filteredBundleCollection.push(bc);
            continue;
          }
        }
        
        // 2. "selectedCollections" - Show ONLY if current product is in selected collections (never on other products)
        if (bc.placement === "selectedCollections") {
          if (!currentProductId || !normalizedCurrentProductId) {
            console.log(`❌ BundleCollection ${bc.id}: selectedCollections requires product ID, excluding`);
            continue;
          }
          if (!bc.selectedItemIds || bc.selectedItemIds.length === 0) {
            console.log(`❌ BundleCollection ${bc.id}: No selected collections, excluding`);
            continue;
          }
          try {
            const allowedIds = await fetchCollectionProductIds(bc.selectedItemIds);
            // If API call failed (returned null), let client-side handle filtering (include it)
            if (allowedIds === null) {
              console.log(`⚠️ BundleCollection ${bc.id}: Server-side API failed, passing to client-side filter`);
              filteredBundleCollection.push(bc);
              continue;
            }
            console.log(`🔍 BundleCollection ${bc.id}: Fetched ${allowedIds.length} products from collections`, {
              selectedItemIds: bc.selectedItemIds,
              allowedIds: allowedIds.slice(0, 5),
              currentProductId: normalizedCurrentProductId
            });
            const norm = String(normalizedCurrentProductId).trim();
            const isIn = allowedIds.some((id) => {
              const a = String(id).trim();
              if (a === norm) return true;
              const na = parseInt(a, 10);
              const nb = parseInt(norm, 10);
              return !isNaN(na) && !isNaN(nb) && na === nb;
            });
            if (!isIn) {
              console.log(`❌ BundleCollection ${bc.id}: Product NOT in selected collections (server-side), excluding`, {
                normalizedCurrentProductId: norm,
                sampleAllowedIds: allowedIds.slice(0, 5)
              });
              continue;
            }
            console.log(`✅ BundleCollection ${bc.id}: Product found in selected collections (server-side), including`);
          } catch (e) {
            console.error(`⚠️ BundleCollection ${bc.id}: Error checking collections, passing to client-side:`, e.message);
            filteredBundleCollection.push(bc); // On error, let client-side handle
            continue;
          }
        }
        
        // 3. "allButSelected" - Show on all products EXCEPT selected ones
        if (bc.placement === "allButSelected") {
          if (currentProductId) {
            const isProductSelected = bc.selectedItemIds.some((itemId) => isProductIdMatch(itemId, currentProductId));
            if (isProductSelected) continue;
          }
        }
        
        // 4. "allProducts" - Show on all product pages
        if (bc.placement === "allProducts") {
          if (isCartPage) continue;
        }
        
        // 5. "cart" - Show only on cart page
        if (bc.placement === "cart") {
          if (!isCartPage) continue;
        }
        
        filteredBundleCollection.push(bc);
      }
      bundleCollection = filteredBundleCollection;

      // 🔹 Filter Break Collections based on placement and current product (same logic as Bundle Collections)
      // Async filter: selectedCollections needs server-side collection membership check
      const filteredBreakCollection = [];
      for (const bc of breakCollection) {
        // 1. "selectedProducts" - Show only on selected product pages
        if (bc.placement === "selectedProducts") {
          if (currentProductId && normalizedCurrentProductId) {
            const isProductSelected = (bc.selectedItemIds || []).some((itemId) => {
              const normalizedItemId = normalizeId(itemId);
              return normalizedItemId === normalizedCurrentProductId;
            });
            if (!isProductSelected) continue;
          } else {
            filteredBreakCollection.push(bc);
            continue;
          }
        }
        
        // 2. "selectedCollections" - Show ONLY if current product is in selected collections (never on other products)
        if (bc.placement === "selectedCollections") {
          if (!currentProductId || !normalizedCurrentProductId) {
            console.log(`❌ BreakCollection ${bc.id}: selectedCollections requires product ID, excluding`);
            continue;
          }
          if (!bc.selectedItemIds || bc.selectedItemIds.length === 0) {
            console.log(`❌ BreakCollection ${bc.id}: No selected collections, excluding`);
            continue;
          }
          try {
            const allowedIds = await fetchCollectionProductIds(bc.selectedItemIds);
            // If API call failed (returned null), let client-side handle filtering (include it)
            if (allowedIds === null) {
              console.log(`⚠️ BreakCollection ${bc.id}: Server-side API failed, passing to client-side filter`);
              filteredBreakCollection.push(bc);
              continue;
            }
            console.log(`🔍 BreakCollection ${bc.id}: Fetched ${allowedIds.length} products from collections`, {
              selectedItemIds: bc.selectedItemIds,
              allowedIds: allowedIds.slice(0, 5),
              currentProductId: normalizedCurrentProductId
            });
            const norm = String(normalizedCurrentProductId).trim();
            const isIn = allowedIds.some((id) => {
              const a = String(id).trim();
              if (a === norm) return true;
              const na = parseInt(a, 10);
              const nb = parseInt(norm, 10);
              return !isNaN(na) && !isNaN(nb) && na === nb;
            });
            if (!isIn) {
              console.log(`❌ BreakCollection ${bc.id}: Product NOT in selected collections (server-side), excluding`, {
                normalizedCurrentProductId: norm,
                sampleAllowedIds: allowedIds.slice(0, 5)
              });
              continue;
            }
            console.log(`✅ BreakCollection ${bc.id}: Product found in selected collections (server-side), including`);
          } catch (e) {
            console.error(`⚠️ BreakCollection ${bc.id}: Error checking collections, passing to client-side:`, e.message);
            filteredBreakCollection.push(bc); // On error, let client-side handle
            continue;
          }
        }
        
        // 3. "allButSelected" - Show on all products EXCEPT selected ones
        if (bc.placement === "allButSelected") {
          if (currentProductId) {
            const isProductSelected = (bc.selectedItemIds || []).some((itemId) => isProductIdMatch(itemId, currentProductId));
            if (isProductSelected) continue;
          }
        }
        
        // 4. "allProducts" - Show on all product pages
        if (bc.placement === "allProducts") {
          if (isCartPage) continue;
        }
        
        // 5. "cart" - Show only on cart page
        if (bc.placement === "cart") {
          if (!isCartPage) continue;
        }
        
        filteredBreakCollection.push(bc);
      }
      breakCollection = filteredBreakCollection;
    }
    if (context === 'cart') {
      bundleCollection = bundleCollection.filter(bc => bc.placement === 'cart');
      breakCollection = breakCollection.filter(bc => bc.placement === 'cart');
    }
  
    // If no bundles found for cart, return empty HTML
    if (context === 'cart' && bundleCollection.length === 0 && breakCollection.length === 0) {
      const emptyHtml = `
        <!DOCTYPE html>
        <html>
        <head><meta charset="UTF-8"></head>
        <body>
          <!-- No cart placement bundles -->
        </body>
        </html>
      `;
      
    
    }
    // If isPreviewPage, show all collections (no filtering)

    // 🔹 Server-side logs for debugging
    console.log("bundle-ai loader › Current Product ID:", currentProductId);
    console.log("bundle-ai loader › Title:", title);
    console.log("bundle-ai loader › Is Preview Page:", !currentProductId && (title === 'bundleCollection' || title === 'breakCollection' || !title));
    console.log("bundle-ai loader › Is Cart Page:", isCartPage);
    console.log("bundle-ai loader › BundleCollection count (after filter):", bundleCollection.length);
    console.log("bundle-ai loader › BundleCollection (filtered):", JSON.stringify(bundleCollection.map(bc => ({
      id: bc.id,
      title: bc.title,
      placement: bc.placement,
      selectedItemIds: bc.selectedItemIds,
      bundlesCount: bc.bundles?.length || 0
    })), null, 2));
  } catch (error) {
    console.error("Database fetch error:", error);
    return json(
      { error: "Database fetch failed" },
      { status: 500 }
    );
  }

  // Get shop currency
  const currency = await getShopCurrency(request, shop);

  const html = await generateHTML(request, shop, title, breakCollection, bundleCollection, currency, currentProductId);

  return new Response(html, {
    headers: {
      "Content-Type": "text/html",
    },
  });
}
<script type="module" src="https://cdn.shopify.com/shopifycloud/app-home/polaris-web-components.js"></script>