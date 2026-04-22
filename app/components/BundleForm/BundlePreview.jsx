// File: app/components/BundleForm/BundlePreview.jsx

import { useEffect, useState, useCallback } from "react";
import {
  Card,
  BlockStack,
  Text,
  InlineStack,
  Thumbnail,
  Badge,
  Button,
  Box,
  Divider,
  Icon,
} from "@shopify/polaris";
import { disable } from "@shopify/app-bridge/actions/LeaveConfirmation";
import { BundleProductItem } from "./BundleProductItem";
import { ShimmerBox } from "../skeleton/ShimmerSkeleton";
import { formatPrice } from "../../utils/currency";
import plusImage from "../../routes/bundle-ai/assets/Plus2x.png";

export function BundlePreview({
  currency = 'USD',
  title,
  subtitle,
  labelOption,
  customLabel = "",
  products,
  getProductById,
  freeGiftEnabled,
  selectedGift,
  freeShippingEnabled = false,
  freeShippingCardBg = "#f0f8ff",
  freeShippingLabelColor = "#0066cc",
  subscribeEnabled,
  percentSavings,
  bundleType,
  discount2,
  discount3,
  discount4,
  maxBundles,
  cardBg,
  cardBorder,
  titleColor,
  subtitleColor,
  bundleLabelBg,
  bundleLabelColor,
  productCardBg,
  productCardBorder,
  productLabelColor,
  productPriceColor,
  productDiscountColor,
  productDiscountBg,
  productDiscountPriceColor,
  freeGiftLabelColor,
  freeGiftCardBg,
  freeGiftCardBorder,
  buttonLabelColor,
  buttonBgLabelColor,
  savedAiProducts,
  selectedItems = [],
  strategies = [],
  placement = null,
  disableAiRotation = false,
}) {
  const [productDetails, setProductDetails] = useState([]);
  const [loading, setLoading] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [selectedVariants, setSelectedVariants] = useState({});
  const [totalDiscountedPrice, setTotalDiscountedPrice] = useState(0);
  const [totalOriginalPrice, setTotalOriginalPrice] = useState(0);
  const [giftProductDetail, setGiftProductDetail] = useState(null);
  const [aiProductDetail, setAiProductDetail] = useState([]);
  const [allAiProducts, setAllAiProducts] = useState([]); // Store all fetched products for rotation
  const [rotationIndex, setRotationIndex] = useState(0); // Current rotation index

  const labelOptions = [
    { label: "None", value: "bundle" },
    { label: "Most Popular", value: "most" },
    { label: "Best Value", value: "best" },
    { label: "Custom", value: "custom" },
  ];

  const getLabelText = (value) =>
    value === "custom" ? (customLabel?.trim() || "Custom") : (labelOptions.find((opt) => opt.value === value)?.label || null);

  const fetchProductDetails = async () => {
    if (!products?.length && !aiProductDetail?.length) {
      setProductDetails([]);
      setTotalOriginalPrice(0);
      setTotalDiscountedPrice(0);
      return;
    }
    let products_data = bundleType === 'ai' ? aiProductDetail : products;
    setLoading(true);

    try {
      let discountedTotal = 0;
      let originalTotal = 0;
      const details = await Promise.all(
        products_data.map(async (product) => {
          const id = bundleType === 'ai' ? product.id : product.shopifyId || product.productId;
            
          if (!id) return product;
          const details = await getProductById(id);
          const originalPrice = parseFloat(details.price) || 0;
          let discountedPrice = originalPrice;

          // AI: Discount applies to TOTAL only - products show original price
          if (bundleType !== 'ai') {
            if (product.discountType === "fixed") {
              discountedPrice = Math.max(0, originalPrice - parseFloat(product.discount || 0));
            } else if (product.discountType === "percent") {
              discountedPrice = originalPrice * (1 - parseFloat(product.discount || 0) / 100);
            }
          }

          originalTotal += originalPrice;
          discountedTotal += discountedPrice;
          
          return {
            ...product,
            details: {
              ...details,
              discountedPrice: discountedPrice.toFixed(2),
            },
          };
        })
      );
      // AI: Apply discount to TOTAL only (not per-product)
      if (bundleType === 'ai' && products_data.length > 0) {
        const productCount = products_data.length;
        const bundleDiscount = productCount <= 2 ? (discount2 ?? 0) : productCount === 3 ? (discount3 ?? 0) : (discount4 ?? 0);
        discountedTotal = originalTotal * (1 - parseFloat(bundleDiscount || 0) / 100);
      }
      setProductDetails(details);
      setTotalOriginalPrice(originalTotal.toFixed(2));
      setTotalDiscountedPrice(discountedTotal.toFixed(2));
      
    } catch (error) {
      console.error("Error fetching product details:", error);
      setProductDetails(products);
      setTotalOriginalPrice(0);
      setTotalDiscountedPrice(0);
    } finally {
      setLoading(false);
    }
  };

  const fetchGiftDetail = async () => {
    if (!freeGiftEnabled || !selectedGift?.id) return;

    try {
      const giftDetail = await getProductById(selectedGift.id);
      setGiftProductDetail(giftDetail);
    } catch (error) {
      console.error("Error fetching gift product:", error);
      setGiftProductDetail(null);
    }
  };
  
  const fetchLiveAiProducts = useCallback(async () => {
    const items = Array.isArray(selectedItems) ? selectedItems : [];
    const strats = Array.isArray(strategies) ? strategies : [];
    if (items.length === 0 || strats.length === 0) {
      setAiProductDetail([]);
      setAllAiProducts([]);
      setRotationIndex(0);
      return;
    }
    setAiLoading(true);
    try {
      // Fetch a stable pool size for rotation (independent of "Maximum Bundles")
      const requestedCount = 10;
      const params = new URLSearchParams({
        selectedItems: JSON.stringify(items),
        strategies: JSON.stringify(strats),
        maxBundles: String(Math.min(requestedCount, 30)), // Increased for rotation
      });
      if (placement) params.set('placement', placement);
      const res = await fetch(`/api/ai-bundle-products?${params.toString()}`);
      const data = await res.json();
      if (data?.success && Array.isArray(data.products)) {
        // AI: Discount applies to TOTAL only - no per-product discount
        const productsNoDiscount = data.products.map((p) => ({ ...p, discountType: 'percent', discount: 0 }));
        console.log('Fetched AI products for rotation', {
          totalProducts: productsNoDiscount.length,
          productTitles: productsNoDiscount.map(p => p.title || p.id)
        });
        setAllAiProducts(productsNoDiscount);
        // Show exactly what we got from the API (random 2..5), not a fixed 4.
        setAiProductDetail(productsNoDiscount);
        setRotationIndex(0);
      } else {
        setAiProductDetail([]);
        setAllAiProducts([]);
        setRotationIndex(0);
      }
    } catch (e) {
      console.warn('Failed to fetch AI preview products:', e);
      setAiProductDetail([]);
      setAllAiProducts([]);
      setRotationIndex(0);
    } finally {
      setAiLoading(false);
    }
  }, [selectedItems, strategies, placement, maxBundles]);

  // AI bundle preview: show products based on selected products + AI strategies only
  // When disableAiRotation=true (e.g. BundleCollectionForm): use savedAiProducts only, no fetch, no rotation
  useEffect(() => {
    if (bundleType !== 'ai') return;
    const items = Array.isArray(selectedItems) ? selectedItems : [];
    const strats = Array.isArray(strategies) ? strategies : [];

    if (disableAiRotation && savedAiProducts != null && savedAiProducts !== '') {
      let list = [];
      try {
        if (Array.isArray(savedAiProducts)) list = savedAiProducts;
        else if (typeof savedAiProducts === 'string') list = JSON.parse(savedAiProducts || '[]');
        else if (savedAiProducts && typeof savedAiProducts === 'object') list = Array.isArray(savedAiProducts) ? savedAiProducts : [savedAiProducts];
      } catch (e) { console.warn('Failed to parse savedAiProducts', e); }
      const parsedList = Array.isArray(list) ? list : [];
      setAllAiProducts(parsedList);
      setAiProductDetail(parsedList);
      setRotationIndex(0);
      return;
    }

    if (items.length > 0 && strats.length > 0 && !disableAiRotation) {
      const t = setTimeout(fetchLiveAiProducts, 400);
      return () => clearTimeout(t);
    }
    if (savedAiProducts != null && savedAiProducts !== '' && items.length === 0) {
      let list = [];
      try {
        if (Array.isArray(savedAiProducts)) list = savedAiProducts;
        else if (typeof savedAiProducts === 'string') list = JSON.parse(savedAiProducts || '[]');
        else if (savedAiProducts && typeof savedAiProducts === 'object') list = Array.isArray(savedAiProducts) ? savedAiProducts : [savedAiProducts];
      } catch (e) { console.warn('Failed to parse savedAiProducts', e); }
      const parsedList = Array.isArray(list) ? list : [];
      setAllAiProducts(parsedList);
      setAiProductDetail(parsedList);
    } else if (items.length === 0 || strats.length === 0) {
      setAiProductDetail([]);
      setAllAiProducts([]);
      setRotationIndex(0);
    }
  }, [bundleType, selectedItems, strategies, savedAiProducts, fetchLiveAiProducts, disableAiRotation]);

    // Rotation effect: rotate products every 5 seconds (skip when disableAiRotation=true)
  useEffect(() => {
    if (bundleType !== 'ai' || allAiProducts.length === 0 || disableAiRotation) {
      return;
    }
    
    const displayCount = allAiProducts.length;
    // Only rotate if we have more products than display count
    if (allAiProducts.length <= displayCount) {
      console.log('Rotation skipped: Not enough products', { 
        totalProducts: allAiProducts.length, 
        displayCount 
      });
      return;
    }

    console.log('Starting rotation', { 
      totalProducts: allAiProducts.length, 
      displayCount
    });

    const rotationInterval = setInterval(() => {
      setRotationIndex((prevIndex) => {
        const nextIndex = prevIndex + displayCount;
        // If we've reached the end, wrap around
        if (nextIndex >= allAiProducts.length) {
          console.log('Rotation wrapping around to start');
          return 0;
        }
        console.log('Rotating to index:', nextIndex);
        return nextIndex;
      });
    }, 5000); // Rotate every 5 seconds

    return () => {
      console.log('Clearing rotation interval');
      clearInterval(rotationInterval);
    };
  }, [bundleType, allAiProducts.length, maxBundles, disableAiRotation]);

  // Update displayed products when rotation index changes (skip when disableAiRotation)
  useEffect(() => {
    if (bundleType !== 'ai' || allAiProducts.length === 0 || disableAiRotation) return;
    
    const displayCount = allAiProducts.length;
    const startIndex = rotationIndex;
    const endIndex = Math.min(startIndex + displayCount, allAiProducts.length);
    
    // Get products for current rotation
    let rotatedProducts = allAiProducts.slice(startIndex, endIndex);
    
    // If we're near the end and need more products, wrap around
    if (rotatedProducts.length < displayCount && allAiProducts.length > displayCount) {
      const remaining = displayCount - rotatedProducts.length;
      rotatedProducts = [...rotatedProducts, ...allAiProducts.slice(0, remaining)];
    }
    
    // AI: No per-product discount - products show original price only
    const productsNoDiscount = rotatedProducts.map((p) => ({ ...p, discountType: 'percent', discount: 0 }));
    
    console.log('Updating displayed products', {
      rotationIndex,
      startIndex,
      endIndex,
      productsCount: rotatedProducts.length,
      productTitles: rotatedProducts.map(p => p.title || p.id)
    });
    
    setAiProductDetail(productsNoDiscount);
  }, [rotationIndex, allAiProducts, bundleType, maxBundles, disableAiRotation]);

  const handleVariantChange = (productKey, optionName, value) => {
    setSelectedVariants((prev) => ({
      ...prev,
      [productKey]: {
        ...prev[productKey],
        [optionName]: value,
      },
    }));
  };

  const renderVariantOptions = useCallback((productId, options) =>
    options?.map((option) => {
      const currentVariants = selectedVariants[productId] || {};
      const defaultValue = option.values[0];
      const shouldRender =
        option.values.length > 1 &&
        defaultValue.toLowerCase() !== option.name.toLowerCase();

      if (!shouldRender) return null;

      return (
        <BlockStack key={option.name} gap="100" >
          <Text variant="bodySm" fontWeight="medium">
            <span style={{color: productLabelColor}}>{option.name}:</span>
          </Text>
          <InlineStack gap="100" wrap >
            {option.values.map((value) => {
              const isSelected = (currentVariants[option.name] || defaultValue) === value;
              return (
                <label
                  key={value}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "3px",
                    padding: "2px 3px",
                    border: `1px solid ${productCardBorder}`,
                    cursor: "pointer",
                    backgroundColor: isSelected ? productDiscountBg : "transparent",
                    fontSize: "7px",
                    color: isSelected ? productDiscountColor : productLabelColor,
                  }}
                >
                  <input
                    type="radio"
                    name={`${productId}-${option.name}`}
                    value={value}
                    checked={isSelected}
                    onChange={() =>
                      handleVariantChange(productId, option.name, value)
                    }
                    style={{ 
                      accentColor: productDiscountColor, 
                      cursor: "pointer", 
                      fontSize: "7px", 
                      width: "10px", 
                      margin: "0px" 
                    }}
                  />
                  {value}
                </label>
              );
            })}
          </InlineStack>
        </BlockStack>
      );
    }), [selectedVariants, productLabelColor, productCardBorder, productDiscountBg, productDiscountColor]);

  useEffect(() => {
    fetchProductDetails();
  }, [products, getProductById, bundleType, aiProductDetail, discount2, discount3, discount4]);

  useEffect(() => {
    fetchGiftDetail();
  }, [freeGiftEnabled, selectedGift, getProductById]);

  const aiTierProductCount =
    bundleType === "ai"
      ? (aiProductDetail?.length || savedAiProducts?.length || products?.length || 0)
      : 0;
  const aiTierDiscount =
    aiTierProductCount <= 2
      ? parseFloat(discount2 || 0)
      : aiTierProductCount === 3
        ? parseFloat(discount3 || 0)
        : parseFloat(discount4 || 0);
  const aiTierLabel = aiTierProductCount <= 2 ? "Buy 2" : (aiTierProductCount === 3 ? "Buy 3" : "Buy 4");
  const showAiTier = bundleType === "ai" && aiTierDiscount > 0;

  return (

    <div style={{ 
      //  backgroundColor: 'white',
       backgroundColor: cardBg,
      border: `1px solid black`,
      borderRadius: '8px',
      // padding: '12px',
      boxShadow: '0 1px 3px rgba(0, 0, 0, 0.1)',
      width: '100%'
    }}>

      <div style={{ position: "relative", display: "block" , width:"100%" }}>
      {labelOption !== "bundle" && (labelOption !== "custom" || customLabel?.trim()) && (
  <div style={{ position: "absolute", top: "-17px", right: "9px", display: "flex", alignItems: "flex-start" }}>
    
    {/* ✅ Left Triangle */}
    <div
      style={{
        width: 0,
        height: 0,
        borderTop: `16px solid transparent`,
        borderBottom: "0px solid transparent",
        borderRight: '8px solid #575757'
      }}
    />

    {/* ✅ Label */}
    <div
      style={{
        width: "94px",
        backgroundColor: bundleLabelBg,
        color: bundleLabelColor,
        padding: "4px 8px",
        fontSize: "12px",
        fontWeight: "bold",
        borderRadius: "2px",
        zIndex: 1,
      }}
    >
      {getLabelText(labelOption)}
    </div>

  </div>
  
)}

        <BlockStack padding="400">
        {showAiTier && (
            <Box style={{ display: 'flex', flexWrap: 'wrap', gap: '8px 12px', margin: '10px 0', padding: '8px 12px' }}>
              <Text as="span" variant="bodySm" fontWeight="medium" tone="subdued">
                <span style={{ color: productDiscountColor || '#1a5f1a' }}>{aiTierLabel} get {aiTierDiscount}% off</span>
              </Text>
            </Box>
          )}
          {/* Header */}
          <BlockStack gap="100">
{freeShippingEnabled && (
            <Box style={{ backgroundColor: freeShippingCardBg, padding: "4px 12px",marginBottom:"10px",marginTop: (bundleType === "static" || (bundleType === "ai" && !showAiTier)) ? "15px" : "0px" }}>
              <InlineStack align="center" blockAlign="center">
                <Text variant="headingMd" tone="strong">
                <span
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                
                    color: freeShippingLabelColor
                  }}
                >
                  Free Shipping

                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 16 16"
                    width="16"
                    height="16"
                    fill="currentColor"
                  >
                    <path
                      fillRule="evenodd"
                      d="M2 3.25a.75.75 0 0 1 .75-.75h6.991c1.228 0 2.307.814 2.645 1.995l.427 1.494a.25.25 0 0 0 .18.173l1.681.421A1.75 1.75 0 0 1 16 8.276v1.219c0 .71-.424 1.323-1.032 1.597.021.13.032.266.032.403a2.5 2.5 0 1 1-4.988-.25H6.988c.008.082.012.165.012.25a2.5 2.5 0 1 1-4.792-1H1.75a.75.75 0 0 1 0-1.5h2.5c.03 0 .059.002.088.005a2.49 2.49 0 0 1 1.947.745h4.43a2.5 2.5 0 0 1 1.785-.75c.698 0 1.33.286 1.783.748a.25.25 0 0 0 .217-.248v-1.22a.25.25 0 0 0-.19-.242l-1.682-.42a1.75 1.75 0 0 1-1.258-1.217l-.427-1.494a1.25 1.25 0 0 0-1.202-.907H2.75a.75.75 0 0 1-.75-.75zm2.5 9.25a1 1 0 1 0 0-2 1 1 0 0 0 0 2zm8 0a1 1 0 1 0 0-2 1 1 0 0 0 0 2"
                    />
                    <path d="M1.25 6a.75.75 0 0 0 0 1.5h5a.75.75 0 0 0 0-1.5z" />
                  </svg>
                </span>
                </Text>
              </InlineStack>
            </Box>
          )}
          {loading ? (
            <ShimmerBox width="50%" height="32px" borderRadius="6px" />
          ) : title ? (
            <Text variant="headingLg" as="h2" tone="strong" >
              <span style={{ color: titleColor, paddingLeft:"10px",paddingTop:"10px" }}>{title}</span>
            </Text>
          ) :  <ShimmerBox width="50%" height="30px" borderRadius="6px" />}


            {loading ? (
              <ShimmerBox width="70%" height="16px" borderRadius="4px" />
            ) : subtitle ? (
              <Text variant="bodyMd" tone="subdued">
                <span style={{ color: subtitleColor, paddingLeft:"10px",paddingTop:"10px" }}>{subtitle}</span>
              </Text>
            ) : <ShimmerBox width="70%" height="16px" borderRadius="4px" />}
          </BlockStack>

          

          {/* {freeShippingEnabled && (
            <Box style={{ backgroundColor: freeShippingCardBg, padding: "4px 12px", marginBottom: "12px",marginLeft:"-12px",marginRight:"-12px" }}>
              <InlineStack align="center" blockAlign="center">
                <Text variant="headingMd" tone="strong">
                <span
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                
                    color: freeShippingLabelColor
                  }}
                >
                  Free Shipping

                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 16 16"
                    width="16"
                    height="16"
                    fill="currentColor"
                  >
                    <path
                      fillRule="evenodd"
                      d="M2 3.25a.75.75 0 0 1 .75-.75h6.991c1.228 0 2.307.814 2.645 1.995l.427 1.494a.25.25 0 0 0 .18.173l1.681.421A1.75 1.75 0 0 1 16 8.276v1.219c0 .71-.424 1.323-1.032 1.597.021.13.032.266.032.403a2.5 2.5 0 1 1-4.988-.25H6.988c.008.082.012.165.012.25a2.5 2.5 0 1 1-4.792-1H1.75a.75.75 0 0 1 0-1.5h2.5c.03 0 .059.002.088.005a2.49 2.49 0 0 1 1.947.745h4.43a2.5 2.5 0 0 1 1.785-.75c.698 0 1.33.286 1.783.748a.25.25 0 0 0 .217-.248v-1.22a.25.25 0 0 0-.19-.242l-1.682-.42a1.75 1.75 0 0 1-1.258-1.217l-.427-1.494a1.25 1.25 0 0 0-1.202-.907H2.75a.75.75 0 0 1-.75-.75zm2.5 9.25a1 1 0 1 0 0-2 1 1 0 0 0 0 2zm8 0a1 1 0 1 0 0-2 1 1 0 0 0 0 2"
                    />
                    <path d="M1.25 6a.75.75 0 0 0 0 1.5h5a.75.75 0 0 0 0-1.5z" />
                  </svg>
                </span>
                </Text>
              </InlineStack>
            </Box>
          )} */}

          {loading ? (
            <BlockStack gap="300">
              {[...Array(3)].map((_, index) => (
                <BlockStack key={index} gap="200">
                  <ShimmerBox width="100%" height="24px" />
                  <ShimmerBox width="80%" height="16px" />
                  <ShimmerBox width="60%" height="16px" />
                </BlockStack>
              ))}
            </BlockStack>
          ) : bundleType === 'static' ? (
            <BlockStack gap="300">
              {productDetails.map((product, index) => {
                const detail = product.details;
                if (!detail) return null;
                return (
                  <div key={detail.id}>
                    {index > 0 && (
                      <Box
                        style={{
                          display: "flex",
                          justifyContent: "center",
                          alignItems: "center",
                          margin: "0 auto",
                          marginBottom: '0.5rem',
                        }}
                      >  {/* ✅ plus-circle-filled custom SVG */}
                     <img src={plusImage} alt="plus" width={20} height={20} />
                        {/* <svg
                          width="20"
                          height="20"
                          viewBox="0 0 20 20"
                          fill="none"
                          xmlns="http://www.w3.org/2000/svg"
                        >
                          <path
                            d="M10 4V16M4 10H16"
                            stroke={productLabelColor}
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg> */}
                      </Box>
                    )}
                    <BundleProductItem
                      currency={currency}
                      product={product}
                      detail={detail}
                      renderVariantOptions={renderVariantOptions}
                      colors={{
                        productLabelColor: productLabelColor,
                        productPriceColor: productPriceColor,
                        productDiscountColor: productDiscountColor,
                        productDiscountBg: productDiscountBg,
                        productDiscountPriceColor: productDiscountPriceColor,
                        productCardBg: productCardBg,
                        productCardBorder: productCardBorder,
                      }}
                    />
                  </div>
                );
              })}
            </BlockStack>
          ) : bundleType === 'ai' ? (
            <BlockStack gap="300">
              {aiLoading ? (
                <Box padding="400">
                  <InlineStack gap="200">
                    <ShimmerBox width="64px" height="64px" borderRadius="100" />
                    <BlockStack gap="100">
                      <ShimmerBox width="120px" height="16px" borderRadius="4px" />
                      <ShimmerBox width="80px" height="14px" borderRadius="4px" />
                    </BlockStack>
                  </InlineStack>
                  <Text as="p" tone="subdued">Loading preview from AI strategies…</Text>
                </Box>
              ) : (aiProductDetail || []).length === 0 ? (
                <Box padding="400" background="bg-surface-secondary" borderRadius="200">
                  <Text as="p" tone="subdued">
                    Select products above, then add AI strategies (Related, Recently viewed, Frequently bought together, Trending) to see preview here.
                  </Text>
                </Box>
              ) : null}
              {(aiProductDetail || []).map((product, index) => {
                const enriched = productDetails[index]?.details ? productDetails[index] : null;
                const detail = enriched ? enriched.details : product;
                const productProp = enriched || product;
                return (
                  <div key={product.id}>
                    {index > 0 && (
                      <Box
                        style={{
                          display: "flex",
                          justifyContent: "center",
                          alignItems: "center",
                          margin: "0 auto",
                          marginBottom: '0.5rem',
                        }}
                      >
                        <img src={plusImage} alt="plus" width={20} height={20} />
                      </Box>
                    )}
                    <BundleProductItem
                      currency={currency}
                      product={productProp}
                      detail={detail}
                      renderVariantOptions={renderVariantOptions}
                      bundleType={bundleType}
                      discount2={discount2}
                      discount3={discount3}
                      discount4={discount4}
                      colors={{
                        productLabelColor: productLabelColor,
                        productPriceColor: productPriceColor,
                        productDiscountColor: productDiscountColor,
                        productDiscountBg: productDiscountBg,
                        productDiscountPriceColor: productDiscountPriceColor,
                        productCardBg: productCardBg,
                        productCardBorder: productCardBorder,
                      }}
                    />
                  </div>
                );
              })}
            </BlockStack>
          ) : null}
          {/* Gift Section - hidden for AI bundle type */}
          {bundleType !== "ai" && freeGiftEnabled && giftProductDetail?.id && (
            <>
             {/* <InlineStack align="center" blockAlign="center">
                <Text variant="headingMd" tone="strong"><span style={{color: freeGiftLabelColor}}>🎁 Free Gift Included</span></Text>
              </InlineStack> */}
          <div class="freegift" style={{backgroundColor:productDiscountBg, borderRadius:"8px", marginTop:"15px"}}> 
          <div
  style={{
    position: "relative",
    textAlign: "center",
    marginBottom:"15px",
    // margin: "12px -12px",
  }}
>
  <div style={{ border: '1px solid'  }}>
    {/* <Divider /> */}
  </div>

  <span
    style={{
      position: "absolute",
      top: "50%",
      left: "50%",
      transform: "translate(-50%, -50%)",
      backgroundColor: productDiscountBg,
      padding: "2px 12px",
      border: `1px solid ${freeGiftLabelColor}`,
      borderRadius: "4px",
      fontSize: "13px",
      fontWeight: "bold",
      color: freeGiftLabelColor,
      whiteSpace: "nowrap",
    }}
  >
    Free Gift
  </span>
</div>

              <Box
                padding="300"
                borderWidth="050"
                borderRadius="200"
                background="bg-surface-success-subdued"
                style={{
                 //backgroundColor: freeGiftCardBg,
                  //border: `2px solid ${freeGiftCardBorder}`,
                  padding: '10px',
                  // borderRadius: '10px'
                   border:'none'
                }}
              >
                <BlockStack gap="400" align="start">
                  <InlineStack gap="400" align="start">
                    <Box width="64px">
                      <Thumbnail
                        source={giftProductDetail.primaryImage}
                        alt={giftProductDetail.title}
                        size="large"
                      />
                    </Box>
                    <BlockStack gap="100" align="start">
                      <Text fontWeight="semibold">
                        <span style={{ color: productLabelColor }}>{giftProductDetail.title}</span>
                      </Text>
                      <BlockStack gap="0">
                        <span
                          style={{
                            //backgroundColor: productDiscountBg,
                            color: productDiscountColor,
                            borderRadius: "4px",
                            fontSize: "12px",
                            display: "inline-block"
                          }}
                        >
                          Free
                        </span>
                        <Text fontWeight="semibold">
                          <span style={{color: productDiscountColor}}>{formatPrice(0, currency)}</span>
                        </Text>
                      </BlockStack>
                    </BlockStack>
                  </InlineStack>

                  {renderVariantOptions(`gift-${giftProductDetail.id}`, giftProductDetail.options)}
                </BlockStack>
              </Box>
            </div>
            </>
          )}

        </BlockStack>
      </div>  

    </div>

  );

}
// File: app/components/BundleForm/BundlePreview.jsx

