import { Card, BlockStack, Text, InlineStack, Badge, Box, Thumbnail } from "@shopify/polaris";
import { BundlePreview } from "./BundleForm/BundlePreview";
import { useEffect, useState } from "react";

export default function BundleCollectionPreview({ bundle, getProduct, currency = 'USD' }) {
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

  // Parse bundle AI products for lookup (created products not in productData)
  const aiProductsForLookup = (() => {
    if (bundle?.bundleType !== 'ai' || !bundle?.bundleAiProduct) return [];
    try {
      const raw = bundle.bundleAiProduct;
      const list = Array.isArray(raw) ? raw : (typeof raw === 'string' ? JSON.parse(raw || '[]') : (raw && typeof raw === 'object' ? [raw] : []));
      const imgUrl = (p) => {
        const imgs = p.images?.nodes ?? p.images ?? [];
        const arr = Array.isArray(imgs) ? imgs : [];
        const first = arr[0];
        return first?.url ?? p.primaryImage ?? p.image?.url ?? 'https://cdn.shopify.com/s/files/1/0757/9955/files/placeholder-images-product-1_large.png';
      };
      const vlist = (p) => p.variants?.nodes ?? p.variants ?? [];
      return (Array.isArray(list) ? list : []).map(p => ({
        id: p.id || p.shopifyId || p.productId,
        shopifyId: p.id || p.shopifyId || p.productId,
        productId: p.id || p.shopifyId || p.productId,
        title: p.title || p.name || 'Product',
        primaryImage: imgUrl(p),
        price: (vlist(p)[0]?.price) || p.price || '0.00',
        variants: (vlist(p)).map(v => ({
          id: v.id,
          title: v.title || 'Default',
          price: v.price || p.price || '0.00',
          selectedOptions: v.selectedOptions || [],
        })),
      }));
    } catch (e) {
      console.warn('Failed to parse bundleAiProduct for lookup', e);
      return [];
    }
  })();

  const getProductById = async (id) => {
    if (id === 'random') {
      const allProducts = [...(productData || []), ...aiProductsForLookup];
      const randomIndex = Math.floor(Math.random() * Math.max(1, allProducts.length));
      return allProducts[randomIndex] || null;
    }

    const normalizeId = (pid) => {
      if (!pid) return null;
      const s = String(pid);
      return s.includes('/Product/') ? s.split('/Product/')[1] : s;
    };
    const nId = normalizeId(id);

    // First check productData (has images from loader - includes enriched Bundle AI products)
    if (productData && productData.length > 0) {
      const match = productData.find(p =>
        p.id === id || p.shopifyId === id || p.productId === id ||
        normalizeId(p.id) === nId ||
        (typeof id === 'string' && id.includes('/Product/') && (p.id === id || (p.shopifyId && String(p.shopifyId) === nId)))
      );
      if (match) return match;
    }

    // Fallback to bundle AI products (may not have images)
    const aiMatch = aiProductsForLookup.find(p =>
      normalizeId(p.id) === nId || p.id === id || p.shopifyId === id || p.productId === id
    );
    if (aiMatch) return aiMatch;

    return null;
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
    freeShippingCardBg: colorSettings.freeShippingCardBg || "#f0f8ff",
    freeShippingLabelColor: colorSettings.freeShippingLabelColor || "#0066cc",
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

  // Parse aiStrategies from JSON string to array
  let parsedStrategies = [];
  if (bundle.aiStrategies) {
    try {
      if (typeof bundle.aiStrategies === 'string') {
        parsedStrategies = JSON.parse(bundle.aiStrategies);
      } else if (Array.isArray(bundle.aiStrategies)) {
        parsedStrategies = bundle.aiStrategies;
      }
    } catch (e) {
      console.warn('Failed to parse aiStrategies:', e);
      parsedStrategies = [];
    }
  }

  const canShowPreview = !loading && (productData.length > 0 || (bundle?.bundleType === 'ai' && bundle?.bundleAiProduct));

  return (
    <BlockStack>
          {canShowPreview && (
            <BundlePreview
              currency={currency}
              title={bundle.title}
              subtitle={bundle.subtitle || ""}
              freeShippingEnabled={Boolean(bundle.freeShipping)}
              freeShippingCardBg={colors.freeShippingCardBg}
              freeShippingLabelColor={colors.freeShippingLabelColor}
              labelOption={bundle.labelOption || "bundle"}
              customLabel={bundle.customLabel || ""}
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
              selectedItems={bundle.selectedItems || []}
              strategies={parsedStrategies}
              placement={bundle.placement || null}
              savedAiProducts={bundle.bundleAiProduct || bundle.savedAiProducts || null}
              disableAiRotation={true}
              {...colors}
            />
          )}

          {/* Fallback when no product data and no bundle AI products */}
          {!loading && !canShowPreview && (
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