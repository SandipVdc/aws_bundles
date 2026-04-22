import { useState, useEffect } from "react";

export function useBreakForm(existingBreak, allProducts) {
  // Form state
  const [formTitle, setFormTitle] = useState("");
  const [status, setStatus] = useState("Active");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [freeShippingEnabled, setFreeShippingEnabled] = useState(false);
  const [subscribeEnabled, setSubscribeEnabled] = useState("enable");
  const [percentSavings, setPercentSavings] = useState("");
  const [labelOption, setLabelOption] = useState("most");
  const [customLabel, setCustomLabel] = useState("");

  const [selectedVariantOptions, setSelectedVariantOptions] = useState(null);
  const [imageUrls, setImageUrls] = useState([]);

  // Break products
  const [products, setProducts] = useState([
    {
      id: 1,
      name: "",
      productId: "",
      suggestions: [],
      loading: false,
      quantities: [{
        quantity: "",
        discount: "",
        discountType: "percent"
      }]
    }
  ]);

  // UI state
  const [modalOpen, setModalOpen] = useState(false);
  const [deleteIndex, setDeleteIndex] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Color state - only colors needed for breaks
  const [cardBg, setCardBg] = useState("#FFFFFF");
  const [cardBorder, setCardBorder] = useState("#e1e3e5");
  const [titleColor, setTitleColor] = useState("#303030");
  const [subtitleColor, setSubtitleColor] = useState("#303030");
  const [bundleLabelBg, setBundleLabelBg] = useState("#EBD4D3");
  const [bundleLabelColor, setBundleLabelColor] = useState("#E20000");
  const [productCardBg, setProductCardBg] = useState("#FFFFFF");
  const [productCardBorder, setProductCardBorder] = useState("#707070");
  const [productLabelColor, setProductLabelColor] = useState("#E20000");
  const [productPriceColor, setProductPriceColor] = useState("#000000");
  const [productDiscountColor, setProductDiscountColor] = useState("#E20000");
  const [productDiscountBg, setProductDiscountBg] = useState("#EBD4D3");
  const [productDiscountPriceColor, setProductDiscountPriceColor] = useState("#E20000");
  const [freeShippingCardBg, setFreeShippingCardBg] = useState("#EBD4D3");
  const [freeShippingLabelColor, setFreeShippingLabelColor] = useState("#E20000");
  const [buttonLabelColor, setButtonLabelColor] = useState("#FFFFFF");
  const [buttonBgLabelColor, setButtonBgLabelColor] = useState("#E20000");

  // Load existing break data
  useEffect(() => {
    if (existingBreak) {
      setFormTitle(existingBreak.title);
      setStatus(existingBreak.status);
      setStartDate(existingBreak.startDate ? existingBreak.startDate.split('T')[0] : "");
      setEndDate(existingBreak.endDate ? existingBreak.endDate.split('T')[0] : "");
      setLabelOption(existingBreak.labelOption || "most");
      setCustomLabel(existingBreak.customLabel || "");
      setFreeShippingEnabled(existingBreak.freeShipping);
      setSubscribeEnabled(existingBreak.subscribeEnabled ? "enable" : "disable");
      setPercentSavings(existingBreak.percentSavings?.toString() || "");

      // Load colors from colorSettings JSON
      if (existingBreak.colorSettings) {
        const colors = existingBreak.colorSettings;
        setCardBg(colors.cardBg || "#FFFFFF");
        setCardBorder(colors.cardBorder || "#e1e3e5");
        setTitleColor(colors.titleColor || "#303030");
        setSubtitleColor(colors.subtitleColor || "#303030");
        setBundleLabelBg(colors.bundleLabelBg || "#EBD4D3");
        setBundleLabelColor(colors.bundleLabelColor || "#E20000");
        setProductCardBg(colors.productCardBg || "#FFFFFF");
        setProductCardBorder(colors.productCardBorder || "#707070");
        setProductLabelColor(colors.productLabelColor || "#E20000");
        setProductPriceColor(colors.productPriceColor || "#000000");
        setProductDiscountColor(colors.productDiscountColor || "#E20000");
        setProductDiscountBg(colors.productDiscountBg || "#EBD4D3");
        setProductDiscountPriceColor(colors.productDiscountPriceColor || "#E20000");
        setFreeShippingCardBg(colors.freeShippingCardBg || "#EBD4D3");
        setFreeShippingLabelColor(colors.freeShippingLabelColor || "#E20000");
        setButtonLabelColor(colors.buttonLabelColor || "#FFFFFF");
        setButtonBgLabelColor(colors.buttonBgLabelColor || "#E20000");
      } else {
        // Fallback to old individual color fields if colorSettings doesn't exist
        setCardBg(existingBreak.cardBg || "#FFFFFF");
        setCardBorder(existingBreak.cardBorder || "#e1e3e5");
        setTitleColor(existingBreak.titleColor || "#303030");
        setSubtitleColor(existingBreak.subtitleColor || "#303030");
        setBundleLabelBg(existingBreak.bundleLabelBg || "#EBD4D3");
        setBundleLabelColor(existingBreak.bundleLabelColor || "#E20000");
        setProductCardBg(existingBreak.productCardBg || "#FFFFFF");
        setProductCardBorder(existingBreak.productCardBorder || "#707070");
        setProductLabelColor(existingBreak.productLabelColor || "#E20000");
        setProductPriceColor(existingBreak.productPriceColor || "#000000");
        setProductDiscountColor(existingBreak.productDiscountColor || "#E20000");
        setProductDiscountBg(existingBreak.productDiscountBg || "#EBD4D3");
        setProductDiscountPriceColor(existingBreak.productDiscountPriceColor || "#E20000");
        setFreeShippingCardBg(existingBreak.freeShippingCardBg || "#EBD4D3");
        setFreeShippingLabelColor(existingBreak.freeShippingLabelColor || "#E20000");
        setButtonLabelColor(existingBreak.buttonLabelColor || "#FFFFFF");
        setButtonBgLabelColor(existingBreak.buttonBgLabelColor || "#E20000");
      }

      // Load products for breaks
      if (existingBreak?.products?.length > 0) {
        const loadedProducts = existingBreak.products.map((p, index) => ({
          id: index + 1,
          name: p.name,
          productId: p.shopifyId,
          suggestions: [],
          loading: false,
          quantities: p.quantities?.map(qty => ({
            quantity: qty.quantity?.toString() || '',
            discount: qty.discount?.toString() || '',
            discountType: qty.discountType || 'percent'
          })) || [{
            quantity: '',
            discount: '',
            discountType: 'percent'
          }]
        }));
        
        // Ensure minimum 1 product
        while (loadedProducts.length < 1) {
          loadedProducts.push({
            id: loadedProducts.length + 1,
            name: "",
            productId: "",
            suggestions: [],
            loading: false,
            quantities: [{
              quantity: "",
              discount: "",
              discountType: "percent"
            }]
          });
        }
        
        setProducts(loadedProducts);
      }
      if (existingBreak.selectedVariantOptions != null && typeof existingBreak.selectedVariantOptions === 'object') {
        setSelectedVariantOptions(existingBreak.selectedVariantOptions);
      }
      if (existingBreak.imageUrls && Array.isArray(existingBreak.imageUrls)) {
        setImageUrls(existingBreak.imageUrls);
      } else {
        setImageUrls([]);
      }
    }
  }, [existingBreak, allProducts]);

  return {
    // Form state
    formTitle, setFormTitle,
    status, setStatus,
    startDate, setStartDate,
    endDate, setEndDate,
    freeShippingEnabled, setFreeShippingEnabled,
    subscribeEnabled, setSubscribeEnabled,
    percentSavings, setPercentSavings,
    labelOption, setLabelOption,
    customLabel, setCustomLabel,
    products, setProducts,
    selectedVariantOptions, setSelectedVariantOptions,
    imageUrls, setImageUrls,
    // Color state - only colors needed for breaks
    cardBg, setCardBg,
    cardBorder, setCardBorder,
    titleColor, setTitleColor,
    subtitleColor, setSubtitleColor,
    bundleLabelBg, setBundleLabelBg,
    bundleLabelColor, setBundleLabelColor,
    productCardBg, setProductCardBg,
    productCardBorder, setProductCardBorder,
    productLabelColor, setProductLabelColor,
    productPriceColor, setProductPriceColor,
    productDiscountColor, setProductDiscountColor,
    productDiscountBg, setProductDiscountBg,
    productDiscountPriceColor, setProductDiscountPriceColor,
    freeShippingCardBg, setFreeShippingCardBg,
    freeShippingLabelColor, setFreeShippingLabelColor,
    buttonLabelColor, setButtonLabelColor,
    buttonBgLabelColor, setButtonBgLabelColor,
    
    // UI state
    modalOpen, setModalOpen,
    deleteIndex, setDeleteIndex,
    isSubmitting, setIsSubmitting,
  };
}