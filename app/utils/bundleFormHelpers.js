export const fetchProductSuggestions = async (query, allProducts) => {
  //   if (!query || query.length < 3) return [];
    
  //   try {
  //     const allProductsdata =  allProducts

  //       .filter((p) => p.title.toLowerCase().includes(query.toLowerCase()))
  //       .slice(0, 10)
  //       .map((p) => ({ id: p.id, title: p.title }));
  //     return allProductsdata;
  //   } catch (error) {
  //     console.error("Failed to fetch products:", error);
  //     return [];
  //   }
  // };
    if (!query || query.length < 3) return [];
  
  try {
    const allProductsdata = allProducts
      .filter((p) => p.available !== false) // ✅ out of stock exclude
      .filter((p) => p.title.toLowerCase().includes(query.toLowerCase()))
      .slice(0, 10)
      .map((p) => ({ id: p.id, title: p.title }));
    return allProductsdata;
  } catch (error) {
    console.error("Failed to fetch products:", error);
    return [];
  }
  };  
  export const createFormData = (formState, shop) => {
    const formData = new FormData();
    const shopVal = shop || '';
    
    // Basic fields
    formData.append("id", 1);
    formData.append("shop", shopVal);
    formData.append("title", formState.formTitle);
    formData.append("subtitle", formState.subtitle);
    formData.append("status", formState.status);
    formData.append("startDate", formState.startDate);
    formData.append("endDate", formState.endDate);
    formData.append("bundleType", formState.bundleType);
    formData.append("labelOption", formState.labelOption);
    formData.append("customLabel", formState.customLabel);
    formData.append("freeShipping", formState.freeShippingEnabled ? "on" : "off");
    formData.append("freeGiftEnabled", formState.freeGiftEnabled ? "on" : "off");
    formData.append("freeGiftId", formState.selectedGiftId[0] || "");
    formData.append("subscribeEnabled", formState.subscribeEnabled);
    formData.append("percentSavings", formState.percentSavings);
    formData.append("placement", formState.placement);
    formData.append("maxBundles", formState.maxBundles);
    formData.append("discount2", formState.discount2);
    formData.append("discount3", formState.discount3);
    formData.append("discount4", formState.discount4);
    formData.append("createdAt", formState.startDate);
    formData.append("updatedAt", formState.endDate);
    
    // AI strategies
    const strategies = Array.isArray(formState.strategies)
    ? formState.strategies
    : [formState.strategies];
  
    strategies.forEach(strategy => {
      formData.append("strategies", strategy);
    });
    
    // Colors - handle individual color properties
    const colorFields = [
      'cardBg', 'cardBorder', 'titleColor', 'subtitleColor', 
      'productCardBg', 'productCardBorder', 'productLabelColor', 'productPriceColor',
      'productDiscountColor', 'productDiscountBg', 'productDiscountPriceColor',
      'freeShippingCardBg', 'freeShippingLabelColor',
      'freeGiftLabelColor', 'freeGiftCardBg', 'freeGiftCardBorder',
      'buttonLabelColor', 'buttonBgLabelColor', 'bundleLabelBg', 'bundleLabelColor'
    ];
    
    colorFields.forEach(field => {
      if (formState[field]) {
        formData.append(field, formState[field]);
      }
    });
    
    // Products and selected items
    formData.append("products", JSON.stringify(formState.products));
    formData.append("selectedItems", JSON.stringify(formState.selectedItems));
    formData.append("selectedBundleOptionKeys", JSON.stringify(formState.selectedBundleOptionKeys || []));
    formData.append("bundleImageUrls", JSON.stringify(formState.bundleImageUrls || []));

    return formData;
  };
  