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
                    
                                ${breakItem.freeShipping ? `
  <div class="free-shipping-banner"
       style="display:flex;
              align-items:center;
              justify-content:center;
              margin-left:-12px;
              margin-right:-12px;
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