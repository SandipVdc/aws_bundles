// app/components/BundleBreakPreview.jsx
import { Text, Card, BlockStack, Box, InlineStack, Badge } from "@shopify/polaris";
import { useState, useEffect } from "react";
import { BundlePreview } from "./BreakForm/BundlePreview";

export default function BundleBreakPreview({ bundle, getProduct, currency = 'USD' }) {
  const [loading, setLoading] = useState(false);
  const [productData, setProductData] = useState([]);

  useEffect(() => {
    const initializeProductData = async () => {
      try {
        if (getProduct) {
          console.log('BundleBreakPreview: getProduct received:', getProduct);
          console.log('BundleBreakPreview: getProduct length:', getProduct?.length);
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
    if (id === 'random') {
      const getRandomProduct = () => {
        const randomIndex = Math.floor(Math.random() * productData.length);
        return productData[randomIndex];
      };
      return getRandomProduct();
    }
  
    // Try to find product by different ID formats
    let foundProduct = null;
    
    // Helper function to extract numeric ID from Shopify global ID
    const extractNumericId = (gid) => {
      if (typeof gid === 'string' && gid.includes('gid://')) {
        return gid.split('/').pop();
      }
      return gid;
    };
    
    // First try exact string match
    foundProduct = productData.find(p => String(p.id) === String(id));
    
    // If not found, try shopifyId
    if (!foundProduct) {
      foundProduct = productData.find(p => String(p.shopifyId) === String(id));
    }
    
    // If still not found, try productId
    if (!foundProduct) {
      foundProduct = productData.find(p => String(p.productId) === String(id));
    }
    
    // If still not found, try comparing numeric parts of Shopify global IDs
    if (!foundProduct) {
      const numericId = extractNumericId(id);
      foundProduct = productData.find(p => {
        const productNumericId = extractNumericId(p.id);
        return String(productNumericId) === String(numericId);
      });
    }
    
    // If still not found, try comparing with shopifyId (numeric part)
    if (!foundProduct) {
      const numericId = extractNumericId(id);
      foundProduct = productData.find(p => {
        const productNumericId = extractNumericId(p.shopifyId);
        return String(productNumericId) === String(numericId);
      });
    }
    
    if (!foundProduct) {
      console.warn(`Product not found for ID: ${id}`, { 
        productDataLength: productData.length,
        sampleProductIds: productData.slice(0, 3).map(p => ({ id: p.id, shopifyId: p.shopifyId, productId: p.productId }))
      });
    }
    
    return foundProduct || null;
  };
  
  

  if (!bundle) {
    return (
      <Card padding="400">
        <Text>No break data available</Text>
      </Card>
    );
  }
  // Extract color settings from bundle
  const colorSettings = bundle.colorSettings || {};
  const colors = {
    cardBg: colorSettings.cardBg || "#ffffff",
    cardBorder: colorSettings.cardBorder || "#e1e3e5",
    titleColor: colorSettings.titleColor || "#000000",
    bundleLabelBg: colorSettings.bundleLabelBg || "#ff6b6b",
    bundleLabelColor: colorSettings.bundleLabelColor || "#ffffff",
    productCardBg: colorSettings.productCardBg || "#ffffff",
    productCardBorder: colorSettings.productCardBorder || "#e1e3e5",
    productLabelColor: colorSettings.productLabelColor || "#000000",
    productPriceColor: colorSettings.productPriceColor || "#000000",
    productDiscountColor: colorSettings.productDiscountColor || "#ff6b6b",
    productDiscountBg: colorSettings.productDiscountBg || "#fff5f5",
    freeShippingCardBg: colorSettings.freeShippingCardBg || "#f8f9fa",
    freeShippingLabelColor: colorSettings.freeShippingLabelColor || "#666666",
    buttonLabelColor: colorSettings.buttonLabelColor || "#ffffff",
    buttonBgLabelColor: colorSettings.buttonBgLabelColor || "#007cba",
  };

  // Transform break products to match expected format
  const transformedProducts = bundle.products?.map(product => ({
    ...product,
    productId: product.shopifyId || product.productId,
    quantities: product.quantities || []
  })) || [];
  
  console.log('BundleBreakPreview: bundle received:', bundle);
  console.log('BundleBreakPreview: bundle.products:', bundle.products);
  console.log('BundleBreakPreview: transformedProducts:', transformedProducts);

  return (
    <BlockStack>
      {!loading && transformedProducts.length > 0 && (
          <BundlePreview
            currency={currency}
            title={bundle.title}
            freeShippingEnabled={bundle.freeShipping}
            subscribeEnabled={bundle.subscribeEnabled}
            percentSavings={bundle.percentSavings}
            labelOption={bundle.labelOption}
            customLabel={bundle.customLabel || ""}
            cardBg={colors.cardBg}
            cardBorder={colors.cardBorder}
            titleColor={colors.titleColor}
            bundleLabelBg={colors.bundleLabelBg}
            bundleLabelColor={colors.bundleLabelColor}
            productCardBg={colors.productCardBg}
            productCardBorder={colors.productCardBorder}
            productLabelColor={colors.productLabelColor}
            productPriceColor={colors.productPriceColor}
            productDiscountColor={colors.productDiscountColor}
            productDiscountBg={colors.productDiscountBg}
            freeShippingCardBg={colors.freeShippingCardBg}
            freeShippingLabelColor={colors.freeShippingLabelColor}
            buttonLabelColor={colors.buttonLabelColor}
            buttonBgLabelColor={colors.buttonBgLabelColor}
            products={transformedProducts}
            getProductById={getProductById}
        />
      )}

      {/* Fallback when no product data is available */}
      {!loading && transformedProducts.length === 0 && (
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
              <span style={{ color: "#666", fontWeight: "500" }}>Break Preview</span>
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