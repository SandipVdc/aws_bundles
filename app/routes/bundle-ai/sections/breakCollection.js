import { fetchProductDetails, formatPrice, calculateDiscountedPrice } from "../utils/product";

export async function generateBreakCollectionHTML(request, shop, breakCollection) {
  if (!breakCollection || breakCollection.length === 0) {
    return `
      <div class="no-data">
        <h2>No Break Collections Found</h2>
        <p>Shop: ${shop}</p>
        <p>No break collections available for this shop.</p>
      </div>
    `;
  }

  return `
    <div class="collections-container">
      <h1 class="page-title">Break Collections - ${shop}</h1>
      ${await Promise.all(breakCollection.map(async (collection) => {
        const colorSettings = collection.colorSettings || {};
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

        return `
          <div class="collection-item" style="background-color: ${colors.cardBg}; border: 1px solid ${colors.cardBorder};">
            <div class="collection-header">
              <h2 style="color: ${colors.titleColor};">${collection.title || 'Untitled Collection'}</h2>
              <div class="collection-meta">
                <span class="status-badge" style="background-color: ${colors.bundleLabelBg}; color: ${colors.bundleLabelColor};">${collection.status || 'Unknown'}</span>
                <span class="created-date">Created: ${new Date(collection.createdAt).toLocaleDateString()}</span>
              </div>
            </div>
            
            <div class="breaks-section">
              <h3>Breaks (${collection.breaks?.length || 0})</h3>
              ${await Promise.all(collection.breaks?.map(async (breakItem) => {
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

                return `
                  <div class="break-item" style="background-color: ${breakColors.cardBg}; border: 1px solid ${breakColors.cardBorder};">
                    <div class="break-header">
                      <h4 style="color: ${breakColors.titleColor};">${breakItem.title || 'Untitled Break'}</h4>
                      <span class="status-badge" style="background-color: ${breakColors.bundleLabelBg}; color: ${breakColors.bundleLabelColor};">${breakItem.status || 'Unknown'}</span>
                    </div>
                    
                    ${breakItem.freeShippingEnabled ? `
                      <div class="free-shipping-banner" style="background-color: ${breakColors.freeShippingCardBg}; color: ${breakColors.freeShippingLabelColor};">
                        🚚💨 Free Shipping
                      </div>
                    ` : ''}
                    
                    <div class="products-section">
                      <h5>Products (${breakItem.products?.length || 0})</h5>
                      ${await Promise.all(breakItem.products?.map(async (product, index) => {
                        const productDetails = await fetchProductDetails(request, product.shopifyId, shop);
                        const productImage = productDetails.primaryImage || "https://cdn.shopify.com/s/files/1/0757/9955/files/placeholder-images-product-1_large.png";
                        
                        return `
                          <div class="product-item" style="background-color: ${breakColors.productCardBg}; border: 1px solid ${breakColors.productCardBorder};">
                            ${index > 0 ? `
                              <div class="plus-icon">
                                <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                                  <path d="M10 4V16M4 10H16" stroke="${breakColors.productLabelColor}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                                </svg>
                              </div>
                            ` : ''}
                            
                            ${product.quantities && product.quantities.length > 0 ? `
                              <div class="quantity-offer" style="background-color: ${breakColors.productDiscountBg};">
                                <div class="offer-header">
                                  <span style="color: ${breakColors.productLabelColor};">Buy ${product.quantities[0].quantity}, save ${product.quantities[0].discountType === 'percent' ? `${product.quantities[0].discount}%` : `$${product.quantities[0].discount}`}</span>
                                  <span class="discount-badge" style="background-color: ${breakColors.productDiscountColor}; color: white;">${product.quantities[0].discountType === 'percent' ? `${product.quantities[0].discount}% OFF` : `$${product.quantities[0].discount} OFF`}</span>
                                </div>
                                
                                <div class="product-details">
                                  <img src="${productImage}" alt="${productDetails.title || 'Product'}" class="product-thumbnail">
                                  <div class="product-info">
                                    <h6 style="color: ${breakColors.productLabelColor};">${productDetails.title || 'No title'}</h6>
                                    <div class="price-section">
                                      <span class="original-price" style="color: ${breakColors.productPriceColor};">${formatPrice(productDetails.price)}</span>
                                      <span class="discounted-price" style="color: ${breakColors.productDiscountColor};">${formatPrice(calculateDiscountedPrice(productDetails.price, product.quantities[0].quantity, product.quantities[0].discount, product.quantities[0].discountType))}</span>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            ` : `
                              <div class="product-details">
                                <img src="${productImage}" alt="${productDetails.title || 'Product'}" class="product-thumbnail">
                                <div class="product-info">
                                  <h6 style="color: ${breakColors.productLabelColor};">${productDetails.title || 'No title'}</h6>
                                  <div class="price-section">
                                    <span class="price" style="color: ${breakColors.productPriceColor};">${formatPrice(productDetails.price)}</span>
                                  </div>
                                </div>
                              </div>
                              
                            `}
                          </div>
                        `;
                      }) || [])}
                    </div>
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