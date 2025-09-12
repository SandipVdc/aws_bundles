import React from 'react';
import {
  Card,
  BlockStack,
  Text,
  InlineStack,
  Thumbnail,
  Badge,
  Box,
  Divider,
  Select,
  Button,
} from '@shopify/polaris';
import { ShimmerBox } from '../skeleton/ShimmerSkeleton';

export function BreakProductItem({
  product,
  detail,
  renderVariantOptions,
  colors,
  subscribeEnabled,
  percentSavings,
  buttonLabelColor,
  buttonBgLabelColor,
}) {
  const {
    productLabelColor,
    productPriceColor,
    productDiscountColor,
    productDiscountBg,
    productDiscountPriceColor,
    productCardBg,
    productCardBorder,
  } = colors;

  const formatPrice = (price) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(price);
  };

  const calculateDiscountedPrice = (originalPrice, quantity, discount, discountType) => {
    let discountedPrice = originalPrice;
    
    if (discountType === "fixed") {
      discountedPrice = Math.max(0, originalPrice - parseFloat(discount || 0));
    } else if (discountType === "percent") {
      discountedPrice = originalPrice * (1 - parseFloat(discount || 0) / 100);
    }
    
    return discountedPrice * parseInt(quantity || 1);
  };

  return (
    <InlineStack gap="400">
      

      {/* Quantity Options */}
      {product.quantities && product.quantities.length > 0 && (
        
        <BlockStack gap="300">
          {(() => {
            const qty = product.quantities[0]; // only take the first quantity item
            const totalOriginalPrice = (detail?.price || 0) * parseInt(qty.quantity || 1);
            const totalDiscountedPrice = calculateDiscountedPrice(
              detail?.price || 0,
              qty.quantity,
              qty.discount,
              qty.discountType
            );
            const savings = totalOriginalPrice - totalDiscountedPrice;

            return (
              <Card background="bg-surface-secondary" padding="400" gap="300">
                {/* Header Row */}
                <Box style={{padding: "8px 8px",}} padding="300">
                  <InlineStack align="space-between">
                    <Text variant="headingMd" fontWeight="bold">
                      <span style={{ color: productLabelColor }}>
                        Buy {qty.quantity}, save {qty.discountType === 'percent' ? `${qty.discount}%` : `$${qty.discount}`}
                      </span>
                    </Text>
                    <Badge tone="success" background="bg-success-subdued">
                      <span style={{ color: productDiscountColor }}>
                        {qty.discountType === 'percent' ? `${qty.discount}% OFF` : `$${qty.discount} OFF`}
                      </span>
                    </Badge>
                  </InlineStack>
                </Box>
                {/* Product Header */}
                <BlockStack padding="400">
                <Card background="bg-surface" padding="400">
                  <InlineStack gap="300" align="start">
                    <Thumbnail
                      source={detail?.primaryImage || "https://cdn.shopify.com/s/files/1/0757/9955/files/placeholder-images-product-1_large.png"}
                      alt={detail?.title || product.name}
                      size="small"
                    />
                    <BlockStack gap="100">
                      <Text variant="bodyMd" fontWeight="medium">
                        <span style={{ color: productLabelColor }}>
                          {detail?.title || product.name}
                        </span>
                      </Text>
                      <Text variant="bodySm" tone="subdued">
                        <span style={{ color: productPriceColor }}>
                          {formatPrice(detail?.price || 0)}
                        </span>
                      </Text>
                    </BlockStack>
                  </InlineStack>
                </Card>
                </BlockStack>
                <BlockStack gap="300" padding="400">
                  {/* Variant Selectors - Only show if options exist and are not just a single title */}
                  {detail.options && detail.options.length > 1 || (detail.options && detail.options.length === 1 && detail.options[0]?.name !== 'Title') ? (
                    <BlockStack gap="200">
                      <Text variant="bodyMd" alignment='center' fontWeight="medium" >
                        <span style={{ color: productLabelColor, padding: '10px'}}>Select Your Item</span>
                      </Text>
                      
                      <BlockStack gap="200">
                        {Array.from({ length: parseInt(qty.quantity) }, (_, itemIndex) => (
                          <Box key={itemIndex}>
                            <Card background="bg-surface" padding="300">
                              <BlockStack gap="200">
                                <Text variant="bodySm" fontWeight="medium">
                                  <span style={{ color: productLabelColor }}>
                                    Item #{itemIndex + 1}
                                  </span>
                                </Text>
                                {detail.options && renderVariantOptions(
                                  `product-${detail.id}-qty-${qty.quantity}-item-${itemIndex}`, 
                                  detail.options
                                )}
                              </BlockStack>
                            </Card>
                          </Box>
                        ))}
                      </BlockStack>
                    </BlockStack>
                  ) : null}
                  {/* Pricing Section */}
                  <div style={{padding: "8px 8px",}} padding="300">
                    <BlockStack align="space-between">
                      { totalDiscountedPrice <= 0 ? (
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
                            <InlineStack gap="200" align-items="center" align="space-between" padding="400" style={{paddingTop: '10px'}}>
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
                  </div>
                </BlockStack>
              </Card>
            );
          })()}
        </BlockStack>
      )}

    </InlineStack>
  );
} 