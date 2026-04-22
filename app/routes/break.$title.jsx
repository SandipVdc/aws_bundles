// // File: app/routes/break.$title.jsx
// import { useEffect, useState } from "react";
// import { json, redirect } from "@remix-run/node";
// import { useNavigate, useParams, useLoaderData, useActionData, useSubmit } from "@remix-run/react";
// import shopify from "../shopify.server";
// import { authenticate } from "../shopify.server";
// import { BreakColorSection } from "../components/BreakForm/BreakColorSection";
// import createApp from '@shopify/app-bridge';
// import prisma from "../db.server";
// import { getAllProductData } from "../utils/auth.server";
// import {
//   Page,
//   Layout,
//   BlockStack,
//   Banner,
//   Card,
//   Checkbox,
//   Text,
//   InlineStack,
//   Box,
// } from "@shopify/polaris";

// // Import break form components
// import { BreakDetails } from "../components/BreakForm/BreakDetails";
// import { BreakStatus } from "../components/BreakForm/BreakStatus";
// import { StaticBreakConfig } from "../components/BreakForm/StaticBreakConfig";
// import { FreeShippingConfig } from "../components/BreakForm/FreeShippingConfig";
// import { SubscriptionConfig } from "../components/BreakForm/SubscriptionConfig";
// import { LabelConfig } from "../components/BreakForm/LabelConfig";
// import { DeleteConfirmationModal } from "../components/BreakForm/DeleteConfirmationModal";
// import { BundlePreview } from "../components/BreakForm/BundlePreview";
// import { MultiImagePickerCard } from "../components/MultiImagePickerCard";

// // Import custom hooks and utilities
// import { useBreakForm } from "../hooks/useBreakForm";
// import { fetchProductSuggestions, createFormData, validateBreakForm } from "../utils/breakFormHelpers";
// import { createBundleDiscount, deleteShopifyAutomaticDiscountsForBundle, deleteShopifyProduct } from "../utils/discountUtils";

// export const loader = async ({ request, params }) => {
//   const { admin, session } = await shopify.authenticate.admin(request);
//   const shop = session?.shop;
//   if (!shop) {
//     throw new Response("Shop not found", { status: 401 });
//   }
//   const { title } = params;
//   const url = new URL(request.url);
//   const search = url.searchParams.get("q") || "";
//   const getProduct = await getAllProductData(request);

//   try {
//     // Fetch all products
//     const response = await admin.graphql(`
//       {
//         products(first: 100, query: "${search}") {
//           nodes {
//             id
//             title
//             variants(first: 1) {
//               nodes {
//                 availableForSale
//               }
//             }
//           }
//         }
//       }
//     `);

//     const parsed = await response.json();
//     const products = parsed.data.products.nodes.map((p) => ({
//       id: p.id,
//       title: p.title,
//       available: p.variants.nodes[0]?.availableForSale || false,
//     }));

//     let existingBreak = null;
//     let breakProductOptions = null;
//     if (title && title !== 'new') {
//       try {
//         const decodedTitle = decodeURIComponent(title).trim();
//         existingBreak = await prisma.break.findFirst({
//           where: { title: decodedTitle, shop },
//           orderBy: { id: 'desc' },
//           include: {
//             products: {
//               include: {
//                 quantities: true
//               }
//             }
//           }
//         });
//         if (existingBreak?.shopifyBreakProductId) {
//           try {
//             const gid = String(existingBreak.shopifyBreakProductId).startsWith('gid://') ? existingBreak.shopifyBreakProductId : `gid://shopify/Product/${existingBreak.shopifyBreakProductId}`;
//             const prodResp = await admin.graphql(`
//               query getBreakProduct($id: ID!) {
//                 product(id: $id) {
//                   id
//                   options { name values }
//                 }
//               }
//             `, { variables: { id: gid } });
//             const prodData = await prodResp.json();
//             const product = prodData?.data?.product;
//             if (product?.options?.length) {
//               breakProductOptions = product.options.map((o) => ({ name: o.name, values: o.values || [] }));
//             }
//           } catch (e) {
//             console.warn('Break product options fetch failed:', e);
//           }
//         }
//       } catch (dbError) {
//         console.error('Database error:', dbError);
//       }
//     }
//     // IMPORTANT: loaders must be side-effect free. Discount/product creation is handled in `action()`.

//     // Fetch shop currency for preview
//     let shopCurrency = 'USD';
//     try {
//       const shopResp = await admin.graphql(`query { shop { currencyCode } }`);
//       const shopData = await shopResp.json();
//       shopCurrency = shopData?.data?.shop?.currencyCode || 'USD';
//     } catch (e) {
//       console.warn('Could not fetch shop currency:', e);
//     }

//     return json({ products, existingBreak, getProduct, breakProductOptions, shopCurrency, shop });
//   } catch (error) {
//     console.error('Loader error:', error);

//     // If it's an authentication error, let it redirect to login
//     if (error.message?.includes('session') || error.message?.includes('authenticate')) {
//       throw error; // This will trigger the authentication redirect
//     }

//     throw new Response("Error loading data", { status: 500 });
//   }
// };

// export const action = async ({ request }) => {
//   const { admin, session } = await authenticate.admin(request);

//   if (!admin) {
//     throw new Error("Admin not authenticated");
//   }
//   const shop = session?.shop;
//   if (!shop) {
//     return json({ error: "Shop not found" }, { status: 401 });
//   }
//   console.log('click event set');

//   try {
//     const formData = await request.formData();
//     const method = request.method;
//     if (method === "DELETE") {
//       const breakId = formData.get("breakId");

//       try {
//         const breakToDelete = await prisma.break.findUnique({
//           where: { id: parseInt(breakId) },
//           select: { title: true, shopifyBreakProductId: true, breakCollectionId: true }
//         });

//         const shopifyProductId = breakToDelete?.shopifyBreakProductId;
//         const breakCollectionId = breakToDelete?.breakCollectionId;

//         // Delete from Shopify first (discounts + product)
//         await deleteShopifyAutomaticDiscountsForBundle(admin, parseInt(breakId), breakToDelete?.title || null, "Break");
//         if (shopifyProductId) {
//           await deleteShopifyProduct(admin, shopifyProductId);
//         }

//         await prisma.break.delete({
//           where: { id: parseInt(breakId) }
//         });

//         // If this was the last break in its collection, delete the empty break collection
//         if (breakCollectionId) {
//           const remainingBreaks = await prisma.break.count({
//             where: { breakCollectionId }
//           });
//           if (remainingBreaks === 0) {
//             await prisma.breakCollection.delete({
//               where: {
//                 id: breakCollectionId,
//                 shop,
//               },
//             });
//           }
//         }

//         return json({
//           success: true,
//           message: "Break deleted successfully!",
//           redirectUrl: "/bundle-break/new",
//         });
//       } catch (error) {
//         console.error('Delete error:', error);
//         return json({ error: "Failed to delete break", details: error.message }, { status: 500 });
//       }
//     }

//     if (method === "POST" || method === "PUT") {
//       try {
//         // Validate required fields
//         const title = formData.get("title");
//         const labelOption = formData.get("labelOption");
//         const customLabel = formData.get("customLabel");
//         const startDate = formData.get("startDate");
//         const endDate = formData.get("endDate");

//         const errors = {};
//         if (!title || title.trim() === "") {
//           errors.title = "Title is required";
//         }
//         if (labelOption === "custom" && !customLabel?.trim()) {
//           errors.customLabel = "Custom label text is required when custom option is selected";
//         }
//         if (startDate && endDate && new Date(startDate) >= new Date(endDate)) {
//           errors.dateRange = "End date must be after start date";
//         }
//         const subscribeEnabled = formData.get("subscribeEnabled") === "enable";
//         const percentSavingsVal = formData.get("percentSavings") ? parseFloat(formData.get("percentSavings")) : null;
//         if (subscribeEnabled && (!percentSavingsVal || percentSavingsVal <= 0)) {
//           errors.percentSavings = "Percent savings is required when subscription is enabled";
//         }

//         const productsJson = formData.get("products") || "[]";
//         let products = [];
//         try {
//           products = JSON.parse(productsJson) || [];
//         } catch (parseError) {
//           errors.products = "Invalid products data format";
//         }

//         if (!errors.products && Array.isArray(products)) {
//           const validProducts = products.filter(p => p.productId && p.name && p.quantities?.length > 0);
//           if (validProducts.length === 0) {
//             errors.products = "At least one product with quantity tiers is required";
//           }
//           products.forEach((product, index) => {
//             if (product.productId && product.name) {
//               const hasValidQty = product.quantities?.some(q => q.quantity && (q.discount !== undefined && q.discount !== ""));
//               if (!hasValidQty) {
//                 errors[`product_${index}_quantities`] = `Product "${product.name}" must have at least one quantity tier with discount`;
//               }
//               (product.quantities || []).forEach((q, qIdx) => {
//                 if (q.quantity) {
//                   const qtyNum = parseInt(q.quantity, 10);
//                   if (isNaN(qtyNum) || qtyNum < 2 || qtyNum > 8) {
//                     errors[`product_${index}_qty_${qIdx}`] = `Quantity must be between 2 and 8 for "${product.name}"`;
//                   }
//                 }
//                 if (q.discount !== undefined && q.discount !== "") {
//                   const discNum = parseFloat(q.discount);
//                   if (isNaN(discNum) || discNum < 0) {
//                     errors[`product_${index}_discount_${qIdx}`] = `Invalid discount for "${product.name}"`;
//                   } else if (q.discountType === "percent" && discNum > 100) {
//                     errors[`product_${index}_discount_${qIdx}`] = `Discount cannot exceed 100% for "${product.name}"`;
//                   }
//                 }
//               });
//             }
//           });
//         }

//         if (Object.keys(errors).length > 0) {
//           return json({ errors, success: false }, { status: 400 });
//         }

//         const breakData = {
//           shop,
//           title: title.trim(),
//           status: formData.get("status") || "Active",
//           startDate: formData.get("startDate") ? new Date(formData.get("startDate")) : null,
//           endDate: formData.get("endDate") ? new Date(formData.get("endDate")) : null,
//           labelOption: formData.get("labelOption") || null,
//           customLabel: formData.get("customLabel") || null,
//           freeShipping: formData.get("freeShipping") === "on",
//           subscribeEnabled: formData.get("subscribeEnabled") === "enable",
//           percentSavings: formData.get("percentSavings") ? parseFloat(formData.get("percentSavings")) : null,
//           colorSettings: {
//             cardBg: formData.get("cardBg") || "#ffffff",
//             cardBorder: formData.get("cardBorder") || "#e1e3e5",
//             titleColor: formData.get("titleColor") || "#202223",
//             productCardBg: formData.get("productCardBg") || "#ffffff",
//             productCardBorder: formData.get("productCardBorder") || "#e1e3e5",
//             productLabelColor: formData.get("productLabelColor") || "#202223",
//             productPriceColor: formData.get("productPriceColor") || "#202223",
//             productDiscountColor: formData.get("productDiscountColor") || "#bf0711",
//             productDiscountBg: formData.get("productDiscountBg") || "#ff6b35",
//             freeShippingCardBg: formData.get("freeShippingCardBg") || "#EBD4D3",
//             freeShippingLabelColor: formData.get("freeShippingLabelColor") || "#E20000",
//             buttonLabelColor: formData.get("buttonLabelColor") || "#ffffff",
//             buttonBgLabelColor: formData.get("buttonBgLabelColor") || "#bf0711",
//             bundleLabelBg: formData.get("bundleLabelBg") || "#ff6b35",
//             bundleLabelColor: formData.get("bundleLabelColor") || "#ffffff",
//           },
//           selectedVariantOptions: (() => {
//             const raw = formData.get("selectedVariantOptions");
//             if (!raw || typeof raw !== 'string') return null;
//             try {
//               const parsed = JSON.parse(raw);
//               return parsed && typeof parsed === 'object' ? parsed : null;
//             } catch (e) { return null; }
//           })(),
//           imageUrls: (() => {
//             const raw = formData.get("imageUrls");
//             if (!raw) return [];
//             try {
//               const arr = JSON.parse(raw);
//               return Array.isArray(arr) ? arr : [];
//             } catch (e) { return []; }
//           })(),
//         };

//         let breakItem;
//         const breakId = formData.get("id");

