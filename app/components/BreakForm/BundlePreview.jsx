// File: app/components/BundleForm/BundlePreview.jsx

import { useEffect, useState, useCallback } from "react";
import {
  Card,
  BlockStack,
  Text,
  InlineStack,
  Box,
} from "@shopify/polaris";
import { BreakProductItem } from "./BreakProductItem";
import { ShimmerBox } from "../skeleton/ShimmerSkeleton";

export function BundlePreview({
  title,
  labelOption,
  products,
  getProductById,
  subscribeEnabled,
  percentSavings,
  cardBg,
  cardBorder,
  titleColor,
  bundleLabelBg,
  bundleLabelColor,
  productCardBg,
  productCardBorder,
  productLabelColor,
  productPriceColor,
  productDiscountColor,
  productDiscountBg,
  freeShippingCardBg,
  freeShippingLabelColor,
  buttonLabelColor,
  buttonBgLabelColor,
  freeShippingEnabled
}) {
  const [productDetails, setProductDetails] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedVariants, setSelectedVariants] = useState({});

  const labelOptions = [
    { label: "None", value: "bundle" },
    { label: "Most Popular", value: "most" },
    { label: "Best Value", value: "best" },
    { label: "Custom", value: "custom" },
  ];

  const getLabelText = (value) =>
    labelOptions.find((opt) => opt.value === value)?.label || null;

  const fetchProductDetails = async () => {
    if (!products?.length) {
      setProductDetails([]);
      return;
    }
    
    setLoading(true);

    try {
      let originalTotal = 0;
      let discountedTotal = 0;

      const details = await Promise.all(
        products.map(async (product) => {
          const id = product.shopifyId || product.productId;
          
          console.log('BundlePreview: Processing product:', {
            productId: product.productId,
            shopifyId: product.shopifyId,
            extractedId: id,
            product: product
          });
          
          if (!id) return product;
          
          try {
            const details = await getProductById(id);
            console.log('BundlePreview: getProductById result for ID', id, ':', details);
            
            // Validate price exists and is valid
            const originalPrice = details?.price ? parseFloat(details.price) : 0;
            
            if (isNaN(originalPrice)) {
              console.warn(`Invalid price for product ${id}:`, details?.price);
              return { ...product, details, originalPrice: 0, discountedPrice: 0 };
            }
            
            // Handle quantities for break products
            if (product.quantities && product.quantities.length > 0) {
              const firstQty = product.quantities[0];
              let discountedPrice = originalPrice;
              
              // Validate discount values
              const discount = parseFloat(firstQty.discount || 0);
              const quantity = parseInt(firstQty.quantity || 1);
              
              if (!isNaN(discount)) {
                if (firstQty.discountType === "fixed") {
                  discountedPrice = Math.max(0, originalPrice - discount);
                } else if (firstQty.discountType === "percent") {
                  discountedPrice = originalPrice * (1 - discount / 100);
                }
              }
              
              originalTotal += originalPrice * quantity;
              discountedTotal += discountedPrice * quantity;
              
              return {
                ...product,
                details,
                originalPrice,
                discountedPrice,
                quantities: product.quantities
              };
            } else {
              // Fallback for old structure
              let discountedPrice = originalPrice;
              const discount = parseFloat(product.discount || 0);
              
              if (!isNaN(discount)) {
                if (product.discountType === "fixed") {
                  discountedPrice = Math.max(0, originalPrice - discount);
                } else if (product.discountType === "percent") {
                  discountedPrice = originalPrice * (1 - discount / 100);
                }
              }
              
              originalTotal += originalPrice;
              discountedTotal += discountedPrice;
              
              return {
                ...product,
                details,
                originalPrice,
                discountedPrice
              };
            }
          } catch (error) {
            console.error(`Failed to get product details for ${id}:`, error);
            // Return product with default values on error
            return {
              ...product,
              details: null,
              originalPrice: 0,
              discountedPrice: 0
            };
          }
        })
      );

      setProductDetails(details);
    } catch (error) {
      console.error("Error fetching product details:", error);
    } finally {
      setLoading(false);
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
          
          </BlockStack>
          
          {freeShippingEnabled && (
            
            <Box style={{backgroundColor: freeShippingCardBg, padding: "4px 8px", borderRadius: "2px"}} padding="100" borderRadius="100">
            <InlineStack align="center" blockAlign="center">
              <Text variant="headingMd" tone="strong"><span style={{color: freeShippingLabelColor}}>Free Shipping <span style={{display: "inline-block", transform: "scaleX(-1)"}}> 🚚💨 </span></span>
              </Text>
            </InlineStack>
            </Box>
          )}
          
          {/* Products Section */}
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
          ) : (
            
            <BlockStack gap="300">
              {productDetails.map((product, index) => {
                console.log('product', product);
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
                    <BreakProductItem
                      product={product}
                      detail={detail}
                      renderVariantOptions={renderVariantOptions}
                      colors={{
                        productLabelColor: productLabelColor,
                        productPriceColor: productPriceColor,
                        productDiscountColor: productDiscountColor,
                        productDiscountBg: productDiscountBg,
                        productCardBg: productCardBg,
                        productCardBorder: productCardBorder,
                      }}
                      subscribeEnabled={subscribeEnabled}
                      percentSavings={percentSavings}
                      buttonLabelColor={buttonLabelColor}
                      buttonBgLabelColor={buttonBgLabelColor}
                    />
                  </div>
                );
              })}
            </BlockStack>
          )}
          
        </BlockStack>
      </div>
    </div>
  );
}
