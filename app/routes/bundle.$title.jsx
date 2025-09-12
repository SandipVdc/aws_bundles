// File: app/routes/bundle.$title.jsx
import { useEffect, useState } from "react";
import { json, redirect } from "@remix-run/node";
import { useNavigate, useParams, useLoaderData, useActionData, useSubmit } from "@remix-run/react";
import shopify from "../shopify.server";
import { BundleColorSection } from "../components/BundleColorSection";
import createApp from '@shopify/app-bridge';
import { ResourcePicker } from '@shopify/app-bridge/actions';
import prisma from "../db.server";
import { getAllProductData } from "../utils/auth.server";
import {
  Page,
  Layout,
  Text,
  Card,
  BlockStack,
  Box,
  Banner,
} from "@shopify/polaris";

// Import all our new components
import { BundleTypeSelector } from "../components/BundleForm/BundleTypeSelector";
import { BundleDetails } from "../components/BundleForm/BundleDetails";
import { BundleStatus } from "../components/BundleForm/BundleStatus";
import { AIBundleConfig } from "../components/BundleForm/AIBundleConfig";
import { StaticBundleConfig } from "../components/BundleForm/StaticBundleConfig";
import { FreeGiftConfig } from "../components/BundleForm/FreeGiftConfig";
import { FreeShippingConfig } from "../components/BundleForm/FreeShippingConfig";
import { SubscriptionConfig } from "../components/BundleForm/SubscriptionConfig";
import { LabelConfig } from "../components/BundleForm/LabelConfig";
import { DeleteConfirmationModal } from "../components/BundleForm/DeleteConfirmationModal";
import { BundlePreview } from "../components/BundleForm/BundlePreview";

// Import custom hooks and utilities
import { useBundleForm } from "../hooks/useBundleForm";
import { fetchProductSuggestions, createFormData } from "../utils/bundleFormHelpers";

export const loader = async ({ request, params }) => {
  const { admin } = await shopify.authenticate.admin(request);
  const { title } = params;
  const url = new URL(request.url);
  const search = url.searchParams.get("q") || "";
  const getProduct = await getAllProductData(request);
  
  try {
    
    // Fetch all products
    const response = await admin.graphql(`
      {
        products(first: 100, query: "${search}") {
          nodes {
            id
            title
            variants(first: 1) {
              nodes {
                availableForSale
              }
            }
          }
        }
      }
    `);
  
    const parsed = await response.json();
    const products = parsed.data.products.nodes.map((p) => ({
      id: p.id,
      title: p.title,
      available: p.variants.nodes[0]?.availableForSale || false,
    }));
     // Debug information

    let existingBundle = null;
    if (title && title !== 'new') {
      try {
        existingBundle = await prisma.bundle.findFirst({
          where: { title: decodeURIComponent(title) },
          include: {
            products: true
          }
        });
      } catch (dbError) {
        console.error('Database error:', dbError);
      }
    }

    return json({ products, existingBundle, getProduct });
  } catch (error) {
    console.error('Loader error:', error);
    
    // If it's an authentication error, let it redirect to login
    if (error.message?.includes('session') || error.message?.includes('authenticate')) {
      throw error; // This will trigger the authentication redirect
    }
    
    throw new Response("Error loading data", { status: 500 });
  }
};

