import { fetchProductDetails, formatPrice } from "../utils/product";

export async function generateBundleCollectionHTML(request, shop, bundleCollection) {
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
    <div class="collections-container">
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
          freeGiftCardBg: colorSettings.freeGiftCardBg || "#f0f8ff",
          freeGiftLabelColor: colorSettings.freeGiftLabelColor || "#0066cc",
          buttonLabelColor: colorSettings.buttonLabelColor || "#ffffff",
          buttonBgLabelColor: colorSettings.buttonBgLabelColor || "#0066cc"
        };

        return `
          <div class="collection-item" style="background-color: ${colors.cardBg}; border: 1px solid ${colors.cardBorder};">
            <div class="collection-header">
              <h2 style="color: ${colors.titleColor};">${collection.title || 'Untitled Collection'}</h2>
            </div>
            
            <div class="bundles-section">
              ${await Promise.all(collection.bundles?.map(async (bundle) => {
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
                  buttonLabelColor: bundleColorSettings.buttonLabelColor || colors.buttonLabelColor,
                  buttonBgLabelColor: bundleColorSettings.buttonBgLabelColor || colors.buttonBgLabelColor
                };

                const labelMap = { most: 'Most Popular', best: 'Best Value' };
                const labelText = labelMap[bundle.labelOption] || null;
                let totalOriginal = 0;
                let totalDiscounted = 0;
                let firstVariantNumericId = null;
                let firstSellingPlanId = null;

                const productsHtml = (await Promise.all(bundle.products?.map(async (product, index) => {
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
                  const discountBadge = hasDiscount ? (product.discountType === 'percent' ? `${parseFloat(product.discount || 0)}% Off` : `$${parseFloat(product.discount || 0)} Off`) : '';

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
                            ${hasDiscount ? `<span class="discount-badge" style="background-color:${bundleColors.productDiscountBg};color:${bundleColors.productDiscountColor};">${discountBadge}</span>` : ''}
                            ${hasDiscount ? `<span class="discounted-price" style="color:${bundleColors.productDiscountColor};">${formatPrice(discounted)}</span>` : ''}
                            <span class="${hasDiscount ? 'original-price' : 'price'}" style="color:${bundleColors.productPriceColor};">${formatPrice(originalPrice)}</span>
                          </div>
                        </div>
                      </div>
                      
                    </div>
                  `;
                }) || [])).join('');

                let subscribeRow = '';
                if (bundle.subscribeEnabled && (bundle.percentSavings || 0) > 0) {
                  const subTotal = (totalDiscounted > 0 ? totalDiscounted : totalOriginal);
                  const afterSavings = subTotal - (subTotal * (parseFloat(bundle.percentSavings) || 0) / 100);
                  subscribeRow = `
                    <div style="padding-top:10px">
                      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;">
                        <span style="font-weight:700;color:${bundleColors.productPriceColor}">${formatPrice(afterSavings)}</span>
                        <span class="status-badge" style="background:${bundleColors.productDiscountBg};color:${bundleColors.productDiscountColor}">${parseFloat(bundle.percentSavings)}% Off</span>
                        <button class="add-to-cart-btn subscribe-btn" style="background:${bundleColors.buttonLabelColor};color:${bundleColors.buttonBgLabelColor};padding:8px 16px;border-radius:6px;border:none;font-size:14px;font-weight:500;cursor:pointer;" data-variant-id="${firstVariantNumericId || ''}" data-selling-plan-id="${firstSellingPlanId || ''}" data-quantity="1">Subscribe</button>
                      </div>
                    </div>`;
                }

                return `
                  <div class="bundle-item" style="background-color: ${bundleColors.cardBg}; border: 1px solid ${bundleColors.cardBorder}; border-radius:8px;">
                    <div class="bundle-header" style="position:relative">
                      <div>
                        <h4 style="color: ${bundleColors.titleColor};">${bundle.title || 'Bundle'} </h4>
                        ${bundle.subtitle ? `<p class="subtitle" style="color:${bundleColors.subtitleColor}">${bundle.subtitle}</p>` : ''}
                      </div>
                      ${labelText ? `<span class="status-badge" style="background:${bundleColors.bundleLabelBg};color:${bundleColors.bundleLabelColor}">${labelText}</span>` : ''}
                    </div>

                    ${bundle.freeGiftEnabled && bundle.freeGiftId ? `
                      <div class="free-gift-banner" style="background-color:${bundleColors.freeGiftCardBg};color:${bundleColors.freeGiftLabelColor};">🎁 Free Gift Included</div>
                    ` : ''}

                    <div class="products-section">
                      ${productsHtml}
                    </div>

                    <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding-top:8px;border-top:1px solid ${bundleColors.cardBorder};margin-top:8px">
                      <span style="font-weight:700;color:${bundleColors.productPriceColor}">${formatPrice(totalDiscounted > 0 ? totalDiscounted : totalOriginal)}</span>
                      ${totalDiscounted > 0 && totalOriginal > totalDiscounted ? `<span class="status-badge" style="background:${bundleColors.productDiscountBg};color:${bundleColors.productDiscountColor}">${(((totalOriginal-totalDiscounted)/totalOriginal)*100).toFixed(0)}% Off</span>` : '<span></span>'}
                      <button class="add-to-cart-btn" style="background:${bundleColors.buttonBgLabelColor};color:${bundleColors.buttonLabelColor};padding:8px 16px;border-radius:6px;border:none;font-size:14px;font-weight:500;cursor:pointer;" data-variant-id="${firstVariantNumericId || ''}" data-selling-plan-id="${firstSellingPlanId || ''}" data-quantity="1">Add to cart</button>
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