//         if (breakId && breakId !== "1") {
//           try {
//             const existingForUpdate = await prisma.break.findUnique({
//               where: { id: parseInt(breakId) },
//               select: { title: true }
//             });
//             if (existingForUpdate && (String(breakData.title || "").trim() === String(existingForUpdate.title || "").trim())) {
//               return json({
//                 error: "When updating app discount related settings, you must change the break title.",
//                 titleRequired: true,
//                 errors: { title: "When updating app discount related settings, you must change the break title." }
//               }, { status: 422 });
//             }
//             breakItem = await prisma.break.update({
//               where: { id: parseInt(breakId) },
//               data: {
//                 ...breakData,
//                 updatedAt: new Date()
//               }
//             });

//             await prisma.breakProduct.deleteMany({
//               where: { breakId: breakItem.id }
//             });

//             const validProducts = products.filter(p => p.name && p.productId);

//             for (const product of validProducts) {
//               const breakProduct = await prisma.breakProduct.create({
//                 data: {
//                   breakId: breakItem.id,
//                   name: product.name,
//                   shopifyId: product.productId,
//                 }
//               });

//               // Create quantities for this product
//               if (product.quantities && product.quantities.length > 0) {
//                 for (const qty of product.quantities) {
//                   if (qty.quantity && qty.discount) {
//                     const quantity = await prisma.breakProductQuantity.create({
//                       data: {
//                         breakProductId: breakProduct.id,
//                         quantity: parseInt(qty.quantity),
//                         discount: parseFloat(qty.discount),
//                         discountType: qty.discountType || "percent"
//                       }
//                     });
//                   }
//                 }
//               }
//             }

//             await createBundleDiscount(admin, breakItem);
//             return json({
//               success: true,
//               message: "Break updated successfully!",
//               redirectUrl: `/break/${encodeURIComponent(breakData.title)}`,
//             });
//           } catch (updateError) {
//             console.error('Error updating break:', updateError);
//             return json({ error: "Failed to update break", details: updateError.message }, { status: 500 });
//           }
//         } else {
//           try {
//             console.log('breakData', breakData);

//             // First create the break without products
//             const createdBreak = await prisma.break.create({
//               data: breakData,
//             });
//             console.log('createdBreak', createdBreak);

//             // Then create the products and their quantities
//             const validProducts = products.filter(p => p.productId && p.name);

//             for (const product of validProducts) {
//               const breakProduct = await prisma.breakProduct.create({
//                 data: {
//                   breakId: createdBreak.id,
//                   shopifyId: product.productId,
//                   name: product.name,

//                 }
//               });

//               // Create quantities for this product
//               if (product.quantities && product.quantities.length > 0) {
//                 for (const qty of product.quantities) {
//                   if (qty.quantity && qty.discount) {
//                     const quantity = await prisma.breakProductQuantity.create({
//                       data: {
//                         breakProductId: breakProduct.id,
//                         quantity: parseInt(qty.quantity),
//                         discount: parseFloat(qty.discount),
//                         discountType: qty.discountType || "percent"
//                       }
//                     });
//                   }
//                 }
//               }
//             }
//             await createBundleDiscount(admin, createdBreak);
//             return json({
//               success: true,
//               message: "Break Create successfully!",
//               breakProductId: createdBreak.id,
//               redirectUrl: `/break/${encodeURIComponent(createdBreak.title)}`,
//             });

//             return redirect(`/break/${encodeURIComponent(createdBreak.title)}`);
//           } catch (createError) {
//             console.error('Error creating break:', createError);
//             return json({
//               // error: "Failed to create break", 
//               error: "Failed to create break",
//               details: createError.message,
//               code: createError.code
//             }, { status: 500 });
//           }
//         }
//       } catch (error) {
//         console.error('Action error:', error);
//         return json({ error: "Failed to save break", details: error.message }, { status: 500 });
//       }
//     }

//     return json({ error: "Invalid method" }, { status: 405 });
//   } catch (outerError) {
//     console.error('Outer action error:', outerError);
//     return json({ error: "Unexpected error in action", details: outerError.message }, { status: 500 });
//   }
// };

// export default function BreakEditor() {
//   const { products, existingBreak, getProduct, breakProductOptions, shopCurrency = 'USD', shop } = useLoaderData();

//   const [productDataa, setProductDataa] = useState(getProduct);
//   const actionData = useActionData();
//   const [showBanner, setShowBanner] = useState(true);
//   const [formErrors, setFormErrors] = useState({});
//   const navigate = useNavigate();
//   const submit = useSubmit();
//   const params = useParams();

//   // Initialize the custom hook
//   const {
//     // Form state
//     formTitle, setFormTitle,
//     status, setStatus,
//     startDate, setStartDate,
//     endDate, setEndDate,
//     freeShippingEnabled, setFreeShippingEnabled,
//     subscribeEnabled, setSubscribeEnabled,
//     percentSavings, setPercentSavings,
//     labelOption, setLabelOption,
//     customLabel, setCustomLabel,
//     products: breakProducts, setProducts,
//     selectedVariantOptions, setSelectedVariantOptions,
//     imageUrls, setImageUrls,
//     // Color state - only colors needed for breaks
//     cardBg, setCardBg,
//     cardBorder, setCardBorder,
//     titleColor, setTitleColor,
//     bundleLabelBg, setBundleLabelBg,
//     bundleLabelColor, setBundleLabelColor,
//     productCardBg, setProductCardBg,
//     productCardBorder, setProductCardBorder,
//     productLabelColor, setProductLabelColor,
//     productPriceColor, setProductPriceColor,
//     productDiscountColor, setProductDiscountColor,
//     productDiscountBg, setProductDiscountBg,
//     freeShippingCardBg, setFreeShippingCardBg,
//     freeShippingLabelColor, setFreeShippingLabelColor,
//     buttonLabelColor, setButtonLabelColor,
//     buttonBgLabelColor, setButtonBgLabelColor,
//     // UI state
//     modalOpen, setModalOpen,
//     deleteIndex, setDeleteIndex,
//     isSubmitting, setIsSubmitting,
//   } = useBreakForm(existingBreak, products);

//   // App Bridge setup for resource picker
//   useEffect(() => {
//     if (typeof window !== 'undefined') {
//       const host =
//         new URLSearchParams(window.location.search).get("host") ||
//         sessionStorage.getItem("shopify-host") ||
//         window.__SHOPIFY_HOST__;

//       const app = createApp({
//         apiKey: import.meta.env.VITE_SHOPIFY_API_KEY,
//         host,
//         forceRedirect: true
//       });

//       window.shopifyApp = app;
//     }
//   }, []);

//   useEffect(() => {
//     if (!actionData) return;

//     // Reset submitting state when action completes
//     setIsSubmitting(false);

//     // Navigate if server suggests a redirect (e.g., after update/delete where title may change)
//     if (actionData.redirectUrl) {
//       navigate(actionData.redirectUrl);
//       return;
//     }

//     // Update form errors from server response
//     if (actionData.errors && Object.keys(actionData.errors).length > 0) {
//       setFormErrors(actionData.errors);
//     } else if (actionData.success) {
//       setFormErrors({});
//     }

//     // Show success/error banner
//     if (actionData.success || actionData.error) {
//       setShowBanner(true);
//       const timeout = setTimeout(() => setShowBanner(false), 5000);
//       return () => clearTimeout(timeout);
//     }
//   }, [actionData, navigate, setIsSubmitting]);

//   const getProductById = async (id) => {
//     if (id == 'random') {
//       const getRandomProduct = () => {
//         const randomIndex = Math.floor(Math.random() * productDataa.length);
//         return productDataa[randomIndex];
//       };
//       return getRandomProduct();
//     }
//     return productDataa.find(p => p.id === id);
//   };

//   // Handle product search for break products
//   const handleProductSearch = async (query, productIndex) => {
//     if (!query || query.length < 2) {
//       setProducts(prev => prev.map((p, i) =>
//         i === productIndex ? { ...p, suggestions: [], loading: false } : p
//       ));
//       return;
//     }

//     setProducts(prev => prev.map((p, i) =>
//       i === productIndex ? { ...p, loading: true } : p
//     ));

//     try {
//       const suggestions = await fetchProductSuggestions(query, products);
//       setProducts(prev => prev.map((p, i) =>
//         i === productIndex ? { ...p, suggestions, loading: false } : p
//       ));
//     } catch (error) {
//       console.error('Error fetching suggestions:', error);
//       setProducts(prev => prev.map((p, i) =>
//         i === productIndex ? { ...p, suggestions: [], loading: false } : p
//       ));
//     }
//   };

//   // Handle form submission
//   const handleSubmit = async () => {
//     const formState = {
//       formTitle,
//       status,
//       startDate,
//       endDate,
//       freeShippingEnabled,
//       subscribeEnabled,
//       percentSavings,
//       labelOption,
//       customLabel,
//       products: breakProducts,
//       selectedVariantOptions,
//       imageUrls: imageUrls || [],
//       // Color values only (not setters) - only colors needed for breaks
//       cardBg,
//       cardBorder,
//       titleColor,
//       bundleLabelBg,
//       bundleLabelColor,
//       productCardBg,
//       productCardBorder,
//       productLabelColor,
//       productPriceColor,
//       productDiscountColor,
//       productDiscountBg,
//       freeShippingCardBg,
//       freeShippingLabelColor,
//       buttonLabelColor,
//       buttonBgLabelColor,
//     };

//     const validationErrors = validateBreakForm(formState);
//     if (Object.keys(validationErrors).length > 0) {
//       setFormErrors(validationErrors);
//       setShowBanner(true);
//       return;
//     }
//     setFormErrors({});
//     setIsSubmitting(true);

//     // Use the helper function to create FormData
//     const formData = createFormData(formState, shop);

//     if (existingBreak) {
//       formData.append("id", existingBreak.id.toString());
//     }

//     try {
//       console.log('formData', formData);
//       submit(formData, { method: existingBreak ? "PUT" : "POST" });
//       // Don't reset isSubmitting here - let the action response handle it
//     } catch (error) {
//       console.log('asdas');
//       console.error('Form submission error:', error);
//       setIsSubmitting(false);
//     }
//   };

//   // Handle break deletion
//   const handleDelete = () => {
//     if (existingBreak) {
//       const formData = new FormData();
//       formData.append("breakId", existingBreak.id.toString());
//       submit(formData, { method: "DELETE" });
//     }
//   };

//   const isEditing = params.title && params.title !== 'new';
//   const pageTitle = isEditing ? `Edit Break: ${formTitle}` : 'Create New Break';
//   const displayErrors = (actionData?.errors && Object.keys(actionData.errors).length > 0)
//     ? actionData.errors
//     : (formErrors || {});

//   return (
//     <Page
//       title={pageTitle}
//       backAction={{ content: 'Breaks', onAction: () => navigate('/bundle-break/new') }}
//       primaryAction={{
//         content: isEditing ? 'Update Break' : 'Create Break',
//         onAction: handleSubmit,
//         loading: isSubmitting,
//         disabled: !formTitle.trim()
//       }}
//       secondaryActions={isEditing ? [
//         {
//           content: 'Delete Break',
//           destructive: true,
//           onAction: () => setModalOpen(true)
//         }
//       ] : []}
//     >
//       <Layout>
//         {actionData?.error && (
//           <Layout.Section>
//             <Banner status="critical" title="Error">
//               <p>{actionData.error}</p>
//             </Banner>
//           </Layout.Section>
//         )}
//         {Object.keys(displayErrors).length > 0 && (
//           <Layout.Section>
//             <Banner tone="critical" title="Please fix the following errors">
//               <BlockStack gap="200">
//                 {Object.entries(displayErrors).map(([key, msg]) => (
//                   <p key={key}>{msg}</p>
//                 ))}
//               </BlockStack>
//             </Banner>
//           </Layout.Section>
//         )}
//         {actionData?.success && (
//           <Layout.Section>
//             <Banner hideIcon="true" tone="success">
//               <p>{actionData.message}</p>
//             </Banner>
//           </Layout.Section>
//         )}
//         <Layout.Section oneHalf>
//           <BlockStack gap="500">
//             <BreakDetails
//               title={formTitle}
//               setTitle={setFormTitle}
//               error={displayErrors.title}
//             />

//             <BreakStatus
//               status={status}
//               setStatus={setStatus}
//               startDate={startDate}
//               setStartDate={setStartDate}
//               endDate={endDate}
//               setEndDate={setEndDate}
//               startDateError={displayErrors.startDate}
//               endDateError={displayErrors.endDate}
//               error={displayErrors.dateRange}
//             />

