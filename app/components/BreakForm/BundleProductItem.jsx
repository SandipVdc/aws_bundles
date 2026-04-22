// BundleProductItem.jsx
import {
    Box,
    BlockStack,
    InlineStack,
    Thumbnail,
    Text,
    Badge,
    TextField
  } from "@shopify/polaris";
  import { useState } from "react";
  import React from "react";

  function BundleProductItemComponent({ product, detail, renderVariantOptions, bundleType, discount2, discount3, discount4, colors }) {
    const [showDiscount, setShowDiscount] = useState(false);
    const [quantity, setQuantity] = useState(2);
    return (
      <Box padding="300" borderWidth="050" borderRadius="200" style={{
        backgroundColor: colors?.productCardBg,
        border: `2px solid ${colors?.productCardBorder}`,
        padding: '10px',
        borderRadius: '10px'
      }}>
        <BlockStack gap="300">
          <InlineStack gap="400" align="start" blockAlignment="start">
            <Box width="64px">
              <Thumbnail
                source={detail.primaryImage}
                alt={detail.title}
                size="large"
              />
            </Box>
            <BlockStack gap="200" align="start">
              <Text variant="bodyMd" fontWeight="semibold" breakWord>
                <span style={{ color: colors?.productLabelColor }}>{detail.title}</span>
              </Text>
              {bundleType === 'ai' ? (
                <InlineStack align="left" gap="200"  width="100px" >
                   <Text fontWeight="medium">
                    <span style={{ color: colors?.productPriceColor }}>
                      {isNaN(parseFloat(detail?.discountedPrice)) ? `$${detail.price}` : `$${parseFloat(detail.discountedPrice).toFixed(2)}`}
                    </span>
                  </Text>

                  {/* Strike-through original price only if valid */}
                  {parseFloat(detail?.discountedPrice) < parseFloat(detail?.price) &&
                    !isNaN(parseFloat(detail?.price)) && (
                      <Text textDecorationLine="line-through">
                        <span style={{ color: colors?.productDiscountPriceColor }}>
                          ${parseFloat(detail.price).toFixed(2)}
                        </span>
                      </Text>
                  )}
                  </InlineStack>
              ) : (
                <InlineStack gap="200" align="center">
                  {product.discount > 0 && (
                    <span
                    style={{
                      backgroundColor: colors?.productDiscountBg,
                      color: colors?.productDiscountColor,
                      padding: "2px 6px",
                      borderRadius: "4px",
                      fontSize: "12px",
                      display: "inline-block"
                    }}
                  >
                    {product.discount}
                    {product.discountType === "fixed" ? " $" : " %"} Off
                  </span>
                  )}

                  {/* Price display with check */}
                  <Text fontWeight="medium">
                    <span style={{ color: colors?.productPriceColor }}>
                      {isNaN(parseFloat(detail?.discountedPrice)) ? `$${detail.price}` : `$${parseFloat(detail.discountedPrice).toFixed(2)}`}
                    </span>
                  </Text>

                  {/* Strike-through original price only if valid */}
                  {parseFloat(detail?.discountedPrice) < parseFloat(detail?.price) &&
                    !isNaN(parseFloat(detail?.price)) && (
                      <Text textDecorationLine="line-through">
                        <span style={{ color: colors?.productDiscountPriceColor }}>
                          ${parseFloat(detail.price).toFixed(2)}
                        </span>
                      </Text>
                  )}
                </InlineStack>

              )}

            </BlockStack>
          </InlineStack>

          {/* Render variant options for static bundles if options exist */}
          { detail.options && renderVariantOptions(`product-${detail.id}`, detail.options)}
        </BlockStack>
        <div>
          hello
        </div>
      </Box>
    );
  }

  export const BundleProductItem = React.memo(BundleProductItemComponent);
  