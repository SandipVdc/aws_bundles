import { Card, BlockStack, Text, InlineStack, Badge, Box, Thumbnail } from "@shopify/polaris";
import { BundlePreview } from "./BundleForm/BundlePreview";
import { useEffect, useState } from "react";

export default function BundleCollectionPreview({ bundle, getProduct }) {
  const [productData, setProductData] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const initializeProductData = async () => {
      try {
        if (getProduct) {
          setProductData(getProduct);
        }
      } catch (error) {
        console.error('Error initializing product data:', error);
        setProductData([]);
      } finally {
        setLoading(false);
      }
    };

    initializeProductData();
  }, [getProduct]);

  const getProductById = async (id) => {
    if (!productData || productData.length === 0) {
      return null;
    }
    
    if (id === 'random') {
      const randomIndex = Math.floor(Math.random() * productData.length);
      return productData[randomIndex] || null;
    }
    return productData.find(p => p.id === id) || null;
  };

  if (!bundle) return null;

  // Extract color settings from bundle
  const colorSettings = bundle.colorSettings || {};
  const colors = {
    cardBg: colorSettings.cardBg || "#ffffff",
    cardBorder: colorSettings.cardBorder || "#e1e3e5",
    titleColor: colorSettings.titleColor || "#202223",
    subtitleColor: colorSettings.subtitleColor || "#6d7175",
    productCardBg: colorSettings.productCardBg || "#ffffff",
    productCardBorder: colorSettings.productCardBorder || "#e1e3e5",
    productLabelColor: colorSettings.productLabelColor || "#202223",
    productPriceColor: colorSettings.productPriceColor || "#202223",
    productDiscountColor: colorSettings.productDiscountColor || "#bf0711",
    productDiscountBg: colorSettings.productDiscountBg || "#ff6b35",
    productDiscountPriceColor: colorSettings.productDiscountPriceColor || "#bf0711",
    freeGiftLabelColor: colorSettings.freeGiftLabelColor || "#008060",
    freeGiftCardBg: colorSettings.freeGiftCardBg || "#008060",
    freeGiftCardBorder: colorSettings.freeGiftCardBorder || "#e1e3e5",
    buttonLabelColor: colorSettings.buttonLabelColor || "#ffffff",
    buttonBgLabelColor: colorSettings.buttonBgLabelColor || "#bf0711",
    bundleLabelBg: colorSettings.bundleLabelBg || "#ff6b35",
    bundleLabelColor: colorSettings.bundleLabelColor || "#ffffff",
  };

  // Transform bundle products for BundlePreview
  const transformedProducts = bundle.products?.map(product => ({
    shopifyId: product.shopifyId,
    productId: product.shopifyId,
    name: product.name,
    discount: product.discount,
    discountType: product.discountType,
  })) || [];

  // Transform free gift data
  const freeGift = bundle.freeGiftId ? {
    id: bundle.freeGiftId,
    title: "Free Gift Product" // This would need to be fetched from product data
  } : null;

  return (
    <BlockStack>
          {!loading && productData.length > 0 && (
            <BundlePreview
              title={bundle.title}
              subtitle={bundle.subtitle || ""}
              labelOption={bundle.labelOption || "bundle"}
              products={transformedProducts}
              getProductById={getProductById}
              freeGiftEnabled={bundle.freeGiftEnabled || false}
              selectedGift={freeGift}
              subscribeEnabled={bundle.subscribeEnabled ? "enable" : "disable"}
              percentSavings={bundle.percentSavings || 0}
              bundleType={bundle.bundleType || "static"}
              discount2={bundle.discount2 || 0}
              discount3={bundle.discount3 || 0}
              discount4={bundle.discount4 || 0}
              maxBundles={bundle.maxBundles || 3}
              {...colors}
            />
          )}

          {/* Fallback when no product data is available */}
          {!loading && productData.length === 0 && (
            <Box
              padding="300"
              background="bg-surface-secondary"
              borderRadius="200"
              borderWidth="025"
              style={{
                backgroundColor: "#f8f9fa",
                border: "1px solid #e1e3e5",
                borderRadius: "8px",
                padding: "12px"
              }}
            >
              <BlockStack gap="200" align="center">
                <Text variant="bodySm" tone="subdued" alignment="center">
                  <span style={{ color: "#666", fontWeight: "500" }}>Bundle Preview</span>
                </Text>
              </BlockStack>
            </Box>
          )}

          {/* Loading state */}
          {loading && (
            <Box
              padding="300"
              background="bg-surface-secondary"
              borderRadius="200"
              borderWidth="025"
              style={{
                backgroundColor: "#f8f9fa",
                border: "1px solid #e1e3e5",
                borderRadius: "8px",
                padding: "12px"
              }}
            >
              <BlockStack gap="200" align="center">
                <Text variant="bodySm" tone="subdued" alignment="center">
                  <span style={{ color: "#666", fontWeight: "500" }}>Loading Bundle Preview...</span>
                </Text>
              </BlockStack>
            </Box>
          )}
    </BlockStack>
  );
} 