//             <StaticBreakConfig
//               products={breakProducts}
//               setProducts={setProducts}
//               onProductSearch={handleProductSearch}
//               allProducts={products}
//               errors={displayErrors}
//             />

//             <MultiImagePickerCard
//               label="Break product images"
//               value={imageUrls}
//               onChange={setImageUrls}
//               helpText="Images shown on the break product in Shopify Admin."
//               maxImages={10}
//             />

//             <FreeShippingConfig
//               enabled={freeShippingEnabled}
//               setEnabled={setFreeShippingEnabled}
//             />

//             <SubscriptionConfig
//               enabled={subscribeEnabled}
//               setEnabled={setSubscribeEnabled}
//               percentSavings={percentSavings}
//               setPercentSavings={setPercentSavings}
//               error={displayErrors.percentSavings}
//             />

//             <LabelConfig
//               labelOption={labelOption}
//               setLabelOption={setLabelOption}
//               customLabel={customLabel}
//               setCustomLabel={setCustomLabel}
//               error={displayErrors.customLabel}
//             />

//             <BreakColorSection
//               cardBg={cardBg} setCardBg={setCardBg}
//               cardBorder={cardBorder} setCardBorder={setCardBorder}
//               titleColor={titleColor} setTitleColor={setTitleColor}
//               bundleLabelBg={bundleLabelBg} setBundleLabelBg={setBundleLabelBg}
//               bundleLabelColor={bundleLabelColor} setBundleLabelColor={setBundleLabelColor}
//               productCardBg={productCardBg} setProductCardBg={setProductCardBg}
//               productCardBorder={productCardBorder} setProductCardBorder={setProductCardBorder}
//               productLabelColor={productLabelColor} setProductLabelColor={setProductLabelColor}
//               productPriceColor={productPriceColor} setProductPriceColor={setProductPriceColor}
//               productDiscountColor={productDiscountColor} setProductDiscountColor={setProductDiscountColor}
//               productDiscountBg={productDiscountBg} setProductDiscountBg={setProductDiscountBg}
//               freeShippingCardBg={freeShippingCardBg} setFreeShippingCardBg={setFreeShippingCardBg}
//               freeShippingLabelColor={freeShippingLabelColor} setFreeShippingLabelColor={setFreeShippingLabelColor}
//               buttonLabelColor={buttonLabelColor} setButtonLabelColor={setButtonLabelColor}
//               buttonBgLabelColor={buttonBgLabelColor} setButtonBgLabelColor={setButtonBgLabelColor}
//             />
//           </BlockStack>
//         </Layout.Section>
//         <div oneHalf variant="oneThird" style={{ position: "sticky", top: 0, maxWidth: "40%" }}>
//           <Layout.Section oneHalf>
//             <BlockStack gap="500">
//               <BundlePreview
//                 currency={shopCurrency}
//                 title={formTitle}
//                 freeShippingEnabled={freeShippingEnabled}
//                 subscribeEnabled={subscribeEnabled}
//                 percentSavings={percentSavings}
//                 customLabel={customLabel}
//                 labelOption={labelOption}
//                 cardBg={cardBg}
//                 cardBorder={cardBorder}
//                 titleColor={titleColor}
//                 bundleLabelBg={bundleLabelBg}
//                 bundleLabelColor={bundleLabelColor}
//                 productCardBg={productCardBg}
//                 productCardBorder={productCardBorder}
//                 productLabelColor={productLabelColor}
//                 productPriceColor={productPriceColor}
//                 productDiscountColor={productDiscountColor}
//                 productDiscountBg={productDiscountBg}
//                 freeShippingCardBg={freeShippingCardBg}
//                 freeShippingLabelColor={freeShippingLabelColor}
//                 buttonLabelColor={buttonLabelColor}
//                 buttonBgLabelColor={buttonBgLabelColor}
//                 products={breakProducts}
//                 getProductById={getProductById}

//               />
//             </BlockStack>
//           </Layout.Section>
//           hello
//         </div>
//       </Layout>

//       <DeleteConfirmationModal
//         open={modalOpen}
//         onClose={() => setModalOpen(false)}
//         onConfirm={handleDelete}
//         bundleTitle={formTitle}
//       />
//     </Page>
//   );
// }


// // File: app/routes/break.$title.jsx
// import { useEffect, useState } from "react";
// import { json, redirect } from "@remix-run/node";
// import { useNavigate, useParams, useLoaderData, useActionData, useSubmit } from "@remix-run/react";
// import shopify from "../shopify.server";
// import { authenticate } from "../shopify.server";
// import { BreakColorSection } from "../components/BreakForm/BreakColorSection";
// import createApp from '@shopify/app-bridge';
// import prisma from "../db.server";
// import { getAllProductData } from "../utils/auth.server";
// import {
//   Page,
//   Layout,
//   BlockStack,
//   Banner,
//   Card,
//   Checkbox,
//   Text,
//   InlineStack,
//   Box,
// } from "@shopify/polaris";

// // Import break form components
// import { BreakDetails } from "../components/BreakForm/BreakDetails";
// import { BreakStatus } from "../components/BreakForm/BreakStatus";
// import { StaticBreakConfig } from "../components/BreakForm/StaticBreakConfig";
// import { FreeShippingConfig } from "../components/BreakForm/FreeShippingConfig";
// import { SubscriptionConfig } from "../components/BreakForm/SubscriptionConfig";
// import { LabelConfig } from "../components/BreakForm/LabelConfig";
// import { DeleteConfirmationModal } from "../components/BreakForm/DeleteConfirmationModal";
// import { BundlePreview } from "../components/BreakForm/BundlePreview";
// import { MultiImagePickerCard } from "../components/MultiImagePickerCard";

// // Import custom hooks and utilities
// import { useBreakForm } from "../hooks/useBreakForm";
// import { fetchProductSuggestions, createFormData, validateBreakForm } from "../utils/breakFormHelpers";
// import { createBundleDiscount, deleteShopifyAutomaticDiscountsForBundle, deleteShopifyProduct } from "../utils/discountUtils";

// // ─── Helpers ─────────────────────────────────────────────────────────────────

// const formatPrice = (amount, currency = "USD") => {
//   if (!amount || isNaN(parseFloat(amount))) return "";
//   return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(parseFloat(amount));
// };

// const ShimmerBox = ({ width, height, borderRadius }) => (
//   <div
//     style={{
//       width,
//       height,
//       borderRadius,
//       background: "linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%)",
//       backgroundSize: "200% 100%",
//       animation: "shimmer 1.5s infinite",
//     }}
//   />
// );

// // ─── Break Price Summary ──────────────────────────────────────────────────────
// // Computes total price from breakProducts[].quantities[] and renders
// // Add to Cart + Subscribe rows — exactly like the provided snippet.

// function BreakPriceSummary({
//   breakProducts = [],
//   productDataa = [],
//   currency = "USD",
//   subscribeEnabled,
//   percentSavings,
//   productPriceColor,
//   productDiscountColor,
//   productDiscountBg,
//   buttonLabelColor,
//   buttonBgLabelColor,
// }) {
//   const [totalOriginalPrice, setTotalOriginalPrice]     = useState(0);
//   const [totalDiscountedPrice, setTotalDiscountedPrice] = useState(0);
//   const [loading, setLoading]                           = useState(true);

//   useEffect(() => {
//     let cancelled = false;

//     const computePrices = async () => {
//       setLoading(true);
//       try {
//         const selected = (breakProducts || []).filter(p => p.productId);
//         if (!selected.length) { setLoading(false); return; }

//         let origSum = 0;
//         let discSum = 0;

//         for (const bp of selected) {
//           // Get base price from productDataa
//           const prodData  = productDataa.find(d => d.id === bp.productId);
//           const basePrice = parseFloat(
//             prodData?.variants?.[0]?.price ?? prodData?.price ?? 0
//           );

//           const quantities = bp.quantities || [];

//           if (quantities.length > 0) {
//             for (const qty of quantities) {
//               const qtyCount = parseInt(qty.quantity) || 1;
//               const disc     = parseFloat(qty.discount) || 0;
//               const discType = qty.discountType || "percent";

//               const lineOrig = basePrice * qtyCount;
//               let   lineDisc = lineOrig;

//               if (discType === "percent") {
//                 lineDisc = lineOrig * (1 - disc / 100);
//               } else if (discType === "fixed") {
//                 lineDisc = Math.max(0, lineOrig - disc * qtyCount);
//               }

//               origSum += lineOrig;
//               discSum += lineDisc;
//             }
//           } else {
//             // Fallback: product-level discount
//             const disc     = parseFloat(bp.discount) || 0;
//             const discType = bp.discountType || "percent";
//             origSum += basePrice;
//             if (discType === "percent") {
//               discSum += basePrice * (1 - disc / 100);
//             } else if (discType === "fixed") {
//               discSum += Math.max(0, basePrice - disc);
//             } else {
//               discSum += basePrice;
//             }
//           }
//         }

//         if (!cancelled) {
//           setTotalOriginalPrice(origSum);
//           setTotalDiscountedPrice(discSum);
//         }
//       } catch (e) {
//         console.error("BreakPriceSummary error:", e);
//       } finally {
//         if (!cancelled) setLoading(false);
//       }
//     };

//     computePrices();
//     return () => { cancelled = true; };
//   }, [breakProducts, productDataa]);

//   // Nothing to show if no products selected
//   if (!(breakProducts || []).filter(p => p.productId).length) return null;

//   const displayPrice    = totalDiscountedPrice > 0 ? totalDiscountedPrice : totalOriginalPrice;
//   const hasDiscount     = totalOriginalPrice > totalDiscountedPrice;
//   const discountPercent = hasDiscount
//     ? (((totalOriginalPrice - totalDiscountedPrice) / totalOriginalPrice) * 100).toFixed(0)
//     : 0;
//   const subscribePrice  =
//     subscribeEnabled !== "disable" && parseFloat(percentSavings) > 0 && totalDiscountedPrice > 0
//       ? totalDiscountedPrice - (totalDiscountedPrice * parseFloat(percentSavings)) / 100
//       : null;

//   return (
//     <div style={{ padding: "8px 0" }}>
//       {loading || totalDiscountedPrice <= 0 ? (
//         <div style={{ display: "flex", gap: "8px" }}>
//           <ShimmerBox width="80px"  height="24px" borderRadius="6px" />
//           <ShimmerBox width="120px" height="36px" borderRadius="6px" />
//         </div>
//       ) : (
//         <>
//           {/* Add to Cart row */}
//           <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
//             <Text variant="bodyLg" fontWeight="bold">
//               <span style={{ color: productPriceColor }}>
//                 {!isNaN(parseFloat(displayPrice)) && parseFloat(displayPrice) > 0
//                   ? formatPrice(displayPrice, currency)
//                   : formatPrice(totalOriginalPrice, currency)}
//               </span>
//             </Text>

//             {hasDiscount && (
//               <span style={{
//                 backgroundColor: productDiscountBg,
//                 color: productDiscountColor,
//                 padding: "2px 6px",
//                 borderRadius: "4px",
//                 fontSize: "12px",
//               }}>
//                 {discountPercent}% Off
//               </span>
//             )}

//             <button style={{
//               backgroundColor: buttonBgLabelColor,
//               color: buttonLabelColor,
//               padding: "8px 16px",
//               borderRadius: "6px",
//               border: "none",
//               fontSize: "14px",
//               fontWeight: "500",
//               cursor: "pointer",
//             }}>
//               Add to cart
//             </button>
//           </div>

//           {/* Subscribe row */}
//           {subscribePrice !== null && (
//             <div style={{
//               display: "flex",
//               alignItems: "center",
//               justifyContent: "space-between",
//               paddingTop: "10px",
//             }}>
//               <Text variant="bodyLg" fontWeight="bold">
//                 <span style={{ color: productPriceColor }}>
//                   {formatPrice(subscribePrice, currency)}
//                 </span>
//               </Text>

//               <span style={{
//                 backgroundColor: productDiscountBg,
//                 color: productDiscountColor,
//                 padding: "2px 6px",
//                 borderRadius: "4px",
//                 fontSize: "12px",
//               }}>
//                 {percentSavings}% Off
//               </span>

//               <button style={{
//                 backgroundColor: buttonBgLabelColor,
//                 color: buttonLabelColor,
//                 padding: "8px 16px",
//                 borderRadius: "6px",
//                 border: "none",
//                 fontSize: "14px",
//                 fontWeight: "500",
//                 cursor: "pointer",
//               }}>
//                 Subscribe
//               </button>
//             </div>
//           )}
//         </>
//       )}
//     </div>
//   );
// }