// import { useEffect, useState, useCallback } from "react";
// import {
//   Card,
//   BlockStack,
//   Text,
//   InlineStack,
//   Thumbnail,
//   Badge,
//   Button,
//   Box,
//   Divider,
//   Icon,
// } from "@shopify/polaris";
// import { disable } from "@shopify/app-bridge/actions/LeaveConfirmation";
// import { BundleProductItem } from "./BundleProductItem";
// import { ShimmerBox } from "../skeleton/ShimmerSkeleton";
// import { formatPrice } from "../../utils/currency";
// import plusImage from "../../routes/bundle-ai/assets/Plus2x.png";

// export function BundlePreview({
//   currency = 'USD',
//   title,
//   subtitle,
//   labelOption,
//   customLabel = "",
//   products,
//   getProductById,
//   freeGiftEnabled,
//   selectedGift,
//   freeShippingEnabled = false,
//   freeShippingCardBg = "#f0f8ff",
//   freeShippingLabelColor = "#0066cc",
//   subscribeEnabled,
//   percentSavings,
//   bundleType,
//   discount2,
//   discount3,
//   discount4,
//   maxBundles,
//   cardBg,
//   cardBorder,
//   titleColor,
//   subtitleColor,
//   bundleLabelBg,
//   bundleLabelColor,
//   productCardBg,
//   productCardBorder,
//   productLabelColor,
//   productPriceColor,
//   productDiscountColor,
//   productDiscountBg,
//   productDiscountPriceColor,
//   freeGiftLabelColor,
//   freeGiftCardBg,
//   freeGiftCardBorder,
//   buttonLabelColor,
//   buttonBgLabelColor,
//   savedAiProducts,
//   selectedItems = [],
//   strategies = [],
//   placement = null,
//   disableAiRotation = false,
// }) {
//   const [productDetails, setProductDetails] = useState([]);
//   const [loading, setLoading] = useState(false);
//   const [aiLoading, setAiLoading] = useState(false);
//   const [selectedVariants, setSelectedVariants] = useState({});
//   const [totalDiscountedPrice, setTotalDiscountedPrice] = useState(0);
//   const [totalOriginalPrice, setTotalOriginalPrice] = useState(0);
//   const [giftProductDetail, setGiftProductDetail] = useState(null);
//   const [aiProductDetail, setAiProductDetail] = useState([]);
//   const [allAiProducts, setAllAiProducts] = useState([]); // Store all fetched products for rotation
//   const [rotationIndex, setRotationIndex] = useState(0); // Current rotation index

