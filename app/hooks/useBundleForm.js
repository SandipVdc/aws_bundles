import { useState, useEffect } from "react";

export function useBundleForm(existingBundle, allProducts) {
  // Form state
  const [formTitle, setFormTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [status, setStatus] = useState("Active");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [bundleType, setBundleType] = useState("static");
  const [freeShippingEnabled, setFreeShippingEnabled] = useState(false);
  const [subscribeEnabled, setSubscribeEnabled] = useState("enable");
  const [percentSavings, setPercentSavings] = useState("");
  const [labelOption, setLabelOption] = useState("most");
  const [customLabel, setCustomLabel] = useState("");
  const [placement, setPlacement] = useState("selectedProducts");
  const [selectedItems, setSelectedItems] = useState([]);
  const [strategies, setStrategies] = useState([]);
  const [maxBundles, setMaxBundles] = useState("");
  const [discount2, setDiscount2] = useState("");
  const [discount3, setDiscount3] = useState("");
  const [discount4, setDiscount4] = useState("");
  const [freeGiftEnabled, setFreeGiftEnabled] = useState(false);
  const [giftSearch, setGiftSearch] = useState("");
  const [giftOptions, setGiftOptions] = useState([]);
  const [loadingGiftOptions, setLoadingGiftOptions] = useState(false);
  const [selectedGiftId, setSelectedGiftId] = useState([]);
  const [freeGift, setFreeGift] = useState(null);

  // Bundle-level: when total variant options > 3, user chooses exactly 3 (keys like "Product A - Size")
  const [selectedBundleOptionKeys, setSelectedBundleOptionKeys] = useState([]);

  // Multiple images for bundle product (Shopify admin)
  const [bundleImageUrls, setBundleImageUrls] = useState([]);

  // Static bundle products
  const [products, setProducts] = useState([
    {
      id: 1,
      name: "",
      productId: "",
      discount: "",
      discountType: "percent",
      suggestions: [],
      loading: false,
      selectedOptionNames: [],
    }
  ]);

  // UI state
  const [modalOpen, setModalOpen] = useState(false);
  const [deleteIndex, setDeleteIndex] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Color state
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
  const [freeShippingCardBg, setFreeShippingCardBg] = useState("#f0f8ff");
  const [freeShippingLabelColor, setFreeShippingLabelColor] = useState("#0066cc");
  const [freeGiftLabelColor, setFreeGiftLabelColor] = useState("#E20000");
  const [freeGiftCardBg, setFreeGiftCardBg] = useState("#EBD4D3");
  const [freeGiftCardBorder, setFreeGiftCardBorder] = useState("#E20000");
  const [buttonLabelColor, setButtonLabelColor] = useState("#FFFFFF");
  const [buttonBgLabelColor, setButtonBgLabelColor] = useState("#E20000");

  // Load existing bundle data
  useEffect(() => {
    if (existingBundle) {
      setFormTitle(existingBundle.title);
      setSubtitle(existingBundle.subtitle || "");
      setStatus(existingBundle.status);
      setStartDate(existingBundle.startDate ? existingBundle.startDate.split('T')[0] : "");
      setEndDate(existingBundle.endDate ? existingBundle.endDate.split('T')[0] : "");
      setBundleType(existingBundle.bundleType);
      setLabelOption(existingBundle.labelOption || "most");
      setCustomLabel(existingBundle.customLabel || "");
      setFreeShippingEnabled(existingBundle.freeShipping);
      setFreeGiftEnabled(existingBundle.freeGiftEnabled);
      setSubscribeEnabled(existingBundle.subscribeEnabled ? "enable" : "disable");
      setPercentSavings(existingBundle.percentSavings?.toString() || "");
      setPlacement(existingBundle.placement || "selectedProducts");
      setMaxBundles(existingBundle.maxBundles?.toString() || "");
      setDiscount2(existingBundle.discount2?.toString() || "");
      setDiscount3(existingBundle.discount3?.toString() || "");
      setDiscount4(existingBundle.discount4?.toString() || "");
      // Parse aiStrategies from JSON string to array
      let parsedStrategies = [];
      if (existingBundle.aiStrategies) {
        try {
          if (typeof existingBundle.aiStrategies === 'string') {
            parsedStrategies = JSON.parse(existingBundle.aiStrategies);
          } else if (Array.isArray(existingBundle.aiStrategies)) {
            parsedStrategies = existingBundle.aiStrategies;
          }
        } catch (e) {
          console.warn('Failed to parse aiStrategies:', e);
          parsedStrategies = [];
        }
      }
      setStrategies(parsedStrategies);
      
      if (existingBundle.selectedItems) {
        try {
          setSelectedItems(existingBundle.selectedItems);
        } catch (e) {
          console.error("Error parsing selectedItems:", e);
        }
      }

      // Load colors from colorSettings JSON
      if (existingBundle.colorSettings) {
        const colors = existingBundle.colorSettings;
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
        setFreeShippingCardBg(colors.freeShippingCardBg || "#f0f8ff");
        setFreeShippingLabelColor(colors.freeShippingLabelColor || "#0066cc");
        setFreeGiftLabelColor(colors.freeGiftLabelColor || "#E20000");
        setFreeGiftCardBg(colors.freeGiftCardBg || "#EBD4D3");
        setFreeGiftCardBorder(colors.freeGiftCardBorder || "#E20000");
        setButtonLabelColor(colors.buttonLabelColor || "#FFFFFF");
        setButtonBgLabelColor(colors.buttonBgLabelColor || "#E20000");
      } else {
        // Fallback to old individual color fields if colorSettings doesn't exist
        setCardBg(existingBundle.cardBg || "#FFFFFF");
        setCardBorder(existingBundle.cardBorder || "#e1e3e5");
        setTitleColor(existingBundle.titleColor || "#303030");
        setSubtitleColor(existingBundle.subtitleColor || "#303030");
        setBundleLabelBg(existingBundle.bundleLabelBg || "#EBD4D3");
        setBundleLabelColor(existingBundle.bundleLabelColor || "#E20000");
        setProductCardBg(existingBundle.productCardBg || "#FFFFFF");
        setProductCardBorder(existingBundle.productCardBorder || "#707070");
        setProductLabelColor(existingBundle.productLabelColor || "#E20000");
        setProductPriceColor(existingBundle.productPriceColor || "#000000");
        setProductDiscountColor(existingBundle.productDiscountColor || "#E20000");
        setProductDiscountBg(existingBundle.productDiscountBg || "#EBD4D3");
        setProductDiscountPriceColor(existingBundle.productDiscountPriceColor || "#E20000");
        setFreeShippingCardBg(existingBundle.freeShippingCardBg || "#f0f8ff");
        setFreeShippingLabelColor(existingBundle.freeShippingLabelColor || "#0066cc");
        setFreeGiftLabelColor(existingBundle.freeGiftLabelColor || "#E20000");
        setFreeGiftCardBg(existingBundle.freeGiftCardBg || "#EBD4D3");
        setFreeGiftCardBorder(existingBundle.freeGiftCardBorder || "#E20000");
        setButtonLabelColor(existingBundle.buttonLabelColor || "#FFFFFF");
        setButtonBgLabelColor(existingBundle.buttonBgLabelColor || "#E20000");
      }

      // Bundle-level option keys (for static bundles with >3 total options)
      if (existingBundle.selectedBundleOptionKeys && Array.isArray(existingBundle.selectedBundleOptionKeys)) {
        setSelectedBundleOptionKeys(existingBundle.selectedBundleOptionKeys);
      } else {
        setSelectedBundleOptionKeys([]);
      }

      // Bundle images for Shopify product
      if (existingBundle.bundleImageUrls && Array.isArray(existingBundle.bundleImageUrls)) {
        setBundleImageUrls(existingBundle.bundleImageUrls);
      } else {
        setBundleImageUrls([]);
      }

      // Load products for static bundles
      if (existingBundle.bundleType === "static" && existingBundle.products?.length > 0) {
        const loadedProducts = existingBundle.products.map((p, index) => ({
          id: index + 1,
          name: p.name,
          productId: p.shopifyId,
          discount: p.discount?.toString() || "",
          discountType: p.discountType || "percent",
          suggestions: [],
          loading: false,
          selectedOptionNames: Array.isArray(p.selectedOptionNames) ? p.selectedOptionNames : [],
        }));
        
        // Ensure minimum 2 products
        while (loadedProducts.length < 2) {
          loadedProducts.push({
            id: loadedProducts.length + 1,
            name: "",
            productId: "",
            discount: "",
            discountType: "percent",
            suggestions: [],
            loading: false,
            selectedOptionNames: [],
          });
        }
        
        setProducts(loadedProducts);
      }

      // Load free gift
      if (existingBundle.freeGiftId) {
        const gift = allProducts.find(p => p.id === existingBundle.freeGiftId);
        if (gift) {
          setFreeGift(gift);
          setGiftSearch(gift.title);
          setSelectedGiftId([gift.id]);
        }
      }
    }
  }, [existingBundle, allProducts]);

  return {
    // Form state
    formTitle, setFormTitle,
    subtitle, setSubtitle,
    status, setStatus,
    startDate, setStartDate,
    endDate, setEndDate,
    bundleType, setBundleType,
    freeShippingEnabled, setFreeShippingEnabled,
    subscribeEnabled, setSubscribeEnabled,
    percentSavings, setPercentSavings,
    labelOption, setLabelOption,
    customLabel, setCustomLabel,
    placement, setPlacement,
    selectedItems, setSelectedItems,
    strategies, setStrategies,
    maxBundles, setMaxBundles,
    discount2, setDiscount2,
    discount3, setDiscount3,
    discount4, setDiscount4,
    freeGiftEnabled, setFreeGiftEnabled,
    giftSearch, setGiftSearch,
    giftOptions, setGiftOptions,
    loadingGiftOptions, setLoadingGiftOptions,
    selectedGiftId, setSelectedGiftId,
    freeGift, setFreeGift,
    products, setProducts,
    selectedBundleOptionKeys, setSelectedBundleOptionKeys,
    bundleImageUrls, setBundleImageUrls,
    // Color state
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
    freeGiftLabelColor, setFreeGiftLabelColor,
    freeGiftCardBg, setFreeGiftCardBg,
    freeGiftCardBorder, setFreeGiftCardBorder,
    buttonLabelColor, setButtonLabelColor,
    buttonBgLabelColor, setButtonBgLabelColor,
    
    // UI state
    modalOpen, setModalOpen,
    deleteIndex, setDeleteIndex,
    isSubmitting, setIsSubmitting,
  };
}