// // ─── Loader ───────────────────────────────────────────────────────────────────

// export const loader = async ({ request, params }) => {
//   const { admin, session } = await shopify.authenticate.admin(request);
//   const shop = session?.shop;
//   if (!shop) throw new Response("Shop not found", { status: 401 });

//   const { title } = params;
//   const url    = new URL(request.url);
//   const search = url.searchParams.get("q") || "";
//   const getProduct = await getAllProductData(request);

//   try {
//     const response = await admin.graphql(`
//       {
//         products(first: 100, query: "${search}") {
//           nodes {
//             id
//             title
//             variants(first: 1) {
//               nodes {
//                 availableForSale
//               }
//             }
//           }
//         }
//       }
//     `);

//     const parsed   = await response.json();
//     const products = parsed.data.products.nodes.map((p) => ({
//       id:        p.id,
//       title:     p.title,
//       available: p.variants.nodes[0]?.availableForSale || false,
//     }));

//     let existingBreak       = null;
//     let breakProductOptions = null;

//     if (title && title !== 'new') {
//       try {
//         const decodedTitle = decodeURIComponent(title).trim();
//         existingBreak = await prisma.break.findFirst({
//           where:   { title: decodedTitle, shop },
//           orderBy: { id: 'desc' },
//           include: {
//             products: {
//               include: { quantities: true }
//             }
//           }
//         });

//         if (existingBreak?.shopifyBreakProductId) {
//           try {
//             const gid = String(existingBreak.shopifyBreakProductId).startsWith('gid://')
//               ? existingBreak.shopifyBreakProductId
//               : `gid://shopify/Product/${existingBreak.shopifyBreakProductId}`;

//             const prodResp = await admin.graphql(`
//               query getBreakProduct($id: ID!) {
//                 product(id: $id) {
//                   id
//                   options { name values }
//                 }
//               }
//             `, { variables: { id: gid } });

//             const prodData = await prodResp.json();
//             const product  = prodData?.data?.product;
//             if (product?.options?.length) {
//               breakProductOptions = product.options.map(o => ({ name: o.name, values: o.values || [] }));
//             }
//           } catch (e) {
//             console.warn('Break product options fetch failed:', e);
//           }
//         }
//       } catch (dbError) {
//         console.error('Database error:', dbError);
//       }
//     }

//     let shopCurrency = 'USD';
//     try {
//       const shopResp = await admin.graphql(`query { shop { currencyCode } }`);
//       const shopData = await shopResp.json();
//       shopCurrency   = shopData?.data?.shop?.currencyCode || 'USD';
//     } catch (e) {
//       console.warn('Could not fetch shop currency:', e);
//     }

//     return json({ products, existingBreak, getProduct, breakProductOptions, shopCurrency, shop });
//   } catch (error) {
//     console.error('Loader error:', error);
//     if (error.message?.includes('session') || error.message?.includes('authenticate')) throw error;
//     throw new Response("Error loading data", { status: 500 });
//   }
// };

// // ─── Action ───────────────────────────────────────────────────────────────────

// export const action = async ({ request }) => {
//   const { admin, session } = await authenticate.admin(request);

//   if (!admin) throw new Error("Admin not authenticated");

//   const shop = session?.shop;
//   if (!shop) return json({ error: "Shop not found" }, { status: 401 });

//   console.log('click event set');

//   try {
//     const formData = await request.formData();
//     const method   = request.method;

//     if (method === "DELETE") {
//       const breakId = formData.get("breakId");
//       try {
//         const breakToDelete = await prisma.break.findUnique({
//           where:  { id: parseInt(breakId) },
//           select: { title: true, shopifyBreakProductId: true, breakCollectionId: true }
//         });

//         const shopifyProductId  = breakToDelete?.shopifyBreakProductId;
//         const breakCollectionId = breakToDelete?.breakCollectionId;

//         await deleteShopifyAutomaticDiscountsForBundle(admin, parseInt(breakId), breakToDelete?.title || null, "Break");
//         if (shopifyProductId) await deleteShopifyProduct(admin, shopifyProductId);

//         await prisma.break.delete({ where: { id: parseInt(breakId) } });

//         if (breakCollectionId) {
//           const remainingBreaks = await prisma.break.count({ where: { breakCollectionId } });
//           if (remainingBreaks === 0) {
//             await prisma.breakCollection.delete({ where: { id: breakCollectionId, shop } });
//           }
//         }

//         return json({ success: true, message: "Break deleted successfully!", redirectUrl: "/bundle-break/new" });
//       } catch (error) {
//         console.error('Delete error:', error);
//         return json({ error: "Failed to delete break", details: error.message }, { status: 500 });
//       }
//     }

//     if (method === "POST" || method === "PUT") {
//       try {
//         const title       = formData.get("title");
//         const labelOption = formData.get("labelOption");
//         const customLabel = formData.get("customLabel");
//         const startDate   = formData.get("startDate");
//         const endDate     = formData.get("endDate");

//         const errors = {};
//         if (!title || title.trim() === "") errors.title = "Title is required";
//         if (labelOption === "custom" && !customLabel?.trim()) errors.customLabel = "Custom label text is required when custom option is selected";
//         if (startDate && endDate && new Date(startDate) >= new Date(endDate)) errors.dateRange = "End date must be after start date";

//         const subscribeEnabled  = formData.get("subscribeEnabled") === "enable";
//         const percentSavingsVal = formData.get("percentSavings") ? parseFloat(formData.get("percentSavings")) : null;
//         if (subscribeEnabled && (!percentSavingsVal || percentSavingsVal <= 0)) {
//           errors.percentSavings = "Percent savings is required when subscription is enabled";
//         }

//         const productsJson = formData.get("products") || "[]";
//         let products = [];
//         try {
//           products = JSON.parse(productsJson) || [];
//         } catch (parseError) {
//           errors.products = "Invalid products data format";
//         }

//         if (!errors.products && Array.isArray(products)) {
//           const validProducts = products.filter(p => p.productId && p.name && p.quantities?.length > 0);
//           if (validProducts.length === 0) errors.products = "At least one product with quantity tiers is required";

//           products.forEach((product, index) => {
//             if (product.productId && product.name) {
//               const hasValidQty = product.quantities?.some(q => q.quantity && (q.discount !== undefined && q.discount !== ""));
//               if (!hasValidQty) errors[`product_${index}_quantities`] = `Product "${product.name}" must have at least one quantity tier with discount`;

//               (product.quantities || []).forEach((q, qIdx) => {
//                 if (q.quantity) {
//                   const qtyNum = parseInt(q.quantity, 10);
//                   if (isNaN(qtyNum) || qtyNum < 2 || qtyNum > 8) errors[`product_${index}_qty_${qIdx}`] = `Quantity must be between 2 and 8 for "${product.name}"`;
//                 }
//                 if (q.discount !== undefined && q.discount !== "") {
//                   const discNum = parseFloat(q.discount);
//                   if (isNaN(discNum) || discNum < 0) errors[`product_${index}_discount_${qIdx}`] = `Invalid discount for "${product.name}"`;
//                   else if (q.discountType === "percent" && discNum > 100) errors[`product_${index}_discount_${qIdx}`] = `Discount cannot exceed 100% for "${product.name}"`;
//                 }
//               });
//             }
//           });
//         }

//         if (Object.keys(errors).length > 0) return json({ errors, success: false }, { status: 400 });

//         const breakData = {
//           shop,
//           title: title.trim(),
//           status: formData.get("status") || "Active",
//           startDate: formData.get("startDate") ? new Date(formData.get("startDate")) : null,
//           endDate:   formData.get("endDate")   ? new Date(formData.get("endDate"))   : null,
//           labelOption:    formData.get("labelOption")  || null,
//           customLabel:    formData.get("customLabel")  || null,
//           freeShipping:   formData.get("freeShipping") === "on",
//           subscribeEnabled: formData.get("subscribeEnabled") === "enable",
//           percentSavings:   formData.get("percentSavings") ? parseFloat(formData.get("percentSavings")) : null,
//           colorSettings: {
//             cardBg:               formData.get("cardBg")               || "#ffffff",
//             cardBorder:           formData.get("cardBorder")           || "#e1e3e5",
//             titleColor:           formData.get("titleColor")           || "#202223",
//             productCardBg:        formData.get("productCardBg")        || "#ffffff",
//             productCardBorder:    formData.get("productCardBorder")    || "#e1e3e5",
//             productLabelColor:    formData.get("productLabelColor")    || "#202223",
//             productPriceColor:    formData.get("productPriceColor")    || "#202223",
//             productDiscountColor: formData.get("productDiscountColor") || "#bf0711",
//             productDiscountBg:    formData.get("productDiscountBg")    || "#ff6b35",
//             freeShippingCardBg:   formData.get("freeShippingCardBg")   || "#EBD4D3",
//             freeShippingLabelColor: formData.get("freeShippingLabelColor") || "#E20000",
//             buttonLabelColor:     formData.get("buttonLabelColor")     || "#ffffff",
//             buttonBgLabelColor:   formData.get("buttonBgLabelColor")   || "#bf0711",
//             bundleLabelBg:        formData.get("bundleLabelBg")        || "#ff6b35",
//             bundleLabelColor:     formData.get("bundleLabelColor")     || "#ffffff",
//           },
//           selectedVariantOptions: (() => {
//             const raw = formData.get("selectedVariantOptions");
//             if (!raw || typeof raw !== 'string') return null;
//             try { const p = JSON.parse(raw); return p && typeof p === 'object' ? p : null; }
//             catch (e) { return null; }
//           })(),
//           imageUrls: (() => {
//             const raw = formData.get("imageUrls");
//             if (!raw) return [];
//             try { const arr = JSON.parse(raw); return Array.isArray(arr) ? arr : []; }
//             catch (e) { return []; }
//           })(),
//         };

//         let breakItem;
//         const breakId = formData.get("id");

//         if (breakId && breakId !== "1") {
//           try {
//             const existingForUpdate = await prisma.break.findUnique({
//               where:  { id: parseInt(breakId) },
//               select: { title: true }
//             });
//             if (existingForUpdate && (String(breakData.title || "").trim() === String(existingForUpdate.title || "").trim())) {
//               return json({
//                 error: "When updating app discount related settings, you must change the break title.",
//                 titleRequired: true,
//                 errors: { title: "When updating app discount related settings, you must change the break title." }
//               }, { status: 422 });
//             }

//             breakItem = await prisma.break.update({
//               where: { id: parseInt(breakId) },
//               data:  { ...breakData, updatedAt: new Date() }
//             });

//             await prisma.breakProduct.deleteMany({ where: { breakId: breakItem.id } });

//             const validProducts = products.filter(p => p.name && p.productId);
//             for (const product of validProducts) {
//               const breakProduct = await prisma.breakProduct.create({
//                 data: { breakId: breakItem.id, name: product.name, shopifyId: product.productId }
//               });
//               if (product.quantities?.length > 0) {
//                 for (const qty of product.quantities) {
//                   if (qty.quantity && qty.discount) {
//                     await prisma.breakProductQuantity.create({
//                       data: {
//                         breakProductId: breakProduct.id,
//                         quantity:       parseInt(qty.quantity),
//                         discount:       parseFloat(qty.discount),
//                         discountType:   qty.discountType || "percent"
//                       }
//                     });
//                   }
//                 }
//               }
//             }

//             await createBundleDiscount(admin, breakItem);
//             return json({
//               success: true,
//               message: "Break updated successfully!",
//               redirectUrl: `/break/${encodeURIComponent(breakData.title)}`,
//             });
//           } catch (updateError) {
//             console.error('Error updating break:', updateError);
//             return json({ error: "Failed to update break", details: updateError.message }, { status: 500 });
//           }
//         } else {
//           try {
//             console.log('breakData', breakData);
//             const createdBreak = await prisma.break.create({ data: breakData });
//             console.log('createdBreak', createdBreak);

//             const validProducts = products.filter(p => p.productId && p.name);
//             for (const product of validProducts) {
//               const breakProduct = await prisma.breakProduct.create({
//                 data: { breakId: createdBreak.id, shopifyId: product.productId, name: product.name }
//               });
//               if (product.quantities?.length > 0) {
//                 for (const qty of product.quantities) {
//                   if (qty.quantity && qty.discount) {
//                     await prisma.breakProductQuantity.create({
//                       data: {
//                         breakProductId: breakProduct.id,
//                         quantity:       parseInt(qty.quantity),
//                         discount:       parseFloat(qty.discount),
//                         discountType:   qty.discountType || "percent"
//                       }
//                     });
//                   }
//                 }
//               }
//             }