//   const labelOptions = [
//     { label: "None", value: "bundle" },
//     { label: "Most Popular", value: "most" },
//     { label: "Best Value", value: "best" },
//     { label: "Custom", value: "custom" },
//   ];

//   const getLabelText = (value) =>
//     value === "custom" ? (customLabel?.trim() || "Custom") : (labelOptions.find((opt) => opt.value === value)?.label || null);

//   const fetchProductDetails = async () => {
//     if (!products?.length && !aiProductDetail?.length) {
//       setProductDetails([]);
//       setTotalOriginalPrice(0);
//       setTotalDiscountedPrice(0);
//       return;
//     }
//     let products_data = bundleType === 'ai' ? aiProductDetail : products;
//     setLoading(true);

//     try {
//       let discountedTotal = 0;
//       let originalTotal = 0;
//       const details = await Promise.all(
//         products_data.map(async (product) => {
//           const id = bundleType === 'ai' ? product.id : product.shopifyId || product.productId;
            
//           if (!id) return product;
//           const details = await getProductById(id);
//           const originalPrice = parseFloat(details.price) || 0;
//           let discountedPrice = originalPrice;

//           // AI: Discount applies to TOTAL only - products show original price
//           if (bundleType !== 'ai') {
//             if (product.discountType === "fixed") {
//               discountedPrice = Math.max(0, originalPrice - parseFloat(product.discount || 0));
//             } else if (product.discountType === "percent") {
//               discountedPrice = originalPrice * (1 - parseFloat(product.discount || 0) / 100);
//             }
//           }