export const action = async ({ request }) => {
  console.log('Action triggered');

  // const { admin } = await shopify.authenticate.admin(request);
  const formData = await request.formData();
  const method = request.method;

  console.log('Request Method:', method);

  if (method === "DELETE") {
    const bundleId = formData.get("bundleId");
    console.log('Deleting bundle with ID:', bundleId);
    try {
      await prisma.bundle.delete({
        where: { id: parseInt(bundleId) }
      });
      console.log('Bundle deleted successfully');
              return json({
          success: true,
          message: "Bundle delete successfully!",
          redirectUrl: `/bundle/new`,
        });
    } catch (error) {
      console.error('Delete error:', error);
      return json({ error: "Failed to delete bundle" }, { status: 500 });
    }
  }

  if (method === "POST" || method === "PUT") {
    try {
      const selectedItemsString = formData.get("selectedItems");
      const selectedItems = selectedItemsString ? JSON.parse(selectedItemsString) : [];

      const bundleData = {
        shop: 'bundle-ai.myshopify.com',
        title: formData.get("title"),
        subtitle: formData.get("subtitle"),
        status: formData.get("status"),
        startDate: formData.get("startDate") ? new Date(formData.get("startDate")) : null,
        endDate: formData.get("endDate") ? new Date(formData.get("endDate")) : null,
        bundleType: formData.get("bundleType"),
        labelOption: formData.get("labelOption"),
        customLabel: formData.get("customLabel"),
        freeShipping: formData.get("freeShipping") === "on",
        freeGiftEnabled: formData.get("freeGiftEnabled") === "on",
        freeGiftId: formData.get("freeGiftId") || null,
        subscribeEnabled: formData.get("subscribeEnabled") === "enable",
        percentSavings: formData.get("percentSavings") ? parseFloat(formData.get("percentSavings")) : null,
        placement: formData.get("placement"),
        maxBundles: formData.get("maxBundles") ? parseInt(formData.get("maxBundles")) : null,
        discount2: formData.get("discount2") ? parseFloat(formData.get("discount2")) : null,
        discount3: formData.get("discount3") ? parseFloat(formData.get("discount3")) : null,
        discount4: formData.get("discount4") ? parseFloat(formData.get("discount4")) : null,
        selectedItems: selectedItems,
        aiStrategies: JSON.stringify(formData.getAll("strategies")),
        colorSettings: {
          cardBg: formData.get("cardBg") || "#ffffff",
          cardBorder: formData.get("cardBorder") || "#e1e3e5",
          titleColor: formData.get("titleColor") || "#202223",
          subtitleColor: formData.get("subtitleColor") || "#6d7175",
          productCardBg: formData.get("productCardBg") || "#ffffff",
          productCardBorder: formData.get("productCardBorder") || "#e1e3e5",
          productLabelColor: formData.get("productLabelColor") || "#202223",
          productPriceColor: formData.get("productPriceColor") || "#202223",
          productDiscountColor: formData.get("productDiscountColor") || "#bf0711",
          productDiscountBg: formData.get("productDiscountBg") || "#ff6b35",
          productDiscountPriceColor: formData.get("productDiscountPriceColor") || "#bf0711",
          freeGiftLabelColor: formData.get("freeGiftLabelColor") || "#008060",
          freeGiftCardBg: formData.get("freeGiftCardBg") || "#008060",
          freeGiftCardBorder: formData.get("freeGiftCardBorder") || "#e1e3e5",
          buttonLabelColor: formData.get("buttonLabelColor") || "#ffffff",
          buttonBgLabelColor: formData.get("buttonBgLabelColor") || "#bf0711",
          bundleLabelBg: formData.get("bundleLabelBg") || "#ff6b35",
          bundleLabelColor: formData.get("bundleLabelColor") || "#ffffff",
        },
      };


      const products = JSON.parse(formData.get("products") || "[]");

      let bundle;
      const bundleId = formData.get("id");

      if (bundleId && bundleId !== "1") {
        bundle = await prisma.bundle.update({
          where: { id: parseInt(bundleId) },
          data: {
            ...bundleData,
            updatedAt: new Date()
          }
        });

        if (bundleData.bundleType === "static") {
          console.log('Static bundle - updating products...');
          await prisma.bundleProduct.deleteMany({
            where: { bundleId: bundle.id }
          });

          const validProducts = products.filter(p => p.name && p.productId);
          console.log('Valid products to create:', validProducts);

          for (const product of validProducts) {
            await prisma.bundleProduct.create({
              data: {
                bundleId: bundle.id,
                name: product.name,
                shopifyId: product.productId,
                discount: parseFloat(product.discount) || 0,
                discountType: product.discountType || "percent"
              }
            });
          }
        }

        return json({
          success: true,
          message: "Bundle update successfully!",
          redirectUrl: `/bundle/${encodeURIComponent(bundleData.title)}`,
        });
      } else {
        console.log('Creating new bundle...');
        const createdBundle = await prisma.bundle.create({
          data: {
            ...bundleData,
            products: {
              create: products
                .filter(p => p.productId && p.name)
                .map(p => ({
                  shopifyId: p.productId,
                  name: p.name,
                  discount: parseFloat(p.discount),
                  discountType: p.discountType,
                })),
            },
          },
        });
        console.log('Bundle created:', createdBundle);
        return redirect(`/bundle/${encodeURIComponent(createdBundle.title)}`);
      }
    } catch (error) {
      console.error('Action error:', error);
      return json({ error: "Failed to save bundle" }, { status: 500 });
    }
  }

  console.warn('Invalid method:', method);
  return json({ error: "Invalid method" }, { status: 405 });
};

