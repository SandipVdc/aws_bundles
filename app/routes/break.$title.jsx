// File: app/routes/break.$title.jsx
import { useEffect, useState } from "react";
import { json, redirect } from "@remix-run/node";
import { useNavigate, useParams, useLoaderData, useActionData, useSubmit } from "@remix-run/react";
import shopify from "../shopify.server";
import { BreakColorSection } from "../components/BreakForm/BreakColorSection";
import createApp from '@shopify/app-bridge';
import prisma from "../db.server";
import { getAllProductData } from "../utils/auth.server";
import {
  Page,
  Layout,
  BlockStack,
  Banner,
} from "@shopify/polaris";

// Import break form components
import { BreakDetails } from "../components/BreakForm/BreakDetails";
import { BreakStatus } from "../components/BreakForm/BreakStatus";
import { StaticBreakConfig } from "../components/BreakForm/StaticBreakConfig";
import { FreeShippingConfig } from "../components/BreakForm/FreeShippingConfig";
import { SubscriptionConfig } from "../components/BreakForm/SubscriptionConfig";
import { LabelConfig } from "../components/BreakForm/LabelConfig";
import { DeleteConfirmationModal } from "../components/BreakForm/DeleteConfirmationModal";
import { BundlePreview } from "../components/BreakForm/BundlePreview";