//           originalTotal += originalPrice;
//           discountedTotal += discountedPrice;
          
//           return {
//             ...product,
//             details: {
//               ...details,
//               discountedPrice: discountedPrice.toFixed(2),
//             },
//           };
//         })
//       );
//       // AI: Apply discount to TOTAL only (not per-product)
//       if (bundleType === 'ai' && products_data.length > 0) {
//         const productCount = products_data.length;
//         const bundleDiscount = productCount <= 2 ? (discount2 ?? 0) : productCount === 3 ? (discount3 ?? 0) : (discount4 ?? 0);
//         discountedTotal = originalTotal * (1 - parseFloat(bundleDiscount || 0) / 100);
//       }
//       setProductDetails(details);
//       setTotalOriginalPrice(originalTotal.toFixed(2));
//       setTotalDiscountedPrice(discountedTotal.toFixed(2));
      
//     } catch (error) {
//       console.error("Error fetching product details:", error);
//       setProductDetails(products);
//       setTotalOriginalPrice(0);
//       setTotalDiscountedPrice(0);
//     } finally {
//       setLoading(false);
//     }
//   };

//   const fetchGiftDetail = async () => {
//     if (!freeGiftEnabled || !selectedGift?.id) return;

//     try {
//       const giftDetail = await getProductById(selectedGift.id);
//       setGiftProductDetail(giftDetail);
//     } catch (error) {
//       console.error("Error fetching gift product:", error);
//       setGiftProductDetail(null);
//     }
//   };
  