export default function BundleEditor() {
  const { products, existingBundle } = useLoaderData();
  const { getProduct } = useLoaderData();
  const [productDataa, setProductDataa] = useState(getProduct);
  const actionData = useActionData();
  const [showBanner, setShowBanner] = useState(true);
  const navigate = useNavigate();
  const submit = useSubmit();
  const params = useParams();
  const [productCache, setProductCache] = useState(new Map());
  // Initialize the custom hook
  const {
    // Form state
    formTitle, setFormTitle,
    subtitle, setSubtitle,
    status, setStatus,
    startDate, setStartDate,
    endDate, setEndDate,
    bundleType, setBundleType,
    freeShippingEnabled, setFreeShippingEnabled,
    subscribeEnabled, setSubscribeEnabled,
    percentSavings, setPercentSavings,
    labelOption, setLabelOption,
    customLabel, setCustomLabel,
    placement, setPlacement,
    selectedItems, setSelectedItems,
    strategies, setStrategies,
    maxBundles, setMaxBundles,
    discount2, setDiscount2,
    discount3, setDiscount3,
    discount4, setDiscount4,
    freeGiftEnabled, setFreeGiftEnabled,
    giftSearch, setGiftSearch,
    giftOptions, setGiftOptions,
    loadingGiftOptions, setLoadingGiftOptions,
    selectedGiftId, setSelectedGiftId,
    freeGift, setFreeGift,
    products: bundleProducts, setProducts,
    // Color state
    cardBg, setCardBg,
    cardBorder, setCardBorder,
    titleColor, setTitleColor,
    subtitleColor, setSubtitleColor,
    bundleLabelBg, setBundleLabelBg,
    bundleLabelColor, setBundleLabelColor,
    productCardBg, setProductCardBg,
    productCardBorder, setProductCardBorder,
    productLabelColor, setProductLabelColor,
    productPriceColor, setProductPriceColor,
    productDiscountColor, setProductDiscountColor,
    productDiscountBg, setProductDiscountBg,
    productDiscountPriceColor, setProductDiscountPriceColor,
    freeGiftLabelColor, setFreeGiftLabelColor,
    freeGiftCardBg, setFreeGiftCardBg,
    freeGiftCardBorder, setFreeGiftCardBorder,
    buttonLabelColor, setButtonLabelColor,
    buttonBgLabelColor, setButtonBgLabelColor,
    // UI state
    modalOpen, setModalOpen,
    deleteIndex, setDeleteIndex,
    isSubmitting, setIsSubmitting,
  } = useBundleForm(existingBundle, products);

  // App Bridge setup for resource picker

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const host =
        new URLSearchParams(window.location.search).get("host") ||
        sessionStorage.getItem("shopify-host") ||
        window.__SHOPIFY_HOST__;

      const app = createApp({
        apiKey: import.meta.env.VITE_SHOPIFY_API_KEY,
        host,
        forceRedirect: true
      });

      window.shopifyApp = app;
    }
  }, []);

  useEffect(() => {
    if (actionData) {
      setShowBanner(true);
      const timeout = setTimeout(() => setShowBanner(false), 5000);
      return () => clearTimeout(timeout);
    }
  }, [actionData]);
  
  const getProductById = async (id) => {
    if(id=='random'){
      const getRandomProduct = () => {
        const randomIndex = Math.floor(Math.random() * productDataa.length);
        return productDataa[randomIndex];
      };
      return getRandomProduct();
    }
    return productDataa.find(p => p.id === id);
    try {
      // Check cache first
      if (productCache.has(id)) {
        return productCache.get(id);
      }

      // Encode the product ID for URL
      const encodedId = encodeURIComponent(id);
      const response = await fetch(`/api/product/${encodedId}`,{
        method: "GET",
        credentials: "include",
      });
      console.log('response',response);
      
      if (!response.ok) {
        
        if (response.status === 404) {
          console.warn(`Product with ID ${id} not found`);
          return null;
        }
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const product = await response.json();
      
      // Cache the result
      setProductCache(prev => new Map(prev).set(id, product));
      
      return product;
    } catch (error) {
      console.error("Failed to fetch product by ID:", error);
      return null;
    }
  };

  // Handle product search for bundle products
  const handleProductSearch = async (query, productIndex) => {
    if (!query || query.length < 2) {
      setProducts(prev => prev.map((p, i) => 
        i === productIndex ? { ...p, suggestions: [], loading: false } : p
      ));
      return;
    }

    setProducts(prev => prev.map((p, i) => 
      i === productIndex ? { ...p, loading: true } : p
    ));

    try {
      const suggestions = await fetchProductSuggestions(query, products);
      setProducts(prev => prev.map((p, i) => 
        i === productIndex ? { ...p, suggestions, loading: false } : p
      ));
    } catch (error) {
      console.error('Error fetching suggestions:', error);
      setProducts(prev => prev.map((p, i) => 
        i === productIndex ? { ...p, suggestions: [], loading: false } : p
      ));
    }

   
  };

  // Handle gift product search
  const handleGiftSearch = async (query) => {
    setGiftSearch(query);
    
    if (!query || query.length < 2) {
      setGiftOptions([]);
      return;
    }

    setLoadingGiftOptions(true);
    const suggestions = await fetchProductSuggestions(query, products);
    setGiftOptions(suggestions);
    setLoadingGiftOptions(false);
  };

  // Handle form submission
  const handleSubmit = () => {
    setIsSubmitting(true);
    const formData = createFormData({
      formTitle,
      subtitle,
      status,
      startDate,
      endDate,
      bundleType,
      freeShippingEnabled,
      subscribeEnabled,
      percentSavings,
      labelOption,
      customLabel,
      placement,
      selectedItems,
      strategies,
      maxBundles,
      discount2,
      discount3,
      discount4,
      freeGiftEnabled,
      selectedGiftId,
      products: bundleProducts,
      // Color values only (not setters)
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
    });

    if (existingBundle) {
      formData.set("id", existingBundle.id.toString());
    }
    console.log('formData',formData);
    submit(formData, { method: existingBundle ? "PUT" : "POST" });
    setIsSubmitting(false);
  };

  // Handle bundle deletion
  const handleDelete = () => {
    if (existingBundle) {
      const formData = new FormData();
      formData.append("bundleId", existingBundle.id.toString());
      submit(formData, { method: "DELETE" });
    }
  };

  // Resource picker for AI bundles - UPDATED VERSION
  const openResourcePicker = () => {
    if (!window.shopifyApp) return;
  
    try {
      const host =
        new URLSearchParams(window.location.search).get("host") ||
        sessionStorage.getItem("shopify-host") ||
        window.__SHOPIFY_HOST__;
  
      const app = createApp({
        apiKey: import.meta.env.VITE_SHOPIFY_API_KEY,
        host,
        forceRedirect: true,
      });
  
      // Determine resource type based on placement
      let resourceType = ResourcePicker.ResourceType.Product;
      if (placement === "selectedCollections") {
        resourceType = ResourcePicker.ResourceType.Collection;
      }
  
      const baseOptions = {
        showVariants: false,
      };
      let parsedSelectedItems = selectedItems;
      // If it's a string, try to parse it as JSON
      if (typeof selectedItems === "string") {
        try {
          parsedSelectedItems = JSON.parse(selectedItems);
        } catch (error) {
          console.error("Failed to parse selectedItems:", error);
          parsedSelectedItems = []; // fallback to empty array
        }
      }
      
      // Format selectedItems to { id }
      const formattedSelectedItems = Array.isArray(parsedSelectedItems)
        ? parsedSelectedItems
            .map((item) => {
              if (typeof item === "string") return { id: item };
              if (item && item.id) return { id: item.id };
              return null;
            })
            .filter(Boolean)
        : [];
      
  
      console.log("Placement:", placement);
      console.log("Existing Bundle Placement:", existingBundle?.placement);
      console.log("Formatted Selected Items:", formattedSelectedItems);
  
      let initialSelectionIds = [];
  
      if (existingBundle?.placement === placement && formattedSelectedItems.length > 0) {
        initialSelectionIds = formattedSelectedItems;
      }
  
      const pickerOptions = {
        ...baseOptions,
      };
  
      if (initialSelectionIds.length > 0) {
        pickerOptions.initialSelectionIds = initialSelectionIds;
      }
  
      const picker = ResourcePicker.create(app, {
        resourceType,
        options: pickerOptions,
      });
  
      picker.subscribe(ResourcePicker.Action.SELECT, ({ selection }) => {
        const formatted = selection.map((item) => item.id);
        setSelectedItems(formatted);
        {console.log(typeof selectedItems,"selectedItems", selectedItems)}
        initialSelectionIds =  formatted;
      });
  
      picker.dispatch(ResourcePicker.Action.OPEN);
    } catch (error) {
      console.error("Error opening resource picker:", error);
    }
  };
  
  

  const isEditing = params.title && params.title !== 'new';
  const pageTitle = isEditing ? `Edit Bundle: ${formTitle}` : 'Create New Bundle';

  return (
    <Page
      title={pageTitle}
      backAction={{ content: 'Bundles', onAction: () => navigate('/bundle-collection/new') }}
      primaryAction={{
        content: isEditing ? 'Update Bundle' : 'Create Bundle',
        onAction: handleSubmit,
        loading: isSubmitting,
        disabled: !formTitle.trim()
      }}
      secondaryActions={isEditing ? [
        {
          content: 'Delete Bundle',
          destructive: true,
          onAction: () => setModalOpen(true)
        }
      ] : []}
    >
      <Layout>
        {actionData?.error && (
          <Layout.Section>
            <Banner status="critical" title="Error">
              <p>{actionData.error}</p>
            </Banner>
          </Layout.Section>
        )}
        {actionData?.success && (
          <Layout.Section>
            <Banner hideIcon="true" tone="success">
              <p>{actionData.message}</p>
            </Banner>
          </Layout.Section>
        )}
        <Layout.Section oneHalf>
          <BlockStack gap="500">
            <BundleDetails
              title={formTitle}
              setTitle={setFormTitle}
              subtitle={subtitle}
              setSubtitle={setSubtitle}
            />

            <BundleStatus
              status={status}
              setStatus={setStatus}
              startDate={startDate}
              setStartDate={setStartDate}
              endDate={endDate}
              setEndDate={setEndDate}
            />
            <BundleTypeSelector
              bundleType={bundleType}
              setBundleType={setBundleType}
            />

            {bundleType === "ai" && (
              <AIBundleConfig
                placement={placement}
                setPlacement={setPlacement}
                selectedItems={selectedItems}
                openResourcePicker={openResourcePicker}
                strategies={strategies}
                setStrategies={setStrategies}
                maxBundles={maxBundles}
                setMaxBundles={setMaxBundles}
                discount2={discount2}
                setDiscount2={setDiscount2}
                discount3={discount3}
                setDiscount3={setDiscount3}
                discount4={discount4}
                setDiscount4={setDiscount4}
              />
            )}

            {bundleType === "static" && (
              <StaticBundleConfig
                products={bundleProducts}
                setProducts={setProducts}
                onProductSearch={handleProductSearch}
                allProducts={products}
              />
            )}

            <FreeGiftConfig
              enabled={freeGiftEnabled}
              setEnabled={setFreeGiftEnabled}
              giftSearch={giftSearch}
              onGiftSearch={handleGiftSearch}
              giftOptions={giftOptions}
              loadingOptions={loadingGiftOptions}
              selectedGift={freeGift}
              onGiftSelect={(gift) => {
                setFreeGift(gift);
                setSelectedGiftId([gift.id]);
                setGiftSearch(gift.title);
                setGiftOptions([]);
              }}
            />

            <FreeShippingConfig
              enabled={freeShippingEnabled}
              setEnabled={setFreeShippingEnabled}
            />

            <SubscriptionConfig
              enabled={subscribeEnabled}
              setEnabled={setSubscribeEnabled}
              percentSavings={percentSavings}
              setPercentSavings={setPercentSavings}
            />

            <LabelConfig
              labelOption={labelOption}
              setLabelOption={setLabelOption}
              customLabel={customLabel}
              setCustomLabel={setCustomLabel}
            />
            <BundleColorSection
              cardBg={cardBg} setCardBg={setCardBg}
              cardBorder={cardBorder} setCardBorder={setCardBorder}
              titleColor={titleColor} setTitleColor={setTitleColor}
              subtitleColor={subtitleColor} setSubtitleColor={setSubtitleColor}
              bundleLabelBg={bundleLabelBg} setBundleLabelBg={setBundleLabelBg}
              bundleLabelColor={bundleLabelColor} setBundleLabelColor={setBundleLabelColor}
              productCardBg={productCardBg} setProductCardBg={setProductCardBg}
              productCardBorder={productCardBorder} setProductCardBorder={setProductCardBorder}
              productLabelColor={productLabelColor} setProductLabelColor={setProductLabelColor}
              productPriceColor={productPriceColor} setProductPriceColor={setProductPriceColor}
              productDiscountColor={productDiscountColor} setProductDiscountColor={setProductDiscountColor}
              productDiscountBg={productDiscountBg} setProductDiscountBg={setProductDiscountBg}
              productDiscountPriceColor={productDiscountPriceColor} setProductDiscountPriceColor={setProductDiscountPriceColor}
              freeGiftLabelColor={freeGiftLabelColor} setFreeGiftLabelColor={setFreeGiftLabelColor}
              freeGiftCardBg={freeGiftCardBg} setFreeGiftCardBg={setFreeGiftCardBg}
              freeGiftCardBorder={freeGiftCardBorder} setFreeGiftCardBorder={setFreeGiftCardBorder}
              buttonLabelColor={buttonLabelColor} setButtonLabelColor={setButtonLabelColor}
              buttonBgLabelColor={buttonBgLabelColor} setButtonBgLabelColor={setButtonBgLabelColor}
              bundleType={bundleType}
            />
          </BlockStack>
        </Layout.Section>
        <div oneHalf  variant="oneThird" style={{position: "sticky", top:0, maxWidth: "40%"}}> 
        <Layout.Section>
          <BlockStack  gap="500">
           <BundlePreview
              title={formTitle}
              subtitle={subtitle}
              bundleType={bundleType}
              placement={placement}
              selectedItems={selectedItems}
              strategies={strategies}
              maxBundles={maxBundles}
              discount2={discount2}
              discount3={discount3}
              discount4={discount4}
              freeGiftEnabled={freeGiftEnabled}
              selectedGift={freeGift}
              freeShippingEnabled={freeShippingEnabled}
              subscribeEnabled={subscribeEnabled}
              percentSavings={percentSavings}
              customLabel={customLabel}
              labelOption={labelOption}
              cardBg={cardBg}
              cardBorder={cardBorder}
              titleColor={titleColor}
              subtitleColor={subtitleColor}
              bundleLabelBg={bundleLabelBg}
              bundleLabelColor={bundleLabelColor}
              productCardBg={productCardBg}
              productCardBorder={productCardBorder}
              productLabelColor={productLabelColor}
              productPriceColor={productPriceColor}
              productDiscountColor={productDiscountColor}
              productDiscountBg={productDiscountBg}
              productDiscountPriceColor={productDiscountPriceColor}
              freeGiftLabelColor={freeGiftLabelColor}
              freeGiftCardBg={freeGiftCardBg}
              freeGiftCardBorder={freeGiftCardBorder}
              buttonLabelColor={buttonLabelColor}
              buttonBgLabelColor={buttonBgLabelColor}
              products={bundleProducts}
              getProductById={getProductById}
            />
            
          </BlockStack>
        </Layout.Section>.
        </div>
      </Layout>

      <DeleteConfirmationModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onConfirm={handleDelete}
        bundleTitle={formTitle}
      />
    </Page>
  );
}