// Import custom hooks and utilities
import { useBreakForm } from "../hooks/useBreakForm";
import { fetchProductSuggestions, createFormData } from "../utils/breakFormHelpers";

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

    let existingBreak = null;
    if (title && title !== 'new') {
      try {
        existingBreak = await prisma.break.findFirst({
          where: { title: decodeURIComponent(title) },
          include: {
            products: {
              include: {
                quantities: true
              }
            }
          }
        });
      } catch (dbError) {
        console.error('Database error:', dbError);
      }
    }

    return json({ products, existingBreak, getProduct });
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
  console.log('click event set');

  try {
    const formData = await request.formData();
    const method = request.method;
    if (method === "DELETE") {
      const breakId = formData.get("breakId");
      
      try {
        await prisma.break.delete({
          where: { id: parseInt(breakId) }
        });
        return json({
            success: true,
            message: "Break deleted successfully!",
            redirectUrl: `/break/new`,
          });
      } catch (error) {
        console.error('Delete error:', error);
        return json({ error: "Failed to delete break", details: error.message }, { status: 500 });
      }
    }

    if (method === "POST" || method === "PUT") {
      try {
        // Validate required fields
        const title = formData.get("title");
        if (!title || title.trim() === "") {
          return json({ error: "Title is required" }, { status: 400 });
        }

        const breakData = {
          shop: 'bundle-ai.myshopify.com',
          title: title.trim(),
          status: formData.get("status") || "Active",
          startDate: formData.get("startDate") ? new Date(formData.get("startDate")) : null,
          endDate: formData.get("endDate") ? new Date(formData.get("endDate")) : null,
          labelOption: formData.get("labelOption") || null,
          customLabel: formData.get("customLabel") || null,
          freeShipping: formData.get("freeShipping") === "on",
          subscribeEnabled: formData.get("subscribeEnabled") === "enable",
          percentSavings: formData.get("percentSavings") ? parseFloat(formData.get("percentSavings")) : null,
          colorSettings: {
            cardBg: formData.get("cardBg") || "#ffffff",
            cardBorder: formData.get("cardBorder") || "#e1e3e5",
            titleColor: formData.get("titleColor") || "#202223",
            productCardBg: formData.get("productCardBg") || "#ffffff",
            productCardBorder: formData.get("productCardBorder") || "#e1e3e5",
            productLabelColor: formData.get("productLabelColor") || "#202223",
            productPriceColor: formData.get("productPriceColor") || "#202223",
            productDiscountColor: formData.get("productDiscountColor") || "#bf0711",
            productDiscountBg: formData.get("productDiscountBg") || "#ff6b35",
            freeShippingCardBg: formData.get("freeShippingCardBg") || "#EBD4D3",
            freeShippingLabelColor: formData.get("freeShippingLabelColor") || "#E20000",
            buttonLabelColor: formData.get("buttonLabelColor") || "#ffffff",
            buttonBgLabelColor: formData.get("buttonBgLabelColor") || "#bf0711",
            bundleLabelBg: formData.get("bundleLabelBg") || "#ff6b35",
            bundleLabelColor: formData.get("bundleLabelColor") || "#ffffff",
          },
          // collections: JSON.parse(formData.get("collections") || "[]"),
          // collections: formData.get("collections" || [] )
        };

        const productsJson = formData.get("products") || "[]";
        
        let products;
        try {
          products = JSON.parse(productsJson);
        } catch (parseError) {
          return json({ error: "Invalid products data format", details: parseError.message }, { status: 400 });
        }

        let breakItem;
        const breakId = formData.get("id");

        if (breakId && breakId !== "1") {
          try {
            breakItem = await prisma.break.update({
              where: { id: parseInt(breakId) },
              data: {
                ...breakData,
                updatedAt: new Date()
              }
            });

            await prisma.breakProduct.deleteMany({
              where: { breakId: breakItem.id }
            });

            const validProducts = products.filter(p => p.name && p.productId);
            
            for (const product of validProducts) {
              const breakProduct = await prisma.breakProduct.create({
                data: {
                  breakId: breakItem.id,
                  name: product.name,
                  shopifyId: product.productId,
                }
              });
             
              // Create quantities for this product
              if (product.quantities && product.quantities.length > 0) {
                for (const qty of product.quantities) {
                  if (qty.quantity && qty.discount) {
                    const quantity = await prisma.breakProductQuantity.create({
                      data: {
                        breakProductId: breakProduct.id,
                        quantity: parseInt(qty.quantity),
                        discount: parseFloat(qty.discount),
                        discountType: qty.discountType || "percent"
                      }
                    });
                  }
                }
              }
            }


            return json({
              success: true,
              message: "Break updated successfully!",
              redirectUrl: `/break/${encodeURIComponent(breakData.title)}`,
            });
          } catch (updateError) {
            console.error('Error updating break:', updateError);
            return json({ error: "Failed to update break", details: updateError.message }, { status: 500 });
          }
        } else {
          try {
            console.log('breakData',breakData);

            // First create the break without products
            const createdBreak = await prisma.break.create({
              data: breakData,
            });
            console.log('createdBreak',createdBreak);

            // Then create the products and their quantities
            const validProducts = products.filter(p => p.productId && p.name);
            
            for (const product of validProducts) {
              const breakProduct = await prisma.breakProduct.create({
                data: {
                  breakId: createdBreak.id,
                  shopifyId: product.productId,
                  name: product.name,

                }
              });
              
              // Create quantities for this product
              if (product.quantities && product.quantities.length > 0) {
                for (const qty of product.quantities) {
                  if (qty.quantity && qty.discount) {
                    const quantity = await prisma.breakProductQuantity.create({
                      data: {
                        breakProductId: breakProduct.id,
                        quantity: parseInt(qty.quantity),
                        discount: parseFloat(qty.discount),
                        discountType: qty.discountType || "percent"
                      }
                    });
                  }
                }
              }
            }
            return json({
              success: true,
              message: "Break Creat successfully!",
              redirectUrl: `/break/${encodeURIComponent(createdBreak.title)}`,
            });
            return redirect(`/break/${encodeURIComponent(createdBreak.title)}`);
          } catch (createError) {
            console.error('Error creating break:', createError);
            return json({ 
              error: "Failed to create break", 
              details: createError.message,
              code: createError.code 
            }, { status: 500 });
          }
        }
      } catch (error) {
        console.error('Action error:', error);
        return json({ error: "Failed to save break", details: error.message }, { status: 500 });
      }
    }

    return json({ error: "Invalid method" }, { status: 405 });
  } catch (outerError) {
    console.error('Outer action error:', outerError);
    return json({ error: "Unexpected error in action", details: outerError.message }, { status: 500 });
  }
};

