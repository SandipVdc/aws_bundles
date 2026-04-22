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
  import { formatPrice } from "../../utils/currency";

  function BundleProductItemComponent({ product, detail, renderVariantOptions, bundleType, discount2, discount3, discount4, colors, currency = 'USD' }) {
    const [showDiscount, setShowDiscount] = useState(false);
    const [quantity, setQuantity] = useState(2);
    return (
      <Box padding="300" borderWidth="050" borderRadius="200" style={{
        //backgroundColor:'#fff',
        backgroundColor: colors?.cardBg,
        // backgroundColor: colors?.productCardBg,
        // border: `2px solid ${colors?.productCardBorder}`,
        padding: '10px',
        // borderRadius: '10px'
        // border:"none"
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
                //<InlineStack align="left" gap="200"  width="100px" >
                  <BlockStack gap="100">
                  <Text fontWeight="medium">
                    <span style={{ color: colors?.productPriceColor }}>
                      {isNaN(parseFloat(detail?.discountedPrice)) ? formatPrice(detail.price, currency) : formatPrice(parseFloat(detail.discountedPrice), currency)}
                    </span>
                  </Text>

                  {/* Strike-through original price only if valid */}
                  {parseFloat(detail?.discountedPrice) < parseFloat(detail?.price) &&
                    !isNaN(parseFloat(detail?.price)) && (
                      <Text textDecorationLine="line-through">
                        <span style={{ color: colors?.productDiscountPriceColor }}>
                          {formatPrice(parseFloat(detail.price), currency)}
                        </span>
                      </Text>
                  )}
                  </BlockStack>
              ) : (
                //<InlineStack gap="200" align="center">
                <BlockStack gap="100">  
                {/* {product.discount > 0 && (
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
                  )} */}
                  {parseFloat(detail?.discountedPrice) < parseFloat(detail?.price) &&
                    !isNaN(parseFloat(detail?.price)) && (
                      <Text textDecorationLine="line-through">
                        <span style={{ color: colors?.productDiscountPriceColor }}>
                          {formatPrice(parseFloat(detail.price), currency)}
                        </span>
                      </Text>
                  )}
                  {/* Price display with check */}
                  <Text fontWeight="medium">
                    <span style={{ color: colors?.productPriceColor }}>
                      {isNaN(parseFloat(detail?.discountedPrice)) ? formatPrice(detail.price, currency) : formatPrice(parseFloat(detail.discountedPrice), currency)}
                    </span>
                  </Text>

                  {/* Strike-through original price only if valid */}
                  
                </BlockStack>

              )}

            </BlockStack>
          </InlineStack>

          {/* Render variant options for static bundles if options exist */}
          { detail.options && renderVariantOptions(`product-${detail.id}`, detail.options)}
        </BlockStack>
         
      </Box>

    );
  }

  export const BundleProductItem = React.memo(BundleProductItemComponent);
  