//   const fetchLiveAiProducts = useCallback(async () => {
//     const items = Array.isArray(selectedItems) ? selectedItems : [];
//     const strats = Array.isArray(strategies) ? strategies : [];
//     if (items.length === 0 || strats.length === 0) {
//       setAiProductDetail([]);
//       setAllAiProducts([]);
//       setRotationIndex(0);
//       return;
//     }
//     setAiLoading(true);
//     try {
//       // Fetch more products for rotation (increase maxBundles to get variety)
//       // Request more products than needed for rotation
//       const requestedCount = Math.max(Number(maxBundles) || 4, 10); // At least 10 for rotation
//       const params = new URLSearchParams({
//         selectedItems: JSON.stringify(items),
//         strategies: JSON.stringify(strats),
//         maxBundles: String(Math.min(requestedCount, 30)), // Increased for rotation
//       });
//       if (placement) params.set('placement', placement);
//       const res = await fetch(`/api/ai-bundle-products?${params.toString()}`);
//       const data = await res.json();
//       if (data?.success && Array.isArray(data.products)) {
//         // AI: Discount applies to TOTAL only - no per-product discount
//         const productsNoDiscount = data.products.map((p) => ({ ...p, discountType: 'percent', discount: 0 }));
//         console.log('Fetched AI products for rotation', {
//           totalProducts: productsNoDiscount.length,
//           productTitles: productsNoDiscount.map(p => p.title || p.id)
//         });
//         setAllAiProducts(productsNoDiscount);
//         const displayCount = Math.min(Number(maxBundles) || 4, 4);
//         setAiProductDetail(productsNoDiscount.slice(0, displayCount));
//         setRotationIndex(0);
//       } else {
//         setAiProductDetail([]);
//         setAllAiProducts([]);
//         setRotationIndex(0);
//       }
//     } catch (e) {
//       console.warn('Failed to fetch AI preview products:', e);
//       setAiProductDetail([]);
//       setAllAiProducts([]);
//       setRotationIndex(0);
//     } finally {
//       setAiLoading(false);
//     }
//   }, [selectedItems, strategies, placement, maxBundles]);

//   // AI bundle preview: show products based on selected products + AI strategies only
//   // When disableAiRotation=true (e.g. BundleCollectionForm): use savedAiProducts only, no fetch, no rotation
//   useEffect(() => {
//     if (bundleType !== 'ai') return;
//     const items = Array.isArray(selectedItems) ? selectedItems : [];
//     const strats = Array.isArray(strategies) ? strategies : [];