export default function BreakEditor() {
  const { products, existingBreak, getProduct } = useLoaderData();

  const [productDataa, setProductDataa] = useState(getProduct);
  const actionData = useActionData();
  const [showBanner, setShowBanner] = useState(true);
  const navigate = useNavigate();
  const submit = useSubmit();
  const params = useParams();

  // Initialize the custom hook
  const {
    // Form state
    formTitle, setFormTitle,
    status, setStatus,
    startDate, setStartDate,
    endDate, setEndDate,
    freeShippingEnabled, setFreeShippingEnabled,
    subscribeEnabled, setSubscribeEnabled,
    percentSavings, setPercentSavings,
    labelOption, setLabelOption,
    customLabel, setCustomLabel,
    products: breakProducts, setProducts,
    // Color state - only colors needed for breaks
    cardBg, setCardBg,
    cardBorder, setCardBorder,
    titleColor, setTitleColor,
    bundleLabelBg, setBundleLabelBg,
    bundleLabelColor, setBundleLabelColor,
    productCardBg, setProductCardBg,
    productCardBorder, setProductCardBorder,
    productLabelColor, setProductLabelColor,
    productPriceColor, setProductPriceColor,
    productDiscountColor, setProductDiscountColor,
    productDiscountBg, setProductDiscountBg,
    freeShippingCardBg, setFreeShippingCardBg,
    freeShippingLabelColor, setFreeShippingLabelColor,
    buttonLabelColor, setButtonLabelColor,
    buttonBgLabelColor, setButtonBgLabelColor,
    // UI state
    modalOpen, setModalOpen,
    deleteIndex, setDeleteIndex,
    isSubmitting, setIsSubmitting,
  } = useBreakForm(existingBreak, products);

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
    if (!actionData) return;
    
    // Reset submitting state when action completes
    setIsSubmitting(false);
    
    // Navigate if server suggests a redirect (e.g., after update/delete where title may change)
    if (actionData.redirectUrl) {
      navigate(actionData.redirectUrl);
      return;
    }
    
    // Show success/error banner
    if (actionData.success || actionData.error) {
      setShowBanner(true);
      const timeout = setTimeout(() => setShowBanner(false), 5000);
      return () => clearTimeout(timeout);
    }
  }, [actionData, navigate, setIsSubmitting]);
  
  const getProductById = async (id) => {
    if(id=='random'){
      const getRandomProduct = () => {
        const randomIndex = Math.floor(Math.random() * productDataa.length);
        return productDataa[randomIndex];
      };
      return getRandomProduct();
    }
    return productDataa.find(p => p.id === id);
  };

  // Handle product search for break products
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

  // Handle form submission
  const handleSubmit = async () => {
    
    if (!formTitle || formTitle.trim() === '') {
      console.error('Title is required');
      return;
    }
    
    setIsSubmitting(true);
    
    const formState = { 
      formTitle,
      status,
      startDate,
      endDate,
      freeShippingEnabled,
      subscribeEnabled,
      percentSavings,
      labelOption,
      customLabel,
      products: breakProducts,
      // Color values only (not setters) - only colors needed for breaks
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
    };

    
    // Use the helper function to create FormData
    const formData = createFormData(formState);
   
    if (existingBreak) {
      formData.append("id", existingBreak.id.toString());
    }
    
    try {
     console.log('formData',formData);
      submit(formData, { method: existingBreak ? "PUT" : "POST" });
      // Don't reset isSubmitting here - let the action response handle it
    } catch (error) {
      console.log('asdas');
      console.error('Form submission error:', error);
      setIsSubmitting(false);
    }
  };

  // Handle break deletion
  const handleDelete = () => {
    if (existingBreak) {
      const formData = new FormData();
      formData.append("breakId", existingBreak.id.toString());
      submit(formData, { method: "DELETE" });
    }
  };

  const isEditing = params.title && params.title !== 'new';
  const pageTitle = isEditing ? `Edit Break: ${formTitle}` : 'Create New Break';

  return (
    <Page
      title={pageTitle}
      backAction={{ content: 'Breaks', onAction: () => navigate('/bundle-break/new') }}
      primaryAction={{
        content: isEditing ? 'Update Break' : 'Create Break',
        onAction: handleSubmit,
        loading: isSubmitting,
        disabled: !formTitle.trim()
      }}
      secondaryActions={isEditing ? [
        {
          content: 'Delete Break',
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
            <BreakDetails
              title={formTitle}
              setTitle={setFormTitle}
            />

            <BreakStatus
              status={status}
              setStatus={setStatus}
              startDate={startDate}
              setStartDate={setStartDate}
              endDate={endDate}
              setEndDate={setEndDate}
            />

            <StaticBreakConfig
              products={breakProducts}
              setProducts={setProducts}
              onProductSearch={handleProductSearch}
              allProducts={products}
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
            
            <BreakColorSection
              cardBg={cardBg} setCardBg={setCardBg}
              cardBorder={cardBorder} setCardBorder={setCardBorder}
              titleColor={titleColor} setTitleColor={setTitleColor}
              bundleLabelBg={bundleLabelBg} setBundleLabelBg={setBundleLabelBg}
              bundleLabelColor={bundleLabelColor} setBundleLabelColor={setBundleLabelColor}
              productCardBg={productCardBg} setProductCardBg={setProductCardBg}
              productCardBorder={productCardBorder} setProductCardBorder={setProductCardBorder}
              productLabelColor={productLabelColor} setProductLabelColor={setProductLabelColor}
              productPriceColor={productPriceColor} setProductPriceColor={setProductPriceColor}
              productDiscountColor={productDiscountColor} setProductDiscountColor={setProductDiscountColor}
              productDiscountBg={productDiscountBg} setProductDiscountBg={setProductDiscountBg}
              freeShippingCardBg={freeShippingCardBg} setFreeShippingCardBg={setFreeShippingCardBg}
              freeShippingLabelColor={freeShippingLabelColor} setFreeShippingLabelColor={setFreeShippingLabelColor}
              buttonLabelColor={buttonLabelColor} setButtonLabelColor={setButtonLabelColor}
              buttonBgLabelColor={buttonBgLabelColor} setButtonBgLabelColor={setButtonBgLabelColor}
            />
          </BlockStack>
        </Layout.Section>
        <div oneHalf  variant="oneThird" style={{position: "sticky", top:0, maxWidth: "40%"}}> 
        <Layout.Section oneHalf>
            <BlockStack gap="500">
              <BundlePreview
                title={formTitle}
                freeShippingEnabled={freeShippingEnabled}
                subscribeEnabled={subscribeEnabled}
                percentSavings={percentSavings}
                customLabel={customLabel}
                labelOption={labelOption}
                cardBg={cardBg}
                cardBorder={cardBorder}
                titleColor={titleColor}
                bundleLabelBg={bundleLabelBg}
                bundleLabelColor={bundleLabelColor}
                productCardBg={productCardBg}
                productCardBorder={productCardBorder}
                productLabelColor={productLabelColor}
                productPriceColor={productPriceColor}
                productDiscountColor={productDiscountColor}
                productDiscountBg={productDiscountBg}
                freeShippingCardBg={freeShippingCardBg}
                freeShippingLabelColor={freeShippingLabelColor}
                buttonLabelColor={buttonLabelColor}
                buttonBgLabelColor={buttonBgLabelColor}
                products={breakProducts}
                getProductById={getProductById}
              />
            </BlockStack>
        </Layout.Section>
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