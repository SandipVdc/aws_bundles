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
import plusImage from "../../routes/bundle-ai/assets/Plus2x.png";

export function BundlePreview({
  currency = 'USD',
  title,
  labelOption,
  customLabel = "",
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
    value === "custom" ? (customLabel?.trim() || "Custom") : (labelOptions.find((opt) => opt.value === value)?.label || null);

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
      border: `1px solid black`,
      borderRadius: '8px',
      padding: '10px',
      boxShadow: '0 1px 3px rgba(0, 0, 0, 0.1)',
      width: '100%'
    }}>
      <div style={{ position: "relative"}}>
        
        {/* {labelOption !== "bundle" && (labelOption !== "custom" || customLabel?.trim()) && (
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
        )} */}
        {labelOption !== "bundle" && (labelOption !== "custom" || customLabel?.trim()) && (
      <div style={{ position: "absolute", top: "-25px", right: "0px", display: "flex", alignItems: "flex-start" }}>
        
        {/* Left Triangle */}
        <div
          style={{
            width: 0,
            height: 0,
            borderTop: `15px solid transparent`,
            borderBottom: "0px solid transparent",
            borderRight: `8px solid black`,
          }}
        />

        {/* Label */}
        <div
          style={{
            backgroundColor: bundleLabelBg,
            color: bundleLabelColor,
            padding: "4px 8px",
            fontSize: "12px",
            borderRadius: "2px",
            fontWeight: "bold",
            lineHeight: "16px",
            zIndex: 1,
            whiteSpace: "nowrap",
          }}
        >
          {getLabelText(labelOption)}
        </div>

     

      </div>
    )}

        <BlockStack gap="400" padding="400">
          {/* Header
          <BlockStack gap="100">
          {freeShippingEnabled && (
            
            <Box style={{backgroundColor: freeShippingCardBg, padding: "4px 8px", borderRadius: "2px"}} padding="100" borderRadius="100">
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

    <span style={{ transform: "scaleX(1)", display: "inline-flex" }}>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 16 16"
        width="18"
        height="18"
        fill="currentColor"
      >
        <path
          fillRule="evenodd"
          d="M2 3.25a.75.75 0 0 1 .75-.75h6.991c1.228 0 2.307.814 2.645 1.995l.427 1.494a.25.25 0 0 0 .18.173l1.681.421A1.75 1.75 0 0 1 16 8.276v1.219c0 .71-.424 1.323-1.032 1.597.021.13.032.266.032.403a2.5 2.5 0 1 1-4.988-.25H6.988c.008.082.012.165.012.25a2.5 2.5 0 1 1-4.792-1H1.75a.75.75 0 0 1 0-1.5h2.5c.03 0 .059.002.088.005a2.49 2.49 0 0 1 1.947.745h4.43a2.5 2.5 0 0 1 1.785-.75c.698 0 1.33.286 1.783.748a.25.25 0 0 0 .217-.248v-1.22a.25.25 0 0 0-.19-.242l-1.682-.42a1.75 1.75 0 0 1-1.258-1.217l-.427-1.494a1.25 1.25 0 0 0-1.202-.907H2.75a.75.75 0 0 1-.75-.75zm2.5 9.25a1 1 0 1 0 0-2 1 1 0 0 0 0 2zm8 0a1 1 0 1 0 0-2 1 1 0 0 0 0 2"
        />
        <path d="M1.25 6a.75.75 0 0 0 0 1.5h5a.75.75 0 0 0 0-1.5z" />
      </svg>
    </span>

  </span>
</Text>
            </InlineStack>
            </Box>
          )}
          {loading ? (
            <ShimmerBox width="50%" height="32px" borderRadius="6px" />
          ) : title ? (
            <Text variant="headingLg" as="h2" tone="strong">
              <span style={{ color: titleColor }}>{title}</span>
            </Text>
          ) :  <ShimmerBox width="50%" height="30px" borderRadius="6px" />}
          
          </BlockStack> */}
          {/* Header */}
          {/* Break Header Row */}
{productDetails.length > 0 && productDetails[0]?.quantities?.length > 0 && (() => {
  const qty = productDetails[0].quantities[0];

  return (
    <Box >
      <InlineStack align="space-between">
        <Text variant="headingMd" fontWeight="bold">
          <span style={{ color: productLabelColor }}>
            Buy {qty.quantity}, save{" "}
            {qty.discountType === "percent"
              ? `${qty.discount}%`
              : formatPrice(qty.discount, currency)}
          </span>
        </Text>
{/* 
        <span
          style={{
            backgroundColor: productDiscountBg,
            color: productDiscountColor,
            padding: "2px 6px",
            borderRadius: "4px",
            fontSize: "12px",
          }}
        >
          {qty.discountType === "percent"
            ? `${qty.discount}% OFF`
            : `${formatPrice(qty.discount, currency)} OFF`}
        </span> */}
      </InlineStack>
    </Box>
  );
})()}
          <BlockStack gap="100">
          {freeShippingEnabled && (
            <Box style={{ backgroundColor: freeShippingCardBg, padding: "4px 12px", marginBottom: "12px",marginLeft:"-10px",marginRight:"-10px" }}>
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
            <Text variant="headingLg" as="h2" tone="strong">
              <span style={{ color: titleColor }}>{title}</span>
            </Text>
          ) :  <ShimmerBox width="50%" height="30px" borderRadius="6px" />}

          
           
          </BlockStack>
          {/* {freeShippingEnabled && (
            
            <Box style={{backgroundColor: freeShippingCardBg, padding: "4px 8px", borderRadius: "2px"}} padding="100" borderRadius="100">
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

    <span style={{ transform: "scaleX(1)", display: "inline-flex" }}>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 16 16"
        width="18"
        height="18"
        fill="currentColor"
      >
        <path
          fillRule="evenodd"
          d="M2 3.25a.75.75 0 0 1 .75-.75h6.991c1.228 0 2.307.814 2.645 1.995l.427 1.494a.25.25 0 0 0 .18.173l1.681.421A1.75 1.75 0 0 1 16 8.276v1.219c0 .71-.424 1.323-1.032 1.597.021.13.032.266.032.403a2.5 2.5 0 1 1-4.988-.25H6.988c.008.082.012.165.012.25a2.5 2.5 0 1 1-4.792-1H1.75a.75.75 0 0 1 0-1.5h2.5c.03 0 .059.002.088.005a2.49 2.49 0 0 1 1.947.745h4.43a2.5 2.5 0 0 1 1.785-.75c.698 0 1.33.286 1.783.748a.25.25 0 0 0 .217-.248v-1.22a.25.25 0 0 0-.19-.242l-1.682-.42a1.75 1.75 0 0 1-1.258-1.217l-.427-1.494a1.25 1.25 0 0 0-1.202-.907H2.75a.75.75 0 0 1-.75-.75zm2.5 9.25a1 1 0 1 0 0-2 1 1 0 0 0 0 2zm8 0a1 1 0 1 0 0-2 1 1 0 0 0 0 2"
        />
        <path d="M1.25 6a.75.75 0 0 0 0 1.5h5a.75.75 0 0 0 0-1.5z" />
      </svg>
    </span>

  </span>
</Text>
            </InlineStack>
            </Box>
          )} */}
          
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
                        style={{
                          display: "flex",
                          justifyContent: "center",
                          alignItems: "center",
                          margin: "0 auto",
                          marginBottom: '0.5rem'
                        }}
                      >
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
                    <BreakProductItem
                      currency={currency}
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