//     if (disableAiRotation && savedAiProducts != null && savedAiProducts !== '') {
//       let list = [];
//       try {
//         if (Array.isArray(savedAiProducts)) list = savedAiProducts;
//         else if (typeof savedAiProducts === 'string') list = JSON.parse(savedAiProducts || '[]');
//         else if (savedAiProducts && typeof savedAiProducts === 'object') list = Array.isArray(savedAiProducts) ? savedAiProducts : [savedAiProducts];
//       } catch (e) { console.warn('Failed to parse savedAiProducts', e); }
//       const parsedList = Array.isArray(list) ? list : [];
//       setAllAiProducts(parsedList);
//       setAiProductDetail(parsedList);
//       setRotationIndex(0);
//       return;
//     }

//     if (items.length > 0 && strats.length > 0 && !disableAiRotation) {
//       const t = setTimeout(fetchLiveAiProducts, 400);
//       return () => clearTimeout(t);
//     }
//     if (savedAiProducts != null && savedAiProducts !== '' && items.length === 0) {
//       let list = [];
//       try {
//         if (Array.isArray(savedAiProducts)) list = savedAiProducts;
//         else if (typeof savedAiProducts === 'string') list = JSON.parse(savedAiProducts || '[]');
//         else if (savedAiProducts && typeof savedAiProducts === 'object') list = Array.isArray(savedAiProducts) ? savedAiProducts : [savedAiProducts];
//       } catch (e) { console.warn('Failed to parse savedAiProducts', e); }
//       const parsedList = Array.isArray(list) ? list : [];
//       setAllAiProducts(parsedList);
//       setAiProductDetail(parsedList);
//     } else if (items.length === 0 || strats.length === 0) {
//       setAiProductDetail([]);
//       setAllAiProducts([]);
//       setRotationIndex(0);
//     }
//   }, [bundleType, selectedItems, strategies, savedAiProducts, fetchLiveAiProducts, disableAiRotation]);

//   // Rotation effect: rotate products every 5 seconds (skip when disableAiRotation=true)
//   useEffect(() => {
//     if (bundleType !== 'ai' || allAiProducts.length === 0 || disableAiRotation) {
//       return;
//     }
    
//     const displayCount = Math.min(Number(maxBundles) || 4, 4);
//     // Only rotate if we have more products than display count
//     if (allAiProducts.length <= displayCount) {
//       console.log('Rotation skipped: Not enough products', { 
//         totalProducts: allAiProducts.length, 
//         displayCount 
//       });
//       return;
//     }

//     console.log('Starting rotation', { 
//       totalProducts: allAiProducts.length, 
//       displayCount
//     });

//     const rotationInterval = setInterval(() => {
//       setRotationIndex((prevIndex) => {
//         const nextIndex = prevIndex + displayCount;
//         // If we've reached the end, wrap around
//         if (nextIndex >= allAiProducts.length) {
//           console.log('Rotation wrapping around to start');
//           return 0;
//         }
//         console.log('Rotating to index:', nextIndex);
//         return nextIndex;
//       });
//     }, 5000); // Rotate every 5 seconds

//     return () => {
//       console.log('Clearing rotation interval');
//       clearInterval(rotationInterval);
//     };
//   }, [bundleType, allAiProducts.length, maxBundles, disableAiRotation]);

//   // Update displayed products when rotation index changes (skip when disableAiRotation)
//   useEffect(() => {
//     if (bundleType !== 'ai' || allAiProducts.length === 0 || disableAiRotation) return;
    
//     const displayCount = Math.min(Number(maxBundles) || 4, 4);
//     const startIndex = rotationIndex;
//     const endIndex = Math.min(startIndex + displayCount, allAiProducts.length);
    
//     // Get products for current rotation
//     let rotatedProducts = allAiProducts.slice(startIndex, endIndex);
    
//     // If we're near the end and need more products, wrap around
//     if (rotatedProducts.length < displayCount && allAiProducts.length > displayCount) {
//       const remaining = displayCount - rotatedProducts.length;
//       rotatedProducts = [...rotatedProducts, ...allAiProducts.slice(0, remaining)];
//     }
    
//     // AI: No per-product discount - products show original price only
//     const productsNoDiscount = rotatedProducts.map((p) => ({ ...p, discountType: 'percent', discount: 0 }));
    
//     console.log('Updating displayed products', {
//       rotationIndex,
//       startIndex,
//       endIndex,
//       productsCount: rotatedProducts.length,
//       productTitles: rotatedProducts.map(p => p.title || p.id)
//     });
    
//     setAiProductDetail(productsNoDiscount);
//   }, [rotationIndex, allAiProducts, bundleType, maxBundles, disableAiRotation]);

//   const handleVariantChange = (productKey, optionName, value) => {
//     setSelectedVariants((prev) => ({
//       ...prev,
//       [productKey]: {
//         ...prev[productKey],
//         [optionName]: value,
//       },
//     }));
//   };

//   const renderVariantOptions = useCallback((productId, options) =>
//     options?.map((option) => {
//       const currentVariants = selectedVariants[productId] || {};
//       const defaultValue = option.values[0];
//       const shouldRender =
//         option.values.length > 1 &&
//         defaultValue.toLowerCase() !== option.name.toLowerCase();

//       if (!shouldRender) return null;

//       return (
//         <BlockStack key={option.name} gap="100" >
//           <Text variant="bodySm" fontWeight="medium">
//             <span style={{color: productLabelColor}}>{option.name}:</span>
//           </Text>
//           <InlineStack gap="100" wrap >
//             {option.values.map((value) => {
//               const isSelected = (currentVariants[option.name] || defaultValue) === value;
//               return (
//                 <label
//                   key={value}
//                   style={{
//                     display: "flex",
//                     alignItems: "center",
//                     gap: "3px",
//                     padding: "2px 3px",
//                     border: `1px solid ${productCardBorder}`,
//                     cursor: "pointer",
//                     backgroundColor: isSelected ? productDiscountBg : "transparent",
//                     fontSize: "7px",
//                     color: isSelected ? productDiscountColor : productLabelColor,
//                   }}
//                 >
//                   <input
//                     type="radio"
//                     name={`${productId}-${option.name}`}
//                     value={value}
//                     checked={isSelected}
//                     onChange={() =>
//                       handleVariantChange(productId, option.name, value)
//                     }
//                     style={{ 
//                       accentColor: productDiscountColor, 
//                       cursor: "pointer", 
//                       fontSize: "7px", 
//                       width: "10px", 
//                       margin: "0px" 
//                     }}
//                   />
//                   {value}
//                 </label>
//               );
//             })}
//           </InlineStack>
//         </BlockStack>
//       );
//     }), [selectedVariants, productLabelColor, productCardBorder, productDiscountBg, productDiscountColor]);

//   useEffect(() => {
//     fetchProductDetails();
//   }, [products, getProductById, bundleType, aiProductDetail, discount2, discount3, discount4]);

//   useEffect(() => {
//     fetchGiftDetail();
//   }, [freeGiftEnabled, selectedGift, getProductById]);


