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
import { formatPrice } from '../../utils/currency';
import plusImage from "../../routes/bundle-ai/assets/Plus2x.png";


export function BreakProductItem({
  currency = 'USD',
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
    productCardBorder
  } = colors;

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
    <div style={{ width: "100%" }}>
      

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
              
              <div>
                
                {/* Header Row */}
                {/* <Box style={{padding: "8px 8px",}} padding="300">
                  <InlineStack align="space-between">
                    <Text variant="headingMd" fontWeight="bold">
                      <span style={{ color: productLabelColor }}>
                        Buy {qty.quantity}, save {qty.discountType === 'percent' ? `${qty.discount}%` : formatPrice(qty.discount, currency)}
                      </span>
                    </Text>
                    <Badge tone="success" background="bg-success-subdued">
                      <span style={{ color: productDiscountColor }}>
                        {qty.discountType === 'percent' ? `${qty.discount}% OFF` : `${formatPrice(qty.discount, currency)} OFF`}
                      </span>
                    </Badge>
                  </InlineStack>
                </Box> */}
                {/* Product Header */}
                
                <BlockStack padding="400">
                  
                <div style={{ 
                    border: `1px solid ${productCardBorder}`, 
                    borderRadius: '8px', 
                    padding: '12px',
                    backgroundColor: productCardBg
                  }}>      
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
                     <Text variant="bodySm" fontWeight="bold">
                        <span style={{ color: productDiscountColor }}>
                          {formatPrice(totalDiscountedPrice > 0 ? totalDiscountedPrice : totalOriginalPrice)}
                        </span>
                      </Text>
                      {totalOriginalPrice > totalDiscountedPrice && (
                        <Text variant="bodySm">
                          <span style={{ color: productPriceColor, textDecoration: 'line-through' }}>
                            {formatPrice(totalOriginalPrice)}
                          </span>
                        </Text>
                        )}
                        
                    </BlockStack>
                    
                  </InlineStack>
                  </div>
                  <div style={{ borderBottom: `1px solid #e1e3e5`, margin: '10px 8px' }} />
                </BlockStack>
                
                <BlockStack gap="300" padding="400">
                  {/* Variant Selectors - Only show if options exist and are not just a single title */}
                  {detail.options && detail.options.length > 1 || (detail.options && detail.options.length === 1 && detail.options[0]?.name !== 'Title') ? (
                   <BlockStack gap="200">
                   <Text variant="bodyMd" alignment="start" fontWeight="medium">
                     <span style={{ color: productLabelColor }}>
                       Select variants
                     </span>
                   </Text>
                 
                   <BlockStack gap="300">
                     {Array.from({ length: parseInt(qty.quantity) }, (_, itemIndex) => (
                       <BlockStack key={itemIndex} gap="200">
                 
                         {/* Plus icon between products */}
                         {itemIndex > 0 && (
                           <InlineStack align="center">
                             <img src={plusImage} alt="plus" width={20} height={20} />
                           </InlineStack>
                         )}
                 
                         {/* Product title */}
                         <Text variant="bodySm" fontWeight="medium">
                           <span style={{ color: productLabelColor }}>
                             {itemIndex + 1}. {detail.title}
                           </span>
                         </Text>
                 
                         {/* Variant options */}
                         {detail.options && renderVariantOptions(
                           `product-${detail.id}-qty-${qty.quantity}-item-${itemIndex}`,
                           detail.options
                         )}
                 
                       </BlockStack>
                     ))}
                   </BlockStack>
                 </BlockStack>
                  ) : null}
                </BlockStack>
                {/* Pricing Section */}
                
              </div>
              
            );
          })()}
        </BlockStack>
      )}
      
    </div>
  );
} 