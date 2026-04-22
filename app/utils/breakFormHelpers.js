export const validateBreakForm = (formState) => {
  const errors = {};
  if (!formState.formTitle?.trim()) {
    errors.title = "Title is required";
  }
  if (formState.labelOption === "custom" && !formState.customLabel?.trim()) {
    errors.customLabel = "Custom label text is required when custom option is selected";
  }
  const needsDates = formState.status === "active" || formState.status === "scheduled";
  if (needsDates) {
    if (!formState.startDate?.trim()) errors.startDate = "Start date is required";
    if (!formState.endDate?.trim()) errors.endDate = "End date is required";
  }
  if (formState.startDate && formState.endDate && new Date(formState.startDate) >= new Date(formState.endDate)) {
    errors.dateRange = "End date must be after start date";
  }
  if (formState.subscribeEnabled === "enable" || formState.subscribeEnabled === true) {
    const ps = formState.percentSavings;
    const psNum = ps !== "" && ps != null ? parseFloat(ps) : null;
    if (!psNum || psNum <= 0) {
      errors.percentSavings = "Percent savings is required when subscription is enabled";
    }
  }
  const products = formState.products || [];
  const validProducts = products.filter((p) => p.productId && p.name && p.quantities?.length > 0);
  if (validProducts.length === 0) {
    errors.products = "At least one product with quantity tiers is required";
  }
  products.forEach((product, index) => {
    if (product.productId && product.name) {
      const hasValidQty = (product.quantities || []).some(
        (q) => q.quantity && q.discount !== undefined && q.discount !== ""
      );
      if (!hasValidQty) {
        errors[`product_${index}_quantities`] = `Product "${product.name}" must have at least one quantity tier with discount`;
      }
      (product.quantities || []).forEach((q, qIdx) => {
        if (q.quantity) {
          const qtyNum = parseInt(q.quantity, 10);
          if (isNaN(qtyNum) || qtyNum < 2 || qtyNum > 8) {
            errors[`product_${index}_qty_${qIdx}`] = `Quantity must be between 2 and 8 for "${product.name}"`;
          }
        }
        if (q.discount !== undefined && q.discount !== "") {
          const discNum = parseFloat(q.discount);
          if (isNaN(discNum) || discNum < 0) {
            errors[`product_${index}_discount_${qIdx}`] = `Invalid discount for "${product.name}"`;
          } else if (q.discountType === "percent" && discNum > 100) {
            errors[`product_${index}_discount_${qIdx}`] = `Discount cannot exceed 100% for "${product.name}"`;
          }
        }
      });
    }
  });
  return errors;
};

export const fetchProductSuggestions = async (query, allProducts) => {
  if (!query || query.length < 3) return [];
  
  try {
    const allProductsdata =  allProducts
      .filter((p) => p.available !== false)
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
  formData.append("shop", shopVal);
  formData.append("title", formState.formTitle || "");
  formData.append("status", formState.status || "Active");
  formData.append("startDate", formState.startDate || "");
  formData.append("endDate", formState.endDate || "");
  formData.append("labelOption", formState.labelOption || "");
  formData.append("customLabel", formState.customLabel || "");
  
  // Always append freeShipping - "on" if enabled, "off" if disabled
  formData.append("freeShipping", formState.freeShippingEnabled ? "on" : "off");
  
  formData.append("subscribeEnabled", formState.subscribeEnabled === "enable" ? "enable" : "disable");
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

  if (formState.selectedVariantOptions != null && typeof formState.selectedVariantOptions === 'object') {
    formData.append("selectedVariantOptions", JSON.stringify(formState.selectedVariantOptions));
  }
  formData.append("imageUrls", JSON.stringify(formState.imageUrls || []));

  console.log('FormData created with entries:', Object.fromEntries(formData.entries()));
  
  return formData;
};