//             await createBundleDiscount(admin, createdBreak);
//             return json({
//               success: true,
//               message: "Break Create successfully!",
//               breakProductId: createdBreak.id,
//               redirectUrl: `/break/${encodeURIComponent(createdBreak.title)}`,
//             });

//             return redirect(`/break/${encodeURIComponent(createdBreak.title)}`);
//           } catch (createError) {
//             console.error('Error creating break:', createError);
//             return json({ error: "Failed to create break", details: createError.message, code: createError.code }, { status: 500 });
//           }
//         }
//       } catch (error) {
//         console.error('Action error:', error);
//         return json({ error: "Failed to save break", details: error.message }, { status: 500 });
//       }
//     }

//     return json({ error: "Invalid method" }, { status: 405 });
//   } catch (outerError) {
//     console.error('Outer action error:', outerError);
//     return json({ error: "Unexpected error in action", details: outerError.message }, { status: 500 });
//   }
// };

// // ─── Main Component ───────────────────────────────────────────────────────────

// export default function BreakEditor() {
//   const { products, existingBreak, getProduct, breakProductOptions, shopCurrency = 'USD', shop } = useLoaderData();

//   const [productDataa, setProductDataa] = useState(getProduct);
//   const actionData  = useActionData();
//   const [showBanner, setShowBanner]   = useState(true);
//   const [formErrors, setFormErrors]   = useState({});
//   const navigate = useNavigate();
//   const submit   = useSubmit();
//   const params   = useParams();

//   const {
//     formTitle, setFormTitle,
//     status, setStatus,
//     startDate, setStartDate,
//     endDate, setEndDate,
//     freeShippingEnabled, setFreeShippingEnabled,
//     subscribeEnabled, setSubscribeEnabled,
//     percentSavings, setPercentSavings,
//     labelOption, setLabelOption,
//     customLabel, setCustomLabel,
//     products: breakProducts, setProducts,
//     selectedVariantOptions, setSelectedVariantOptions,
//     imageUrls, setImageUrls,
//     cardBg, setCardBg,
//     cardBorder, setCardBorder,
//     titleColor, setTitleColor,
//     bundleLabelBg, setBundleLabelBg,
//     bundleLabelColor, setBundleLabelColor,
//     productCardBg, setProductCardBg,
//     productCardBorder, setProductCardBorder,
//     productLabelColor, setProductLabelColor,
//     productPriceColor, setProductPriceColor,
//     productDiscountColor, setProductDiscountColor,
//     productDiscountBg, setProductDiscountBg,
//     freeShippingCardBg, setFreeShippingCardBg,
//     freeShippingLabelColor, setFreeShippingLabelColor,
//     buttonLabelColor, setButtonLabelColor,
//     buttonBgLabelColor, setButtonBgLabelColor,
//     modalOpen, setModalOpen,
//     deleteIndex, setDeleteIndex,
//     isSubmitting, setIsSubmitting,
//   } = useBreakForm(existingBreak, products);

//   useEffect(() => {
//     if (typeof window !== 'undefined') {
//       const host =
//         new URLSearchParams(window.location.search).get("host") ||
//         sessionStorage.getItem("shopify-host") ||
//         window.__SHOPIFY_HOST__;

//       const app = createApp({
//         apiKey: import.meta.env.VITE_SHOPIFY_API_KEY,
//         host,
//         forceRedirect: true
//       });

//       window.shopifyApp = app;
//     }
//   }, []);

//   useEffect(() => {
//     if (!actionData) return;
//     setIsSubmitting(false);

//     if (actionData.redirectUrl) { navigate(actionData.redirectUrl); return; }

//     if (actionData.errors && Object.keys(actionData.errors).length > 0) {
//       setFormErrors(actionData.errors);
//     } else if (actionData.success) {
//       setFormErrors({});
//     }

//     if (actionData.success || actionData.error) {
//       setShowBanner(true);
//       const timeout = setTimeout(() => setShowBanner(false), 5000);
//       return () => clearTimeout(timeout);
//     }
//   }, [actionData, navigate, setIsSubmitting]);

//   const getProductById = async (id) => {
//     if (id === 'random') {
//       const randomIndex = Math.floor(Math.random() * productDataa.length);
//       return productDataa[randomIndex];
//     }
//     return productDataa.find(p => p.id === id);
//   };

//   const handleProductSearch = async (query, productIndex) => {
//     if (!query || query.length < 2) {
//       setProducts(prev => prev.map((p, i) =>
//         i === productIndex ? { ...p, suggestions: [], loading: false } : p
//       ));
//       return;
//     }

//     setProducts(prev => prev.map((p, i) =>
//       i === productIndex ? { ...p, loading: true } : p
//     ));

//     try {
//       const suggestions = await fetchProductSuggestions(query, products);
//       setProducts(prev => prev.map((p, i) =>
//         i === productIndex ? { ...p, suggestions, loading: false } : p
//       ));
//     } catch (error) {
//       console.error('Error fetching suggestions:', error);
//       setProducts(prev => prev.map((p, i) =>
//         i === productIndex ? { ...p, suggestions: [], loading: false } : p
//       ));
//     }
//   };

//   const handleSubmit = async () => {
//     const formState = {
//       formTitle, status, startDate, endDate,
//       freeShippingEnabled, subscribeEnabled, percentSavings,
//       labelOption, customLabel,
//       products: breakProducts,
//       selectedVariantOptions,
//       imageUrls: imageUrls || [],
//       cardBg, cardBorder, titleColor,
//       bundleLabelBg, bundleLabelColor,
//       productCardBg, productCardBorder, productLabelColor, productPriceColor,
//       productDiscountColor, productDiscountBg,
//       freeShippingCardBg, freeShippingLabelColor,
//       buttonLabelColor, buttonBgLabelColor,
//     };

//     const validationErrors = validateBreakForm(formState);
//     if (Object.keys(validationErrors).length > 0) {
//       setFormErrors(validationErrors);
//       setShowBanner(true);
//       return;
//     }

//     setFormErrors({});
//     setIsSubmitting(true);

//     const formData = createFormData(formState, shop);
//     if (existingBreak) formData.append("id", existingBreak.id.toString());

//     try {
//       console.log('formData', formData);
//       submit(formData, { method: existingBreak ? "PUT" : "POST" });
//     } catch (error) {
//       console.error('Form submission error:', error);
//       setIsSubmitting(false);
//     }
//   };

//   const handleDelete = () => {
//     if (existingBreak) {
//       const formData = new FormData();
//       formData.append("breakId", existingBreak.id.toString());
//       submit(formData, { method: "DELETE" });
//     }
//   };

//   const isEditing      = params.title && params.title !== 'new';
//   const pageTitle      = isEditing ? `Edit Break: ${formTitle}` : 'Create New Break';
//   const displayErrors  =
//     (actionData?.errors && Object.keys(actionData.errors).length > 0)
//       ? actionData.errors
//       : (formErrors || {});

//   return (
//     <Page
//       title={pageTitle}
//       backAction={{ content: 'Breaks', onAction: () => navigate('/bundle-break/new') }}
//       primaryAction={{
//         content:  isEditing ? 'Update Break' : 'Create Break',
//         onAction: handleSubmit,
//         loading:  isSubmitting,
//         disabled: !formTitle.trim()
//       }}
//       secondaryActions={isEditing ? [
//         { content: 'Delete Break', destructive: true, onAction: () => setModalOpen(true) }
//       ] : []}
//     >
//       <Layout>
//         {actionData?.error && (
//           <Layout.Section>
//             <Banner status="critical" title="Error"><p>{actionData.error}</p></Banner>
//           </Layout.Section>
//         )}
//         {Object.keys(displayErrors).length > 0 && (
//           <Layout.Section>
//             <Banner tone="critical" title="Please fix the following errors">
//               <BlockStack gap="200">
//                 {Object.entries(displayErrors).map(([key, msg]) => <p key={key}>{msg}</p>)}
//               </BlockStack>
//             </Banner>
//           </Layout.Section>
//         )}
//         {actionData?.success && (
//           <Layout.Section>
//             <Banner hideIcon="true" tone="success"><p>{actionData.message}</p></Banner>
//           </Layout.Section>
//         )}

//         {/* ── Left column: form controls ── */}
//         <Layout.Section oneHalf>
//           <BlockStack gap="500">
//             <BreakDetails title={formTitle} setTitle={setFormTitle} error={displayErrors.title} />

//             <BreakStatus
//               status={status} setStatus={setStatus}
//               startDate={startDate} setStartDate={setStartDate}
//               endDate={endDate} setEndDate={setEndDate}
//               startDateError={displayErrors.startDate}
//               endDateError={displayErrors.endDate}
//               error={displayErrors.dateRange}
//             />

//             <StaticBreakConfig
//               products={breakProducts}
//               setProducts={setProducts}
//               onProductSearch={handleProductSearch}
//               allProducts={products}
//               errors={displayErrors}
//             />

//             <MultiImagePickerCard
//               label="Break product images"
//               value={imageUrls}
//               onChange={setImageUrls}
//               helpText="Images shown on the break product in Shopify Admin."
//               maxImages={10}
//             />

//             <FreeShippingConfig enabled={freeShippingEnabled} setEnabled={setFreeShippingEnabled} />

//             <SubscriptionConfig
//               enabled={subscribeEnabled}
//               setEnabled={setSubscribeEnabled}
//               percentSavings={percentSavings}
//               setPercentSavings={setPercentSavings}
//               error={displayErrors.percentSavings}
//             />

//             <LabelConfig
//               labelOption={labelOption} setLabelOption={setLabelOption}
//               customLabel={customLabel} setCustomLabel={setCustomLabel}
//               error={displayErrors.customLabel}
//             />

//             <BreakColorSection
//               cardBg={cardBg} setCardBg={setCardBg}
//               cardBorder={cardBorder} setCardBorder={setCardBorder}
//               titleColor={titleColor} setTitleColor={setTitleColor}
//               bundleLabelBg={bundleLabelBg} setBundleLabelBg={setBundleLabelBg}
//               bundleLabelColor={bundleLabelColor} setBundleLabelColor={setBundleLabelColor}
//               productCardBg={productCardBg} setProductCardBg={setProductCardBg}
//               productCardBorder={productCardBorder} setProductCardBorder={setProductCardBorder}
//               productLabelColor={productLabelColor} setProductLabelColor={setProductLabelColor}
//               productPriceColor={productPriceColor} setProductPriceColor={setProductPriceColor}
//               productDiscountColor={productDiscountColor} setProductDiscountColor={setProductDiscountColor}
//               productDiscountBg={productDiscountBg} setProductDiscountBg={setProductDiscountBg}
//               freeShippingCardBg={freeShippingCardBg} setFreeShippingCardBg={setFreeShippingCardBg}
//               freeShippingLabelColor={freeShippingLabelColor} setFreeShippingLabelColor={setFreeShippingLabelColor}
//               buttonLabelColor={buttonLabelColor} setButtonLabelColor={setButtonLabelColor}
//               buttonBgLabelColor={buttonBgLabelColor} setButtonBgLabelColor={setButtonBgLabelColor}
//             />
//           </BlockStack>
//         </Layout.Section>

//         {/* ── Right column: preview + price summary ── */}
//         <div oneHalf variant="oneThird" style={{ position: "sticky", top: 0, maxWidth: "40%" }}>
//           <Layout.Section oneHalf>
//             <BlockStack gap="500">
//               <BundlePreview
//                 currency={shopCurrency}
//                 title={formTitle}
//                 freeShippingEnabled={freeShippingEnabled}
//                 subscribeEnabled={subscribeEnabled}
//                 percentSavings={percentSavings}
//                 customLabel={customLabel}
//                 labelOption={labelOption}
//                 cardBg={cardBg}
//                 cardBorder={cardBorder}
//                 titleColor={titleColor}
//                 bundleLabelBg={bundleLabelBg}
//                 bundleLabelColor={bundleLabelColor}
//                 productCardBg={productCardBg}
//                 productCardBorder={productCardBorder}
//                 productLabelColor={productLabelColor}
//                 productPriceColor={productPriceColor}
//                 productDiscountColor={productDiscountColor}
//                 productDiscountBg={productDiscountBg}
//                 freeShippingCardBg={freeShippingCardBg}
//                 freeShippingLabelColor={freeShippingLabelColor}
//                 buttonLabelColor={buttonLabelColor}
//                 buttonBgLabelColor={buttonBgLabelColor}
//                 products={breakProducts}
//                 getProductById={getProductById}
//               />

