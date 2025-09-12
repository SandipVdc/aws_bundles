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
import { PlusIcon } from "@shopify/polaris-icons";
import { disable } from "@shopify/app-bridge/actions/LeaveConfirmation";
import { BundleProductItem } from "./BundleProductItem";
import { ShimmerBox } from "../skeleton/ShimmerSkeleton";
export function BundlePreview({
  title,
  subtitle,
  labelOption,
  products,
  getProductById,
  freeGiftEnabled,
  selectedGift,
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
}) {
  const [productDetails, setProductDetails] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedVariants, setSelectedVariants] = useState({});
  const [totalDiscountedPrice, setTotalDiscountedPrice] = useState(0);
  const [totalOriginalPrice, setTotalOriginalPrice] = useState(0);
  const [giftProductDetail, setGiftProductDetail] = useState(null);
  const [aiProductDetail, setAiProductDetail] = useState([]);

  const labelOptions = [
    { label: "None", value: "bundle" },
    { label: "Most Popular", value: "most" },
    { label: "Best Value", value: "best" },
    { label: "Custom", value: "custom" },
  ];

  const getLabelText = (value) =>
    labelOptions.find((opt) => opt.value === value)?.label || null;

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

          if (product.discountType === "fixed") {
            discountedPrice = Math.max(0, originalPrice - parseFloat(product.discount || 0));
          } else if (product.discountType === "percent") {
            discountedPrice = originalPrice * (1 - parseFloat(product.discount || 0) / 100);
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
  
  const fetchaiProductDetail = async (maxBundles) => {
    setAiProductDetail([]);
    if(maxBundles >= 6) return;
    try {
      const count = maxBundles ;
      const details = [];
  
      for (let i = 0; i < count; i++) {
        const aiDetail = await getProductById('random');
        details.push(aiDetail);
      }
  
      setAiProductDetail(details);
    } catch (error) {
      console.error("Error fetching gift products:", error);
      setAiProductDetail([]);
    }
  };
  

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
        <BlockStack key={option.name} gap="100">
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
  }, [products, getProductById]);

  useEffect(() => {
    fetchaiProductDetail(maxBundles);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [maxBundles]);

  useEffect(() => {
    fetchGiftDetail();
  }, [freeGiftEnabled, selectedGift, getProductById]);

  return (
    <div style={{ 
      backgroundColor: cardBg,
      border: `1px solid ${cardBorder || '#e1e3e5'}`,
      borderRadius: '8px',
      padding: '16px',
      boxShadow: '0 1px 3px rgba(0, 0, 0, 0.1)',
      width: '100%'
    }}>
      <div style={{ position: "relative", display: "inline-block" }}>
        {labelOption !== "custom" && labelOption !== "bundle" && (
          <div
            style={{
              position: "absolute",
              top: "-10px",
              right: "-10px",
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
        )}

        <BlockStack gap="400" padding="400">
          {/* Header */}
          <BlockStack gap="100">
          {loading ? (
            <ShimmerBox width="50%" height="32px" borderRadius="6px" />
          ) : title ? (
            <Text variant="headingLg" as="h2" tone="strong">
              <span style={{ color: titleColor }}>{title}</span>
            </Text>
          ) :  <ShimmerBox width="50%" height="30px" borderRadius="6px" />}


            {loading ? (
              <ShimmerBox width="70%" height="16px" borderRadius="4px" />
            ) : subtitle ? (
              <Text variant="bodyMd" tone="subdued">
                <span style={{ color: subtitleColor }}>{subtitle}</span>
              </Text>
            ) : <ShimmerBox width="70%" height="16px" borderRadius="4px" />}
          </BlockStack>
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
                        width="48px"
                        height="48px"
                        borderWidth="050"
                        background="bg-surface"
                        padding="200"
                        shadow="md"
                        style={{
                          display: "flex",
                          justifyContent: "center",
                          alignItems: "center",
                          margin: "0 auto",
                          paddingBottom: '0.5rem',
                        }}
                      >
                        <svg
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
                        </svg>
                      </Box>
                    )}
                    <BundleProductItem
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
              {(aiProductDetail || []).map((product, index) => {
                return (
                  <div key={product.id}>
                    {index > 0 && (
                      <Box
                        width="48px"
                        height="48px"
                        borderWidth="050"
                        borderRadius="200"
                        background="bg-surface"
                        padding="200"
                        shadow="md"
                        style={{
                          display: "flex",
                          justifyContent: "center",
                          alignItems: "center",
                          margin: "0 auto",
                          paddingBottom: '0.5rem',
                        }}
                      >
                        <svg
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
                        </svg>
                      </Box>
                    )}
                    <BundleProductItem
                      product={product}
                      detail={product}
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
          {/* Gift Section */}
          {freeGiftEnabled && giftProductDetail?.id && (
            <>
             <InlineStack align="center" blockAlign="center">
                <Text variant="headingMd" tone="strong"><span style={{color: freeGiftLabelColor}}>🎁 Free Gift Included</span></Text>
              </InlineStack>

              <Box
                padding="300"
                borderWidth="050"
                borderRadius="200"
                background="bg-surface-success-subdued"
                style={{
                  backgroundColor: freeGiftCardBg,
                  border: `2px solid ${freeGiftCardBorder}`,
                  padding: '10px',
                  borderRadius: '10px'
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
                      <InlineStack gap="200">
                        <span
                          style={{
                            backgroundColor: productDiscountBg,
                            color: productDiscountColor,
                            padding: "2px 6px",
                            borderRadius: "4px",
                            fontSize: "12px",
                            display: "inline-block"
                          }}
                        >
                          Free
                        </span>
                        {giftProductDetail.price && (
                          <Text tone="subdued" textDecorationLine="line-through">
                            <span style={{color: productDiscountPriceColor}}>${giftProductDetail.price}</span>
                          </Text>
                        )}
                      </InlineStack>
                    </BlockStack>
                  </InlineStack>

                  {renderVariantOptions(`gift-${giftProductDetail.id}`, giftProductDetail.options)}
                </BlockStack>
              </Box>
            </>
          )}

          <Divider />
          {bundleType == 'static' && (
            <BlockStack align="space-between">
              {loading || totalDiscountedPrice <= 0 ? (
                // 💠 Skeletons while loading or no price yet
                <InlineStack gap="200" align="left" padding="400">
                  <ShimmerBox width="80px" height="24px" borderRadius="6px" />
                  <ShimmerBox width="120px" height="36px" borderRadius="6px" />
                </InlineStack>
              ) : (
                // ✅ Real content when data is ready
                <>
                  <InlineStack gap="200" align="space-between" padding="400">
                  <Text variant="bodyLg" fontWeight="bold">
                    <span style={{color: productPriceColor}}>
                    {!isNaN(parseFloat(totalDiscountedPrice)) && parseFloat(totalDiscountedPrice) > 0
                      ? `$${parseFloat(totalDiscountedPrice).toFixed(2)}`
                      : `$${parseFloat(totalOriginalPrice).toFixed(2)}`}</span>
                  </Text>
                    {totalOriginalPrice > totalDiscountedPrice && (
                      <BlockStack gap="200">
                        <span
                          style={{
                            backgroundColor: productDiscountBg,
                            color: productDiscountColor,
                            padding: "2px 6px",
                            borderRadius: "4px",
                            fontSize: "12px",
                            display: "inline-block"
                          }}
                        >
                          {(
                            ((totalOriginalPrice - totalDiscountedPrice) / totalOriginalPrice) *
                            100
                          ).toFixed(0)}
                          % Off
                        </span>
                      </BlockStack>
                    )}
                    <button
                      style={{
                        backgroundColor: buttonBgLabelColor,
                        color: buttonLabelColor,
                        padding: "8px 16px",
                        borderRadius: "6px",
                        border: "none",
                        fontSize: "14px",
                        fontWeight: "500",
                        cursor: "pointer",
                        display: "inline-block"
                      }}
                    >
                      Add to cart
                    </button>
                  </InlineStack>
                  {subscribeEnabled !== "disable" &&	percentSavings > 0 && (
                    <div style={{ paddingTop: '10px' }}>
                    <InlineStack gap="200" align="space-between" padding="400" style={{paddingTop: '10px'}}>
                      <Text variant="bodyLg" fontWeight="bold">
                        <span style={{color: productPriceColor}}>${(
                          totalDiscountedPrice -
                          (totalDiscountedPrice * percentSavings) / 100
                        ).toFixed(2)}</span>
                      </Text>
                      <BlockStack gap="200">
                        <span
                          style={{
                            backgroundColor: productDiscountBg,
                            color: productDiscountColor,
                            padding: "2px 6px",
                            borderRadius: "4px",
                            fontSize: "12px",
                            display: "inline-block"
                          }}
                        >
                          {percentSavings}% Off
                        </span>
                      </BlockStack>
                      <button
                        style={{
                          backgroundColor: buttonLabelColor,
                          color: buttonBgLabelColor,
                          padding: "8px 16px",
                          borderRadius: "6px",
                          border: "none",
                          fontSize: "14px",
                          fontWeight: "500",
                          cursor: "pointer",
                          display: "inline-block"
                        }}
                      >
                        Subscribe
                      </button>
                    </InlineStack>
                    </div>
                  )}
                </>
              )}
            </BlockStack>
          )}
          {bundleType == 'ai' && (
            <BlockStack align="space-between">
                <>
                  <InlineStack gap="200" align="space-between" padding="400">
                      <BlockStack gap="200">
                        <Text variant="bodyLg" fontWeight="bold">
                          <span style={{color: productPriceColor}}>${totalDiscountedPrice}</span>
                        </Text>
                      </BlockStack>
                    <button
                      style={{
                        backgroundColor: buttonBgLabelColor,
                        color: buttonLabelColor,
                        padding: "8px 16px",
                        borderRadius: "6px",
                        border: "none",
                        fontSize: "14px",
                        fontWeight: "500",
                        cursor: "pointer",
                        display: "inline-block"
                      }}
                    >
                      Add to cart
                    </button>
                  </InlineStack>
                  {subscribeEnabled !== "disable" && percentSavings > 0 && (
                    <div style={{ paddingTop: '10px' }}>
                    <InlineStack gap="200" align="space-between" padding="400">
                      <Text variant="bodyLg" fontWeight="bold">
                        <span style={{color: productPriceColor}}>${(
                          totalDiscountedPrice -
                          (totalDiscountedPrice * percentSavings) / 100
                        ).toFixed(2)}</span>
                      </Text>
                      <BlockStack gap="200">
                        <span
                          style={{
                            backgroundColor: productDiscountBg,
                            color: productDiscountColor,
                            padding: "2px 6px",
                            borderRadius: "4px",
                            fontSize: "12px",
                            display: "inline-block"
                          }}
                        >
                          {percentSavings}% Off
                        </span>
                      </BlockStack>
                      <button
                        style={{
                          backgroundColor: buttonLabelColor,
                          color: buttonBgLabelColor,
                          padding: "8px 16px",
                          borderRadius: "6px",
                          border: "none",
                          fontSize: "14px",
                          fontWeight: "500",
                          cursor: "pointer",
                          display: "inline-block"
                        }}
                      >
                        Subscribe
                      </button>
                    </InlineStack></div>
                  )}
                </>
            </BlockStack>
          )}
        </BlockStack>
      </div>
    </div>
  );
}
