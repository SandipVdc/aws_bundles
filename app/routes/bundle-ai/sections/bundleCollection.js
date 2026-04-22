import { fetchProductDetails, formatPrice, getShopCurrency, fetchProductCollections } from "../utils/product";

export async function generateBundleCollectionHTML(request, shop, bundleCollection, currency = null, currentProductId = null) {
  // Helper function to normalize product ID (extract numeric part from GID)
  const normalizeProductIdForBundle = (id) => {
    if (!id) return null;
    const idStr = String(id);
    if (idStr.includes('/Product/')) {
      return idStr.split('/Product/')[1];
    }
    // If already numeric, return as string for consistent comparison
    return idStr;
  };

  // Helper function to check if current product is in bundle's products array
  const isProductInBundle = (bundle, currentProductId) => {
    if (!currentProductId || !bundle.products || bundle.products.length === 0) {
      console.log(`❌ Bundle ${bundle.title || bundle.id}: No currentProductId or no products`, {
        currentProductId,
        productsCount: bundle.products?.length || 0
      });
      return false;
    }
    const normalizedCurrentProductId = normalizeProductIdForBundle(currentProductId);
    
    // Use normalizedShopifyId if available (from server-side normalization), otherwise normalize on the fly
    const productMatches = bundle.products.some(p => {
      const normalizedBundleProductId = p.normalizedShopifyId || normalizeProductIdForBundle(p.shopifyId);
      const matches = normalizedBundleProductId === normalizedCurrentProductId;
      
      if (matches) {
        console.log(`✅ Bundle ${bundle.title || bundle.id}: Product match found!`, {
          currentProductId,
          normalizedCurrentProductId,
          bundleProductShopifyId: p.shopifyId,
          normalizedBundleProductId,
          match: true
        });
      }
      
      return matches;
    });
    
    if (!productMatches) {
      console.log(`❌ Bundle ${bundle.title || bundle.id}: Current product not in bundle products`, {
        currentProductId,
        normalizedCurrentProductId,
        bundleProducts: bundle.products.map(p => ({
          shopifyId: p.shopifyId,
          normalizedShopifyId: p.normalizedShopifyId || normalizeProductIdForBundle(p.shopifyId)
        }))
      });
    }
    
    return productMatches;
  };
  // Get currency if not provided
  if (!currency) {
    currency = await getShopCurrency(request, shop);
  }
  // Return empty if no bundle collections found (don't show "No Bundle Collections Found" message)
  if (!bundleCollection || bundleCollection.length === 0) {
    return ''; // Return blank/empty instead of showing message
  }

  // Helper function to normalize collection/product ID (extract numeric part from GID)
  const normalizeId = (id) => {
    if (!id) return null;
    const idStr = String(id).trim();
    // Handle GID format: gid://shopify/Product/123456 or gid://shopify/Collection/123456
    if (idStr.includes('/Collection/')) {
      return idStr.split('/Collection/')[1].trim();
    }
    if (idStr.includes('/Product/')) {
      return idStr.split('/Product/')[1].trim();
    }
    // If it's already numeric (like "7574177448022"), return as-is
    return idStr;
  };

  // Helper function to fetch collection products from API
  const fetchCollectionProductsFromAPI = async (collectionId) => {
    try {
      const url = new URL(request.url);
      const baseUrl = `${url.protocol}//${url.host}`;
      const shopParam = url.searchParams.get("shop") || shop; // Get shop from URL or function param
      const apiUrl = `${baseUrl}/api/collection-products?collectionId=${encodeURIComponent(collectionId)}&shop=${encodeURIComponent(shopParam)}`;
      
      // Copy all headers from original request for authentication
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
        return productIds; // Return normalized product IDs
      }
      console.warn(`⚠️ No products found in collection ${collectionId}`);
      return [];
    } catch (error) {
      console.error(`Error fetching collection products for ${collectionId}:`, error);
      return [];
    }
  };

  return `
    <div class="collections-container">
      ${await Promise.all(bundleCollection.map(async (collection) => {
        // Add data attributes for client-side filtering
        const placement = collection.placement || 'allProducts';
        const selectedItemIds = collection.selectedItemIds || [];
        const selectedItemIdsJson = JSON.stringify(selectedItemIds);
        
        // For "selectedCollections" placement: ONLY show when current product is in selected collections
        let allowedProductIds = null; // null = API failed or no check needed, let client-side handle
        if (placement === 'selectedCollections') {
          // No product context = never show (keep blank on collection/all-products pages)
          if (!currentProductId) {
            console.log(`❌ BundleCollection ${collection.id}: selectedCollections requires product ID, hiding`);
            return '';
          }
          if (!selectedItemIds.length) {
            console.log(`❌ BundleCollection ${collection.id}: No selected collections, hiding`);
            return '';
          }
          console.log(`🔍 BundleCollection ${collection.id}: Fetching products from selected collections`, {
            selectedItemIds
          });
          
          try {
            const allCollectionProducts = await Promise.all(
              selectedItemIds.map(collectionId => fetchCollectionProductsFromAPI(collectionId))
            );
            allowedProductIds = [...new Set(allCollectionProducts.flat())].map(id => String(id).trim()).filter(Boolean);
            console.log(`✅ BundleCollection ${collection.id}: Fetched ${allowedProductIds.length} products from collections`);
            
            if (allowedProductIds.length === 0) {
              console.log(`⚠️ BundleCollection ${collection.id}: No products in collections (API might have failed), letting client-side handle`);
              allowedProductIds = null; // Let client-side filter
            } else {
              const normalizedCurrentProductId = normalizeId(currentProductId);
              if (!normalizedCurrentProductId) {
                console.log(`❌ BundleCollection ${collection.id}: Could not normalize product ID, hiding`);
                return '';
              }
              const norm = String(normalizedCurrentProductId).trim();
              // Robust comparison: string match or numeric match
              const isIn = allowedProductIds.some((id) => {
                const a = String(id).trim();
                if (a === norm) return true;
                const na = parseInt(a, 10);
                const nb = parseInt(norm, 10);
                return !isNaN(na) && !isNaN(nb) && na === nb;
              });
              
              console.log(`🔍 BundleCollection ${collection.id}: Product in collections?`, {
                normalizedCurrentProductId: norm,
                totalAllowed: allowedProductIds.length,
                isIn
              });
              
              if (!isIn) {
                console.log(`❌ BundleCollection ${collection.id}: Product NOT in selected collections, hiding`);
                return '';
              }
              console.log(`✅ BundleCollection ${collection.id}: Product found in selected collections, showing`);
            }
          } catch (e) {
            console.error(`⚠️ BundleCollection ${collection.id}: Error fetching collections, letting client-side handle:`, e.message);
            allowedProductIds = null; // On error, let client-side handle
          }
        }
        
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
          freeGiftCardBg: colorSettings.freeGiftCardBg || "#f0f8ff",
          freeGiftLabelColor: colorSettings.freeGiftLabelColor || "#0066cc",
          freeShippingCardBg: colorSettings.freeShippingCardBg || "#f0f8ff",
          freeShippingLabelColor: colorSettings.freeShippingLabelColor || "#0066cc",
          buttonLabelColor: colorSettings.buttonLabelColor || "#ffffff",
          buttonBgLabelColor: colorSettings.buttonBgLabelColor || "#0066cc"
        };

        // For selectedCollections: if server-side check passed (allowedProductIds !== null and product matched), show it
        // If server-side check failed (allowedProductIds === null), render with display:none and let client-side show if product matches
        const defaultDisplayStyle = (placement === 'selectedCollections' && allowedProductIds === null)
          ? 'display: none;' 
          : '';
        
        return `
          <div class="collection-item" 
               data-collection-id="${collection.id}"
               data-placement="${placement}" 
               data-selected-items='${selectedItemIdsJson}'
               style="background-color: ${colors.cardBg}; border: 1px solid ${colors.cardBorder}; ${defaultDisplayStyle}">
            <div class="collection-header">
              <h2 style="color: ${colors.titleColor};">${collection.title || 'Untitled Collection'}</h2>
            </div>
            
            <div class="bundles-section">
              ${await Promise.all(collection.bundles?.map(async (bundle) => {
                // 🔹 Get actual status from Prisma (default to "Active" if not set)
                const bundleStatus = bundle.status || 'Active';
                console.log(`🔍 Bundle ${bundle.id || bundle.title}: Status from Prisma = "${bundleStatus}"`);
                
                // 🔹 Filter: Only show Active bundles on frontend (hide Draft, Inactive, Scheduled)
                // But we'll still show the status badge with the actual Prisma status
                if (bundleStatus && bundleStatus.toLowerCase() !== 'active') {
                  console.log(`❌ Bundle ${bundle.id || bundle.title}: Status is "${bundleStatus}", not Active - hiding from frontend`);
                  return ''; // Don't render inactive/draft/scheduled bundles on storefront
                }
                
                // Check if bundle has expired (endDate passed)
                const isExpired = bundle.endDate && new Date(bundle.endDate) < new Date();
                if (isExpired) {
                  console.log(`❌ Bundle ${bundle.id || bundle.title}: Bundle has expired (endDate: ${bundle.endDate})`);
                  return ''; // Don't render expired bundles
                }
                
                // Check if bundle is scheduled but not yet started
                if (bundle.startDate && new Date(bundle.startDate) > new Date()) {
                  console.log(`❌ Bundle ${bundle.id || bundle.title}: Bundle is scheduled but not yet started (startDate: ${bundle.startDate})`);
                  return ''; // Don't render bundles that haven't started yet
                }
                
                // 🔹 Filter: Only show bundle if current product is in bundle's products array
                // This applies to static bundles when we have a currentProductId
                if (currentProductId && bundle.bundleType === 'static') {
                  const productInBundle = isProductInBundle(bundle, currentProductId);
                  if (!productInBundle) {
                    console.log(`❌ Bundle ${bundle.id || bundle.title}: Current product not in bundle products, skipping`, {
                      currentProductId: currentProductId,
                      bundleProducts: bundle.products?.map(p => p.shopifyId) || []
                    });
                    return ''; // Don't render this bundle
                  }
                  console.log(`✅ Bundle ${bundle.id || bundle.title}: Current product found in bundle products`, {
                    currentProductId: currentProductId,
                    bundleProducts: bundle.products?.map(p => p.shopifyId) || []
                  });
                }
                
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
                  freeGiftCardBg: bundleColorSettings.freeGiftCardBg || colors.freeGiftCardBg,
                  freeGiftLabelColor: bundleColorSettings.freeGiftLabelColor || colors.freeGiftLabelColor,
                  freeShippingCardBg: bundleColorSettings.freeShippingCardBg || colors.freeShippingCardBg,
                  freeShippingLabelColor: bundleColorSettings.freeShippingLabelColor || colors.freeShippingLabelColor,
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

                // For AI bundles: convert bundleAiProduct to products array if products is empty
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
                      discountType: 'percent'
                    };
                  });
                  console.log(`✅ bundleCollection.js: Converted AI bundle products for bundle ${bundle.id}:`, productsToUse.length, 'products');
                }

                // Filter bundle products: if placement is 'selectedCollections', only show products from fetched collections
                let filteredBundleProducts = productsToUse || [];
                if (allowedProductIds !== null && allowedProductIds.length > 0) {
                  filteredBundleProducts = (bundle.products || []).filter(product => {
                    const normalizedProductId = normalizeId(product.shopifyId);
                    const isAllowed = allowedProductIds.includes(normalizedProductId);
                    if (!isAllowed) {
                      console.log(`🚫 Bundle ${bundle.id || bundle.title}: Filtering out product ${product.shopifyId} (not in selected collections)`);
                    }
                    return isAllowed;
                  });
                  
                  console.log(`✅ Bundle ${bundle.id || bundle.title}: Filtered products from ${bundle.products?.length || 0} to ${filteredBundleProducts.length}`, {
                    originalCount: bundle.products?.length || 0,
                    filteredCount: filteredBundleProducts.length,
                    allowedProductIds
                  });
                  
                  // If no products remain after filtering, don't show this bundle
                  if (filteredBundleProducts.length === 0) {
                    console.log(`❌ Bundle ${bundle.id || bundle.title}: No products match selected collections, hiding bundle`);
                    return '';
                  }
                }

                const productsHtml = (await Promise.all(filteredBundleProducts.map(async (product, index) => {
                  const productDetails = await fetchProductDetails(request, product.shopifyId, shop);
                  const productImage = productDetails.primaryImage || "https://cdn.shopify.com/s/files/1/0757/9955/files/placeholder-images-product-1_large.png";
                  const originalPrice = parseFloat(productDetails.price) || 0;
                  let discounted = originalPrice;
                  if (product.discountType === 'fixed') {
                    discounted = Math.max(0, originalPrice - parseFloat(product.discount || 0));
                  } else if (product.discountType === 'percent') {
                    discounted = originalPrice * (1 - parseFloat(product.discount || 0) / 100);
                  }
                  totalOriginal += originalPrice;
                  totalDiscounted += discounted;

                  if (!firstVariantNumericId && productDetails.variantNumericId) {
                    firstVariantNumericId = productDetails.variantNumericId;
                  }
                  if (!firstSellingPlanId && productDetails.sellingPlanId) {
                    firstSellingPlanId = productDetails.sellingPlanId;
                  }

                  const hasDiscount = discounted < originalPrice;
                  // No discount badge on product cards - only on bundle level

                  return `
                    <div class="product-item" style="background-color: ${bundleColors.productCardBg}; border: 1px solid ${bundleColors.productCardBorder};">
                      ${index > 0 ? `
                        <div class="plus-icon">
                          <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                            <path d="M10 4V16M4 10H16" stroke="${bundleColors.productLabelColor}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                          </svg>
                        </div>
                      ` : ''}
                      <div class="product-details">
                        <img src="${productImage}" alt="${productDetails.title || 'Product'}" class="product-thumbnail">
                        <div class="product-info">
                          <h6 style="color: ${bundleColors.productLabelColor};">${productDetails.title || 'No title'}</h6>
                          <div class="price-section">
                            ${hasDiscount ? `<span class="discounted-price" style="color:${bundleColors.productDiscountColor};" data-price="${discounted}">${formatPrice(discounted, currency)}</span>` : ''}
                            <span class="${hasDiscount ? 'original-price' : 'price'}" style="color:${bundleColors.productPriceColor};" data-price="${originalPrice}">${formatPrice(originalPrice, currency)}</span>
                          </div>
                        </div>
                      </div>
                      
                    </div>
                  `;
                }) || [])).join('');

                let subscribeRow = '';
                if (bundle.subscribeEnabled && (bundle.percentSavings || 0) > 0 && !isExpired) {
                  const subTotal = (totalDiscounted > 0 ? totalDiscounted : totalOriginal);
                  const afterSavings = subTotal - (subTotal * (parseFloat(bundle.percentSavings) || 0) / 100);
                  subscribeRow = `
                    <div style="padding-top:10px">
                      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;">
                        <span style="font-weight:700;color:${bundleColors.productPriceColor}" data-price="${afterSavings}">${formatPrice(afterSavings, currency)}</span>
                        <span class="status-badge" style="background:${bundleColors.productDiscountBg};color:${bundleColors.productDiscountColor}">${parseFloat(bundle.percentSavings)}% Off</span>
                        <button class="add-to-cart-btn subscribe-btn" style="background:${bundleColors.buttonLabelColor};color:${bundleColors.buttonBgLabelColor};padding:8px 16px;border-radius:6px;border:none;font-size:14px;font-weight:500;cursor:pointer;" data-variant-id="${firstVariantNumericId || ''}" data-selling-plan-id="${firstSellingPlanId || ''}" data-quantity="1">Subscribe</button>
                      </div>
                    </div>`;
                }

                // Get bundle product IDs for client-side filtering (use filtered products)
                const bundleProductIds = filteredBundleProducts.map(p => p.shopifyId);
                const bundleProductIdsJson = JSON.stringify(bundleProductIds);
                
                // Display status badge with actual status from Prisma (similar to Shopify admin)
                // Use the bundleStatus variable we defined above (from Prisma)
                const getStatusColor = (status) => {
                  const statusLower = status.toLowerCase();
                  if (statusLower === 'active') return { bg: '#10b981', text: 'white' }; // Green like Shopify
                  if (statusLower === 'draft') return { bg: '#f59e0b', text: 'white' }; // Orange
                  if (statusLower === 'inactive') return { bg: '#ef4444', text: 'white' }; // Red
                  if (statusLower === 'scheduled') return { bg: '#6b7280', text: 'white' }; // Gray
                  return { bg: '#6b7280', text: 'white' }; // Default gray
                };
                
                const statusColor = getStatusColor(bundleStatus);
                const statusBadge = bundleStatus ? `
                  <span class="bundle-status-badge" 
                        style="background-color: ${statusColor.bg}; 
                               color: ${statusColor.text}; 
                               padding: 3px 10px; 
                               border-radius: 12px; 
                               font-size: 11px; 
                               font-weight: 500; 
                               text-transform: capitalize;
                               display: inline-flex;
                               align-items: center;
                               white-space: nowrap;
                               margin-left: 8px;
                               line-height: 1.4;">
                    ${bundleStatus}
                  </span>
                ` : '';
                
                console.log(`✅ Rendering Bundle ${bundle.id || bundle.title} with status: "${bundleStatus}"`);
                
                return `
                  <div class="bundle-item" 
                       data-bundle-type="${bundle.bundleType || 'static'}"
                       data-bundle-id="${bundle.id || ''}"
                       data-bundle-status="${bundleStatus}"
                       data-bundle-products='${bundleProductIdsJson}'
                       data-discount-2="${bundle.discount2 ?? ''}"
                       data-discount-3="${bundle.discount3 ?? ''}"
                       data-discount-4="${bundle.discount4 ?? ''}"
                       style="background-color: ${bundleColors.cardBg}; border: 1px solid ${bundleColors.cardBorder}; border-radius:8px; padding: 16px; margin-bottom: 16px;">
                    <div class="bundle-header" style="position:relative; display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 12px;">
                      <div style="flex: 1;">
                        <h4 style="color: ${bundleColors.titleColor}; display: flex; align-items: center; gap: 8px; margin: 0; font-size: 18px; font-weight: 600;">
                          ${bundle.title || 'Bundle'}
                        </h4>
                        ${bundle.subtitle ? `<p class="subtitle" style="color:${bundleColors.subtitleColor}; margin: 4px 0 0 0; font-size: 14px;">${bundle.subtitle}</p>` : ''}
                      </div>
                      <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
                        ${statusBadge}
                        ${labelText ? `<span class="status-badge" style="background:${bundleColors.bundleLabelBg};color:${bundleColors.bundleLabelColor}; padding: 3px 10px; border-radius: 12px; font-size: 11px; font-weight: 500;">${labelText}</span>` : ''}
                      </div>
                    </div>

                    ${(() => {
                      const aiCount = bundle.bundleType === 'ai' ? (Array.isArray(productsToUse) ? productsToUse.length : 0) : 0;
                      const aiDiscount = aiCount <= 2 ? parseFloat(bundle.discount2 || 0) : aiCount === 3 ? parseFloat(bundle.discount3 || 0) : parseFloat(bundle.discount4 || 0);
                      const aiLabel = aiCount <= 2 ? 'Buy 2' : (aiCount === 3 ? 'Buy 3' : 'Buy 4');
                      if (!(bundle.bundleType === 'ai' && aiDiscount > 0)) return '';
                      return `
                    <div class="bundle-ai-discount-tiers" style="display:flex;flex-wrap:wrap;gap:8px 12px;margin:0 0 12px 0;padding:8px 12px;background:${(bundleColors.productDiscountBg || '#f0f8f0')};border-radius:6px;border:1px solid ${bundleColors.cardBorder || '#e0e0e0'};">
                      <span style="font-size:12px;color:${bundleColors.productDiscountColor || '#1a5f1a'};font-weight:500;">${aiLabel} get ${aiDiscount}% off</span>
                    </div>
                    `;
                    })()}

                    ${bundle.freeShipping ? `
                      <div class="free-shipping-banner" 
                           style="display:flex;
                                  align-items:center;
                                  justify-content:center;
                                  margin-left:-12px;
                                  margin-right:-12px; 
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
                    ` : ''}

                    ${bundle.freeGiftEnabled && bundle.freeGiftId ? `
                      <div class="free-gift-banner" style="background-color:${bundleColors.freeGiftCardBg};color:${bundleColors.freeGiftLabelColor};">🎁 Free Gift Included</div>
                    ` : ''}

                    <div class="products-section">
                      ${productsHtml}
                    </div>

                    <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding-top:8px;border-top:1px solid ${bundleColors.cardBorder};margin-top:8px">
                      <span style="font-weight:700;color:${bundleColors.productPriceColor}" data-price="${totalDiscounted > 0 ? totalDiscounted : totalOriginal}">${formatPrice(totalDiscounted > 0 ? totalDiscounted : totalOriginal, currency)}</span>
                      ${(() => {
                        const productCount = filteredBundleProducts?.length || 0;
                        const bundleDiscount = productCount <= 2 ? (bundle.discount2 ?? 0) : productCount === 3 ? (bundle.discount3 ?? 0) : (bundle.discount4 ?? 0);
                        const showBadge = totalDiscounted > 0 && totalOriginal > totalDiscounted;
                        const badgeValue = parseFloat(bundleDiscount) > 0 ? parseFloat(bundleDiscount) : (((totalOriginal - totalDiscounted) / totalOriginal) * 100).toFixed(0);
                        return showBadge ? `<span class="status-badge" style="background:${bundleColors.productDiscountBg};color:${bundleColors.productDiscountColor}">${badgeValue}% Off</span>` : '<span></span>';
                      })()}
                      ${isExpired 
                        ? `<span style="padding:8px 16px;border-radius:6px;background:#f0f0f0;color:#666;font-size:14px;font-weight:500;">Unavailable</span>`
                        : `<button class="add-to-cart-btn" style="background:${bundleColors.buttonBgLabelColor};color:${bundleColors.buttonLabelColor};padding:8px 16px;border-radius:6px;border:none;font-size:14px;font-weight:500;cursor:pointer;" data-variant-id="${firstVariantNumericId || ''}" data-selling-plan-id="${firstSellingPlanId || ''}" data-quantity="1">Add to cart</button>`
                      }
                    </div>

                    ${subscribeRow}
                  </div>
                `;
              }) || [])}
            </div>
          </div>
        `;
      }))}
    </div>
  `;
} 