//               {/* ── Price Summary (replaces "hello") ── */}
//               <BreakPriceSummary
//                 breakProducts={breakProducts}
//                 productDataa={productDataa}
//                 currency={shopCurrency}
//                 subscribeEnabled={subscribeEnabled}
//                 percentSavings={percentSavings}
//                 productPriceColor={productPriceColor}
//                 productDiscountColor={productDiscountColor}
//                 productDiscountBg={productDiscountBg}
//                 buttonLabelColor={buttonLabelColor}
//                 buttonBgLabelColor={buttonBgLabelColor}
//               />
//             </BlockStack>
//             	helo
//           </Layout.Section>
//         </div>

//       </Layout>

//       <DeleteConfirmationModal
//         open={modalOpen}
//         onClose={() => setModalOpen(false)}
//         onConfirm={handleDelete}
//         bundleTitle={formTitle}
//       />
//     </Page>
//   );
// }


// File: app/routes/break.$title.jsx
import { useEffect, useState } from "react";
import { json, redirect } from "@remix-run/node";
import { useNavigate, useParams, useLoaderData, useActionData, useSubmit } from "@remix-run/react";
import shopify from "../shopify.server";
import { authenticate } from "../shopify.server";
import { BreakColorSection } from "../components/BreakForm/BreakColorSection";
import createApp from '@shopify/app-bridge';
import prisma from "../db.server";
import { getAllProductData } from "../utils/auth.server";
import {
  Page,
  Layout,
  BlockStack,
  Banner,
  Card,
  Checkbox,
  Text,
  InlineStack,
  Box,
} from "@shopify/polaris";

import { BreakDetails } from "../components/BreakForm/BreakDetails";
import { BreakStatus } from "../components/BreakForm/BreakStatus";
import { StaticBreakConfig } from "../components/BreakForm/StaticBreakConfig";
import { FreeShippingConfig } from "../components/BreakForm/FreeShippingConfig";
import { SubscriptionConfig } from "../components/BreakForm/SubscriptionConfig";
import { LabelConfig } from "../components/BreakForm/LabelConfig";
import { DeleteConfirmationModal } from "../components/BreakForm/DeleteConfirmationModal";
import { BundlePreview } from "../components/BreakForm/BundlePreview";
import { MultiImagePickerCard } from "../components/MultiImagePickerCard";

import { useBreakForm } from "../hooks/useBreakForm";
import { fetchProductSuggestions, createFormData, validateBreakForm } from "../utils/breakFormHelpers";
import { createBundleDiscount, deleteShopifyAutomaticDiscountsForBundle, deleteShopifyProduct } from "../utils/discountUtils";

const formatPrice = (amount, currency = "USD") => {
  if (!amount || isNaN(parseFloat(amount))) return "";
  return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(parseFloat(amount));
};

const ShimmerBox = ({ width, height, borderRadius }) => (
  <div style={{ width, height, borderRadius, background: "linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%)", backgroundSize: "200% 100%", animation: "shimmer 1.5s infinite" }} />
);

const BREAK_PRESETS = [
  { name: "Green",   color: "#268E05", values: { cardBg: "#F9FFFA", cardBorder: "#e1e3e5", titleColor: "#00601e", bundleLabelBg: "#E2F7DB", bundleLabelColor: "#1E7B00", productCardBg: "#F0F9ED", productCardBorder: "#A8D5A2", productLabelColor: "#2A9A10", productPriceColor: "#00601e", productDiscountColor: "#1C7510", productDiscountBg: "#E2F7DB", freeShippingCardBg: "#E2F7DB", freeShippingLabelColor: "#1E7B00", buttonLabelColor: "#FFFFFF", buttonBgLabelColor: "#268E05" } },
  { name: "Red",     color: "#E20000", values: { cardBg: "#FFF9F9", cardBorder: "#e1e3e5", titleColor: "#8B0000", bundleLabelBg: "#EBD4D3", bundleLabelColor: "#B91C1C", productCardBg: "#F5E8E7", productCardBorder: "#D4A5A5", productLabelColor: "#DC2626", productPriceColor: "#8B0000", productDiscountColor: "#B91C1C", productDiscountBg: "#EBD4D3", freeShippingCardBg: "#EBD4D3", freeShippingLabelColor: "#B91C1C", buttonLabelColor: "#FFFFFF", buttonBgLabelColor: "#E20000" } },
  { name: "Purple",  color: "#DD0BDD", values: { cardBg: "#FDF9FF", cardBorder: "#e1e3e5", titleColor: "#7B1FA2", bundleLabelBg: "#FFE2FF", bundleLabelColor: "#BA68C8", productCardBg: "#FFF0FF", productCardBorder: "#E1BEE7", productLabelColor: "#CE93D8", productPriceColor: "#7B1FA2", productDiscountColor: "#BA68C8", productDiscountBg: "#FFE2FF", freeShippingCardBg: "#FFE2FF", freeShippingLabelColor: "#BA68C8", buttonLabelColor: "#FFFFFF", buttonBgLabelColor: "#DD0BDD" } },
  { name: "Grey",    color: "#919191", values: { cardBg: "#F9F9F9", cardBorder: "#e1e3e5", titleColor: "#424242", bundleLabelBg: "#EBEBEB", bundleLabelColor: "#757575", productCardBg: "#F5F5F5", productCardBorder: "#BDBDBD", productLabelColor: "#9E9E9E", productPriceColor: "#424242", productDiscountColor: "#757575", productDiscountBg: "#EBEBEB", freeShippingCardBg: "#EBEBEB", freeShippingLabelColor: "#757575", buttonLabelColor: "#FFFFFF", buttonBgLabelColor: "#919191" } },
  { name: "Blue",    color: "#0094D6", values: { cardBg: "#F9FCFF", cardBorder: "#e1e3e5", titleColor: "#1565C0", bundleLabelBg: "#E3F2FD", bundleLabelColor: "#1976D2", productCardBg: "#F0F9FF", productCardBorder: "#BBDEFB", productLabelColor: "#2196F3", productPriceColor: "#1565C0", productDiscountColor: "#1976D2", productDiscountBg: "#E3F2FD", freeShippingCardBg: "#E3F2FD", freeShippingLabelColor: "#1976D2", buttonLabelColor: "#FFFFFF", buttonBgLabelColor: "#0094D6" } },
  { name: "Magenta", color: "#A200F8", values: { cardBg: "#FDF9FF", cardBorder: "#e1e3e5", titleColor: "#7B1FA2", bundleLabelBg: "#F3E5F5", bundleLabelColor: "#9C27B0", productCardBg: "#FEF0F8", productCardBorder: "#E1BEE7", productLabelColor: "#BA68C8", productPriceColor: "#7B1FA2", productDiscountColor: "#9C27B0", productDiscountBg: "#F3E5F5", freeShippingCardBg: "#F3E5F5", freeShippingLabelColor: "#9C27B0", buttonLabelColor: "#FFFFFF", buttonBgLabelColor: "#A200F8" } },
  { name: "Orange",  color: "#E27900", values: { cardBg: "#FFF9F0", cardBorder: "#e1e3e5", titleColor: "#BF360C", bundleLabelBg: "#FFE6C9", bundleLabelColor: "#F57C00", productCardBg: "#FFF4E6", productCardBorder: "#FFCC80", productLabelColor: "#FF9800", productPriceColor: "#BF360C", productDiscountColor: "#F57C00", productDiscountBg: "#FFE6C9", freeShippingCardBg: "#FFE6C9", freeShippingLabelColor: "#F57C00", buttonLabelColor: "#FFFFFF", buttonBgLabelColor: "#E27900" } },
];

function BreakColorPresets({ setCardBg, setCardBorder, setTitleColor, setBundleLabelBg, setBundleLabelColor, setProductCardBg, setProductCardBorder, setProductLabelColor, setProductPriceColor, setProductDiscountColor, setProductDiscountBg, setFreeShippingCardBg, setFreeShippingLabelColor, setButtonLabelColor, setButtonBgLabelColor }) {
  const setterMap = { cardBg: setCardBg, cardBorder: setCardBorder, titleColor: setTitleColor, bundleLabelBg: setBundleLabelBg, bundleLabelColor: setBundleLabelColor, productCardBg: setProductCardBg, productCardBorder: setProductCardBorder, productLabelColor: setProductLabelColor, productPriceColor: setProductPriceColor, productDiscountColor: setProductDiscountColor, productDiscountBg: setProductDiscountBg, freeShippingCardBg: setFreeShippingCardBg, freeShippingLabelColor: setFreeShippingLabelColor, buttonLabelColor: setButtonLabelColor, buttonBgLabelColor: setButtonBgLabelColor };
  const applyPreset = (preset) => { Object.entries(preset.values).forEach(([key, val]) => { if (setterMap[key]) setterMap[key](val); }); };
  return (
    <Box padding="400" background="bg-surface" borderRadius="300" borderWidth="025" borderColor="border">
      <BlockStack gap="300">
        <Text variant="headingSm" as="h6">Color Presets</Text>
        <InlineStack gap="300" wrap={false}>
          {BREAK_PRESETS.map((preset) => (
            <div key={preset.name} title={preset.name} onClick={() => applyPreset(preset)}
              style={{ backgroundColor: preset.color, width: "28px", height: "28px", borderRadius: "50%", cursor: "pointer", border: "2px solid #e1e3e5", flexShrink: 0, transition: "transform 0.15s" }}
              onMouseEnter={e => e.currentTarget.style.transform = "scale(1.2)"}
              onMouseLeave={e => e.currentTarget.style.transform = "scale(1)"}
            />
          ))}
        </InlineStack>
      </BlockStack>
    </Box>
  );
}

