export const fetchProductSuggestions = async (query, allProducts) => {
  if (!query || query.length < 3) return [];
  
  try {
    const allProductsdata =  allProducts
      .filter((p) => p.title.toLowerCase().includes(query.toLowerCase()))
      .slice(0, 10)
      .map((p) => ({ id: p.id, title: p.title }));
    return allProductsdata;
  } catch (error) {
    console.error("Failed to fetch products:", error);
    return [];
  }
};
export const createFormData = (formState) => {
  const formData = new FormData();
  const shop = 'bundle-ai.myshopify.com';
  
  // Basic fields
  formData.append("shop", shop);
  formData.append("title", formState.formTitle || "");
  formData.append("status", formState.status || "Active");
  formData.append("startDate", formState.startDate || "");
  formData.append("endDate", formState.endDate || "");
  formData.append("labelOption", formState.labelOption || "");
  formData.append("customLabel", formState.customLabel || "");
  
  // Always append freeShipping - "on" if enabled, "off" if disabled
  formData.append("freeShipping", formState.freeShippingEnabled ? "on" : "off");
  
  formData.append("subscribeEnabled", formState.subscribeEnabled ? "enable" : "disable");
  formData.append("percentSavings", formState.percentSavings || "");
  
  // Colors - handle individual color properties
  const colorFields = [
    'cardBg', 'cardBorder', 'titleColor', 'subtitleColor', 
    'productCardBg', 'productCardBorder', 'productLabelColor', 'productPriceColor',
    'productDiscountColor', 'productDiscountBg', 'productDiscountPriceColor',
    'freeShippingCardBg', 'freeShippingLabelColor', // Added missing free shipping color fields
    'freeGiftLabelColor', 'freeGiftCardBg', 'freeGiftCardBorder',
    'buttonLabelColor', 'buttonBgLabelColor', 'bundleLabelBg', 'bundleLabelColor'
  ];
  
  colorFields.forEach(field => {
    if (formState[field]) {
      formData.append(field, formState[field]);
    }
  });
  
  // Process products with quantities structure
  const processedProducts = formState.products.map(product => {
    const quantities = product.quantities || [{
      quantity: product.quantity || '',
      discount: product.discount || '',
      discountType: product.discountType || 'percent'
    }];
    
    return {
      ...product,
      quantities: quantities
    };
  });
  
  // Products
  const productsJson = JSON.stringify(processedProducts);
  formData.append("products", productsJson);
  
  console.log('FormData created with entries:', Object.fromEntries(formData.entries()));
  
  return formData;
};