//   return (
//     <BlockStack gap="0">
//       {/* ===== MAIN CARD ===== */}
//       <div style={{ position: "relative", width: "100%" }}>
//         {/* Label sits on top-right border edge of card */}
//         {labelOption !== "bundle" && (labelOption !== "custom" || customLabel?.trim()) && (
//           <div style={{ position: "absolute", top: "-1px", right: "0px", display: "flex", alignItems: "flex-end", zIndex: 2 }}>
//             <div style={{ width: 0, height: 0, borderTop: "14px solid transparent", borderBottom: "0px solid transparent", borderRight: `8px solid #575757` }} />
//             <div style={{ backgroundColor: bundleLabelBg, color: bundleLabelColor, padding: "4px 8px", fontSize: "12px", fontWeight: "bold", borderRadius: "2px 2px 0 0", minWidth: "94px", textAlign: "center" }}>
//               {getLabelText(labelOption)}
//             </div>
//           </div>
//         )}
//         <div style={{ 
//           backgroundColor: cardBg,
//           border: `2px solid ${cardBorder || "#e1e3e5"}`,
//           borderRadius: "8px",
//           width: "100%"
//         }}>
//         <div style={{ position: "relative", display: "block", width: "100%" }}>

//           <BlockStack gap="400" padding="400">
//             {/* Header */}
//             <BlockStack gap="100">
//               {freeShippingEnabled && (
//                 <div style={{ backgroundColor: freeShippingCardBg, padding: "4px 12px", marginBottom: "12px", marginLeft: "-16px", marginRight: "-16px" }}>
//                   <InlineStack align="center" blockAlign="center">
//                     <Text variant="headingMd" tone="strong">
//                       <span style={{ display: "inline-flex", alignItems: "center", gap: "6px", color: freeShippingLabelColor }}>
//                         Free Shipping
//                         <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="16" height="16" fill="currentColor">
//                           <path fillRule="evenodd" d="M2 3.25a.75.75 0 0 1 .75-.75h6.991c1.228 0 2.307.814 2.645 1.995l.427 1.494a.25.25 0 0 0 .18.173l1.681.421A1.75 1.75 0 0 1 16 8.276v1.219c0 .71-.424 1.323-1.032 1.597.021.13.032.266.032.403a2.5 2.5 0 1 1-4.988-.25H6.988c.008.082.012.165.012.25a2.5 2.5 0 1 1-4.792-1H1.75a.75.75 0 0 1 0-1.5h2.5c.03 0 .059.002.088.005a2.49 2.49 0 0 1 1.947.745h4.43a2.5 2.5 0 0 1 1.785-.75c.698 0 1.33.286 1.783.748a.25.25 0 0 0 .217-.248v-1.22a.25.25 0 0 0-.19-.242l-1.682-.42a1.75 1.75 0 0 1-1.258-1.217l-.427-1.494a1.25 1.25 0 0 0-1.202-.907H2.75a.75.75 0 0 1-.75-.75zm2.5 9.25a1 1 0 1 0 0-2 1 1 0 0 0 0 2zm8 0a1 1 0 1 0 0-2 1 1 0 0 0 0 2" />
//                           <path d="M1.25 6a.75.75 0 0 0 0 1.5h5a.75.75 0 0 0 0-1.5z" />
//                         </svg>
//                       </span>
//                     </Text>
//                   </InlineStack>
//                 </div>
//               )}
//               {loading ? (
//                 <ShimmerBox width="50%" height="32px" borderRadius="6px" />
//               ) : title ? (
//                 <Text variant="headingLg" as="h2" tone="strong"><span style={{ color: titleColor }}>{title}</span></Text>
//               ) : <ShimmerBox width="50%" height="30px" borderRadius="6px" />}
//               {loading ? (
//                 <ShimmerBox width="70%" height="16px" borderRadius="4px" />
//               ) : subtitle ? (
//                 <Text variant="bodyMd" tone="subdued"><span style={{ color: subtitleColor }}>{subtitle}</span></Text>
//               ) : <ShimmerBox width="70%" height="16px" borderRadius="4px" />}
//             </BlockStack>

//             {bundleType === "ai" && (parseFloat(discount2) > 0 || parseFloat(discount3) > 0 || parseFloat(discount4) > 0) && (
//               <div style={{ display: "flex", flexWrap: "wrap", gap: "8px 12px", margin: "10px 0", padding: "8px 12px", backgroundColor: productDiscountBg || "#f0f8f0", borderRadius: "6px", border: `1px solid ${cardBorder || "#e0e0e0"}` }}>
//                 {parseFloat(discount2) > 0 && <Text as="span" variant="bodySm" fontWeight="medium" tone="subdued"><span style={{ color: productDiscountColor || "#1a5f1a" }}>Buy 2 get {parseFloat(discount2)}% off</span></Text>}
//                 {parseFloat(discount3) > 0 && <Text as="span" variant="bodySm" fontWeight="medium" tone="subdued"><span style={{ color: productDiscountColor || "#1a5f1a" }}>Buy 3 get {parseFloat(discount3)}% off</span></Text>}
//                 {parseFloat(discount4) > 0 && <Text as="span" variant="bodySm" fontWeight="medium" tone="subdued"><span style={{ color: productDiscountColor || "#1a5f1a" }}>Buy 4+ get {parseFloat(discount4)}% off</span></Text>}
//               </div>
//             )}

//             {/* Products */}
//             {loading ? (
//               <BlockStack gap="300">
//                 {[...Array(3)].map((_, index) => (
//                   <BlockStack key={index} gap="200">
//                     <ShimmerBox width="100%" height="24px" />
//                     <ShimmerBox width="80%" height="16px" />
//                     <ShimmerBox width="60%" height="16px" />
//                   </BlockStack>
//                 ))}
//               </BlockStack>
//             ) : bundleType === "static" ? (
//               <BlockStack gap="300">
//                 {productDetails.map((product, index) => {
//                   const detail = product.details;
//                   if (!detail) return null;
//                   return (
//                     <div key={detail.id}>
//                       {index > 0 && (
//                         <div style={{ display: "flex", justifyContent: "center", alignItems: "center", margin: "0 auto", marginBottom: "0.5rem" }}>
//                           <img src={plusImage} alt="plus" width={20} height={20} />
//                         </div>
//                       )}
//                       <BundleProductItem currency={currency} product={product} detail={detail} renderVariantOptions={renderVariantOptions}
//                         colors={{ productLabelColor, productPriceColor, productDiscountColor, productDiscountBg, productDiscountPriceColor, productCardBg, productCardBorder }} />
//                     </div>
//                   );
//                 })}
//               </BlockStack>
//             ) : bundleType === "ai" ? (
//               <BlockStack gap="300">
//                 {aiLoading ? (
//                   <div style={{ padding: "16px" }}>
//                     <InlineStack gap="200">
//                       <ShimmerBox width="64px" height="64px" borderRadius="100" />
//                       <BlockStack gap="100">
//                         <ShimmerBox width="120px" height="16px" borderRadius="4px" />
//                         <ShimmerBox width="80px" height="14px" borderRadius="4px" />
//                       </BlockStack>
//                     </InlineStack>
//                     <Text as="p" tone="subdued">Loading preview from AI strategies…</Text>
//                   </div>
//                 ) : (aiProductDetail || []).length === 0 ? (
//                   <div style={{ padding: "16px", background: "var(--p-color-bg-surface-secondary)", borderRadius: "8px" }}>
//                     <Text as="p" tone="subdued">Select products above, then add AI strategies (Related, Recently viewed, Frequently bought together, Trending) to see preview here.</Text>
//                   </div>
//                 ) : null}
//                 {(aiProductDetail || []).map((product, index) => {
//                   const enriched = productDetails[index]?.details ? productDetails[index] : null;
//                   const detail = enriched ? enriched.details : product;
//                   const productProp = enriched || product;
//                   return (
//                     <div key={product.id}>
//                       {index > 0 && (
//                         <div style={{ display: "flex", justifyContent: "center", alignItems: "center", margin: "0 auto", marginBottom: "0.5rem" }}>
//                           <img src={plusImage} alt="plus" width={20} height={20} />
//                         </div>
//                       )}
//                       <BundleProductItem currency={currency} product={productProp} detail={detail} renderVariantOptions={renderVariantOptions}
//                         bundleType={bundleType} discount2={discount2} discount3={discount3} discount4={discount4}
//                         colors={{ productLabelColor, productPriceColor, productDiscountColor, productDiscountBg, productDiscountPriceColor, productCardBg, productCardBorder }} />
//                     </div>
//                   );
//                 })}
//               </BlockStack>
//             ) : null}