function BreakPriceSummary({ breakProducts = [], productDataa = [], currency = "USD", subscribeEnabled, percentSavings, productPriceColor, productDiscountColor, productDiscountBg, buttonLabelColor, buttonBgLabelColor }) {
  const [totalOriginalPrice, setTotalOriginalPrice] = useState(0);
  const [totalDiscountedPrice, setTotalDiscountedPrice] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const computePrices = async () => {
      setLoading(true);
      try {
        const selected = (breakProducts || []).filter(p => p.productId);
        if (!selected.length) { setLoading(false); return; }
        let origSum = 0, discSum = 0;
        for (const bp of selected) {
          const prodData = productDataa.find(d => d.id === bp.productId);
          const basePrice = parseFloat(prodData?.variants?.[0]?.price ?? prodData?.price ?? 0);
          const quantities = bp.quantities || [];
          if (quantities.length > 0) {
            for (const qty of quantities) {
              const qtyCount = parseInt(qty.quantity) || 1;
              const disc = parseFloat(qty.discount) || 0;
              const discType = qty.discountType || "percent";
              const lineOrig = basePrice * qtyCount;
              let lineDisc = lineOrig;
              if (discType === "percent") lineDisc = lineOrig * (1 - disc / 100);
              else if (discType === "fixed") lineDisc = Math.max(0, lineOrig - disc * qtyCount);
              origSum += lineOrig; discSum += lineDisc;
            }
          } else {
            const disc = parseFloat(bp.discount) || 0;
            const discType = bp.discountType || "percent";
            origSum += basePrice;
            if (discType === "percent") discSum += basePrice * (1 - disc / 100);
            else if (discType === "fixed") discSum += Math.max(0, basePrice - disc);
            else discSum += basePrice;
          }
        }
        if (!cancelled) { setTotalOriginalPrice(origSum); setTotalDiscountedPrice(discSum); }
      } catch (e) { console.error("BreakPriceSummary error:", e); }
      finally { if (!cancelled) setLoading(false); }
    };
    computePrices();
    return () => { cancelled = true; };
  }, [breakProducts, productDataa]);

  if (!(breakProducts || []).filter(p => p.productId).length) return null;
  const displayPrice = totalDiscountedPrice > 0 ? totalDiscountedPrice : totalOriginalPrice;
  const hasDiscount = totalOriginalPrice > totalDiscountedPrice;
  const discountPercent = hasDiscount ? (((totalOriginalPrice - totalDiscountedPrice) / totalOriginalPrice) * 100).toFixed(0) : 0;
  const subscribePrice = subscribeEnabled !== "disable" && parseFloat(percentSavings) > 0 && totalDiscountedPrice > 0 ? totalDiscountedPrice - (totalDiscountedPrice * parseFloat(percentSavings)) / 100 : null;

  return (
    <div style={{ padding: "8px 0" }}>
      {loading || totalDiscountedPrice <= 0 ? (
        <div style={{ display: "flex", gap: "8px" }}>
          <ShimmerBox width="80px" height="24px" borderRadius="6px" />
          <ShimmerBox width="120px" height="36px" borderRadius="6px" />
        </div>
      ) : (
        <>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <Text variant="bodyLg" fontWeight="bold">
              <span style={{ color: productPriceColor }}>{!isNaN(parseFloat(displayPrice)) && parseFloat(displayPrice) > 0 ? formatPrice(displayPrice, currency) : formatPrice(totalOriginalPrice, currency)}</span>
            </Text>
            {hasDiscount && <span style={{ backgroundColor: productDiscountBg, color: productDiscountColor, padding: "2px 6px", borderRadius: "4px", fontSize: "12px" }}>{discountPercent}% Off</span>}
            <button style={{ backgroundColor: buttonBgLabelColor, color: buttonLabelColor, padding: "8px 16px", borderRadius: "6px", border: "none", fontSize: "14px", fontWeight: "500", cursor: "pointer" }}>Add to cart</button>
          </div>
          {subscribePrice !== null && (
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", paddingTop: "10px" }}>
              <Text variant="bodyLg" fontWeight="bold"><span style={{ color: productPriceColor }}>{formatPrice(subscribePrice, currency)}</span></Text>
              <span style={{ backgroundColor: productDiscountBg, color: productDiscountColor, padding: "2px 6px", borderRadius: "4px", fontSize: "12px" }}>{percentSavings}% Off</span>
              <button style={{ backgroundColor: buttonBgLabelColor, color: buttonLabelColor, padding: "8px 16px", borderRadius: "6px", border: "none", fontSize: "14px", fontWeight: "500", cursor: "pointer" }}>Subscribe</button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export const loader = async ({ request, params }) => {
  const { admin, session } = await shopify.authenticate.admin(request);
  const shop = session?.shop;
  if (!shop) throw new Response("Shop not found", { status: 401 });
  const { title } = params;
  const url = new URL(request.url);
  const search = url.searchParams.get("q") || "";
  const getProduct = await getAllProductData(request);
  try {
    const response = await admin.graphql(`{ products(first: 100, query: "${search}") { nodes { id title variants(first: 1) { nodes { availableForSale } } } } }`);
    const parsed = await response.json();
    const products = parsed.data.products.nodes.map((p) => ({ id: p.id, title: p.title, available: p.variants.nodes[0]?.availableForSale || false }));
    let existingBreak = null, breakProductOptions = null;
    if (title && title !== 'new') {
      try {
        const decodedTitle = decodeURIComponent(title).trim();
        existingBreak = await prisma.break.findFirst({ where: { title: decodedTitle, shop }, orderBy: { id: 'desc' }, include: { products: { include: { quantities: true } } } });
        if (existingBreak?.shopifyBreakProductId) {
          try {
            const gid = String(existingBreak.shopifyBreakProductId).startsWith('gid://') ? existingBreak.shopifyBreakProductId : `gid://shopify/Product/${existingBreak.shopifyBreakProductId}`;
            const prodResp = await admin.graphql(`query getBreakProduct($id: ID!) { product(id: $id) { id options { name values } } }`, { variables: { id: gid } });
            const prodData = await prodResp.json();
            const product = prodData?.data?.product;
            if (product?.options?.length) { breakProductOptions = product.options.map(o => ({ name: o.name, values: o.values || [] })); }
          } catch (e) { console.warn('Break product options fetch failed:', e); }
        }
      } catch (dbError) { console.error('Database error:', dbError); }
    }
    let shopCurrency = 'USD';
    try { const shopResp = await admin.graphql(`query { shop { currencyCode } }`); const shopData = await shopResp.json(); shopCurrency = shopData?.data?.shop?.currencyCode || 'USD'; } catch (e) { console.warn('Could not fetch shop currency:', e); }
    return json({ products, existingBreak, getProduct, breakProductOptions, shopCurrency, shop });
  } catch (error) {
    console.error('Loader error:', error);
    if (error.message?.includes('session') || error.message?.includes('authenticate')) throw error;
    throw new Response("Error loading data", { status: 500 });
  }
};

export const action = async ({ request }) => {
  const { admin, session } = await authenticate.admin(request);
  if (!admin) throw new Error("Admin not authenticated");
  const shop = session?.shop;
  if (!shop) return json({ error: "Shop not found" }, { status: 401 });
  console.log('click event set');
  try {
    const formData = await request.formData();
    const method = request.method;
    if (method === "DELETE") {
      const breakId = formData.get("breakId");
      try {
        const breakToDelete = await prisma.break.findUnique({ where: { id: parseInt(breakId) }, select: { title: true, shopifyBreakProductId: true, breakCollectionId: true } });
        const shopifyProductId = breakToDelete?.shopifyBreakProductId;
        const breakCollectionId = breakToDelete?.breakCollectionId;
        await deleteShopifyAutomaticDiscountsForBundle(admin, parseInt(breakId), breakToDelete?.title || null, "Break");
        if (shopifyProductId) await deleteShopifyProduct(admin, shopifyProductId);
        await prisma.break.delete({ where: { id: parseInt(breakId) } });
        if (breakCollectionId) { const remainingBreaks = await prisma.break.count({ where: { breakCollectionId } }); if (remainingBreaks === 0) { await prisma.breakCollection.delete({ where: { id: breakCollectionId, shop } }); } }
        return json({ success: true, message: "Break deleted successfully!", redirectUrl: "/bundle-break/new" });
      } catch (error) { console.error('Delete error:', error); return json({ error: "Failed to delete break", details: error.message }, { status: 500 }); }
    }
    if (method === "POST" || method === "PUT") {
      try {
        const title = formData.get("title"), labelOption = formData.get("labelOption"), customLabel = formData.get("customLabel"), startDate = formData.get("startDate"), endDate = formData.get("endDate");
        const errors = {};
        if (!title || title.trim() === "") errors.title = "Title is required";
        if (labelOption === "custom" && !customLabel?.trim()) errors.customLabel = "Custom label text is required when custom option is selected";
        if (startDate && endDate && new Date(startDate) >= new Date(endDate)) errors.dateRange = "End date must be after start date";
        const subscribeEnabled = formData.get("subscribeEnabled") === "enable";
        const percentSavingsVal = formData.get("percentSavings") ? parseFloat(formData.get("percentSavings")) : null;
        if (subscribeEnabled && (!percentSavingsVal || percentSavingsVal <= 0)) { errors.percentSavings = "Percent savings is required when subscription is enabled"; }
        const productsJson = formData.get("products") || "[]";
        let products = [];
        try { products = JSON.parse(productsJson) || []; } catch (parseError) { errors.products = "Invalid products data format"; }
        if (!errors.products && Array.isArray(products)) {
          const validProducts = products.filter(p => p.productId && p.name && p.quantities?.length > 0);
          if (validProducts.length === 0) errors.products = "At least one product with quantity tiers is required";
          products.forEach((product, index) => {
            if (product.productId && product.name) {
              const hasValidQty = product.quantities?.some(q => q.quantity && (q.discount !== undefined && q.discount !== ""));
              if (!hasValidQty) errors[`product_${index}_quantities`] = `Product "${product.name}" must have at least one quantity tier with discount`;
              (product.quantities || []).forEach((q, qIdx) => {
                if (q.quantity) { const qtyNum = parseInt(q.quantity, 10); if (isNaN(qtyNum) || qtyNum < 2 || qtyNum > 8) errors[`product_${index}_qty_${qIdx}`] = `Quantity must be between 2 and 8 for "${product.name}"`; }
                if (q.discount !== undefined && q.discount !== "") { const discNum = parseFloat(q.discount); if (isNaN(discNum) || discNum < 0) errors[`product_${index}_discount_${qIdx}`] = `Invalid discount for "${product.name}"`; else if (q.discountType === "percent" && discNum > 100) errors[`product_${index}_discount_${qIdx}`] = `Discount cannot exceed 100% for "${product.name}"`; }
              });
            }
          });
        }
        if (Object.keys(errors).length > 0) return json({ errors, success: false }, { status: 400 });
        const breakData = {
          shop, title: title.trim(), status: formData.get("status") || "Active",
          startDate: formData.get("startDate") ? new Date(formData.get("startDate")) : null,
          endDate: formData.get("endDate") ? new Date(formData.get("endDate")) : null,
          labelOption: formData.get("labelOption") || null, customLabel: formData.get("customLabel") || null,
          freeShipping: formData.get("freeShipping") === "on", subscribeEnabled: formData.get("subscribeEnabled") === "enable",
          percentSavings: formData.get("percentSavings") ? parseFloat(formData.get("percentSavings")) : null,
          colorSettings: { cardBg: formData.get("cardBg") || "#ffffff", cardBorder: formData.get("cardBorder") || "#e1e3e5", titleColor: formData.get("titleColor") || "#202223", productCardBg: formData.get("productCardBg") || "#ffffff", productCardBorder: formData.get("productCardBorder") || "#e1e3e5", productLabelColor: formData.get("productLabelColor") || "#202223", productPriceColor: formData.get("productPriceColor") || "#202223", productDiscountColor: formData.get("productDiscountColor") || "#bf0711", productDiscountBg: formData.get("productDiscountBg") || "#ff6b35", freeShippingCardBg: formData.get("freeShippingCardBg") || "#EBD4D3", freeShippingLabelColor: formData.get("freeShippingLabelColor") || "#E20000", buttonLabelColor: formData.get("buttonLabelColor") || "#ffffff", buttonBgLabelColor: formData.get("buttonBgLabelColor") || "#bf0711", bundleLabelBg: formData.get("bundleLabelBg") || "#ff6b35", bundleLabelColor: formData.get("bundleLabelColor") || "#ffffff" },
          selectedVariantOptions: (() => { const raw = formData.get("selectedVariantOptions"); if (!raw || typeof raw !== 'string') return null; try { const p = JSON.parse(raw); return p && typeof p === 'object' ? p : null; } catch (e) { return null; } })(),
          imageUrls: (() => { const raw = formData.get("imageUrls"); if (!raw) return []; try { const arr = JSON.parse(raw); return Array.isArray(arr) ? arr : []; } catch (e) { return []; } })(),
        };
        let breakItem;
        const breakId = formData.get("id");
        if (breakId && breakId !== "1") {
          try {
            const existingForUpdate = await prisma.break.findUnique({ where: { id: parseInt(breakId) }, select: { title: true } });
            if (existingForUpdate && (String(breakData.title || "").trim() === String(existingForUpdate.title || "").trim())) { return json({ error: "When updating app discount related settings, you must change the break title.", titleRequired: true, errors: { title: "When updating app discount related settings, you must change the break title." } }, { status: 422 }); }
            breakItem = await prisma.break.update({ where: { id: parseInt(breakId) }, data: { ...breakData, updatedAt: new Date() } });
            await prisma.breakProduct.deleteMany({ where: { breakId: breakItem.id } });
            const validProducts = products.filter(p => p.name && p.productId);
            for (const product of validProducts) {
              const breakProduct = await prisma.breakProduct.create({ data: { breakId: breakItem.id, name: product.name, shopifyId: product.productId } });
              if (product.quantities?.length > 0) { for (const qty of product.quantities) { if (qty.quantity && qty.discount) { await prisma.breakProductQuantity.create({ data: { breakProductId: breakProduct.id, quantity: parseInt(qty.quantity), discount: parseFloat(qty.discount), discountType: qty.discountType || "percent" } }); } } }
            }
            await createBundleDiscount(admin, breakItem);
            return json({ success: true, message: "Break updated successfully!", redirectUrl: `/break/${encodeURIComponent(breakData.title)}` });
          } catch (updateError) { console.error('Error updating break:', updateError); return json({ error: "Failed to update break", details: updateError.message }, { status: 500 }); }
        } else {
          try {
            console.log('breakData', breakData);
            const createdBreak = await prisma.break.create({ data: breakData });
            console.log('createdBreak', createdBreak);
            const validProducts = products.filter(p => p.productId && p.name);
            for (const product of validProducts) {
              const breakProduct = await prisma.breakProduct.create({ data: { breakId: createdBreak.id, shopifyId: product.productId, name: product.name } });
              if (product.quantities?.length > 0) { for (const qty of product.quantities) { if (qty.quantity && qty.discount) { await prisma.breakProductQuantity.create({ data: { breakProductId: breakProduct.id, quantity: parseInt(qty.quantity), discount: parseFloat(qty.discount), discountType: qty.discountType || "percent" } }); } } }
            }
            await createBundleDiscount(admin, createdBreak);
            return json({ success: true, message: "Break Create successfully!", breakProductId: createdBreak.id, redirectUrl: `/break/${encodeURIComponent(createdBreak.title)}` });
            return redirect(`/break/${encodeURIComponent(createdBreak.title)}`);
          } catch (createError) { console.error('Error creating break:', createError); return json({ error: "Failed to create break", details: createError.message, code: createError.code }, { status: 500 }); }
        }
      } catch (error) { console.error('Action error:', error); return json({ error: "Failed to save break", details: error.message }, { status: 500 }); }
    }
    return json({ error: "Invalid method" }, { status: 405 });
  } catch (outerError) { console.error('Outer action error:', outerError); return json({ error: "Unexpected error in action", details: outerError.message }, { status: 500 }); }
};

export default function BreakEditor() {
  const { products, existingBreak, getProduct, breakProductOptions, shopCurrency = 'USD', shop } = useLoaderData();
  const [productDataa, setProductDataa] = useState(getProduct);
  const actionData = useActionData();
  const [showBanner, setShowBanner] = useState(true);
  const [formErrors, setFormErrors] = useState({});
  const navigate = useNavigate();
  const submit = useSubmit();
  const params = useParams();

  const {
    formTitle, setFormTitle, status, setStatus, startDate, setStartDate, endDate, setEndDate,
    freeShippingEnabled, setFreeShippingEnabled, subscribeEnabled, setSubscribeEnabled,
    percentSavings, setPercentSavings, labelOption, setLabelOption, customLabel, setCustomLabel,
    products: breakProducts, setProducts, selectedVariantOptions, setSelectedVariantOptions, imageUrls, setImageUrls,
    cardBg, setCardBg, cardBorder, setCardBorder, titleColor, setTitleColor,
    bundleLabelBg, setBundleLabelBg, bundleLabelColor, setBundleLabelColor,
    productCardBg, setProductCardBg, productCardBorder, setProductCardBorder,
    productLabelColor, setProductLabelColor, productPriceColor, setProductPriceColor,
    productDiscountColor, setProductDiscountColor, productDiscountBg, setProductDiscountBg,
    freeShippingCardBg, setFreeShippingCardBg, freeShippingLabelColor, setFreeShippingLabelColor,
    buttonLabelColor, setButtonLabelColor, buttonBgLabelColor, setButtonBgLabelColor,
    modalOpen, setModalOpen, deleteIndex, setDeleteIndex, isSubmitting, setIsSubmitting,
  } = useBreakForm(existingBreak, products);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const host = new URLSearchParams(window.location.search).get("host") || sessionStorage.getItem("shopify-host") || window.__SHOPIFY_HOST__;
      const app = createApp({ apiKey: import.meta.env.VITE_SHOPIFY_API_KEY, host, forceRedirect: true });
      window.shopifyApp = app;
    }
  }, []);

  useEffect(() => {
    if (!actionData) return;
    setIsSubmitting(false);
    if (actionData.redirectUrl) { navigate(actionData.redirectUrl); return; }
    if (actionData.errors && Object.keys(actionData.errors).length > 0) { setFormErrors(actionData.errors); } else if (actionData.success) { setFormErrors({}); }
    if (actionData.success || actionData.error) { setShowBanner(true); const timeout = setTimeout(() => setShowBanner(false), 5000); return () => clearTimeout(timeout); }
  }, [actionData, navigate, setIsSubmitting]);

  const getProductById = async (id) => {
    if (id === 'random') { const randomIndex = Math.floor(Math.random() * productDataa.length); return productDataa[randomIndex]; }
    return productDataa.find(p => p.id === id);
  };

  const handleProductSearch = async (query, productIndex) => {
    if (!query || query.length < 2) { setProducts(prev => prev.map((p, i) => i === productIndex ? { ...p, suggestions: [], loading: false } : p)); return; }
    setProducts(prev => prev.map((p, i) => i === productIndex ? { ...p, loading: true } : p));
    try { const suggestions = await fetchProductSuggestions(query, products); setProducts(prev => prev.map((p, i) => i === productIndex ? { ...p, suggestions, loading: false } : p)); }
    catch (error) { console.error('Error fetching suggestions:', error); setProducts(prev => prev.map((p, i) => i === productIndex ? { ...p, suggestions: [], loading: false } : p)); }
  };

  const handleSubmit = async () => {
    const formState = { formTitle, status, startDate, endDate, freeShippingEnabled, subscribeEnabled, percentSavings, labelOption, customLabel, products: breakProducts, selectedVariantOptions, imageUrls: imageUrls || [], cardBg, cardBorder, titleColor, bundleLabelBg, bundleLabelColor, productCardBg, productCardBorder, productLabelColor, productPriceColor, productDiscountColor, productDiscountBg, freeShippingCardBg, freeShippingLabelColor, buttonLabelColor, buttonBgLabelColor };
    const validationErrors = validateBreakForm(formState);
    if (Object.keys(validationErrors).length > 0) { setFormErrors(validationErrors); setShowBanner(true); return; }
    setFormErrors({}); setIsSubmitting(true);
    const formData = createFormData(formState, shop);
    if (existingBreak) formData.append("id", existingBreak.id.toString());
    try { console.log('formData', formData); submit(formData, { method: existingBreak ? "PUT" : "POST" }); }
    catch (error) { console.error('Form submission error:', error); setIsSubmitting(false); }
  };

  const handleDelete = () => {
    if (existingBreak) { const formData = new FormData(); formData.append("breakId", existingBreak.id.toString()); submit(formData, { method: "DELETE" }); }
  };

  const isEditing = params.title && params.title !== 'new';
  const pageTitle = isEditing ? `Edit Break: ${formTitle}` : 'Create New Break';
  const displayErrors = (actionData?.errors && Object.keys(actionData.errors).length > 0) ? actionData.errors : (formErrors || {});

  return (
    <Page
      title={pageTitle}
      backAction={{ content: 'Breaks', onAction: () => navigate('/bundle-break/new') }}
      primaryAction={{ content: isEditing ? 'Update Break' : 'Create Break', onAction: handleSubmit, loading: isSubmitting, disabled: !formTitle.trim() }}
      secondaryActions={isEditing ? [{ content: 'Delete Break', destructive: true, onAction: () => setModalOpen(true) }] : []}
    >
      <Layout>
        {actionData?.error && (<Layout.Section><Banner status="critical" title="Error"><p>{actionData.error}</p></Banner></Layout.Section>)}
        {Object.keys(displayErrors).length > 0 && (<Layout.Section><Banner tone="critical" title="Please fix the following errors"><BlockStack gap="200">{Object.entries(displayErrors).map(([key, msg]) => <p key={key}>{msg}</p>)}</BlockStack></Banner></Layout.Section>)}
        {actionData?.success && (<Layout.Section><Banner hideIcon="true" tone="success"><p>{actionData.message}</p></Banner></Layout.Section>)}

        <Layout.Section oneHalf>
          <BlockStack gap="500">
            <BreakDetails title={formTitle} setTitle={setFormTitle} error={displayErrors.title} />
            <BreakStatus status={status} setStatus={setStatus} startDate={startDate} setStartDate={setStartDate} endDate={endDate} setEndDate={setEndDate} startDateError={displayErrors.startDate} endDateError={displayErrors.endDate} error={displayErrors.dateRange} />
            <StaticBreakConfig products={breakProducts} setProducts={setProducts} onProductSearch={handleProductSearch} allProducts={products} errors={displayErrors} />
            <MultiImagePickerCard label="Break product images" value={imageUrls} onChange={setImageUrls} helpText="Images shown on the break product in Shopify Admin." maxImages={10} />
            <FreeShippingConfig enabled={freeShippingEnabled} setEnabled={setFreeShippingEnabled} />
            <SubscriptionConfig enabled={subscribeEnabled} setEnabled={setSubscribeEnabled} percentSavings={percentSavings} setPercentSavings={setPercentSavings} error={displayErrors.percentSavings} />
            <LabelConfig labelOption={labelOption} setLabelOption={setLabelOption} customLabel={customLabel} setCustomLabel={setCustomLabel} error={displayErrors.customLabel} />
            <BreakColorSection
              cardBg={cardBg} setCardBg={setCardBg} cardBorder={cardBorder} setCardBorder={setCardBorder}
              titleColor={titleColor} setTitleColor={setTitleColor}
              bundleLabelBg={bundleLabelBg} setBundleLabelBg={setBundleLabelBg} bundleLabelColor={bundleLabelColor} setBundleLabelColor={setBundleLabelColor}
              productCardBg={productCardBg} setProductCardBg={setProductCardBg} productCardBorder={productCardBorder} setProductCardBorder={setProductCardBorder}
              productLabelColor={productLabelColor} setProductLabelColor={setProductLabelColor} productPriceColor={productPriceColor} setProductPriceColor={setProductPriceColor}
              productDiscountColor={productDiscountColor} setProductDiscountColor={setProductDiscountColor} productDiscountBg={productDiscountBg} setProductDiscountBg={setProductDiscountBg}
              freeShippingCardBg={freeShippingCardBg} setFreeShippingCardBg={setFreeShippingCardBg} freeShippingLabelColor={freeShippingLabelColor} setFreeShippingLabelColor={setFreeShippingLabelColor}
              buttonLabelColor={buttonLabelColor} setButtonLabelColor={setButtonLabelColor} buttonBgLabelColor={buttonBgLabelColor} setButtonBgLabelColor={setButtonBgLabelColor}
            />
          </BlockStack>
        </Layout.Section>

        <Layout.Section variant="oneThird" style={{ position: "sticky", top: 0, maxWidth: "40%" }}>
          <BlockStack gap="500">
            <BundlePreview
              currency={shopCurrency} title={formTitle}
              freeShippingEnabled={freeShippingEnabled} subscribeEnabled={subscribeEnabled}
              percentSavings={percentSavings} customLabel={customLabel} labelOption={labelOption}
              cardBg={cardBg} cardBorder={cardBorder} titleColor={titleColor}
              bundleLabelBg={bundleLabelBg} bundleLabelColor={bundleLabelColor}
              productCardBg={productCardBg} productCardBorder={productCardBorder}
              productLabelColor={productLabelColor} productPriceColor={productPriceColor}
              productDiscountColor={productDiscountColor} productDiscountBg={productDiscountBg}
              freeShippingCardBg={freeShippingCardBg} freeShippingLabelColor={freeShippingLabelColor}
              buttonLabelColor={buttonLabelColor} buttonBgLabelColor={buttonBgLabelColor}
              products={breakProducts} getProductById={getProductById}
            />

            {/* ── Price Summary ── */}
            <BreakPriceSummary
              breakProducts={breakProducts} productDataa={productDataa} currency={shopCurrency}
              subscribeEnabled={subscribeEnabled} percentSavings={percentSavings}
              productPriceColor={productPriceColor} productDiscountColor={productDiscountColor}
              productDiscountBg={productDiscountBg} buttonLabelColor={buttonLabelColor} buttonBgLabelColor={buttonBgLabelColor}
            />

            {/* ── Color Presets (replaces "helo") ── */}
            <BreakColorPresets
              setCardBg={setCardBg} setCardBorder={setCardBorder} setTitleColor={setTitleColor}
              setBundleLabelBg={setBundleLabelBg} setBundleLabelColor={setBundleLabelColor}
              setProductCardBg={setProductCardBg} setProductCardBorder={setProductCardBorder}
              setProductLabelColor={setProductLabelColor} setProductPriceColor={setProductPriceColor}
              setProductDiscountColor={setProductDiscountColor} setProductDiscountBg={setProductDiscountBg}
              setFreeShippingCardBg={setFreeShippingCardBg} setFreeShippingLabelColor={setFreeShippingLabelColor}
              setButtonLabelColor={setButtonLabelColor} setButtonBgLabelColor={setButtonBgLabelColor}
            />
          </BlockStack>
        </Layout.Section>
      </Layout>

      <DeleteConfirmationModal open={modalOpen} onClose={() => setModalOpen(false)} onConfirm={handleDelete} bundleTitle={formTitle} />
    </Page>
  );
}