//             {/* Gift Section - full width color block, no box */}
//             {bundleType !== "ai" && freeGiftEnabled && giftProductDetail?.id && (
//               <BlockStack gap="0">
//                 {/* Free Gift Label - full width divider style */}
//                 <div style={{ position: "relative", textAlign: "center", margin: "4px -16px" }}>
//                   <Divider />
//                   <span style={{ position: "absolute", top: "50%", left: "50%", transform: "translate(-50%, -50%)", backgroundColor: productDiscountBg, padding: "2px 12px", border: `1px solid ${freeGiftLabelColor}`, borderRadius: "4px", fontSize: "13px", fontWeight: "bold", color: freeGiftLabelColor, whiteSpace: "nowrap" }}>
//                     Free Gift
//                   </span>
//                 </div>

//                 {/* Full width color block - no border, no box */}
//                 <div style={{ backgroundColor: freeGiftCardBg, padding: "12px 16px", margin: "0 -16px" }}>
//                   <BlockStack gap="200">
//                     <InlineStack gap="400" align="start">
//                       <Thumbnail source={giftProductDetail.primaryImage} alt={giftProductDetail.title} size="large" />
//                       <BlockStack gap="100" align="start">
//                         <Text fontWeight="semibold"><span style={{ color: productLabelColor }}>{giftProductDetail.title}</span></Text>
//                         <BlockStack gap="0">
//                           <span style={{ color: productDiscountColor, fontSize: "12px", display: "inline-block" }}>Free</span>
//                           <Text fontWeight="semibold"><span style={{ color: productDiscountColor }}>{formatPrice(0, currency)}</span></Text>
//                         </BlockStack>
//                       </BlockStack>
//                     </InlineStack>
//                     {renderVariantOptions(`gift-${giftProductDetail.id}`, giftProductDetail.options)}
//                   </BlockStack>
//                 </div>
//               </BlockStack>
//             )}
//           </BlockStack>
//         </div>
//         </div>
//       </div>

//       {/* ===== BUTTONS - outside the card ===== */}
//       {bundleType === "static" && (
//         <BlockStack gap="0">
//           {loading || totalDiscountedPrice <= 0 ? (
//             <InlineStack gap="200" align="left" padding="400">
//               <ShimmerBox width="80px" height="24px" borderRadius="6px" />
//               <ShimmerBox width="120px" height="36px" borderRadius="6px" />
//             </InlineStack>
//           ) : (
//             <>
//               <InlineStack gap="200" align="space-between" padding="400">
//                 <Text variant="bodyLg" fontWeight="bold">
//                   <span style={{ color: productPriceColor }}>
//                     {!isNaN(parseFloat(totalDiscountedPrice)) && parseFloat(totalDiscountedPrice) > 0
//                       ? formatPrice(parseFloat(totalDiscountedPrice), currency)
//                       : formatPrice(parseFloat(totalOriginalPrice), currency)}
//                   </span>
//                 </Text>
//                 {totalOriginalPrice > totalDiscountedPrice && (
//                   <span style={{ backgroundColor: productDiscountBg, color: productDiscountColor, padding: "2px 6px", borderRadius: "4px", fontSize: "12px", display: "inline-block" }}>
//                     {(((totalOriginalPrice - totalDiscountedPrice) / totalOriginalPrice) * 100).toFixed(0)}% Off
//                   </span>
//                 )}
//                 <button style={{ backgroundColor: buttonBgLabelColor, color: buttonLabelColor, padding: "8px 16px", borderRadius: "6px", border: "none", fontSize: "14px", fontWeight: "500", cursor: "pointer", display: "inline-block" }}>
//                   Add to cart
//                 </button>
//               </InlineStack>
//               {subscribeEnabled !== "disable" && percentSavings > 0 && (
//                 <InlineStack gap="200" align="space-between" padding="400">
//                   <Text variant="bodyLg" fontWeight="bold">
//                     <span style={{ color: productPriceColor }}>{formatPrice(totalDiscountedPrice - (totalDiscountedPrice * percentSavings) / 100, currency)}</span>
//                   </Text>
//                   <span style={{ backgroundColor: productDiscountBg, color: productDiscountColor, padding: "2px 6px", borderRadius: "4px", fontSize: "12px", display: "inline-block" }}>
//                     {percentSavings}% Off
//                   </span>
//                   <button style={{ backgroundColor: buttonLabelColor, color: buttonBgLabelColor, padding: "8px 16px", borderRadius: "6px", border: "none", fontSize: "14px", fontWeight: "500", cursor: "pointer", display: "inline-block" }}>
//                     Subscribe
//                   </button>
//                 </InlineStack>
//               )}
//             </>
//           )}
//         </BlockStack>
//       )}
//       {bundleType === "ai" && (
//         <BlockStack gap="0">
//           <InlineStack gap="200" align="space-between" padding="400">
//             <Text variant="bodyLg" fontWeight="bold">
//               <span style={{ color: productPriceColor }}>{formatPrice(totalDiscountedPrice, currency)}</span>
//             </Text>
//             <button style={{ backgroundColor: buttonBgLabelColor, color: buttonLabelColor, padding: "8px 16px", borderRadius: "6px", border: "none", fontSize: "14px", fontWeight: "500", cursor: "pointer", display: "inline-block" }}>
//               Add to cart
//             </button>
//           </InlineStack>
//           {subscribeEnabled !== "disable" && percentSavings > 0 && (
//             <InlineStack gap="200" align="space-between" padding="400">
//               <Text variant="bodyLg" fontWeight="bold">
//                 <span style={{ color: productPriceColor }}>{formatPrice(totalDiscountedPrice - (totalDiscountedPrice * percentSavings) / 100, currency)}</span>
//               </Text>
//               <span style={{ backgroundColor: productDiscountBg, color: productDiscountColor, padding: "2px 6px", borderRadius: "4px", fontSize: "12px", display: "inline-block" }}>
//                 {percentSavings}% Off
//               </span>
//               <button style={{ backgroundColor: buttonLabelColor, color: buttonBgLabelColor, padding: "8px 16px", borderRadius: "6px", border: "none", fontSize: "14px", fontWeight: "500", cursor: "pointer", display: "inline-block" }}>
//                 Subscribe
//               </button>
//             </InlineStack>
//           )}
//         </BlockStack>
//       )}
//     </BlockStack>
//   );
// }