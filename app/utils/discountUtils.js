// import { stringify } from "querystring";
// import prisma from "../db.server"; // adjust path
// import { writeFileSync } from "fs";
// // Constants
// const STATIC_PRODUCT_ID = "gid://shopify/Product/7574175383638";
// const DEFAULT_DB_ID = 2;
// const DEFAULT_BUNDLE_ID = 2;

// /**
//  * Create discount for a bundle
//  */

// /**
//  * NEW: Store ALL variant IDs of bundle product
//  */
// async function storeBreakVariantIds(admin, breakId, productId) {
//   try {
//     console.log('=== storeBreakVariantIds START ===');
//     console.log('Break ID:', breakId);
//     console.log('Product ID:', productId);

//     const query = `
//         query GetVariants($id: ID!) {
//           product(id: $id) {
//             variants(first: 250) {
//               nodes { id }
//             }
//           }
//         }
//       `;

//     const resp = await admin.graphql(query, { variables: { id: productId } });
//     const data = await resp.json();

//     const variantIds =
//       data?.data?.product?.variants?.nodes?.map((v) => v.id) || [];

//     console.log('Fetched variant IDs count:', variantIds.length);
//     console.log('Sample variant ID:', variantIds[0]);

//     if (variantIds.length > 0) {
//       // ✅ Prisma automatically converts array to JSON for SQLite
//       const updated = await prisma.break.update({
//         where: { id: breakId },
//         data: {
//           shopifyBundleProductVariantIds: variantIds  // Stored as JSON
//         },
//       });

//       console.log('✅ Break variant IDs stored successfully');
//       console.log('Stored variant count:',
//         Array.isArray(updated.shopifyBundleProductVariantIds)
//           ? updated.shopifyBundleProductVariantIds.length
//           : 0
//       );

//       return variantIds;
//     } else {
//       console.warn('⚠️ No variants found for break product');
//       return [];
//     }
//   } catch (err) {
//     console.error("❌ Failed to store break variants:", err.message);
//     console.error("Error code:", err.code);
//     console.error("Error details:", err);
//     return [];
//   }
// }


// async function storeBundleVariantIds(admin, bundleId, productId) {
//   try {
//     const query = `
//       query GetVariants($id: ID!) {
//         product(id: $id) {
//           variants(first: 250) {
//             nodes { id }
//           }
//         }
//       }
//     `;

//     const resp = await admin.graphql(query, { variables: { id: productId } });
//     const data = await resp.json();

//     const variantIds =
//       data?.data?.product?.variants?.nodes?.map((v) => v.id) || [];

//     if (variantIds.length > 0) {
//       await prisma.bundle.update({
//         where: { id: bundleId },
//         data: { shopifyBundleProductVariantIds: variantIds },
//       });
//     }

//     return variantIds;
//   } catch (err) {
//     console.error("Failed to store bundle variants:", err);
//     return [];
//   }
// }


// /**
//  * Create discount for a bundle
//  */
// export async function createBundleDiscount(admin, bundle) {
//   try {
//     console.log('🔍 createBundleDiscount - Bundle freeShipping:', bundle?.freeShipping);
//     const bundleFlags = prepareBundleFlags(bundle);
//     console.log('🔍 createBundleDiscount - Bundle flags freeShipping:', bundleFlags?.freeShipping);

//     if (bundle.bundleType == "static") {
//       const bundleProducts = bundle.products;

//       const result = await createBundleWithVariants(
//         admin,
//         bundleProducts,
//         bundle.title,
//         bundleFlags,
//         bundle.shopifyBundleProductId || null
//       );

//       await updateBundleRecord(bundle, result);

//       // Run variant storage and status sync in parallel to reduce total time
//       if (result?.id) {
//         const latestBundle = await prisma.bundle.findUnique({
//           where: { id: bundle.id }
//         });
//         await Promise.all([
//           storeBundleVariantIds(admin, bundle.id, result.id),
//           latestBundle ? syncBundleStatusToShopify(admin, latestBundle, result.id) : Promise.resolve()
//         ]);
//       }

//       return true;
//     } else if (bundle.bundleType == "ai") {
//       const resultAI = await createBundleAIWithVariants(
//         admin,
//         bundle,
//         bundle.aiStrategies,
//         bundle.placement,
//         bundle.selectedItems,
//         bundle.title,
//         bundleFlags,
//         bundle.shopifyBundleProductId || "gid://shopify/Product/7732242186326",
//         {
//           discount2: bundle.discount2 || 0,
//           discount3: bundle.discount3 || 0,
//           discount4: bundle.discount4 || 0,
//         }
//       );

//       await updateBundleRecord(bundle, resultAI);

//       // Run variant storage and status sync in parallel to reduce total time
//       if (resultAI?.id) {
//         const latestBundle = await prisma.bundle.findUnique({
//           where: { id: bundle.id }
//         });
//         await Promise.all([
//           storeBundleVariantIds(admin, bundle.id, resultAI.id),
//           latestBundle ? syncBundleStatusToShopify(admin, latestBundle, resultAI.id) : Promise.resolve()
//         ]);
//       }

//       return true;
//     } else {
//       const quantityDiscounts = {};

//       if (bundle.products?.length) {
//         bundle.products.forEach((product) => {
//           if (product.quantities?.length) {
//             product.quantities.forEach((q) => {
//               quantityDiscounts[`discount${q.quantity}`] = q.discount || 0;
//             });
//           }
//         });
//       }

//       const resultAI = await createBundleAIWithVariants(
//         admin,
//         bundle,
//         ["break"],
//         null,
//         bundle.products,
//         bundle.title,
//         bundleFlags,
//         bundle.shopifyBreakProductId || null,
//         quantityDiscounts
//       );

//       await updateBreakRecord(bundle, resultAI);

//       // Run variant storage and status sync in parallel to reduce total time
//       if (resultAI?.id) {
//         const latestBreak = await prisma.break.findUnique({
//           where: { id: bundle.id }
//         });
//         const breakAsBundle = latestBreak ? {
//           ...latestBreak,
//           shopifyBundleProductId: latestBreak.shopifyBreakProductId
//         } : null;
//         await Promise.all([
//           storeBundleVariantIds(admin, bundle.id, resultAI.id),
//           breakAsBundle ? syncBundleStatusToShopify(admin, breakAsBundle, resultAI.id) : Promise.resolve()
//         ]);
//       }

//       return true;
//     }
//   } catch (error) {
//     console.error("Discount creation failed:", error);
//     return false;
//   }
// }


// /**
//  * Delete discounts for a bundle.
//  * Note: Prisma schema may not have a Discount model (discounts live in Shopify).
//  * This is a no-op when prisma.discount is undefined to avoid runtime errors.
//  */
// export async function deleteBundleDiscount(bundleId) {
//   try {
//     if (typeof prisma.discount !== 'undefined' && prisma.discount?.deleteMany) {
//       await prisma.discount.deleteMany({ where: { bundleId } });
//       return true;
//     }
//     return true; // no-op when no Discount model
//   } catch (error) {
//     console.error("Failed to delete discounts:", error);
//     return false;
//   }
// }
// export async function getShopDomain(admin) {
//   try {
//     const query = `
//       query {
//         shop {
//           myshopifyDomain
//         }
//       }
//     `;

//     const response = await admin.graphql(query);
//     const data = await response.json();

//     return data?.data?.shop?.myshopifyDomain || null;
//   } catch (error) {
//     console.error("Error fetching shop domain:", error);
//     throw error;
//   }
// }
// export async function getBundlesWithShopifyProductId(admin) {

//   const shopDomain = await getShopDomain(admin);
//   try {
//     const bundles = await prisma.bundle.findMany({
//       where: {
//         shopifyBundleProductId: {
//           not: null, // Only get bundles where shopifyBundleProductId is not null
//         },
//         shop: shopDomain,
//       },
//       select: {
//         shopifyBundleProductId: true
//       }
//     });

//     const bundleIds = bundles.map(b => b.shopifyBundleProductId);
//     return bundleIds;

//   } catch (error) {
//     console.error("Error fetching bundles with Shopify Product IDs:", error);
//     throw error;
//   }
// }
// // export async function getBreaksWithShopifyProductId(admin) {
// //   try {
// //     const shopDomain = await getShopDomain(admin);
// //     // 
// //     const breaks = await prisma.break.findMany({
// //         where: {
// //           shopifyBreakProductId: { not: null },
// //           shop: shop
// //         },
// //         select: {
// //           shopifyBreakProductId: true,
// //           // shopifyBundleProductVariant ko remove karo ya model mein add karo
// //         },
// //         orderBy: { createdAt: "desc" }
// //       });
// //     const breakIds = breaks.map(b => b.shopifyBreakProductId);
// //     return breakIds;

// //   } catch (error) {
// //     console.error("Error fetching breaks with Shopify Product IDs:", error);
// //     throw error;
// //   }
// // }

// /**
//  * Prepare bundle flags from bundle data
//  */
// // function prepareBundleFlags(bundle) {
// //   return {
// //     freeShipping: Boolean(bundle.freeShipping),
// //     freeGiftEnabled: Boolean(bundle.freeGiftEnabled),
// //     freeGiftId: bundle.freeGiftId || null,
// //     subscribeEnabled: Boolean(bundle.subscribeEnabled),
// //     subscribePercentSavings: typeof bundle.percentSavings === "number" ? bundle.percentSavings : null,
// //     maxBundles: typeof bundle.maxBundles === "number" && bundle.maxBundles > 0 ? bundle.maxBundles : null,
// //   };
// // }

// /**
//  * Update bundle record with Shopify product ID
//  */
// async function updateBundleRecord(bundle, result) {
//   if (!result?.id || result.id === bundle?.shopifyBundleProductId) return;
//   const bundleId = bundle?.id;
//   if (bundleId == null || (typeof bundleId !== 'number' && isNaN(parseInt(bundleId, 10)))) {
//     console.warn('updateBundleRecord: bundle.id missing or invalid, skipping');
//     return;
//   }
//   const id = typeof bundleId === 'number' ? bundleId : parseInt(bundleId, 10);
//   try {
//     const existing = await prisma.bundle.findUnique({ where: { id } });
//     if (!existing) {
//       console.warn(`updateBundleRecord: Bundle id ${id} not found, skipping update`);
//       return;
//     }
//     await prisma.bundle.update({
//       where: { id },
//       data: { shopifyBundleProductId: result.id },
//     });
//   } catch (err) {
//     if (err?.code === 'P2025') {
//       console.warn(`updateBundleRecord: Bundle id ${id} not found (P2025), skipping`);
//       return;
//     }
//     throw err;
//   }
// }
// /**
//  * Update bundle Ai Product record with Shopify product ID
//  */
// async function updateBundleRecordAI(bundle, result) {
//   console.log('result', result);
//   try {
//     const isBundleEntity = bundle && Object.prototype.hasOwnProperty.call(bundle, 'bundleType') && typeof bundle.id === 'number';
//     if (!isBundleEntity) {
//       return;
//     }
//     if (result && result !== bundle.bundleAiProduct) {
//       const updated = await prisma.bundle.update({
//         where: { id: bundle.id },
//         data: { bundleAiProduct: result },
//       });
//       console.log('Saved AI-selected products to bundle:', updated);
//     }
//   } catch (error) {
//     console.error('Error updating bundle:', error);
//   }
// }

// /**
//  * Update break record with Shopify product ID
//  */
// // async function updateBreakRecord(bundle, result) {
// //   if (result?.id && result.id !== bundle.shopifyBreakProductId) {
// //     await prisma.break.update({
// //       where: { id: bundle.id },
// //       data: { shopifyBreakProductId: result.id },
// //     });
// //   }
// // }

// /**
//  * Fetch product details from Shopify
//  */
// async function fetchProductDetails(admin, productId) {
//   const productQuery = `
//     query GetProductBase($id: ID!) {
//       product(id: $id) {
//         id
//         title
//         vendor
//         productType
//         options {
//           name
//           values
//         }
//       }
//     }`;

//   const variantsQuery = `
//     query GetProductVariants($id: ID!, $after: String) {
//       product(id: $id) {
//         variants(first: 100, after: $after) {
//           pageInfo { hasNextPage endCursor }
//           nodes {
//             id
//             sku
//             price
//             title
//             inventoryQuantity
//             inventoryItem { id tracked }
//             selectedOptions { name value }
//           }
//         }
//       }
//     }`;

//   const baseResp = await admin.graphql(productQuery, { variables: { id: productId } });
//   const baseJson = await baseResp.json();
//   if (baseJson.errors) {
//     throw new Error(`Failed fetching product ${productId}: ${JSON.stringify(baseJson.errors)}`);
//   }
//   const baseProduct = baseJson?.data?.product;
//   if (!baseProduct) throw new Error(`Product not found: ${productId}`);

//   let allVariants = [];
//   let after = null;
//   for (let page = 0; page < 10; page++) {
//     const vResp = await admin.graphql(variantsQuery, { variables: { id: productId, after } });
//     const vJson = await vResp.json();
//     if (vJson.errors) break;
//     const conn = vJson?.data?.product?.variants;
//     const nodes = conn?.nodes || [];
//     allVariants = allVariants.concat(nodes);
//     if (!conn?.pageInfo?.hasNextPage) break;
//     after = conn?.pageInfo?.endCursor || null;
//     if (!after) break;
//     if (allVariants.length >= 500) break;
//   }

//   return {
//     ...baseProduct,
//     variants: { nodes: allVariants },
//   };
// }

// /**
//  * Fetch all products including static product
//  */
// async function fetchAllProducts(admin, products) {
//   // Fetch dynamic products
//   const dynamicProducts = await Promise.all(
//     products.map(async (p) => {
//       const shopifyProduct = await fetchProductDetails(admin, p.shopifyId);
//       return { db: p, shopify: shopifyProduct };
//     })
//   );

//   // Fetch static product
//   // const staticProduct = await fetchProductDetails(admin, STATIC_PRODUCT_ID);
//   // const staticDbProduct = {
//   //   id: DEFAULT_DB_ID,
//   //   bundleId: DEFAULT_BUNDLE_ID,
//   //   shopifyId: staticProduct.id,
//   //   name: staticProduct.title,
//   //   discount: 10,
//   //   discountType: "percent",
//   // };

//   // dynamicProducts.push({
//   //   db: staticDbProduct,
//   //   shopify: staticProduct,
//   // });

//   return dynamicProducts;
// }
// /**
//  * Fetch all products including static product
//  */
// // async function fetchAllProducts(admin, products) {
// //   // ✅ FIX: Check if products is defined and is an array
// //   if (!products || !Array.isArray(products)) {
// //     console.error('Invalid products parameter in fetchAllProducts:', products);
// //     return []; // Return empty array instead of throwing error
// //   }

// //   try {
// //     // Fetch dynamic products with safe mapping
// //     const validProducts = products.filter(p => p && p.shopifyId);

// //     if (validProducts.length === 0) {
// //       console.warn('No valid products found in fetchAllProducts');
// //       return [];
// //     }

// //     const dynamicProducts = await Promise.all(
// //       validProducts.map(async (p) => {
// //         try {
// //           const shopifyProduct = await fetchProductDetails(admin, p.shopifyId);
// //           return { db: p, shopify: shopifyProduct };
// //         } catch (error) {
// //           console.error(`Failed to fetch product ${p.shopifyId}:`, error);
// //           return null;
// //         }
// //       })
// //     );

// //     // Filter out null results
// //     const filteredProducts = dynamicProducts.filter(Boolean);

// //     // ✅ REMOVED: Static product addition - अगर static product की जरूरत नहीं है तो
// //     // अगर static product की जरूरत है तो comment को हटा दें

// //     return filteredProducts;

// //   } catch (error) {
// //     console.error('Error in fetchAllProducts:', error);
// //     return [];
// //   }
// // }  new
// // ✅ Fix 1: getBreaksWithShopifyProductId (Line ~212)
// export async function getBreaksWithShopifyProductId(admin) {
//   try {
//     const shopDomain = await getShopDomain(admin);

//     if (!shopDomain) {
//       console.error('getBreaksWithShopifyProductId: Shop domain not found');
//       return [];
//     }

//     const breaks = await prisma.break.findMany({
//       where: {
//         shopifyBreakProductId: { not: null },
//         shop: shopDomain  // ✅ Use shopDomain instead of undefined 'shop'
//       },
//       select: {
//         shopifyBreakProductId: true,
//       },
//       orderBy: { createdAt: "desc" }
//     });

//     const breakIds = breaks.map(b => b.shopifyBreakProductId);
//     console.log(`Found ${breakIds.length} break products`);
//     return breakIds;
//   } catch (error) {
//     console.error("Error fetching breaks with Shopify Product IDs:", error);
//     return []; // Return empty array instead of throwing
//   }
// }

// // ✅ Fix 2: prepareBundleFlags (Line ~228)
// function prepareBundleFlags(bundle) {
//   // ✅ Add null/undefined check
//   if (!bundle) {
//     console.error('prepareBundleFlags: bundle is null or undefined');
//     return {
//       freeShipping: false,
//       freeGiftEnabled: false,
//       freeGiftId: null,
//       subscribeEnabled: false,
//       subscribePercentSavings: null,
//       maxBundles: null,
//       endDate: null,
//     };
//   }

//   return {
//     freeShipping: Boolean(bundle.freeShipping),
//     freeGiftEnabled: Boolean(bundle.freeGiftEnabled),
//     freeGiftId: bundle.freeGiftId || null,
//     subscribeEnabled: Boolean(bundle.subscribeEnabled),
//     subscribePercentSavings: typeof bundle.percentSavings === "number" ? bundle.percentSavings : null,
//     maxBundles: typeof bundle.maxBundles === "number" && bundle.maxBundles > 0 ? bundle.maxBundles : null,
//     endDate: bundle.endDate || null,
//     selectedVariantOptions: bundle.selectedVariantOptions && typeof bundle.selectedVariantOptions === "object" ? bundle.selectedVariantOptions : null,
//     bundleImageUrls: Array.isArray(bundle.bundleImageUrls) ? bundle.bundleImageUrls.filter((u) => u && typeof u === "string" && u.trim()) : (Array.isArray(bundle.imageUrls) ? bundle.imageUrls.filter((u) => u && typeof u === "string" && u.trim()) : []),
//   };
// }

// // ✅ Fix 3: updateBreakRecord (Line ~286)
// async function updateBreakRecord(bundle, result) {
//   console.log('=== updateBreakRecord START ===');
//   console.log('Bundle ID:', bundle?.id);
//   console.log('Current shopifyBreakProductId:', bundle?.shopifyBreakProductId);
//   console.log('New product ID from result:', result?.id);

//   if (!bundle?.id) {
//     console.error('updateBreakRecord: Bundle ID is missing');
//     return;
//   }

//   if (!result?.id) {
//     console.error('updateBreakRecord: No product ID in result');
//     return;
//   }

//   if (result.id === bundle.shopifyBreakProductId) {
//     console.log('Product ID unchanged, skipping update');
//     return;
//   }

//   try {
//     const updated = await prisma.break.update({
//       where: { id: bundle.id },
//       data: { shopifyBreakProductId: result.id },
//     });

//     console.log('✅ Break record updated successfully:', {
//       id: updated.id,
//       shopifyBreakProductId: updated.shopifyBreakProductId
//     });
//     return updated;
//   } catch (error) {
//     console.error('❌ Error updating break record:', error);
//     throw error;
//   }
// }


// export async function createBundleDiscount(admin, bundle) {
//   try {
//     if (!bundle) {
//       console.log('createBundleDiscount: bundle is null or undefined, skipping');
//       return false;
//     }
//     const bundleFlags = prepareBundleFlags(bundle);

//     if (bundle.bundleType == "static") {
//       const bundleProducts = bundle.products;

//       const result = await createBundleWithVariants(
//         admin,
//         bundleProducts,
//         bundle.title,
//         bundleFlags,
//         bundle.shopifyBundleProductId || null,
//         bundle.selectedBundleOptionKeys || null,
//         bundleFlags.bundleImageUrls || []
//       );

//       await updateBundleRecord(bundle, result);

//       // NEW → Save ALL variant IDs
//       if (result?.id) {
//         await storeBundleVariantIds(admin, bundle.id, result.id);
//       }

//       // Sync bundle status to Shopify product
//       if (result?.id) {
//         // Fetch latest bundle data from Prisma to ensure we have current status
//         const latestBundle = await prisma.bundle.findUnique({
//           where: { id: bundle.id }
//         });
//         if (latestBundle) {
//           // Pass the product ID directly to ensure sync works even if bundle record update is pending
//           try {
//             await syncBundleStatusToShopify(admin, latestBundle, result.id);
//             console.log(`✅ Bundle ${bundle.id}: Status synced to Shopify after creation`);
//           } catch (statusError) {
//             console.error(`⚠️ Bundle ${bundle.id}: Failed to sync status to Shopify:`, statusError);
//             // Don't fail the entire operation if status sync fails
//           }
//         }
//       }

//       return true;
//     } else if (bundle.bundleType == "ai") {
//       const resultAI = await createBundleAIWithVariants(
//         admin,
//         bundle,
//         bundle.aiStrategies,
//         bundle.placement,
//         bundle.selectedItems,
//         bundle.title,
//         bundleFlags,
//         bundle.shopifyBundleProductId || "gid://shopify/Product/7732242186326",
//         {
//           discount2: bundle.discount2 || 0,
//           discount3: bundle.discount3 || 0,
//           discount4: bundle.discount4 || 0,
//         }
//       );

//       await updateBundleRecord(bundle, resultAI);

//       // NEW → Save ALL variant IDs
//       if (resultAI?.id) {
//         await storeBundleVariantIds(admin, bundle.id, resultAI.id);
//       }

//       // Sync bundle status to Shopify product
//       if (resultAI?.id) {
//         // Fetch latest bundle data from Prisma to ensure we have current status
//         const latestBundle = await prisma.bundle.findUnique({
//           where: { id: bundle.id }
//         });
//         if (latestBundle) {
//           // Pass the product ID directly to ensure sync works even if bundle record update is pending
//           try {
//             await syncBundleStatusToShopify(admin, latestBundle, resultAI.id);
//             console.log(`✅ Bundle ${bundle.id}: Status synced to Shopify after creation`);
//           } catch (statusError) {
//             console.error(`⚠️ Bundle ${bundle.id}: Failed to sync status to Shopify:`, statusError);
//             // Don't fail the entire operation if status sync fails
//           }
//         }
//       }

//       return true;
//     } else {
//       // ============================================
//       // ✅ BREAK BUNDLE SECTION
//       // ============================================
//       console.log('=== Processing BREAK bundle ===');

//       let products = bundle.products;
//       // When creating/updating from break editor, bundle is the raw Break record without .products;
//       // load break with products and quantities from DB so discount creation works.
//       if (!products || products.length === 0) {
//         if (!bundle.id) {
//           console.warn('Break bundle: Missing break id. Cannot load products.');
//           return false;
//         }
//         const breakWithProducts = await prisma.break.findUnique({
//           where: { id: bundle.id },
//           include: { products: { include: { quantities: true } } },
//         });
//         if (!breakWithProducts?.products?.length) {
//           console.warn('Break bundle: No products. Add products and save again.');
//           return false;
//         }
//         products = breakWithProducts.products.map((bp) => ({
//           productId: bp.shopifyId,
//           name: bp.name,
//           quantities: (bp.quantities || []).map((q) => ({
//             quantity: q.quantity,
//             discount: q.discount,
//             discountType: q.discountType || 'percent',
//           })),
//         }));
//       }

//       const quantityDiscounts = {};
//       products.forEach((product) => {
//         (product.quantities || []).forEach((q) => {
//           quantityDiscounts[`discount${q.quantity}`] = q.discount ?? 0;
//           quantityDiscounts[`discount${q.quantity}Type`] = (q.discountType || 'percent').toLowerCase();
//         });
//       });

//       const selectedItems = products.map((p) => p.productId || p.shopifyId).filter(Boolean);
//       console.log('Quantity discounts:', quantityDiscounts);
//       console.log('Selected products:', products.length, 'selectedItems:', selectedItems?.length);
//       console.log('Existing shopifyBreakProductId:', bundle.shopifyBreakProductId);

//       if (selectedItems.length === 0) {
//         console.warn('Break bundle: No valid product IDs. Add products and save again.');
//         return false;
//       }

//       const breakBundleFlags = { ...bundleFlags, isBreak: true };
//       const resultAI = await createBundleAIWithVariants(
//         admin,
//         bundle,
//         ["break"],
//         null,
//         selectedItems,
//         bundle.title,
//         breakBundleFlags,
//         bundle.shopifyBreakProductId || null,
//         quantityDiscounts
//       );

//       console.log('Break bundle created, result:', resultAI);

//       // Update break record with product ID
//       await updateBreakRecord(bundle, resultAI);

//       // ✅ FIXED: Use storeBreakVariantIds for Break bundles (NOT storeBundleVariantIds)
//       if (resultAI?.id) {
//         await storeBreakVariantIds(admin, bundle.id, resultAI.id);
//       }

//       // Sync bundle status to Shopify product (for break bundles)
//       if (resultAI?.id) {
//         // Fetch latest break data from Prisma to ensure we have current status
//         const latestBreak = await prisma.break.findUnique({
//           where: { id: bundle.id }
//         });
//         if (latestBreak) {
//           // For break bundles, we need to map it to bundle format for sync
//           // Pass the product ID directly to ensure sync works
//           const breakAsBundle = {
//             ...latestBreak,
//             shopifyBundleProductId: latestBreak.shopifyBreakProductId
//           };
//           try {
//             await syncBundleStatusToShopify(admin, breakAsBundle, resultAI.id);
//             console.log(`✅ Break Bundle ${bundle.id}: Status synced to Shopify after creation`);
//           } catch (statusError) {
//             console.error(`⚠️ Break Bundle ${bundle.id}: Failed to sync status to Shopify:`, statusError);
//             // Don't fail the entire operation if status sync fails
//           }
//         }
//       }

//       console.log('✅ Break bundle process completed');
//       return true;
//     }
//   } catch (error) {
//     console.error("Discount creation failed:", error);
//     return false;
//   }
// }
// // ✅ Fix 5: getBreakProduct (Line ~1931)
// async function getBreakProduct(admin, selectedItems = []) {
//   try {
//     console.log('=== getBreakProduct START ===');
//     console.log('Selected items:', selectedItems);

//     if (!selectedItems || selectedItems.length === 0) {
//       console.warn('No selected items for break product');
//       return [];
//     }

//     let products = await getProductsByIds(admin, selectedItems);
//     console.log('Fetched products count:', products.length);

//     const BreakProduct = await getBreaksWithShopifyProductId(admin);
//     console.log('Existing break product IDs:', BreakProduct);

//     products = products.filter(p => !BreakProduct.includes(p.id));
//     console.log('Filtered products count:', products.length);

//     // ✅ Apply option count filter
//     products = filterProductsByOptionCount(products);
//     console.log('Final products after option filter:', products.length);

//     return products;

//   } catch (error) {
//     console.error('Error fetching break Product:', error);
//     return [];
//   }
// }

// /**
//  * Enable inventory tracking for variants
//  */
// async function enableInventoryTracking(admin, variants) {
//   const untrackedItems = variants
//     .filter(v => v?.inventoryItem && v.inventoryItem.tracked === false)
//     .map(v => v.inventoryItem.id);

//   if (!untrackedItems.length) return;

//   const trackMutation = `
//     mutation TrackItem($id: ID!, $input: InventoryItemInput!) {
//       inventoryItemUpdate(id: $id, input: $input) {
//         inventoryItem { id tracked }
//         userErrors { field message }
//       }
//     }
//   `;

//   await Promise.all(
//     untrackedItems.map(async (id) => {
//       const resp = await admin.graphql(trackMutation, {
//         variables: { id, input: { tracked: true } }
//       });
//       const data = await resp.json();
//       if (data?.data?.inventoryItemUpdate?.userErrors?.length) {
//         console.error("Inventory track error:", id, data.data.inventoryItemUpdate.userErrors);
//       }
//     })
//   );
// }

// /**
//  * Generate product options from fetched products
//  * Product-wise: each product gets its own option set (e.g. "Jeans - Size": [28], "T-Shirt - Size": [S])
//  * If bundleProducts[].selectedOptionNames is set (max 3), only those options are used for that product.
//  * If selectedBundleOptionKeys is set (bundle-level, exactly 3 keys), only those options are returned — no merge.
//  * Otherwise if total > 3 we merge excess into the 3rd slot (legacy).
//  */
// function generateProductOptions(fetchedProducts, bundleProducts = [], selectedBundleOptionKeys = null) {
//   const perProductOptions = [];

//   fetchedProducts.forEach((f, productIndex) => {
//     const productName = f.db?.name || f.shopify?.title || `Product ${productIndex + 1}`;
//     const allowedNames = bundleProducts[productIndex]?.selectedOptionNames;
//     const filterByNames = Array.isArray(allowedNames) && allowedNames.length > 0;
//     const optionsMap = {};

//     (f.shopify?.variants?.nodes || []).forEach((v) => {
//       (v.selectedOptions || []).forEach((opt) => {
//         if (opt.name === 'Title' && opt.value === 'Default Title') return;
//         if (filterByNames && !allowedNames.includes(opt.name)) return;
//         const optionKey = `${productName} - ${opt.name}`;
//         if (!optionsMap[optionKey]) optionsMap[optionKey] = new Set();
//         const val = opt.value == null ? '' : String(opt.value).trim();
//         if (val) optionsMap[optionKey].add(val);
//       });
//     });

//     // Always union product.options values (more reliable full list than variants in some cases)
//     if (Array.isArray(f.shopify?.options)) {
//       (f.shopify.options || []).forEach((opt) => {
//         if (!opt?.name) return;
//         if (opt.name === 'Title') return;
//         if (filterByNames && !allowedNames.includes(opt.name)) return;
//         const optionKey = `${productName} - ${opt.name}`;
//         if (!optionsMap[optionKey]) optionsMap[optionKey] = new Set();
//         (opt.values || []).forEach((val) => {
//           const v = val == null ? '' : String(val).trim();
//           if (v) optionsMap[optionKey].add(v);
//         });
//       });
//     }

//     const productOpts = Object.entries(optionsMap).map(([name, valuesSet]) => ({
//       name,
//       values: Array.from(valuesSet).map(value => ({ name: value })),
//     }));

//     if (productOpts.length === 0) {
//       productOpts.push({ name: `${productName} - Variant`, values: [{ name: 'Default' }] });
//     }
//     perProductOptions.push(...productOpts);
//   });

//   const MAX_OPTIONS = 3;

//   // Bundle-level: user chose exactly 3 options — use only those, no merge
//   const useBundleKeys = Array.isArray(selectedBundleOptionKeys) && selectedBundleOptionKeys.length > 0;
//   if (useBundleKeys) {
//     const keySet = new Set(selectedBundleOptionKeys);
//     const filtered = perProductOptions.filter((o) => keySet.has(o.name));
//     if (filtered.length > 0) {
//       return filtered.length <= MAX_OPTIONS ? filtered : filtered.slice(0, MAX_OPTIONS);
//     }
//   }

//   if (perProductOptions.length <= MAX_OPTIONS) {
//     return perProductOptions.length ? perProductOptions : [{
//       name: "Bundle Options",
//       values: [{ name: "Default" }]
//     }];
//   }

//   // Legacy: merge excess options into the 3rd slot
//   const keep = perProductOptions.slice(0, MAX_OPTIONS - 1);
//   const merge = perProductOptions.slice(MAX_OPTIONS - 1);
//   const mergedValues = cartesian(merge.map(o => o.values.map(v => v.name)))
//     .map(combo => ({ name: combo.join(' / ') }));
//   keep.push({
//     name: merge.map(o => o.name).join(' + ').slice(0, 50),
//     values: mergedValues.length ? mergedValues : [{ name: 'Default' }],
//   });
//   return keep;
// }

// /**
//  * Create product input for Shopify
//  */
// function createProductInput(bundleTitle, products, productOptions) {
//   return {
//     title: bundleTitle,
//     descriptionHtml: `Includes: ${products.map((p) => p.name).join(", ")}`,
//     productType: "Bundle",
//     productOptions,
//   };
// }

// /**
//  * Create new product in Shopify
//  */
// async function createNewProduct(admin, productInput) {
//   const createProductMutation = `
//     mutation CreateBundle($product: ProductInput!) {
//       productCreate(input: $product) {
//         product { id title options { id name values } }
//         userErrors { field message }
//       }
//     }
//   `;

//   const createResp = await admin.graphql(createProductMutation, {
//     variables: { product: productInput }
//   });
//   const createData = await createResp.json();

//   if (!createData?.data?.productCreate?.product || createData.data.productCreate.userErrors?.length) {
//     throw new Error("Failed to create bundle product: " + JSON.stringify(createData?.data?.productCreate?.userErrors));
//   }

//   return createData.data.productCreate.product;
// }

// /**
//  * Fetch existing product details
//  */
// async function fetchExistingProduct(admin, productId) {
//   const existingProductQuery = `
//     query GetExistingProduct($id: ID!) {
//       product(id: $id) {
//         id
//         title
//         options { id name values }
//         variants(first: 250) {
//           nodes {
//             id
//             title
//             price
//             compareAtPrice
//             selectedOptions { name value }
//             inventoryItem { id tracked }
//           }
//         }
//       }
//     }
//   `;

//   const existResp = await admin.graphql(existingProductQuery, {
//     variables: { id: productId }
//   });
//   const existData = await existResp.json();

//   return existData?.data?.product;
// }

// /**
//  * Replace product options with desired set (for bundle update when option selection changes).
//  * Deletes existing options then creates new ones so variant structure matches configuration.
//  */
// async function replaceProductOptions(admin, productId, desiredProductOptions = []) {
//   const desired = Array.isArray(desiredProductOptions) ? desiredProductOptions : [];
//   if (desired.length === 0) return await fetchExistingProduct(admin, productId);

//   const current = await fetchExistingProduct(admin, productId);
//   const optionIds = (current?.options || []).map((o) => o?.id).filter(Boolean);

//   if (optionIds.length > 0) {
//     const deleteMutation = `
//       mutation ProductOptionsDelete($productId: ID!, $options: [ID!]!, $strategy: ProductOptionDeleteStrategy) {
//         productOptionsDelete(productId: $productId, options: $options, strategy: $strategy) {
//           deletedOptionsIds
//           userErrors { field message }
//         }
//       }
//     `;
//     const delResp = await admin.graphql(deleteMutation, {
//       variables: { productId, options: optionIds, strategy: "POSITION" },
//     });
//     const delData = await delResp.json();
//     if (delData?.data?.productOptionsDelete?.userErrors?.length) {
//       console.warn("Product options delete errors:", delData.data.productOptionsDelete.userErrors);
//     }
//   }

//   const optionsForCreate = desired.map((o, idx) => ({
//     name: o?.name,
//     position: idx + 1,
//     values: (o?.values || []).map((v) => ({ name: (v && v.name) || v })),
//   }));

//   const createMutation = `
//     mutation ProductOptionsCreate($productId: ID!, $options: [OptionCreateInput!]!, $variantStrategy: ProductOptionCreateVariantStrategy) {
//       productOptionsCreate(productId: $productId, options: $options, variantStrategy: $variantStrategy) {
//         product { id options { id name values } }
//         userErrors { field message }
//       }
//     }
//   `;
//   const createResp = await admin.graphql(createMutation, {
//     variables: { productId, options: optionsForCreate, variantStrategy: "CREATE" },
//   });
//   const createData = await createResp.json();
//   if (createData?.data?.productOptionsCreate?.userErrors?.length) {
//     console.warn("Product options create errors:", createData.data.productOptionsCreate.userErrors);
//   }

//   return await fetchExistingProduct(admin, productId);
// }

// /**
//  * Update existing product in Shopify (title, description, productType)
//  */
// async function updateProduct(admin, productId, productInput) {
//   try {
//     console.log(`🔄 Updating Shopify product ${productId} with title: ${productInput.title}`);

//     // Use productUpdate mutation with ProductInput (same as productCreate)
//     const updateProductMutation = `
//       mutation UpdateBundleProduct($input: ProductInput!) {
//         productUpdate(input: $input) {
//           product { 
//             id 
//             title 
//             descriptionHtml 
//             productType 
//             options {
//               id
//               name
//               values
//             }
//           }
//           userErrors { 
//             field 
//             message 
//           }
//         }
//       }
//     `;

//     // ProductInput requires id, title, and optionally descriptionHtml, productType, vendor
//     const updateInput = {
//       id: productId,
//       title: productInput.title,
//       descriptionHtml: productInput.descriptionHtml || "",
//       productType: productInput.productType || "Bundle",
//       vendor: "Bundle App", // Optional but helps identify bundle products
//     };

//     console.log('📤 Product update input:', JSON.stringify(updateInput, null, 2));

//     const updateResp = await admin.graphql(updateProductMutation, {
//       variables: { input: updateInput }
//     });
//     const updateData = await updateResp.json();

//     console.log('📥 Product update response:', JSON.stringify(updateData, null, 2));

//     if (updateData?.data?.productUpdate?.userErrors?.length) {
//       const errors = updateData.data.productUpdate.userErrors;
//       console.error('❌ Product update errors:', errors);
//       throw new Error("Failed to update bundle product: " + JSON.stringify(errors));
//     }

//     const updatedProduct = updateData?.data?.productUpdate?.product;
//     if (updatedProduct) {
//       console.log('✅ Product updated successfully in Shopify Admin:', updatedProduct.id, updatedProduct.title);
//       return updatedProduct;
//     } else {
//       console.error('❌ No product returned from update mutation');
//       throw new Error("No product returned from update mutation");
//     }
//   } catch (error) {
//     console.error('❌ Error updating product:', error);
//     throw error;
//   }
// }

// /**
//  * Parse money value safely
//  */
// function parseMoney(value) {
//   const num = typeof value === "number" ? value : parseFloat(String(value));
//   return Number.isFinite(num) ? num : 0;
// }

// /**
//  * Apply discount to price
//  */
// function applyDiscount(price, dbProduct) {
//   const base = parseMoney(price);
//   const hasDiscount = dbProduct && dbProduct.discount && parseMoney(dbProduct.discount) > 0;

//   if (!hasDiscount) return base;

//   const discountType = (dbProduct.discountType || "percent").toLowerCase();
//   const discountVal = parseMoney(dbProduct.discount);

//   if (discountType === "percent") {
//     return Math.max(0, base * (1 - discountVal / 100));
//   }
//   if (discountType === "flat") {
//     return Math.max(0, base - discountVal);
//   }

//   return base;
// }

// /**
//  * Calculate pricing totals
//  */
// function calculatePricingTotals(fetchedProducts) {
//   return fetchedProducts.reduce(
//     (acc, fp) => {
//       const minVariant = fp.shopify.variants.nodes.reduce((min, v) => {
//         const p = parseMoney(v.price);
//         return p < min ? p : min;
//       }, Infinity);

//       const compareAt = Number.isFinite(minVariant) ? minVariant : 0;
//       const discounted = applyDiscount(compareAt, fp.db);

//       acc.compareAt += compareAt;
//       acc.price += discounted;
//       return acc;
//     },
//     { compareAt: 0, price: 0 }
//   );
// }

// /**
//  * Check if product options match
//  */
// function checkOptionsMatch(desiredOptions, existingOptions) {
//   const namesMatch = desiredOptions.length === existingOptions.length &&
//     desiredOptions.every((o, i) => o.name === existingOptions[i].name);

//   let valuesMatch = namesMatch;

//   if (valuesMatch) {
//     for (let i = 0; i < desiredOptions.length; i++) {
//       const dv = desiredOptions[i].values;
//       const ev = existingOptions[i].values;
//       if (dv.length !== ev.length || dv.some((v, idx) => v !== ev[idx])) {
//         valuesMatch = false;
//         break;
//       }
//     }
//   }

//   return { namesMatch, valuesMatch };
// }

// /**
//  * Generate cartesian product of arrays
//  */
// function cartesian(arrays) {
//   return arrays.reduce((acc, curr) => {
//     const res = [];
//     acc.forEach(a => {
//       curr.forEach(c => {
//         res.push([...a, c]);
//       });
//     });
//     return res;
//   }, [[]]);
// }

// /**
//  * Build option key for variant mapping
//  */
// function buildOptionKey(opts = [], optionNames = []) {
//   return optionNames
//     .map(name => {
//       const found = opts.find(o => o.name === name);
//       return found ? `${name}:${found.value}` : "";
//     })
//     .filter(Boolean)
//     .join('|');
// }

// /**
//  * Generate desired variants
//  */
// function generateDesiredVariants(productInput, createdProduct, totals) {
//   const optionValuesArrays = (productInput.productOptions ?? []).map(opt =>
//     opt.values.map(v => v.name)
//   );
//   const variantCombinations = cartesian(optionValuesArrays);
//   const createdOptionNames = (createdProduct?.options || []).map(o => o?.name).filter(Boolean);

//   const computedCompareAt = totals.compareAt.toFixed(2);
//   const computedPrice = totals.price.toFixed(2);

//   return variantCombinations.map(values => ({
//     price: computedPrice,
//     compareAtPrice: computedCompareAt,
//     optionValues: values.map((value, idx) => ({
//       optionName: createdOptionNames[idx],
//       name: value
//     }))
//   }));
// }

// /**
//  * Calculate variant changes needed
//  */
// function calculateVariantChanges(desiredVariants, existingVariants, createdOptionNames) {

//   // Helper: normalize desired variant options to match existing variant structure
//   const normalizeOptions = (optionValues) =>
//     optionValues.map(o => ({ name: o.optionName, value: o.name }));

//   // Helper: normalize prices to avoid minor formatting issues
//   const normalizePrice = (p) => parseFloat(p).toFixed(2);

//   const buildKey = (opts) => buildOptionKey(opts, createdOptionNames);

//   // Map existing variants by their option key
//   const existingByKey = new Map();
//   existingVariants.forEach(v => {
//     const key = buildKey(v.selectedOptions || []);
//     if (key) existingByKey.set(key, v);
//   });

//   // Map desired variants by their option key
//   // ✅ FIX: Store normalizedOptions separately, don't spread it into the variant object
//   const desiredByKey = new Map();
//   const normalizedOptionsMap = new Map(); // Store normalized options separately

//   desiredVariants.forEach(dv => {
//     const normalizedOptions = normalizeOptions(dv.optionValues || []);
//     const key = buildKey(normalizedOptions);
//     if (key) {
//       desiredByKey.set(key, dv); // Don't include normalizedOptions
//       normalizedOptionsMap.set(key, normalizedOptions); // Store separately
//     }
//   });

//   const toCreate = [];
//   const toUpdate = [];
//   const seenKeys = new Set();

//   for (const [key, dv] of desiredByKey.entries()) {
//     seenKeys.add(key);
//     const ev = existingByKey.get(key);

//     if (!ev) {
//       // ✅ FIX: Only include fields that Shopify accepts
//       toCreate.push({
//         price: dv.price,
//         compareAtPrice: dv.compareAtPrice,
//         optionValues: dv.optionValues
//       });
//     } else {
//       const needsUpdate =
//         normalizePrice(ev.price) !== normalizePrice(dv.price) ||
//         normalizePrice(ev.compareAtPrice) !== normalizePrice(dv.compareAtPrice);
//       if (needsUpdate) {
//         toUpdate.push({
//           id: ev.id,
//           price: dv.price,
//           compareAtPrice: dv.compareAtPrice
//         });
//       }
//     }
//   }

//   const toDeleteIds = [];
//   for (const [key, ev] of existingByKey.entries()) {
//     if (!seenKeys.has(key)) {
//       toDeleteIds.push(ev.id);
//     }
//   }

//   // Filter out duplicates that already exist
//   const existingKeys = new Set(existingVariants.map(v =>
//     buildKey(v.selectedOptions || [])
//   ));

//   const safeToCreate = toCreate.filter((dv, index) => {
//     // ✅ FIX: Use the stored normalized options for comparison
//     const key = Array.from(desiredByKey.keys())[
//       Array.from(desiredByKey.values()).indexOf(
//         desiredVariants.find(d =>
//           d.price === dv.price &&
//           d.compareAtPrice === dv.compareAtPrice &&
//           JSON.stringify(d.optionValues) === JSON.stringify(dv.optionValues)
//         )
//       )
//     ];
//     return key && !existingKeys.has(key);
//   });

//   return { toCreate: safeToCreate, toUpdate, toDeleteIds };
// }

// /**
//  * Create variants in Shopify
//  */
// async function createVariants(admin, productId, variants) {
//   if (!variants.length) return;
//   const createVariantsMutation = `
//     mutation ProductVariantsBulkCreate($productId: ID!, $variants: [ProductVariantsBulkInput!]!, $strategy: ProductVariantsBulkCreateStrategy) {
//       productVariantsBulkCreate(productId: $productId, variants: $variants, strategy: $strategy) {
//         productVariants { id }
//         userErrors { field message }
//       }
//     }
//   `;
//   const variantsResp = await admin.graphql(createVariantsMutation, {
//     variables: {
//       productId: productId,
//       variants,
//       strategy: "REMOVE_STANDALONE_VARIANT"
//     }
//   });
//   const variantsData = await variantsResp.json();


//   if (variantsData?.data?.productVariantsBulkCreate?.userErrors?.length) {
//     console.error('Variant create errors:', variantsData.data.productVariantsBulkCreate.userErrors);
//   } else {
//     const createdVariants = variantsData.data.productVariantsBulkCreate.productVariants || [];

//     // ✅ Step 2: For each variant, fetch its inventoryItem.id
//     for (const v of createdVariants) {
//       const inventoryQuery = `
//         query GetInventoryItem($id: ID!) {
//           productVariant(id: $id) {
//             id
//             inventoryItem { id tracked }
//           }
//         }
//       `;
//       const invResp = await admin.graphql(inventoryQuery, { variables: { id: v.id } });
//       const invData = await invResp.json();
//       const inventoryItemId = invData.data.productVariant.inventoryItem.id;

//       // ✅ Step 3: Disable tracking
//       const inventoryUpdateMutation = `
//         mutation DisableTracking($id: ID!) {
//           inventoryItemUpdate(id: $id, input: { tracked: false }) {
//             inventoryItem { id tracked }
//             userErrors { field message }
//           }
//         }
//       `;
//       await admin.graphql(inventoryUpdateMutation, { variables: { id: inventoryItemId } });
//     }
//   }
// }

// /**
//  * Update variants in Shopify
//  */
// async function updateVariants(admin, productId, variants) {
//   if (!variants.length) return;

//   const updatesLiteral = variants
//     .map(u => `{ id: "${u.id}", price: "${u.price}", compareAtPrice: "${u.compareAtPrice}" }`)
//     .join(",\n          ");

//   const updateMutation = `
//     mutation {
//       productVariantsBulkUpdate(
//         productId: "${productId}",
//         variants: [
//           ${updatesLiteral}
//         ]
//       ) {
//         productVariants { id }
//         userErrors { field message }
//       }
//     }
//   `;

//   const updResp = await admin.graphql(updateMutation);
//   const updData = await updResp.json();

//   if (updData?.data?.productVariantsBulkUpdate?.userErrors?.length) {
//     console.error('Variant update errors:', updData.data.productVariantsBulkUpdate.userErrors);
//   }
// }

// /**
//  * Delete variants in Shopify
//  */
// async function deleteVariants(admin, productId, variantIds) {
//   if (!variantIds.length) return;

//   console.log('productId : ', productId);
//   console.log('variantIds : ', variantIds);

//   const deleteMutation = `
//     mutation productVariantsBulkDelete($productId: ID!, $variantIds: [ID!]!) {
//       productVariantsBulkDelete(productId: $productId, variantIds: $variantIds) {
//         product {
//           id
//           title
//         }
//         userErrors {
//           field
//           message
//         }
//       }
//     }
//   `;

//   try {
//     // Shopify Admin client returns a Response, so you MUST parse JSON
//     const response = await admin.graphql({
//       query: deleteMutation,
//       variables: { productId, variantIds }
//     });

//     const delData = await response.json();

//     if (delData.errors) {
//       // GraphQL syntax or schema errors
//       console.error("GraphQL top-level errors:", delData.errors);
//     } else if (
//       delData?.data?.productVariantsBulkDelete?.userErrors?.length
//     ) {
//       console.error(
//         "Variant delete userErrors:",
//         delData.data.productVariantsBulkDelete.userErrors
//       );
//     } else {
//       console.log(
//         "Deleted variant IDs:",
//         delData.data.productVariantsBulkDelete.deletedVariantIds
//       );
//     }
//   } catch (err) {
//     console.error("GraphQL delete error:", err);
//   }

// }

// /**
//  * Deactivate existing Shopify automatic discounts for a bundle/break (by title containing [Bundle X])
//  * Used before creating new discounts on Bundle AI update, and when deleting collections.
//  */
// function buildDiscountTitleSuffix(discountTag, id) {
//   if (id == null) return '';
//   const tag = (discountTag && String(discountTag).trim()) || 'Bundle';
//   return ` [${tag} ${id}]`;
// }

// export async function deleteShopifyAutomaticDiscountsForBundle(admin, bundleId, bundleTitle = null, discountTag = 'Bundle') {
//   if (bundleId == null) return;
//   try {
//     const query = `
//       query FindDiscounts($query: String!) {
//         automaticDiscountNodes(first: 50, query: $query) {
//           nodes { id }
//         }
//       }
//     `;

//     const tag = (discountTag && String(discountTag).trim()) || 'Bundle';
//     const searchTerms = new Set([`Bundle ${bundleId}`]); // legacy + static bundles
//     // Also delete discounts for the requested tag (e.g. Break / BundleAI)
//     searchTerms.add(`${tag} ${bundleId}`);
//     // Free shipping / free gift discounts historically did not include the suffix.
//     // If caller provides bundleTitle, also clean those up by exact title (with and without suffix).
//     if (bundleTitle && typeof bundleTitle === 'string' && bundleTitle.trim()) {
//       const t = bundleTitle.trim().replace(/"/g, '\\"');
//       searchTerms.add(`title:"${t} - Free Shipping"`);
//       searchTerms.add(`title:"${t} - Free Gift"`);
//       const suffix = buildDiscountTitleSuffix(tag, bundleId).replace(/"/g, '\\"');
//       searchTerms.add(`title:"${t}${suffix} - Free Shipping"`);
//       searchTerms.add(`title:"${t}${suffix} - Free Gift"`);
//     }

//     const allNodes = [];
//     for (const term of searchTerms) {
//       try {
//         const resp = await admin.graphql(query, { variables: { query: term } });
//         const data = await resp.json();
//         const nodes = data?.data?.automaticDiscountNodes?.nodes || [];
//         allNodes.push(...nodes);
//       } catch (e) {
//         console.warn('Failed to query automaticDiscountNodes for term:', term, e?.message);
//       }
//     }

//     const nodes = Array.from(new Map(allNodes.map((n) => [n.id, n])).values());
//     if (nodes.length === 0) return;
//     for (const node of nodes) {
//       try {
//         // Prefer delete over deactivate because Shopify requires automatic discount titles to be globally unique
//         // even for inactive/expired discounts. Deleting avoids "Title must be unique" errors on re-create.
//         const deleteMutation = `
//           mutation DeleteDiscount($id: ID!) {
//             discountAutomaticDelete(id: $id) {
//               deletedAutomaticDiscountId
//               userErrors { field message }
//             }
//           }
//         `;
//         const delResp = await admin.graphql(deleteMutation, { variables: { id: node.id } });
//         const delData = await delResp.json();
//         const userErrors = delData?.data?.discountAutomaticDelete?.userErrors || [];
//         if (userErrors.length > 0) {
//           console.warn('discountAutomaticDelete userErrors:', userErrors);
//           throw new Error(userErrors.map((e) => e.message).join(', '));
//         }
//         console.log(`Deleted old discount ${node.id} for ${tag} ${bundleId}`);
//       } catch (e) {
//         // Fallback to deactivation if delete is not allowed (permissions / older API behavior)
//         try {
//           const deactivateMutation = `
//             mutation DeactivateDiscount($id: ID!) {
//               discountAutomaticDeactivate(id: $id) {
//                 automaticDiscountNode { id }
//                 userErrors { field message }
//               }
//             }
//           `;
//           await admin.graphql(deactivateMutation, { variables: { id: node.id } });
//           console.log(`Deactivated old discount ${node.id} for ${tag} ${bundleId}`);
//         } catch (e2) {
//           console.warn('Failed to delete/deactivate discount', node.id, e2?.message || e?.message);
//         }
//       }
//     }
//   } catch (err) {
//     console.warn('deleteShopifyAutomaticDiscountsForBundle:', err?.message);
//   }
// }

// /**
//  * Delete a product from Shopify Admin.
//  */
// export async function deleteShopifyProduct(admin, productId) {
//   if (!productId) return;
//   try {
//     const id = String(productId).startsWith('gid://') ? productId : `gid://shopify/Product/${productId}`;
//     const mutation = `
//       mutation productDelete($input: ProductDeleteInput!) {
//         productDelete(input: $input) {
//           deletedProductId
//           userErrors { field message }
//         }
//       }
//     `;
//     const resp = await admin.graphql(mutation, { variables: { input: { id } } });
//     const data = await resp.json();
//     const errs = data?.data?.productDelete?.userErrors || [];
//     if (errs.length > 0) {
//       console.warn('productDelete userErrors:', errs);
//     } else {
//       console.log('Deleted Shopify product:', id);
//     }
//   } catch (err) {
//     console.warn('deleteShopifyProduct:', err?.message);
//   }
// }

// /**
//  * Create quantity-based automatic discounts for bundle products
//  * Creates separate discount for each tier (Buy 2, Buy 3, Buy 4)
//  * @param {object} admin - Shopify admin API
//  * @param {string} productId - Bundle product ID (used for static/break)
//  * @param {string} bundleTitle - Bundle title
//  * @param {object} quantityDiscounts - { discount2, discount3, discount4 }
//  * @param {string[]} [sourceProductIds] - For AI bundle: specific product IDs from AI strategies. When provided, discount targets these products instead of bundle product.
//  * @param {number} [bundleId] - Bundle ID for unique discount title (avoids "Title must be unique" on update).
//  * @param {object} [bundleFlags] - Bundle flags; when freeShipping is true, discount Combinations will include shippingDiscounts.
//  */
// async function createQuantityDiscounts(admin, productId, bundleTitle, quantityDiscounts = {}, sourceProductIds = null, bundleId = null, bundleFlags = null) {
//   try {
//     // Unique title per bundle/tier so updates don't conflict with existing discounts
//     const discountTag = bundleFlags?.isBreak === true ? 'Break' : (bundleFlags?.isAi === true ? 'BundleAI' : 'Bundle');
//     const titleSuffix = buildDiscountTitleSuffix(discountTag, bundleId);
//     // Extract discount values and type from the quantityDiscounts object (Break can have discountType per tier)
//     const tiers = Object.entries(quantityDiscounts)
//       .filter(([key]) => /^discount\d+$/.test(key))
//       .map(([key, discount]) => {
//         const match = key.match(/discount(\d+)/);
//         const quantity = match ? parseInt(match[1], 10) : null;
//         if (!quantity || (discount !== 0 && !Number(discount))) return null;
//         const discountType = (quantityDiscounts[`${key}Type`] || 'percent').toLowerCase();
//         const isFixed = discountType === 'fixed' || discountType === 'fixed_amount' || discountType === 'flat';
//         return { quantity, discount: Number(discount), discountType: isFixed ? 'fixed' : 'percent' };
//       })
//       .filter(t => t && t.discount > 0);

//     // If no valid discounts, exit early
//     if (tiers.length === 0) {
//       console.log(`No quantity discounts configured for ${bundleTitle}`);
//       return null;
//     }

//     // AI bundle: target specific source products; else target bundle product
//     // For Admin visibility + consistency, include the created Bundle AI product as well.
//     let productIdsToTarget = (sourceProductIds && Array.isArray(sourceProductIds) && sourceProductIds.length > 0)
//       ? sourceProductIds
//       : [productId];
//     if (bundleFlags?.isAi === true && Array.isArray(sourceProductIds) && sourceProductIds.length > 0) {
//       productIdsToTarget = Array.from(new Set([...(sourceProductIds || []), productId].filter(Boolean)));
//     }

//     console.log(`Creating ${tiers.length} quantity discount(s) for ${bundleTitle} (${productIdsToTarget.length} target product(s))`);

//     const isBreak = bundleFlags?.isBreak === true; // Break only – static & AI never set this

//     async function findAutomaticDiscountNodeIdByExactTitle(title) {
//       // IMPORTANT: Shopify discount search is not guaranteed to return exact-title match as the first node.
//       // We must fetch multiple nodes + compare returned title client-side.
//       const query = `
//         query FindDiscountByTitle($query: String!) {
//           automaticDiscountNodes(first: 25, query: $query) {
//             nodes {
//               id
//               automaticDiscount {
//                 __typename
//                 ... on DiscountAutomaticBasic { title }
//                 ... on DiscountAutomaticFreeShipping { title }
//                 ... on DiscountAutomaticBxgy { title }
//               }
//             }
//           }
//         }
//       `;
//       const q = `title:"${String(title).replace(/"/g, '\\"')}"`;
//       const resp = await admin.graphql(query, { variables: { query: q } });
//       const data = await resp.json();
//       const nodes = data?.data?.automaticDiscountNodes?.nodes || [];
//       const match = nodes.find((n) => n?.automaticDiscount?.title === title && n?.automaticDiscount?.__typename === 'DiscountAutomaticBasic');
//       return match?.id || null;
//     }
//     async function findAutomaticDiscountNodeIdByTitleContains(token) {
//       if (!token) return null;
//       const query = `
//         query FindDiscountByTitleToken($query: String!) {
//           automaticDiscountNodes(first: 50, query: $query) {
//             nodes {
//               id
//               automaticDiscount {
//                 __typename
//                 ... on DiscountAutomaticBasic { title }
//               }
//             }
//           }
//         }
//       `;
//       const q = `title:"${String(token).replace(/"/g, '\\"')}"`;
//       const resp = await admin.graphql(query, { variables: { query: q } });
//       const data = await resp.json();
//       const nodes = data?.data?.automaticDiscountNodes?.nodes || [];
//       const match = nodes.find(
//         (n) =>
//           n?.automaticDiscount?.__typename === 'DiscountAutomaticBasic' &&
//           String(n?.automaticDiscount?.title || '').includes(token),
//       );
//       return match?.id || null;
//     }
//     async function findAutomaticDiscountNodeIdByTitleFragments(baseToken, fragments = []) {
//       if (!baseToken) return null;
//       const query = `
//         query FindDiscountByTitleFragments($query: String!) {
//           automaticDiscountNodes(first: 100, query: $query) {
//             nodes {
//               id
//               automaticDiscount {
//                 __typename
//                 ... on DiscountAutomaticBasic { title }
//               }
//             }
//           }
//         }
//       `;
//       const q = `title:"${String(baseToken).replace(/"/g, '\\"')}"`;
//       const resp = await admin.graphql(query, { variables: { query: q } });
//       const data = await resp.json();
//       const nodes = data?.data?.automaticDiscountNodes?.nodes || [];
//       const normalizedFragments = (fragments || []).map((f) => String(f || '').toLowerCase()).filter(Boolean);
//       const match = nodes.find((n) => {
//         if (n?.automaticDiscount?.__typename !== 'DiscountAutomaticBasic') return false;
//         const t = String(n?.automaticDiscount?.title || '').toLowerCase();
//         if (!t.includes(String(baseToken).toLowerCase())) return false;
//         return normalizedFragments.every((f) => t.includes(f));
//       });
//       return match?.id || null;
//     }
//     async function findFallbackBreakTierDiscountNodeId(tierQuantity) {
//       const query = `
//         query FindFallbackBreakTierDiscount($query: String!) {
//           automaticDiscountNodes(first: 100, query: $query) {
//             nodes {
//               id
//               automaticDiscount {
//                 __typename
//                 ... on DiscountAutomaticBasic { title }
//               }
//             }
//           }
//         }
//       `;
//       const q = `title:"Buy ${tierQuantity} Get"`;
//       const resp = await admin.graphql(query, { variables: { query: q } });
//       const data = await resp.json();
//       const nodes = data?.data?.automaticDiscountNodes?.nodes || [];
//       const match = nodes.find((n) => {
//         if (n?.automaticDiscount?.__typename !== 'DiscountAutomaticBasic') return false;
//         const t = String(n?.automaticDiscount?.title || '').toLowerCase();
//         return t.includes(`buy ${tierQuantity} get`) && t.includes('break');
//       });
//       return match?.id || null;
//     }
//     async function findAnyActiveBasicDiscountNodeId() {
//       const query = `
//         query FindAnyActiveBasicDiscount($query: String!) {
//           automaticDiscountNodes(first: 100, query: $query) {
//             nodes {
//               id
//               automaticDiscount {
//                 __typename
//                 ... on DiscountAutomaticBasic { title status }
//               }
//             }
//           }
//         }
//       `;
//       const resp = await admin.graphql(query, { variables: { query: 'status:active' } });
//       const data = await resp.json();
//       const nodes = data?.data?.automaticDiscountNodes?.nodes || [];
//       const basic = nodes.filter((n) => n?.automaticDiscount?.__typename === 'DiscountAutomaticBasic');
//       const preferred = basic.find((n) => {
//         const t = String(n?.automaticDiscount?.title || '').toLowerCase();
//         return t.includes('break') || (t.includes('buy') && t.includes('get'));
//       });
//       return (preferred || basic[0])?.id || null;
//     }

//     const createDiscountMutation = `
//       mutation CreateQuantityDiscount($discount: DiscountAutomaticBasicInput!) {
//         discountAutomaticBasicCreate(automaticBasicDiscount: $discount) {
//           automaticDiscountNode {
//             id
//             automaticDiscount {
//               ... on DiscountAutomaticBasic {
//                 title
//                 startsAt
//                 status
//               }
//             }
//           }
//           userErrors {
//             field
//             message
//           }
//         }
//       }
//     `;
//     const updateDiscountMutation = `
//       mutation UpdateQuantityDiscount($id: ID!, $discount: DiscountAutomaticBasicInput!) {
//         discountAutomaticBasicUpdate(id: $id, automaticBasicDiscount: $discount) {
//           automaticDiscountNode { id }
//           userErrors { field message }
//         }
//       }
//     `;
//     const purchaseTypeBoth = isBreak || bundleFlags?.isAi === true;

//     const tierResults = await Promise.all(
//       tiers.map(async (tier) => {
//         try {
//           const tierSuffix = (isBreak && bundleId != null) ? ` Tier ${tier.quantity}` : '';
//           const isFixedAmount = tier.discountType === 'fixed';
//           const customerGets = {
//             value: isFixedAmount
//               ? { discountAmount: { amount: String(Number(tier.discount).toFixed(2)), appliesOnEachItem: false } }
//               : { percentage: tier.discount / 100 },
//             items: { products: { productsToAdd: productIdsToTarget } },
//             ...(purchaseTypeBoth && { appliesOnOneTimePurchase: true, appliesOnSubscription: true })
//           };
//           const discountInput = {
//             title: isFixedAmount
//               ? `${bundleTitle}${titleSuffix}${tierSuffix} - Buy ${tier.quantity} Get $${Number(tier.discount).toFixed(2)} Off`
//               : `${bundleTitle}${titleSuffix}${tierSuffix} - Buy ${tier.quantity} Get ${tier.discount}% Off`,
//             startsAt: new Date().toISOString(),
//             customerGets,
//             minimumRequirement: {
//               quantity: { greaterThanOrEqualToQuantity: tier.quantity.toString() }
//             },
//             ...(bundleFlags?.freeShipping === true && {
//               // Allow product-discount stacking (user request) while keeping the existing
//               // behavior for order discounts and shipping discounts.
//               combinesWith: { orderDiscounts: false, productDiscounts: true, shippingDiscounts: true }
//             })
//           };
//           // Upsert: update existing discount with same title; else create new.
//           const existingId = await findAutomaticDiscountNodeIdByExactTitle(discountInput.title);
//           console.log(`[discount upsert] ${discountTag} ${bundleId ?? ''} tier=${tier.quantity} title="${discountInput.title}" matchId=${existingId || 'none'}`);
//           let didUpdate = false;
//           let payload = null;
//           if (existingId) {
//             const updResp = await admin.graphql(updateDiscountMutation, { variables: { id: existingId, discount: discountInput } });
//             const updData = await updResp.json();
//             payload = updData?.data?.discountAutomaticBasicUpdate;
//             const errs = payload?.userErrors || [];
//             // Some shops return "Discount does not exist" even if search matched a node (stale index / wrong type).
//             // In that case, fall back to create.
//             const notFound = errs.some((e) => String(e?.message || '').toLowerCase().includes('discount does not exist'));
//             if (errs.length === 0) {
//               didUpdate = true;
//             } else if (notFound) {
//               payload = null; // will create below
//             } else {
//               console.error(`❌ Failed to update discount for tier ${tier.quantity}:`, errs);
//               return null;
//             }
//           }
//           if (!didUpdate) {
//             const createResp = await admin.graphql(createDiscountMutation, { variables: { discount: discountInput } });
//             const createData = await createResp.json();
//             payload = createData?.data?.discountAutomaticBasicCreate;
//             const errs = payload?.userErrors || [];
//             if (errs.length > 0) {
//               const hasOverlap = errs.some((e) => String(e?.message || '').toLowerCase().includes('overlaps with that of another price rule'));
//               if (hasOverlap) {
//                 const overlapId = await findAutomaticDiscountNodeIdByTitleFragments(
//                   bundleTitle,
//                   [`Buy ${tier.quantity} Get`],
//                 );
//                 const fallbackOverlapId = overlapId || await findFallbackBreakTierDiscountNodeId(tier.quantity);
//                 const anyActiveId = fallbackOverlapId || await findAnyActiveBasicDiscountNodeId();
//                 if (anyActiveId) {
//                   const updResp2 = await admin.graphql(updateDiscountMutation, { variables: { id: anyActiveId, discount: discountInput } });
//                   const updData2 = await updResp2.json();
//                   const payload2 = updData2?.data?.discountAutomaticBasicUpdate;
//                   const errs2 = payload2?.userErrors || [];
//                   if (errs2.length === 0) {
//                     payload = payload2;
//                     didUpdate = true;
//                     console.log(`[discount overlap fallback] Updated existing basic discount id=${anyActiveId}`);
//                   } else {
//                     console.error(`❌ Failed overlap fallback update for tier ${tier.quantity}:`, errs2);
//                     return null;
//                   }
//                 } else {
//                   console.error(`❌ Failed to create discount for tier ${tier.quantity}:`, errs);
//                   return null;
//                 }
//               } else {
//                 console.error(`❌ Failed to create discount for tier ${tier.quantity}:`, errs);
//                 return null;
//               }
//             }
//           }
//           const discountNode = payload?.automaticDiscountNode;
//           if (discountNode) {
//             const label = isFixedAmount ? `$${Number(tier.discount).toFixed(2)}` : `${tier.discount}%`;
//             console.log(`✅ ${didUpdate ? 'Updated' : 'Created'}: Buy ${tier.quantity} Get ${label} Off (ID: ${discountNode.id})`);
//           }
//           return discountNode;
//         } catch (tierError) {
//           console.error(`Error creating discount for tier ${tier.quantity}:`, tierError.message);
//           return null;
//         }
//       })
//     );
//     const createdDiscounts = tierResults.filter(Boolean);

//     // Return created discounts or null if none were created
//     if (createdDiscounts.length > 0) {
//       console.log(`✅ Successfully created ${createdDiscounts.length} quantity discount(s) for ${bundleTitle}`);
//       return createdDiscounts;
//     } else {
//       console.warn(`⚠️ No quantity discounts were created for ${bundleTitle}`);
//       return null;
//     }

//   } catch (error) {
//     console.error("Failed to create quantity discounts:", error.message);
//     console.error("Stack trace:", error.stack);
//     return null;
//   }
// }

// /**
//  * Create subscription selling plan
//  */
// async function createSubscriptionPlan(admin, bundleTitle, productId, bundleFlags) {
//   if (bundleFlags?.subscribeEnabled !== true) return;

//   try {
//     // Step 1: Check existing selling plans for this product
//     const query = `
//       query GetSPG($id: ID!) {
//         product(id: $id) {
//           sellingPlanGroups(first: 10) {
//             edges {
//               node {
//                 id
//                 name
//                 merchantCode
//               }
//             }
//           }
//         }
//       }
//     `;

//     const queryResp = await admin.graphql(query, { variables: { id: productId } });
//     const queryData = await queryResp.json();
//     const existingSPGs = queryData?.data?.product?.sellingPlanGroups?.edges || [];

//     // Step 2: If any plan has a merchantCode starting with "bundle-subscription-", skip creation
//     if (existingSPGs.some(edge => edge.node.merchantCode?.startsWith("bundle-subscription-"))) {
//       // console.log("Subscription already exists for this product, skipping creation.");
//       return;
//     }

//     // Step 3: Create new selling plan group
//     const spMutation = `
//       mutation CreateSPG($input: SellingPlanGroupInput!, $resources: SellingPlanGroupResourceInput) {
//         sellingPlanGroupCreate(input: $input, resources: $resources) {
//           sellingPlanGroup { id name }
//           userErrors { field message }
//         }
//       }
//     `;

//     const spInput = {
//       name: `${bundleTitle} Subscription`,
//       merchantCode: `bundle-subscription-${Date.now()}`,
//       options: ["Delivery every"],
//       position: 1,
//       sellingPlansToCreate: [
//         {
//           name: "Every month",
//           options: ["1 month"],
//           position: 1,
//           category: "SUBSCRIPTION",
//           billingPolicy: { recurring: { interval: "MONTH", intervalCount: 1 } },
//           deliveryPolicy: { recurring: { interval: "MONTH", intervalCount: 1 } },
//         }
//       ]
//     };

//     if (typeof bundleFlags?.subscribePercentSavings === "number" && bundleFlags.subscribePercentSavings > 0) {
//       const pct = Math.min(100, Math.max(0, bundleFlags.subscribePercentSavings));
//       spInput.sellingPlansToCreate[0].pricingPolicies = [
//         {
//           fixed: {
//             adjustmentType: "PERCENTAGE",
//             adjustmentValue: { percentage: pct }
//           }
//         }
//       ];
//     }

//     const spResources = { productIds: [productId] };
//     const spResp = await admin.graphql(spMutation, { variables: { input: spInput, resources: spResources } });
//     const spData = await spResp.json();

//     if (spData?.data?.sellingPlanGroupCreate?.userErrors?.length) {
//       console.error("Selling plan create errors:", spData.data.sellingPlanGroupCreate.userErrors);
//     } else {
//       // console.log("Subscription selling plan group created successfully.");
//     }
//   } catch (spErr) {
//     console.error("Failed creating subscription selling plan group", spErr);
//   }
// }

// /**
//  * Apply bundle subscription discount using Subscription Contract API.
//  * Use when subscription is enabled: applies percentSavings to the subscription contract (via draft).
//  * Requires write_own_subscription_contracts scope.
//  * @param {Object} admin - Shopify Admin API client
//  * @param {string} subscriptionContractId - GID of the subscription contract (e.g. gid://shopify/SubscriptionContract/123)
//  * @param {number} percentSavings - Discount percentage (0-100)
//  * @returns {{ success: boolean, error?: string }}
//  */
// export async function applyBundleSubscriptionDiscountViaContract(admin, subscriptionContractId, percentSavings) {
//   if (!subscriptionContractId || typeof percentSavings !== "number" || percentSavings <= 0) {
//     return { success: false, error: "Invalid contract id or percentSavings" };
//   }
//   const pct = Math.min(100, Math.max(0, percentSavings));
//   try {
//     const draftQuery = `
//       query getContract($id: ID!) {
//         subscriptionContract(id: $id) {
//           id
//           status
//           draft { id }
//         }
//       }
//     `;
//     const draftResp = await admin.graphql(draftQuery, { variables: { id: subscriptionContractId } });
//     const draftData = await draftResp.json();
//     const contract = draftData?.data?.subscriptionContract;
//     if (!contract) {
//       return { success: false, error: "Subscription contract not found" };
//     }
//     let draftId = contract.draft?.id;
//     if (!draftId) {
//       const createDraftMutation = `
//         mutation subscriptionContractUpdate($contractId: ID!, $contract: SubscriptionContractUpdateInput!) {
//           subscriptionContractUpdate(contractId: $contractId, contract: $contract) {
//             contract { id draft { id } }
//             userErrors { field message }
//           }
//         }
//       `;
//       const updateResp = await admin.graphql(createDraftMutation, {
//         variables: {
//           contractId: subscriptionContractId,
//           contract: {},
//         },
//       });
//       const updateData = await updateResp.json();
//       const errs = updateData?.data?.subscriptionContractUpdate?.userErrors || [];
//       if (errs.length) {
//         return { success: false, error: errs.map((e) => e.message).join("; ") };
//       }
//       draftId = updateData?.data?.subscriptionContractUpdate?.contract?.draft?.id;
//     }
//     if (!draftId) {
//       return { success: false, error: "Could not get or create draft" };
//     }
//     const discountMutation = `
//       mutation subscriptionDraftDiscountAdd($draftId: ID!, $input: SubscriptionManualDiscountInput!) {
//         subscriptionDraftDiscountAdd(draftId: $draftId, input: $input) {
//           draft { id }
//           userErrors { field message }
//         }
//       }
//     `;
//     const discountResp = await admin.graphql(discountMutation, {
//       variables: {
//         draftId,
//         input: {
//           title: "Bundle subscription savings",
//           value: { percentage: pct },
//           recurringCycleLimit: null,
//           entitledLines: { all: true },
//         },
//       },
//     });
//     const discountData = await discountResp.json();
//     const discountErrs = discountData?.data?.subscriptionDraftDiscountAdd?.userErrors || [];
//     if (discountErrs.length) {
//       return { success: false, error: discountErrs.map((e) => e.message).join("; ") };
//     }
//     return { success: true };
//   } catch (err) {
//     console.error("applyBundleSubscriptionDiscountViaContract:", err);
//     return { success: false, error: err?.message || "Unknown error" };
//   }
// }

// /**
//  * Create freeShippingGift plan
//  */
// function toProductGid(id) {
//   if (!id) return null;
//   const s = String(id).trim();
//   if (s.startsWith('gid://shopify/Product/')) return s;
//   const num = s.replace(/^gid:\/\/shopify\/Product\//i, '').replace(/\D/g, '') || s;
//   return `gid://shopify/Product/${num}`;
// }

// async function freeShippingGift(admin, bundleTitle, productId, bundleFlags, bundleId = null, discountTag = 'Bundle') {
//   if (!bundleFlags?.freeShipping && !bundleFlags?.freeGiftEnabled) {
//     return { message: 'no flags enabled' };
//   }
//   const titleSuffix = buildDiscountTitleSuffix(discountTag, bundleId);
//   const freeGiftIdRaw = bundleFlags.freeGiftId;
//   const freeGiftId = freeGiftIdRaw ? toProductGid(freeGiftIdRaw) : null;
//   const bundleProductGid = productId ? toProductGid(productId) : null;
//   // small helper to call different client shapes (official client, older wrappers, etc.)
//   async function sendGQL(client, query, variables) {
//     // official @shopify/shopify-api Graphql client: client.query({ data: { query, variables } })
//     if (typeof client.query === 'function') {
//       return await client.query({ data: { query, variables } });
//     }
//     // some wrappers expose admin.graphql(query, { variables })
//     if (typeof client.graphql === 'function') {
//       try {
//         // try object form first
//         return await client.graphql({ data: { query, variables } });
//       } catch (e) {
//         // fallback to string + vars
//         return await client.graphql(query, { variables });
//       }
//     }
//     // some libraries use request()
//     if (typeof client.request === 'function') {
//       return await client.request({ query, variables });
//     }
//     throw new Error('Unsupported admin GraphQL client shape. Expected client.query / client.graphql / client.request');
//   }

//   const results = { freeShippingId: null, freeGiftDiscountId: null, errors: [] };

//   try {
//     // --- 1) Create automatic free shipping (if requested) ---
//     console.log('🚚 freeShippingGift - Checking freeShipping flag:', bundleFlags?.freeShipping);
//     if (bundleFlags?.freeShipping === true) {
//       console.log('✅ Creating free shipping discount for bundle:', bundleTitle);
//       // NOTE:
//       // This uses the automatic free-shipping mutation: discountAutomaticFreeShippingCreate
//       // Input type: DiscountAutomaticFreeShippingInput. See Shopify docs for examples and fields.
//       // If you need the free-shipping to apply only when a specific product is in cart,
//       // you can target via minimumRequirement / customer context — adapt as needed.
//       const freeShippingGQL = `mutation CreateFreeShipping($input: DiscountAutomaticFreeShippingInput!) {
//         discountAutomaticFreeShippingCreate(freeShippingAutomaticDiscount: $input) {
//           automaticDiscountNode { id }
//           userErrors { field message }
//         }
//       }`;

//       // Example variables: this gives free shipping for carts with quantity >= 1 (adjust minimumRequirement as needed)
//       const now = new Date().toISOString();
//       // Set endsAt if bundle has endDate - if endDate is in past, set to current time to expire immediately
//       let endsAt = undefined;
//       if (bundleFlags?.endDate) {
//         const endDate = new Date(bundleFlags.endDate);
//         const currentDate = new Date();
//         // If endDate is in the past, set endsAt to current time to expire immediately
//         // Otherwise, set to endDate so discount expires when bundle expires
//         endsAt = endDate < currentDate ? now : endDate.toISOString();
//       }

//       const freeShippingVars = {
//         input: {
//           title: `${bundleTitle}${titleSuffix} - Free Shipping`,
//           startsAt: now,
//           ...(endsAt && { endsAt }), // Set endsAt if bundle endDate exists - will expire in Shopify when date passes
//           destination: { all: true },               // apply to all destinations; change if needed
//           minimumRequirement: {
//             // simplest: require at least 1 item in cart — change to subtotal/quantity or other rules per your needs
//             quantity: { greaterThanOrEqualToQuantity: "1" }
//           },
//           // Note: Free shipping discount class does not allow combinesWith.shippingDiscounts in API
//           combinesWith: { orderDiscounts: true, productDiscounts: true }
//         }
//       };

//       // Upsert by exact title (avoid deleting old discounts)
//       const findByTitleQuery = `
//         query FindDiscountByTitle($query: String!) {
//           automaticDiscountNodes(first: 25, query: $query) {
//             nodes {
//               id
//               automaticDiscount {
//                 __typename
//                 ... on DiscountAutomaticFreeShipping { title }
//                 ... on DiscountAutomaticBasic { title }
//                 ... on DiscountAutomaticBxgy { title }
//               }
//             }
//           }
//         }
//       `;
//       const q = `title:"${String(freeShippingVars.input.title).replace(/"/g, '\\"')}"`;
//       let existingNodeId = null;
//       try {
//         const findResp = await admin.graphql(findByTitleQuery, { variables: { query: q } });
//         const findData = await findResp.json();
//         const nodes = findData?.data?.automaticDiscountNodes?.nodes || [];
//         const match = nodes.find((n) =>
//           n?.automaticDiscount?.__typename === 'DiscountAutomaticFreeShipping' &&
//           n?.automaticDiscount?.title === freeShippingVars.input.title
//         );
//         existingNodeId = match?.id || null;
//       } catch (e) {
//         existingNodeId = null;
//       }
//       console.log(`[free shipping upsert] ${discountTag} ${bundleId ?? ''} title="${freeShippingVars.input.title}" matchId=${existingNodeId || 'none'}`);

//       const freeShippingUpdateGQL = `mutation UpdateFreeShipping($id: ID!, $input: DiscountAutomaticFreeShippingInput!) {
//         discountAutomaticFreeShippingUpdate(id: $id, freeShippingAutomaticDiscount: $input) {
//           automaticDiscountNode { id }
//           userErrors { field message }
//         }
//       }`;

//       let usedUpdate = false;
//       let respFS = null;
//       async function findAnyActiveFreeShippingNodeId() {
//         const respAny = await admin.graphql(findByTitleQuery, { variables: { query: 'status:active' } });
//         const dataAny = await respAny.json();
//         const nodesAny = dataAny?.data?.automaticDiscountNodes?.nodes || [];
//         const fs = nodesAny.filter((n) => n?.automaticDiscount?.__typename === 'DiscountAutomaticFreeShipping');
//         const preferred = fs.find((n) => String(n?.automaticDiscount?.title || '').toLowerCase().includes('break'));
//         return (preferred || fs[0])?.id || null;
//       }
//       if (existingNodeId) {
//         respFS = await sendGQL(admin, freeShippingUpdateGQL, { id: existingNodeId, input: freeShippingVars.input });
//         usedUpdate = true;
//       } else {
//         respFS = await sendGQL(admin, freeShippingGQL, freeShippingVars);
//       }
//       // Remix/Shopify admin.graphql returns a Response — parse with .json() first
//       const parsedFS = typeof respFS?.json === 'function' ? await respFS.json() : respFS;
//       const dataFS = (parsedFS?.body?.data ?? parsedFS?.data ?? parsedFS) || {};
//       let payloadFS = usedUpdate ? dataFS.discountAutomaticFreeShippingUpdate : dataFS.discountAutomaticFreeShippingCreate;
//       const errs = payloadFS?.userErrors || [];
//       const notFound = errs.some((e) => String(e?.message || '').toLowerCase().includes('discount does not exist'));
//       if (usedUpdate && errs.length && notFound) {
//         // fallback to create if update failed due to stale/mismatched id
//         const respCreate = await sendGQL(admin, freeShippingGQL, freeShippingVars);
//         const parsedCreate = typeof respCreate?.json === 'function' ? await respCreate.json() : respCreate;
//         const dataCreate = (parsedCreate?.body?.data ?? parsedCreate?.data ?? parsedCreate) || {};
//         payloadFS = dataCreate.discountAutomaticFreeShippingCreate;
//       }
//       if (payloadFS?.userErrors?.length) {
//         const fsErrs = payloadFS.userErrors || [];
//         const hasOverlap = fsErrs.some((e) => String(e?.message || '').toLowerCase().includes('overlaps with that of another price rule'));
//         if (hasOverlap) {
//           const overlapToken = bundleTitle;
//           try {
//             const findResp2 = await admin.graphql(findByTitleQuery, { variables: { query: `title:"${String(overlapToken).replace(/"/g, '\\"')}"` } });
//             const findData2 = await findResp2.json();
//             const nodes2 = findData2?.data?.automaticDiscountNodes?.nodes || [];
//             const match2 = nodes2.find((n) =>
//               n?.automaticDiscount?.__typename === 'DiscountAutomaticFreeShipping' &&
//               String(n?.automaticDiscount?.title || '').toLowerCase().includes(String(bundleTitle || '').toLowerCase()) &&
//               String(n?.automaticDiscount?.title || '').toLowerCase().includes('free shipping'),
//             );
//             const overlapId = match2?.id || null;
//             let retryTargetId = overlapId;
//             if (!retryTargetId) {
//               const findResp3 = await admin.graphql(findByTitleQuery, { variables: { query: `title:"Free Shipping"` } });
//               const findData3 = await findResp3.json();
//               const nodes3 = findData3?.data?.automaticDiscountNodes?.nodes || [];
//               const anyBreakFs = nodes3.find((n) =>
//                 n?.automaticDiscount?.__typename === 'DiscountAutomaticFreeShipping' &&
//                 String(n?.automaticDiscount?.title || '').toLowerCase().includes('break'),
//               );
//               retryTargetId = anyBreakFs?.id || null;
//             }
//             if (!retryTargetId) {
//               retryTargetId = await findAnyActiveFreeShippingNodeId();
//             }
//             if (retryTargetId) {
//               const retryUpd = await sendGQL(admin, freeShippingUpdateGQL, { id: retryTargetId, input: freeShippingVars.input });
//               const parsedRetry = typeof retryUpd?.json === 'function' ? await retryUpd.json() : retryUpd;
//               const dataRetry = (parsedRetry?.body?.data ?? parsedRetry?.data ?? parsedRetry) || {};
//               const payloadRetry = dataRetry.discountAutomaticFreeShippingUpdate;
//               if (!payloadRetry?.userErrors?.length && payloadRetry?.automaticDiscountNode?.id) {
//                 console.log('✅ Free shipping discount updated successfully (overlap fallback):', payloadRetry.automaticDiscountNode.id);
//                 results.freeShippingId = payloadRetry.automaticDiscountNode.id;
//               } else {
//                 console.error('❌ Free shipping discount creation errors:', fsErrs);
//                 results.errors.push({ freeShipping: fsErrs });
//               }
//             } else {
//               console.error('❌ Free shipping discount creation errors:', fsErrs);
//               results.errors.push({ freeShipping: fsErrs });
//             }
//           } catch (fsFallbackErr) {
//             console.error('❌ Free shipping overlap fallback failed:', fsFallbackErr);
//             results.errors.push({ freeShipping: fsErrs });
//           }
//         } else {
//           console.error('❌ Free shipping discount creation errors:', fsErrs);
//           results.errors.push({ freeShipping: fsErrs });
//         }
//       } else if (payloadFS?.automaticDiscountNode?.id) {
//         console.log(`✅ Free shipping discount ${usedUpdate ? 'updated' : 'created'} successfully:`, payloadFS.automaticDiscountNode.id);
//         results.freeShippingId = payloadFS.automaticDiscountNode.id;
//       } else {
//         console.warn('⚠️ Free shipping discount creation - unexpected response:', payloadFS, 'raw data:', JSON.stringify(dataFS).slice(0, 500));
//       }
//     }

//     // --- 2) Create automatic Buy X Get Y (BXGY) for the free gift (if requested) ---
//     if (bundleFlags?.freeGiftEnabled === true) {
//       if (!freeGiftId) {
//         console.warn('⚠️ Free gift discount skipped: freeGiftId missing or invalid', { freeGiftIdRaw: bundleFlags.freeGiftId });
//         results.errors.push({ freeGift: 'freeGiftId is required when freeGiftEnabled is true' });
//       } else if (!bundleProductGid) {
//         console.warn('⚠️ Free gift discount skipped: bundle product ID missing', { productId });
//         results.errors.push({ freeGift: 'Bundle product ID is required to create free gift discount' });
//       } else {
//         console.log('🎁 Creating free gift (BXGY) discount for bundle:', bundleTitle, { bundleProductGid, freeGiftId });
//         const bxgyGQL = `mutation CreateBxgy($automaticBxgyDiscount: DiscountAutomaticBxgyInput!) {
//           discountAutomaticBxgyCreate(automaticBxgyDiscount: $automaticBxgyDiscount) {
//             automaticDiscountNode { id }
//             userErrors { field message }
//           }
//         }`;

//         const now = new Date().toISOString();
//         let endsAt = undefined;
//         if (bundleFlags?.endDate) {
//           const endDate = new Date(bundleFlags.endDate);
//           const currentDate = new Date();
//           endsAt = endDate < currentDate ? now : endDate.toISOString();
//         }

//         const bxgyVars = {
//           automaticBxgyDiscount: {
//             title: `${bundleTitle}${titleSuffix} - Free Gift`,
//             startsAt: now,
//             ...(endsAt && { endsAt }),
//             // Customer buys → Purchase type: Both (one-time + subscription) via DiscountCustomerBuysInput
//             customerBuys: {
//               isOneTimePurchase: true,
//               isSubscription: true,
//               items: {
//                 products: {
//                   productsToAdd: [bundleProductGid]
//                 }
//               },
//               value: { quantity: "1" }
//             },
//             customerGets: {
//               items: {
//                 products: {
//                   productsToAdd: [freeGiftId]
//                 }
//               },
//               value: {
//                 discountOnQuantity: {
//                   quantity: "1",
//                   effect: { percentage: 1 }
//                 }
//               }
//             },
//             // When free shipping enabled: Combinations → only Shipping discount enabled (baki disable)
//             ...(bundleFlags?.freeShipping === true && {
//               combinesWith: { orderDiscounts: false, productDiscounts: false, shippingDiscounts: true }
//             })
//           }
//         };

//         try {
//           const findBxgyByTitleQuery = `
//             query FindBxgyByTitle($query: String!) {
//               automaticDiscountNodes(first: 50, query: $query) {
//                 nodes {
//                   id
//                   automaticDiscount {
//                     __typename
//                     ... on DiscountAutomaticBxgy { title }
//                   }
//                 }
//               }
//             }
//           `;
//           const bxgyUpdateGQL = `mutation UpdateBxgy($id: ID!, $automaticBxgyDiscount: DiscountAutomaticBxgyInput!) {
//             discountAutomaticBxgyUpdate(id: $id, automaticBxgyDiscount: $automaticBxgyDiscount) {
//               automaticDiscountNode { id }
//               userErrors { field message }
//             }
//           }`;

//           const bxgyTitle = bxgyVars.automaticBxgyDiscount.title;
//           const bxgyExactQ = `title:"${String(bxgyTitle).replace(/"/g, '\\"')}"`;
//           let existingBxgyId = null;
//           try {
//             const findResp = await admin.graphql(findBxgyByTitleQuery, { variables: { query: bxgyExactQ } });
//             const findData = await findResp.json();
//             const nodes = findData?.data?.automaticDiscountNodes?.nodes || [];
//             const exact = nodes.find((n) =>
//               n?.automaticDiscount?.__typename === 'DiscountAutomaticBxgy' &&
//               n?.automaticDiscount?.title === bxgyTitle
//             );
//             existingBxgyId = exact?.id || null;
//           } catch (e) {
//             existingBxgyId = null;
//           }

//           let usedUpdateBxgy = false;
//           let respGX = null;
//           if (existingBxgyId) {
//             respGX = await sendGQL(admin, bxgyUpdateGQL, { id: existingBxgyId, automaticBxgyDiscount: bxgyVars.automaticBxgyDiscount });
//             usedUpdateBxgy = true;
//           } else {
//             respGX = await sendGQL(admin, bxgyGQL, bxgyVars);
//           }

//           const parsedGX = typeof respGX?.json === 'function' ? await respGX.json() : respGX;
//           const dataGX = (parsedGX?.body?.data ?? parsedGX?.data ?? parsedGX) || {};
//           let payloadGX = usedUpdateBxgy ? dataGX.discountAutomaticBxgyUpdate : dataGX.discountAutomaticBxgyCreate;

//           if (payloadGX?.userErrors?.length) {
//             const gxErrs = payloadGX.userErrors || [];
//             const hasOverlap = gxErrs.some((e) => String(e?.message || '').toLowerCase().includes('overlaps with that of another price rule'));
//             if (hasOverlap) {
//               let overlapBxgyId = null;
//               try {
//                 const findResp2 = await admin.graphql(findBxgyByTitleQuery, { variables: { query: `title:"${String(bundleTitle).replace(/"/g, '\\"')}"` } });
//                 const findData2 = await findResp2.json();
//                 const nodes2 = findData2?.data?.automaticDiscountNodes?.nodes || [];
//                 const match2 = nodes2.find((n) =>
//                   n?.automaticDiscount?.__typename === 'DiscountAutomaticBxgy' &&
//                   String(n?.automaticDiscount?.title || '').toLowerCase().includes(String(bundleTitle || '').toLowerCase()) &&
//                   String(n?.automaticDiscount?.title || '').toLowerCase().includes('free gift')
//                 );
//                 overlapBxgyId = match2?.id || null;
//                 if (!overlapBxgyId) {
//                   const anyBxgy = nodes2.find((n) => n?.automaticDiscount?.__typename === 'DiscountAutomaticBxgy');
//                   overlapBxgyId = anyBxgy?.id || null;
//                 }
//               } catch (e) {
//                 overlapBxgyId = null;
//               }

//               if (overlapBxgyId) {
//                 const retryUpd = await sendGQL(admin, bxgyUpdateGQL, { id: overlapBxgyId, automaticBxgyDiscount: bxgyVars.automaticBxgyDiscount });
//                 const parsedRetry = typeof retryUpd?.json === 'function' ? await retryUpd.json() : retryUpd;
//                 const dataRetry = (parsedRetry?.body?.data ?? parsedRetry?.data ?? parsedRetry) || {};
//                 const payloadRetry = dataRetry.discountAutomaticBxgyUpdate;
//                 if (!payloadRetry?.userErrors?.length && payloadRetry?.automaticDiscountNode?.id) {
//                   results.freeGiftDiscountId = payloadRetry.automaticDiscountNode.id;
//                   console.log('✅ Free gift discount updated successfully (overlap fallback):', payloadRetry.automaticDiscountNode.id);
//                 } else {
//                   console.error('❌ Free gift (BXGY) discount creation errors:', gxErrs);
//                   results.errors.push({ freeGift: gxErrs });
//                 }
//               } else {
//                 console.error('❌ Free gift (BXGY) discount creation errors:', gxErrs);
//                 results.errors.push({ freeGift: gxErrs });
//               }
//             } else {
//               console.error('❌ Free gift (BXGY) discount creation errors:', gxErrs);
//               results.errors.push({ freeGift: gxErrs });
//             }
//           } else if (payloadGX?.automaticDiscountNode?.id) {
//             results.freeGiftDiscountId = payloadGX.automaticDiscountNode.id;
//             console.log(`✅ Free gift discount ${usedUpdateBxgy ? 'updated' : 'created'} successfully:`, payloadGX.automaticDiscountNode.id);
//           } else {
//             console.warn('⚠️ Free gift discount - unexpected response:', payloadGX, 'raw:', JSON.stringify(dataGX).slice(0, 300));
//           }
//         } catch (bxgyErr) {
//           console.error('❌ Free gift BXGY mutation failed:', bxgyErr);
//           results.errors.push({ freeGift: [{ message: bxgyErr?.message || 'BXGY creation failed' }] });
//         }
//       }
//     }

//     return results;
//   } catch (err) {
//     // bubble up useful debug info
//     return { error: true, message: err.message, stack: err.stack, partial: results };
//   }
// }

// /**
//  * Publish product to Online Store
//  */
// async function publishProduct(admin, productId) {
//   try {
//     const publicationsQuery = `
//       query { publications(first: 20) { nodes { id name } } }
//     `;

//     const pubsResp = await admin.graphql(publicationsQuery);
//     const pubsData = await pubsResp.json();
//     const onlineStorePub = (pubsData?.data?.publications?.nodes || [])
//       .find(p => p?.name === 'Online Store');

//     if (onlineStorePub?.id) {
//       const publishMutation = `
//         mutation PublishProduct($id: ID!, $pubId: ID!) {
//           publishablePublish(id: $id, input: { publicationId: $pubId }) {
//             userErrors { field message }
//           }
//         }
//       `;

//       const pubResp = await admin.graphql(publishMutation, {
//         variables: { id: productId, pubId: onlineStorePub.id }
//       });
//       const pubData = await pubResp.json();

//       if (pubData?.data?.publishablePublish?.userErrors?.length) {
//         console.error('Publish errors:', pubData.data.publishablePublish.userErrors);
//       }
//     }
//   } catch (pubErr) {
//     console.error('Failed to publish product', pubErr);
//   }
// }

// /**
//  * Schedule product publication to Online Store
//  * Sets the publishOn date in Shopify's Schedule publishing section
//  * 
//  * @param {Object} admin - Shopify admin client
//  * @param {String} productId - Shopify product ID (GID format)
//  * @param {Date|String} publishDate - Date when product should be published
//  */
// async function scheduleProductPublication(admin, productId, publishDate) {
//   try {
//     console.log(`\n📅 ===== SCHEDULING PRODUCT PUBLICATION =====`);
//     console.log(`🆔 Product ID: ${productId}`);
//     console.log(`📅 Publish Date: ${publishDate}`);

//     // Get Online Store publication
//     const publicationsQuery = `
//       query { publications(first: 20) { nodes { id name } } }
//     `;

//     const pubsResp = await admin.graphql(publicationsQuery);
//     const pubsData = await pubsResp.json();
//     const onlineStorePub = (pubsData?.data?.publications?.nodes || [])
//       .find(p => p?.name === 'Online Store');

//     if (!onlineStorePub?.id) {
//       console.warn('⚠️ Online Store publication not found');
//       return { success: false, message: 'Online Store publication not found' };
//     }

//     // Convert publishDate to ISO string format (DateTime format for Shopify)
//     const publishOnDate = new Date(publishDate);
//     const publishOnISO = publishOnDate.toISOString();

//     console.log(`📅 Formatted Publish Date (ISO): ${publishOnISO}`);
//     console.log(`📰 Publication ID: ${onlineStorePub.id}`);

//     // First, check if product is already published and unpublish it if needed
//     // This ensures the schedule date can be updated properly
//     // NOTE: In 2025-01 API, publishedOnPublication is Boolean and requires publicationId arg,
//     // so we only query publishedAt (DateTime) to decide unpublish.
//     const checkPublicationQuery = `
//       query CheckProductPublication($id: ID!) {
//         product(id: $id) {
//           id
//           publishedAt
//         }
//       }
//     `;

//     const checkResp = await admin.graphql(checkPublicationQuery, {
//       variables: { id: productId }
//     });
//     const checkData = await checkResp.json();

//     if (checkData?.data?.product?.publishedAt) {
//       // If publishedAt exists, unpublish first to allow schedule update
//       console.log(`📰 Product is currently published (publishedAt=${checkData.data.product.publishedAt})`);
//       console.log(`🔄 Unpublishing first to update schedule...`);

//       // Unpublish first to allow schedule update
//       // const unpublishMutation = `
//       //   mutation UnpublishProduct($id: ID!, $publicationId: ID!) {
//       //     publishableUnpublish(id: $id, input: { publicationId: $publicationId }) {
//       //       publishable {
//       //         id
//       //       }
//       //       userErrors {
//       //         field
//       //         message
//       //       }
//       //     }
//       //   }
//       // `;
//       const unpublishMutation = `
//       mutation UnpublishProduct($id: ID!, $publicationId: ID!) {
//         publishableUnpublish(id: $id, input: { publicationId: $publicationId }) {
//           publishable {
//             __typename
//             ... on Product {
//               id
//             }
//           }
//           userErrors {
//             field
//             message
//           }
//         }
//       }
//     `;

//       const unpublishResp = await admin.graphql(unpublishMutation, {
//         variables: {
//           id: productId,
//           publicationId: onlineStorePub.id
//         }
//       });

//       const unpublishData = await unpublishResp.json();

//       if (unpublishData?.data?.publishableUnpublish?.userErrors?.length > 0) {
//         console.warn('⚠️ Unpublish warnings:', JSON.stringify(unpublishData.data.publishableUnpublish.userErrors, null, 2));
//       } else {
//         console.log(`✅ Product unpublished successfully`);
//       }
//     }

//     // Schedule publication with publishOn date
//     // Using publishOn (DateTime) to set the scheduled publication date in Shopify's publishing calendar
//     // Note: Product must be ACTIVE status for scheduled publishing to work
//     const scheduleMutation = `
//       mutation ScheduleProductPublication($id: ID!, $publicationId: ID!, $publishDate: DateTime) {
//         publishablePublish(id: $id, input: { publicationId: $publicationId, publishDate: $publishDate }) {
//           publishable {
//             __typename
//             ... on Product {
//               id
//             }
//           }
//           userErrors {
//             field
//             message
//           }
//         }
//       }
//     `;

//     console.log(`🚀 Executing schedule mutation with publishDate (from Prisma startDate): ${publishOnISO}`);
//     console.log(`📝 Mutation variables:`, JSON.stringify({
//       id: productId,
//       publicationId: onlineStorePub.id,
//       publishDate: publishOnISO
//     }, null, 2));

//     // Call Shopify GraphQL – publishOn is exactly what we send from Prisma startDate
//     const scheduleResp = await admin.graphql(scheduleMutation, {
//       variables: {
//         id: productId,
//         publicationId: onlineStorePub.id,
//         publishDate: publishOnISO
//       }
//     });

//     const scheduleData = await scheduleResp.json();

//     // Check for GraphQL errors
//     if (scheduleData?.errors) {
//       console.error('❌ GraphQL Errors:', JSON.stringify(scheduleData.errors, null, 2));
//       throw new Error(`GraphQL errors: ${JSON.stringify(scheduleData.errors)}`);
//     }

//     if (scheduleData?.data?.publishablePublish?.userErrors?.length > 0) {
//       console.error('❌ Schedule publication errors:', JSON.stringify(scheduleData.data.publishablePublish.userErrors, null, 2));
//       throw new Error(`Failed to schedule publication: ${JSON.stringify(scheduleData.data.publishablePublish.userErrors)}`);
//     }

//     // Verify the scheduled publication was set
//     const scheduledPublishable = scheduleData?.data?.publishablePublish?.publishable;
//     if (scheduledPublishable) {
//       console.log(`✅ Successfully scheduled product publication!`);
//       console.log(`📅 Scheduled Date: ${publishOnISO}`);
//       console.log(`📰 Publication: Online Store`);
//       console.log(`🆔 Publishable ID: ${scheduledPublishable.id}`);
//       console.log(`📅 Date should now appear in Shopify admin's "Schedule publishing" calendar`);
//       console.log(`==========================================\n`);
//     } else {
//       console.warn('⚠️ No publishable returned from mutation, but no errors reported');
//     }

//     return {
//       success: true,
//       publishOn: publishOnISO,
//       publicationId: onlineStorePub.id,
//       publishable: scheduledPublishable
//     };

//   } catch (error) {
//     console.error('❌ Failed to schedule product publication:', error);
//     console.error('Error details:', {
//       message: error.message,
//       stack: error.stack,
//       productId: productId,
//       publishDate: publishDate
//     });
//     throw error;
//   }
// }

// /**
//  * Map Prisma bundle status to Shopify product status
//  * Rules:
//  * - Bundle = Active → product.status = ACTIVE
//  * - Bundle = Draft / Inactive → product.status = DRAFT
//  * - Bundle = Scheduled:
//  *   - start_date > today → DRAFT
//  *   - start_date <= today → ACTIVE
//  * 
//  * Prisma: Active, Draft, Inactive, Scheduled
//  * Shopify: ACTIVE, DRAFT, ARCHIVED
//  */
// function mapBundleStatusToShopify(bundleStatus, startDate, endDate) {
//   const status = (bundleStatus || '').toLowerCase();
//   const now = new Date();

//   // Handle scheduled bundles
//   // IMPORTANT: For scheduled publishing to work in Shopify, product status must be ACTIVE
//   // The publishOn date in publishablePublish mutation will handle the scheduling
//   if (status === 'scheduled') {
//     if (startDate) {
//       const start = new Date(startDate);
//       // For scheduled bundles, always set to ACTIVE so publishOn can work
//       // Shopify requires ACTIVE status for scheduled publishing to function
//       console.log(`📅 Scheduled bundle: start_date (${startDate}) → ACTIVE (publishOn will handle scheduling)`);
//       return 'ACTIVE';
//     }
//     // No start date, default to ACTIVE
//     return 'ACTIVE';
//   }

//   // Map other statuses
//   switch (status) {
//     case 'active':
//       // Bundle = Active → product.status = ACTIVE
//       console.log(`✅ Bundle = Active → product.status = ACTIVE`);
//       return 'ACTIVE';

//     case 'draft':
//       // Bundle = Draft → product.status = DRAFT
//       // Draft products are not published to Online Store
//       console.log(`📝 Bundle = Draft → product.status = DRAFT`);
//       return 'DRAFT';

//     case 'inactive':
//       // Bundle = Inactive → product.status = DRAFT
//       console.log(`🚫 Bundle = Inactive → product.status = ARCHIVED`);
//       return 'ARCHIVED';

//     default:
//       // Default to ACTIVE for unknown statuses
//       console.log(`⚠️ Unknown bundle status: ${status}, defaulting to ACTIVE`);
//       return 'ACTIVE';
//   }
// }

// /**
//  * Sync bundle status from Prisma to Shopify product
//  * This ensures Prisma is the single source of truth for bundle status
//  * 
//  * @param {Object} admin - Shopify admin client
//  * @param {Object} bundle - Bundle object from Prisma
//  * @param {String} [productId] - Optional Shopify product ID (if bundle doesn't have it yet)
//  */
// export async function syncBundleStatusToShopify(admin, bundle, productId = null) {
//   try {
//     // Use provided productId or get from bundle
//     const shopifyProductId = productId || bundle?.shopifyBundleProductId;

//     // Check if we have a Shopify product ID
//     if (!shopifyProductId) {
//       console.log('⚠️ Bundle has no Shopify product ID, skipping status sync');
//       return { success: false, message: 'No Shopify product ID available' };
//     }

//     // Get bundle status from Prisma (handle case variations)
//     const bundleStatusRaw = bundle.status || 'Active';
//     const bundleStatus = bundleStatusRaw.trim(); // Remove any whitespace

//     console.log(`\n🔄 ===== SYNCING BUNDLE STATUS TO SHOPIFY =====`);
//     console.log(`📦 Bundle ID: ${bundle.id || 'N/A'}`);
//     console.log(`📦 Bundle Title: ${bundle.title || 'N/A'}`);
//     console.log(`📊 Prisma Status: "${bundleStatus}"`);
//     console.log(`📅 Start Date: ${bundle.startDate || 'N/A'}`);
//     console.log(`📅 End Date: ${bundle.endDate || 'N/A'}`);
//     console.log(`🆔 Shopify Product ID: ${shopifyProductId}`);

//     // Map Prisma status to Shopify status
//     const shopifyStatus = mapBundleStatusToShopify(
//       bundleStatus,
//       bundle.startDate,
//       bundle.endDate
//     );

//     console.log(`✅ Mapped Status: "${bundleStatus}" → Shopify: "${shopifyStatus}"`);

//     // First, fetch current product status to verify
//     const getProductQuery = `
//       query GetProductStatus($id: ID!) {
//         product(id: $id) {
//           id
//           status
//           title
//           publishedAt
//         }
//       }
//     `;

//     console.log(`🔍 Fetching current product status from Shopify...`);
//     const currentStatusResponse = await admin.graphql(getProductQuery, {
//       variables: { id: shopifyProductId }
//     });
//     const currentStatusData = await currentStatusResponse.json();

//     let needsStatusUpdate = true;
//     let needsPublishedAtUpdate = false;

//     if (currentStatusData?.data?.product) {
//       console.log(`📊 Current Shopify Product Status: "${currentStatusData.data.product.status}"`);
//       console.log(`📦 Product Title: "${currentStatusData.data.product.title}"`);
//       console.log(`📅 Current PublishedAt: "${currentStatusData.data.product.publishedAt || 'not set'}"`);

//       // Check if status needs update
//       if (currentStatusData.data.product.status === shopifyStatus) {
//         console.log(`✅ Product status is already "${shopifyStatus}"`);
//         needsStatusUpdate = false;
//       }

//       // For bundles with a startDate, we always need to call scheduleProductPublication
//       // to set the publishOn date in Shopify's publishing calendar
//       // Note: publishedAt is read-only, so we can't update it directly
//       if (bundle.startDate) {
//         const scheduledDate = new Date(bundle.startDate);
//         const currentPublishedAt = currentStatusData.data.product.publishedAt
//           ? new Date(currentStatusData.data.product.publishedAt)
//           : null;

//         // Check if we need to update the scheduled date
//         if (!currentPublishedAt || Math.abs(currentPublishedAt.getTime() - scheduledDate.getTime()) > 60000) { // 1 minute tolerance
//           needsPublishedAtUpdate = true;
//           console.log(`📅 Scheduled date needs update: Current="${currentPublishedAt?.toISOString() || 'not set'}", Scheduled="${scheduledDate.toISOString()}"`);
//         } else {
//           console.log(`✅ Scheduled date is already set correctly: ${currentPublishedAt.toISOString()}`);
//         }
//       }

//       // If status is correct and scheduled date is also correct, still call scheduleProductPublication
//       // to ensure publishOn is properly set in the publishing calendar
//       // NOTE: publishOn is taken directly from Prisma's bundle.startDate
//       if (!needsStatusUpdate && !needsPublishedAtUpdate) {
//         console.log(`✅ Product status is already correct`);
//         // Still call scheduleProductPublication to ensure publishOn is set in publishing calendar
//         if (bundle.startDate) {
//           try {
//             console.log(`📅 Ensuring publishOn is set in Shopify's publishing calendar using Prisma startDate...`);
//             await scheduleProductPublication(admin, shopifyProductId, bundle.startDate);
//           } catch (scheduleError) {
//             console.error('⚠️ Failed to schedule product publication:', scheduleError);
//           }
//         }
//         return {
//           success: true,
//           shopifyStatus,
//           message: 'Status already correct, scheduled date will be set via publishablePublish',
//           updatedProduct: currentStatusData.data.product
//         };
//       }
//     } else {
//       console.warn(`⚠️ Could not fetch current product status`);
//       // If we can't check, assume we need to update if it's scheduled
//       if (bundleStatus.toLowerCase() === 'scheduled' && bundle.startDate) {
//         needsPublishedAtUpdate = true;
//       }
//     }

//     // Update Shopify product status
//     // Using productUpdate mutation with correct structure
//     // According to Shopify API: productUpdate(product: ProductUpdateInput!)
//     const updateProductMutation = `
//       mutation UpdateProductStatus($product: ProductUpdateInput!) {
//         productUpdate(product: $product) {
//           product {
//             id
//             status
//             title
//             publishedAt
//           }
//           userErrors {
//             field
//             message
//           }
//         }
//       }
//     `;

//     // ProductUpdateInput structure: { id: ID!, status: ProductStatus, publishedAt?: DateTime }
//     // For scheduled bundles, also set publishedAt to show in Shopify's publishing calendar
//     const productUpdateInput = {
//       id: shopifyProductId
//     };

//     // Only add status if it needs to be updated
//     if (needsStatusUpdate) {
//       productUpdateInput.status = shopifyStatus;
//     }

//     // Note: publishedAt is NOT supported in ProductUpdateInput (it's read-only)
//     // For scheduled publishing, we use publishablePublish with publishOn instead
//     // This will be called after the product status update

//     console.log(`🚀 Executing GraphQL mutation to update product status from "${currentStatusData?.data?.product?.status || 'unknown'}" to "${shopifyStatus}"...`);
//     console.log(`📝 Mutation input:`, JSON.stringify(productUpdateInput, null, 2));

//     const response = await admin.graphql(updateProductMutation, {
//       variables: {
//         product: productUpdateInput
//       }
//     });

//     const data = await response.json();

//     // Check for GraphQL errors
//     if (data?.errors) {
//       console.error('❌ GraphQL Errors:', JSON.stringify(data.errors, null, 2));
//       throw new Error(`GraphQL errors: ${JSON.stringify(data.errors)}`);
//     }

//     // Check for user errors
//     if (data?.data?.productUpdate?.userErrors?.length > 0) {
//       console.error('❌ User Errors:', JSON.stringify(data.data.productUpdate.userErrors, null, 2));
//       throw new Error(`Failed to sync status: ${JSON.stringify(data.data.productUpdate.userErrors)}`);
//     }

//     // Verify the update was successful
//     const updatedProduct = data?.data?.productUpdate?.product;
//     if (updatedProduct) {
//       console.log(`✅ Successfully synced bundle status to Shopify!`);
//       console.log(`📊 Updated Product Status: "${updatedProduct.status}"`);
//       console.log(`📅 Updated PublishedAt: "${updatedProduct.publishedAt || 'not set'}"`);
//       console.log(`🆔 Product ID: ${updatedProduct.id}`);

//       // If bundle has a startDate, set up scheduled publishing
//       // IMPORTANT: This must happen AFTER status is set to ACTIVE and publishedAt is set
//       // Shopify requires ACTIVE status for publishOn to work
//       // The publishablePublish mutation with publishOn will set the date in the publishing calendar
//       // NOTE: publishOn is taken directly from Prisma's bundle.startDate
//       if (bundle.startDate) {
//         try {
//           console.log(`📅 Scheduling publication for bundle with startDate (Prisma): ${bundle.startDate}`);
//           console.log(`📅 This will set the date in Shopify's "Schedule publishing" calendar`);
//           const scheduleResult = await scheduleProductPublication(admin, shopifyProductId, bundle.startDate);
//           if (scheduleResult.success) {
//             console.log(`✅ Publication scheduled successfully for ${scheduleResult.publishOn}`);
//             console.log(`📅 Date should now appear in Shopify admin's publishing calendar`);
//           }
//         } catch (scheduleError) {
//           console.error('⚠️ Failed to schedule product publication:', scheduleError);
//           console.error('Schedule error details:', {
//             message: scheduleError.message,
//             stack: scheduleError.stack,
//             productId: shopifyProductId,
//             startDate: bundle.startDate
//           });
//           // Don't fail the entire operation if scheduling fails, but log it
//         }
//       }

//       console.log(`==========================================\n`);
//       return { success: true, shopifyStatus, updatedProduct };
//     } else {
//       console.error('❌ No product returned from mutation');
//       throw new Error('No product returned from mutation');
//     }

//   } catch (error) {
//     console.error('❌ Failed to sync bundle status to Shopify:', error);
//     console.error('Error details:', {
//       message: error.message,
//       stack: error.stack,
//       bundleId: bundle?.id,
//       bundleStatus: bundle?.status,
//       shopifyProductId: productId || bundle?.shopifyBundleProductId
//     });
//     throw error;
//   }
// }

// /**
//  * Sync product images: replace existing media with given URLs.
//  */
// async function syncProductImages(admin, productId, imageUrls = []) {
//   if (!productId) return;
//   const urls = Array.isArray(imageUrls) ? imageUrls.filter((u) => u && typeof u === "string" && u.trim()) : [];

//   try {
//     const mediaQuery = `
//       query GetProductMedia($id: ID!) {
//         product(id: $id) {
//           media(first: 100) {
//             nodes { id }
//           }
//         }
//       }
//     `;
//     const mediaResp = await admin.graphql(mediaQuery, { variables: { id: productId } });
//     const mediaData = await mediaResp.json();
//     const existingIds = (mediaData?.data?.product?.media?.nodes || []).map((m) => m?.id).filter(Boolean);

//     if (existingIds.length > 0) {
//       const deleteMutation = `
//         mutation ProductDeleteMedia($productId: ID!, $mediaIds: [ID!]!) {
//           productDeleteMedia(productId: $productId, mediaIds: $mediaIds) {
//             deletedMediaIds
//             mediaUserErrors { field message }
//           }
//         }
//       `;
//       await admin.graphql(deleteMutation, {
//         variables: { productId, mediaIds: existingIds },
//       });
//     }

//     if (urls.length > 0) {
//       const mediaInput = urls.map((url) => ({
//         mediaContentType: "IMAGE",
//         originalSource: url.trim(),
//         alt: "Bundle image",
//       }));
//       const createMutation = `
//         mutation ProductCreateMedia($productId: ID!, $media: [CreateMediaInput!]!) {
//           productCreateMedia(productId: $productId, media: $media) {
//             media { id status }
//             mediaUserErrors { field message }
//           }
//         }
//       `;
//       const createResp = await admin.graphql(createMutation, {
//         variables: { productId, media: mediaInput },
//       });
//       const createData = await createResp.json();
//       const errs = createData?.data?.productCreateMedia?.mediaUserErrors || [];
//       if (errs.length > 0) {
//         console.warn("⚠️ Some bundle images failed to add:", errs);
//       }
//     }
//   } catch (err) {
//     console.warn("⚠️ Failed to sync bundle product images:", err?.message);
//   }
// }

// /**
//  * Main function to create bundle static with variants
//  */
// async function createBundleWithVariants(admin, products, bundleTitle, bundleFlags = {}, existingProductId = null, selectedBundleOptionKeys = null, bundleImageUrls = []) {
//   try {
//     // 1. Fetch all products
//     const fetchedProducts = await fetchAllProducts(admin, products);

//     // 2. Enable inventory tracking for source products
//     const allSourceVariants = fetchedProducts.flatMap(fp => fp?.shopify?.variants?.nodes || []);
//     await enableInventoryTracking(admin, allSourceVariants);

//     // 3. Generate product options (bundle-level selectedBundleOptionKeys when set; else per-product selectedOptionNames; no merge when user chose 3)
//     const productOptions = generateProductOptions(fetchedProducts, products, selectedBundleOptionKeys);
//     const productInput = createProductInput(bundleTitle, products, productOptions);


//     // 4. Handle product creation/update
//     let createdProduct = null;
//     let createdProductId = existingProductId || null;

//     if (!existingProductId) {
//       // Create new product
//       console.log('🆕 Creating new Shopify product');
//       createdProduct = await createNewProduct(admin, productInput);
//       createdProductId = createdProduct.id;
//     } else {
//       // Update existing product
//       console.log(`🔄 Updating existing Shopify product: ${existingProductId}`);
//       createdProduct = await fetchExistingProduct(admin, existingProductId);

//       if (!createdProduct) {
//         // Product not found, create new one
//         console.warn(`⚠️ Product ${existingProductId} not found, creating new product`);
//         createdProduct = await createNewProduct(admin, productInput);
//         createdProductId = createdProduct.id;
//       } else {
//         // Update product title, description, and productType
//         console.log(`📝 Updating product ${existingProductId} with new title: ${productInput.title}`);
//         try {
//           await updateProduct(admin, existingProductId, productInput);
//           // Fetch updated product to get latest data
//           createdProduct = await fetchExistingProduct(admin, existingProductId);
//           console.log('✅ Product updated successfully in Shopify');
//         } catch (updateError) {
//           console.error("❌ Error updating product:", updateError);
//           // Continue with existing product data if update fails
//           console.warn('⚠️ Continuing with existing product data despite update error');
//         }
//       }
//     }

//     // 5. Calculate pricing
//     const totals = calculatePricingTotals(fetchedProducts);

//     // 6. Full configuration sync: options and variants (create and update)
//     const desiredOptions = (productInput.productOptions || []).map((o) => ({
//       name: o.name,
//       values: (o.values || []).map((v) => (v && v.name) || v),
//     }));
//     const existingOptions = (createdProduct?.options || []).map((o) => ({
//       name: o?.name,
//       values: o?.values || [],
//     }));
//     const { valuesMatch } = checkOptionsMatch(desiredOptions, existingOptions);

//     if (existingProductId && !valuesMatch) {
//       createdProduct = await replaceProductOptions(admin, existingProductId, productInput.productOptions);
//     }

//     const createdOptionNames = (createdProduct?.options || []).map((o) => o?.name).filter(Boolean);
//     const desiredVariants = generateDesiredVariants(productInput, createdProduct, totals);
//     const existingVariants = createdProduct?.variants?.nodes || [];
//     const { toCreate, toUpdate, toDeleteIds } = calculateVariantChanges(
//       desiredVariants,
//       existingVariants,
//       createdOptionNames
//     );

//     if (toCreate.length > 0) await createVariants(admin, createdProductId, toCreate);
//     if (toUpdate.length > 0) await updateVariants(admin, createdProductId, toUpdate);
//     if (toDeleteIds.length > 0) await deleteVariants(admin, createdProductId, toDeleteIds);

//     // 8. Sync bundle product images (from media picker)
//     await syncProductImages(admin, createdProductId, bundleImageUrls);

//     // 9. Create subscription plan if enabled
//     await createSubscriptionPlan(admin, bundleTitle, createdProductId, bundleFlags);

//     // 10. Create freeShippingGift plan if enabled
//     await freeShippingGift(admin, bundleTitle, createdProductId, bundleFlags);

//     // 11. Publish product
//     await publishProduct(admin, createdProductId);

//     return { id: createdProductId };

//   } catch (error) {
//     console.error("Bundle creation failed:", error);
//     throw error;
//   }
// }


// /**
//  * Set discount metafields on AI bundle source products so discount values appear in Shopify Admin
//  * Only used for bundle type AI - does not affect static or break bundles
//  */
// async function setAIBundleDiscountMetafieldsOnProducts(admin, fetchedProducts, quantityDiscounts) {
//   try {
//     const d2 = quantityDiscounts.discount2 ?? 0;
//     const d3 = quantityDiscounts.discount3 ?? 0;
//     const d4 = quantityDiscounts.discount4 ?? 0;
//     if (d2 === 0 && d3 === 0 && d4 === 0) return;

//     const metafields = [];
//     for (const fp of fetchedProducts || []) {
//       const productId = fp?.shopify?.id;
//       if (!productId) continue;
//       if (d2 > 0) metafields.push({ ownerId: productId, namespace: 'bundle_ai', key: 'discount_2_items', value: String(d2), type: 'single_line_text_field' });
//       if (d3 > 0) metafields.push({ ownerId: productId, namespace: 'bundle_ai', key: 'discount_3_items', value: String(d3), type: 'single_line_text_field' });
//       if (d4 > 0) metafields.push({ ownerId: productId, namespace: 'bundle_ai', key: 'discount_4_items', value: String(d4), type: 'single_line_text_field' });
//     }
//     if (metafields.length === 0) return;

//     const mutation = `
//       mutation MetafieldsSet($metafields: [MetafieldsSetInput!]!) {
//         metafieldsSet(metafields: $metafields) {
//           metafields { id key namespace value }
//           userErrors { field message }
//         }
//       }
//     `;
//     const response = await admin.graphql(mutation, { variables: { metafields } });
//     const data = await response.json();
//     const errors = data?.data?.metafieldsSet?.userErrors || [];
//     if (errors.length > 0) {
//       console.warn('⚠️ AI bundle discount metafields (partial) error:', errors);
//     } else {
//       console.log('✅ AI bundle discount metafields set on', fetchedProducts.length, 'products');
//     }
//   } catch (err) {
//     console.warn('⚠️ Failed to set AI bundle discount metafields on products:', err.message);
//   }
// }

// /**
//  * Create AI-powered bundle with variants based on different strategies
//  */
// async function createBundleAIWithVariants(
//   admin,
//   bundle,
//   aiStrategies,
//   placement,
//   selectedItems,
//   bundleTitle,
//   bundleFlags = {},
//   existingProductId = null,
//   quantityDiscounts = {}
// ) {
//   try {
//     // Parse AI strategies if it's a string
//     const strategies = typeof aiStrategies === 'string'
//       ? JSON.parse(aiStrategies)
//       : aiStrategies;

//     const isBreak = Array.isArray(aiStrategies) && aiStrategies[0] === 'break';

//     // IMPORTANT: Do NOT auto-change AI bundle composition "by itself".
//     // If a Bundle AI already has `bundleAiProduct` saved and we're updating an existing Shopify product,
//     // reuse the saved list to keep the created product stable.
//     const tryParseSavedAiProducts = () => {
//       const raw = bundle?.bundleAiProduct;
//       if (!raw) return [];
//       if (Array.isArray(raw)) return raw;
//       if (typeof raw === 'string') {
//         try { return JSON.parse(raw || '[]'); } catch (_) { return []; }
//       }
//       if (typeof raw === 'object') return [raw];
//       return [];
//     };

//     let aiProducts = null;

//     if (!isBreak && bundle?.bundleType === 'ai' && existingProductId) {
//       const saved = tryParseSavedAiProducts();
//       if (Array.isArray(saved) && saved.length > 0) {
//         aiProducts = saved;
//       }
//     }

//     if (!aiProducts) {
//       // Use configured maxBundles (no randomness).
//       // NOTE:
//       // `bundle.maxBundles` is used in the UI as "Maximum Bundles to Generate",
//       // but in practice this field is also being forced to `1` for each AI bundle row.
//       // That unintentionally capped AI recommendations to a single product inside `bundleAiProduct`.
//       // For `bundleAiProduct`, we want multiple products based on the provided seed selection size.
//       const MAX_AI_PRODUCTS_PER_BUNDLE = 4;

//       // Get products based on AI strategy.
//       // For AI bundles (non-break), fetch up to MAX (5) and then pick a random count <= 5
//       // so different bundles get different sizes (e.g. 5, 3, 2).
//       const fetchedProducts = await getAIRecommendedProducts(
//         admin,
//         strategies,
//         placement,
//         selectedItems,
//         bundle?.bundleType === 'ai' && !isBreak ? MAX_AI_PRODUCTS_PER_BUNDLE : 10
//       );

//       if (bundle?.bundleType === 'ai' && !isBreak) {
//         const available = Array.isArray(fetchedProducts) ? fetchedProducts.length : 0;
//         const minCount = Math.min(2, available); // keep at least 2 when possible
//         const randomCount =
//           available <= minCount
//             ? available
//             : Math.floor(Math.random() * (available - minCount + 1)) + minCount;

//         aiProducts = fetchedProducts.slice(0, randomCount);
//       } else {
//         // Break or other types: keep as-is to avoid changing bundle composition unexpectedly
//         aiProducts = fetchedProducts;
//       }

//       // Save AI-selected products for preview/rendering (first-time generation)
//       await updateBundleRecordAI(bundle, aiProducts);
//     }

//     if (!aiProducts || aiProducts.length === 0) {
//       throw new Error('No products found for AI bundle generation');
//     }
//     // Convert AI products to bundle format
//     const bundleProducts = aiProducts.map((product, index) => ({
//       id: index + 1,
//       shopifyId: product.id,
//       name: product.title
//     }));

//     // 1. Fetch all products
//     const fetchedProducts = await fetchAllProducts(admin, bundleProducts);

//     // 2 & 2b. Run in parallel: inventory tracking + AI discount metafields (Bundle AI only)
//     const allSourceVariants = fetchedProducts.flatMap(fp => fp?.shopify?.variants?.nodes || []);
//     const inventoryPromise = enableInventoryTracking(admin, allSourceVariants);
//     const metafieldsPromise = (bundle.bundleType === 'ai' && quantityDiscounts && Object.keys(quantityDiscounts).length > 0)
//       ? setAIBundleDiscountMetafieldsOnProducts(admin, fetchedProducts, quantityDiscounts)
//       : Promise.resolve();
//     await Promise.all([inventoryPromise, metafieldsPromise]);

//     // 3. Generate product options and input
//     let productOptions = generateProductOptions(fetchedProducts);

//     // Break bundles: ALWAYS include all option values so the created Break product contains all variants.
//     // (Previously we filtered using `selectedVariantOptions`, which caused only 1 variant to remain and
//     // the sync step deleted the rest.)
//     if (!isBreak) {
//       const selectedBreakOptions = bundleFlags.selectedVariantOptions;
//       if (selectedBreakOptions && typeof selectedBreakOptions === "object" && Object.keys(selectedBreakOptions).length > 0) {
//         productOptions = productOptions.map((opt) => {
//           const allowed = selectedBreakOptions[opt.name];
//           if (Array.isArray(allowed) && allowed.length > 0) {
//             const values = (opt.values || []).filter((v) => allowed.includes(v.name));
//             return values.length ? { ...opt, values } : opt;
//           }
//           return opt;
//         }).filter((opt) => !opt.values || opt.values.length > 0);
//       }
//     }
//     const productInput = createProductInput(bundleTitle, bundleProducts, productOptions);

//     // 4. Handle product creation/update
//     let createdProduct = null;
//     let createdProductId = existingProductId || null;
//     const isNewProduct = !existingProductId;

//     if (!existingProductId) {
//       createdProduct = await createNewProduct(admin, productInput);
//       createdProductId = createdProduct.id;
//     } else {
//       createdProduct = await fetchExistingProduct(admin, existingProductId);

//       if (!createdProduct) {
//         createdProduct = await createNewProduct(admin, productInput);
//         createdProductId = createdProduct.id;
//       } else if (bundle.bundleType === 'ai') {
//         try {
//           await updateProduct(admin, existingProductId, productInput);
//           createdProduct = await fetchExistingProduct(admin, existingProductId);
//         } catch (updateErr) {
//           console.warn('Bundle AI product update (title/description):', updateErr?.message);
//         }
//       }
//     }

//     // Important: after create/update, refetch to ensure options/variants are fully populated.
//     // Otherwise `valuesMatch` can be false on newly created products and variant sync is skipped,
//     // leaving only the default standalone variant.
//     createdProduct = await fetchExistingProduct(admin, createdProductId);

//     // 5. Calculate pricing
//     const totals = calculatePricingTotals(fetchedProducts);
//     // 6. Handle option compatibility
//     const desiredOptions = (productInput.productOptions || []).map(o => ({
//       name: o.name,
//       values: (o.values || []).map(v => v.name)
//     }));

//     const existingOptions = (createdProduct?.options || []).map(o => ({
//       name: o?.name,
//       values: o?.values || []
//     }));

//     const { valuesMatch } = checkOptionsMatch(desiredOptions, existingOptions);
//     // isBreak already computed above

//     if (!valuesMatch && existingProductId) {
//       if (isBreak) {
//         createdProduct = await replaceProductOptions(admin, existingProductId, productInput.productOptions);
//         createdProduct = await fetchExistingProduct(admin, existingProductId);
//       } else {
//         const optionValuesArraysForSet = desiredOptions.map(opt => opt.values);
//         const variantCombinationsForSet = cartesian(optionValuesArraysForSet);
//         const desiredVariantsForCreate = variantCombinationsForSet.map(values => ({
//           price: totals.price.toFixed(2),
//           compareAtPrice: totals.compareAt.toFixed(2),
//           optionValues: values.map((value, idx) => ({
//             optionName: desiredOptions[idx].name,
//             name: value
//           }))
//         }));
//         if (desiredVariantsForCreate.length) {
//           await createVariants(admin, createdProductId, desiredVariantsForCreate);
//         }
//       }
//     }

//     // For new products we always need to create variants from desired option values.
//     if (isNewProduct || valuesMatch || (isBreak && existingProductId && !valuesMatch)) {
//       const createdOptionNames = (createdProduct?.options || []).map(o => o?.name).filter(Boolean);
//       const desiredVariants = generateDesiredVariants(productInput, createdProduct, totals);
//       const existingVariants = createdProduct?.variants?.nodes || [];

//       const { toCreate, toUpdate, toDeleteIds } = calculateVariantChanges(
//         desiredVariants,
//         existingVariants,
//         createdOptionNames
//       );

//       // New products can have a transient "standalone" variant which is removed by our bulk-create strategy.
//       // Updating/deleting based on pre-create IDs can cause noisy "variant does not exist" errors.
//       // For new products: create first, then refetch and reconcile once.
//       if (toCreate.length > 0) {
//         await createVariants(admin, createdProductId, toCreate);
//       }

//       if (!isNewProduct) {
//         if (toUpdate.length > 0) {
//           await updateVariants(admin, createdProductId, toUpdate);
//         }

//         if (toDeleteIds.length > 0) {
//           await deleteVariants(admin, createdProductId, toDeleteIds);
//         }
//       }

//       // Break: retry once if any variants are still missing after creation.
//       if (isBreak) {
//         const refreshed = await fetchExistingProduct(admin, createdProductId);
//         const refreshedVariants = refreshed?.variants?.nodes || [];
//         const { toCreate: retryCreate, toUpdate: retryUpdate, toDeleteIds: retryDelete } = calculateVariantChanges(
//           desiredVariants,
//           refreshedVariants,
//           (refreshed?.options || []).map(o => o?.name).filter(Boolean)
//         );

//         if (retryCreate.length > 0) {
//           await createVariants(admin, createdProductId, retryCreate);
//         }
//         // Only attempt updates/deletes on existing products (avoid noise on new creates)
//         if (!isNewProduct) {
//           if (retryUpdate.length > 0) await updateVariants(admin, createdProductId, retryUpdate);
//           if (retryDelete.length > 0) await deleteVariants(admin, createdProductId, retryDelete);
//         }
//       }
//     }

//     // 7. Sync product images (from media picker)
//     const imageUrls = bundleFlags.bundleImageUrls || [];
//     await syncProductImages(admin, createdProductId, imageUrls);

//     // AI bundle: target the actual AI source products (so Shopify Admin shows products
//     // inside the discount entitled items).
//     const sourceProductIds = bundle?.bundleType === 'ai'
//       ? (fetchedProducts || [])
//           .map((fp) => fp?.shopify?.id || fp?.shopifyId || fp?.id || null)
//           .filter(Boolean)
//       : null;
//     const aiBundleFlags = bundle.bundleType === 'ai'
//       ? { ...bundleFlags, isAi: true }
//       : bundleFlags;

//     await createQuantityDiscounts(
//       admin,
//       createdProductId,
//       bundleTitle,
//       quantityDiscounts,
//       sourceProductIds,
//       bundle.id,
//       aiBundleFlags
//     );

// //     // Replace with:
// // if (bundle.bundleType === 'ai' && Array.isArray(sourceProductIds) && sourceProductIds.length > 0) {
// //   // Har source product ke liye alag discount set
// //   await Promise.all(
// //     sourceProductIds.map((productId, index) =>
// //       createQuantityDiscounts(
// //         admin,
// //         createdProductId,
// //         `${bundleTitle} P${index + 1}`,  // unique title per product
// //         quantityDiscounts,
// //         [productId],  // ek product at a time
// //         bundle.id,
// //         aiBundleFlags
// //       )
// //     )
// //   );
// // } else {
// //   await createQuantityDiscounts(
// //     admin,
// //     createdProductId,
// //     bundleTitle,
// //     quantityDiscounts,
// //     sourceProductIds,
// //     bundle.id,
// //     aiBundleFlags
// //   );
// // }
//     // 8 & 9. Run in parallel: subscription plan + freeShippingGift (if enabled)
//     const subPromise = createSubscriptionPlan(admin, bundleTitle, createdProductId, bundleFlags);
//     const tag = isBreak ? 'Break' : (bundle.bundleType === 'ai' ? 'BundleAI' : 'Bundle');
//     const freeShipPromise = freeShippingGift(admin, bundleTitle, createdProductId, bundleFlags, bundle.id, tag);
//     await Promise.all([subPromise, freeShipPromise]);

//     // 10. Publish product
//     await publishProduct(admin, createdProductId);
//     return { id: createdProductId };

//   } catch (error) {
//     console.error("AI Bundle creation failed:", error);
//     throw error;
//   }
// }

// /**
//  * Get AI-recommended products based on strategy (exported for preview API)
//  */
// export async function getAIRecommendedProducts(admin, strategies, placement, selectedItems, maxBundles = null) {
//   const allRecommendations = [];

//   for (const strategy of strategies) {
//     let products = [];

//     switch (strategy) {
//       case 'trending':
//         products = await getTrendingProducts(admin, selectedItems);
//         break;

//       case 'related':
//         products = await getRelatedProducts(admin, placement, selectedItems);
//         break;

//       case 'recentlyViewed':
//       case 'recently_viewed':
//         products = await getRecentlyViewedProducts(admin, selectedItems);
//         break;

//       case 'frequentlyBought':
//       case 'fbt':
//         products = await getFrequentlyBoughtTogether(admin, selectedItems);
//         break;

//       case 'break':
//         products = await getBreakProduct(admin, selectedItems);
//         break;

//       default:
//         console.warn(`Unknown AI strategy: ${strategy}`);
//     }

//     allRecommendations.push(...products);
//   }
//   // Remove duplicates
//   const uniqueProducts = removeDuplicateProducts(allRecommendations);

//   // ✅ Apply maxBundles limit
//   const productLimit = maxBundles && maxBundles > 0 ? maxBundles : 10;

//   // For Bundle AI (non-break), we want variety between generated bundles.
//   // Shuffle recommendations so repeated calls don't always pick the same top product.
//   // IMPORTANT: do NOT shuffle for "break" strategy to avoid unexpected changes there.
//   const isBreakStrategy = Array.isArray(strategies) && strategies.includes('break');
//   const list = isBreakStrategy ? uniqueProducts : (() => {
//     const copy = [...uniqueProducts];
//     for (let i = copy.length - 1; i > 0; i--) {
//       const j = Math.floor(Math.random() * (i + 1));
//       [copy[i], copy[j]] = [copy[j], copy[i]];
//     }
//     return copy;
//   })();

//   return list.slice(0, productLimit);
// }

// /**
//  * DYNAMIC HELPER: Check if product has valid option count (3 or fewer)
//  * Returns true if product is safe to include in bundle
//  */
// function hasValidOptionCount(product) {
//   if (!product?.variants?.nodes || product.variants.nodes.length === 0) {
//     return true; // No variants = default product = safe
//   }

//   // Collect unique option names from all variants
//   const optionNames = new Set();

//   product.variants.nodes.forEach(variant => {
//     if (variant.selectedOptions) {
//       variant.selectedOptions.forEach(opt => {
//         // Skip default titles
//         if (opt.name === 'Title' && opt.value === 'Default Title') {
//           return;
//         }
//         optionNames.add(opt.name);
//       });
//     }
//   });

//   const optionCount = optionNames.size;

//   if (optionCount > 3) {
//     console.log(`⚠️ Filtering out "${product.title}" - has ${optionCount} options (max 3 allowed)`);
//     return false;
//   }

//   return true;
// }

// /**
//  * DYNAMIC HELPER: Filter products array to only include valid products
//  */
// function filterProductsByOptionCount(products) {
//   const validProducts = products.filter(hasValidOptionCount);

//   const filtered = products.length - validProducts.length;
//   if (filtered > 0) {
//     console.log(`✓ Filtered ${filtered} products with too many options. ${validProducts.length} valid products remaining.`);
//   }

//   return validProducts;
// }
// /**
//  * Strategy 1: Get trending products
//  * Based on recent sales velocity and popularity
//  */
// async function getTrendingProducts(admin, selectedItems = []) {
//   try {
//     const ordersQuery = `
//       query GetRecentOrders($first: Int!) {
//         orders(first: $first, reverse: true, sortKey: CREATED_AT) {
//           edges {
//             node {
//               id
//               createdAt
//               lineItems(first: 50) {
//                 edges {
//                   node {
//                     product {
//                       id
//                       title
//                       vendor
//                       productType
//                       tags
//                       totalInventory
//                       variants(first: 10) {
//                         nodes {
//                           id
//                           price
//                           compareAtPrice
//                           selectedOptions {
//                             name
//                             value
//                           }
//                         }
//                       }
//                       metafield(namespace: "analytics", key: "sales_count") {
//                         value
//                       }
//                     }
//                     quantity
//                   }
//                 }
//               }
//             }
//           }
//         }
//       }
//     `;

//     const response = await admin.graphql(ordersQuery, {
//       variables: { first: 100 }
//     });
//     const data = await response.json();

//     if (!data?.data?.orders?.edges) {
//       console.warn('No orders data returned');
//       return [];
//     }

//     const productSales = new Map();
//     const productDetails = new Map();

//     for (const orderEdge of data.data.orders.edges) {
//       for (const lineItemEdge of orderEdge.node.lineItems.edges) {
//         const { product, quantity } = lineItemEdge.node;
//         if (!product?.id) continue;

//         const currentSales = productSales.get(product.id) || 0;
//         productSales.set(product.id, currentSales + quantity);

//         if (!productDetails.has(product.id)) {
//           productDetails.set(product.id, product);
//         }
//       }
//     }


//     let productsArray = Array.from(productSales.entries()).map(([id, sales]) => {
//       const product = productDetails.get(id);
//       return {
//         id,
//         title: product.title,
//         vendor: product.vendor,
//         productType: product.productType,
//         tags: product.tags || [],
//         totalInventory: product.totalInventory || 0,
//         variants: product.variants,
//         metafield: product.metafield,
//         sales,
//       };
//     });
//     const BundleProduct = await getBundlesWithShopifyProductId(admin);

//     productsArray = productsArray.filter(p => !BundleProduct.includes(p.id));
//     // ✅ FILTER: Remove products with more than 3 options
//     productsArray = filterProductsByOptionCount(productsArray);
//     // Filter out already selected products
//     if (selectedItems && selectedItems.length > 0) {
//       productsArray = productsArray.filter(p => !selectedItems.includes(p.id));
//     }

//     const scoredProducts = productsArray.map(product => ({
//       ...product,
//       score: calculateTrendingScore(product)
//     }));

//     return scoredProducts
//       .sort((a, b) => b.score - a.score)
//       .slice(0, 20); // Increased for rotation

//   } catch (error) {
//     console.error('Error fetching trending products:', error);
//     return [];
//   }
// }

// /**
//  * Strategy 2: Get related products (Cross-sell within collection)
//  * Products from the same collections as selected items
//  */
// async function getRelatedProducts(admin, placement, selectedItems = []) {
//   try {
//     if (!selectedItems || selectedItems.length === 0) {
//       console.warn('No selected items provided for related products');
//       return [];
//     }

//     const collections = await getProductCollections(admin, selectedItems[0]);

//     if (!collections || collections.length === 0) {
//       console.warn('No collections found for selected product');
//       return await getProductsByVendor(admin, selectedItems);
//     }

//     const query = `
//       query GetRelatedProducts($collectionId: ID!, $first: Int!) {
//         collection(id: $collectionId) {
//           products(first: $first) {
//             nodes {
//               id
//               title
//               vendor
//               productType
//               tags
//               totalInventory
//               variants(first: 50) {
//                 nodes {
//                   id
//                   price
//                   compareAtPrice
//                   selectedOptions {
//                     name
//                     value
//                   }
//                 }
//               }
//               metafield(namespace: "analytics", key: "view_count") {
//                 value
//               }
//             }
//           }
//         }
//       }
//     `;

//     const response = await admin.graphql(query, {
//       variables: {
//         collectionId: collections[0].id,
//         first: 25
//       }
//     });
//     const data = await response.json();

//     let products = data?.data?.collection?.products?.nodes || [];
//     const BundleProduct = await getBundlesWithShopifyProductId(admin);

//     products = products.filter(p => !BundleProduct.includes(p.id));
//     // Filter out selected items
//     products = products.filter(p => !selectedItems.includes(p.id));

//     // ✅ FILTER: Remove products with more than 3 options
//     products = filterProductsByOptionCount(products);

//     if (products.length === 0) {
//       return [];
//     }

//     return products
//       .map(product => ({
//         ...product,
//         score: calculateRelatedScore(product, selectedItems)
//       }))
//       .sort((a, b) => b.score - a.score)
//       .slice(0, 20); // Increased for rotation

//   } catch (error) {
//     console.error('Error fetching related products:', error);
//     return [];
//   }
// }


// /**
//  * Strategy 3: Get recently viewed products (Personalized bundles)
//  * Based on customer behavior and analytics
//  */
// async function getRecentlyViewedProducts(admin, selectedItems = []) {
//   try {
//     const query = `
//       query GetRecentlyViewedProducts($first: Int!) {
//         products(first: $first, sortKey: UPDATED_AT, reverse: true) {
//           nodes {
//             id
//             title
//             vendor
//             productType
//             updatedAt
//             totalInventory
//             variants(first: 50) {
//               nodes {
//                 id
//                 price
//                 compareAtPrice
//                 selectedOptions {
//                   name
//                   value
//                 }
//               }
//             }
//             viewCountMetafield: metafield(namespace: "analytics", key: "view_count") {
//               value
//             }
//             lastViewedMetafield: metafield(namespace: "analytics", key: "last_viewed") {
//               value
//             }
//           }
//         }
//       }
//     `;

//     const response = await admin.graphql(query, {
//       variables: { first: 30 }
//     });
//     const data = await response.json();

//     let products = data?.data?.products?.nodes || [];

//     const BundleProduct = await getBundlesWithShopifyProductId(admin);

//     products = products.filter(p => !BundleProduct.includes(p.id));
//     // Filter out selected items
//     if (selectedItems && selectedItems.length > 0) {
//       products = products.filter(p => !selectedItems.includes(p.id));
//     }

//     // ✅ FILTER: Remove products with more than 3 options
//     products = filterProductsByOptionCount(products);

//     return products
//       .map(product => ({
//         ...product,
//         score: calculateViewScore(product)
//       }))
//       .sort((a, b) => b.score - a.score)
//       .slice(0, 20); // Increased for rotation

//   } catch (error) {
//     console.error('Error fetching recently viewed products:', error);
//     return [];
//   }
// }

// /**
//  * Strategy 4: Get frequently bought together products
//  * Based on order history and co-purchase patterns
//  */
// async function getFrequentlyBoughtTogether(admin, selectedItems = []) {
//   try {
//     if (!selectedItems || selectedItems.length === 0) {
//       console.warn('No selected items for frequently bought together');
//       return [];
//     }

//     const orders = await getOrdersWithProducts(admin, selectedItems);

//     if (!orders || orders.length === 0) {
//       const complementary = await getComplementaryProducts(admin, selectedItems);
//       if (Array.isArray(complementary) && complementary.length > 0) return complementary;

//       // Last-resort fallback: recently viewed (more likely to yield results)
//       const fallback = await getRecentlyViewedProducts(admin, selectedItems);
//       return Array.isArray(fallback) ? fallback : [];
//     }

//     const coPurchaseMap = analyzeCoPurchasePatterns(orders, selectedItems);

//     const topProductIds = Array.from(coPurchaseMap.entries())
//       .sort((a, b) => b[1] - a[1])
//       .slice(0, 15)
//       .map(entry => entry[0]);

//     if (topProductIds.length === 0) {
//       const complementary = await getComplementaryProducts(admin, selectedItems);
//       if (Array.isArray(complementary) && complementary.length > 0) return complementary;

//       const fallback = await getRecentlyViewedProducts(admin, selectedItems);
//       return Array.isArray(fallback) ? fallback : [];
//     }

//     let products = await getProductsByIds(admin, topProductIds);
//     const BundleProduct = await getBundlesWithShopifyProductId(admin);

//     products = products.filter(p => !BundleProduct.includes(p.id));
//     // ✅ FILTER: Remove products with more than 3 options
//     products = filterProductsByOptionCount(products);

//     if (Array.isArray(products) && products.length > 0) {
//       return products
//       .map(product => ({
//         ...product,
//         score: coPurchaseMap.get(product.id) || 0,
//       }))
//       .sort((a, b) => b.score - a.score)
//       .slice(0, 20); // Increased for rotation
//     }

//     // If filtering removed everything, fall back to complementary/recently-viewed
//     const complementary = await getComplementaryProducts(admin, selectedItems);
//     if (Array.isArray(complementary) && complementary.length > 0) return complementary;
//     const fallback = await getRecentlyViewedProducts(admin, selectedItems);
//     return Array.isArray(fallback) ? fallback : [];

//   } catch (error) {
//     console.error('Error fetching frequently bought together:', error);
//     return [];
//   }
// }

// // async function getBreakProduct(admin, selectedItems = []) {
// //   try {
// //     if (!selectedItems || selectedItems.length === 0) {
// //       console.warn('No selected items for break product');
// //       return [];
// //     }

// //     let products = await getProductsByIds(admin, selectedItems);
// //     const BreakProduct = await getBreaksWithShopifyProductId(admin);

// //     products = products.filter(p => !BreakProduct.includes(p.id));
// //     // ✅ FILTER: Remove products with more than 3 options
// //     return products;

// //   } catch (error) {
// //     console.error('Error fetching break Product:', error);
// //     return [];
// //   }
// // }

// /**
//  * Helper: Get collections for a product
//  */
// async function getProductCollections(admin, productId) {
//   try {
//     const query = `
//       query GetProductCollections($id: ID!) {
//         product(id: $id) {
//           collections(first: 5) {
//             nodes {
//               id
//               title
//             }
//           }
//         }
//       }
//     `;

//     const response = await admin.graphql(query, {
//       variables: { id: productId }
//     });
//     const data = await response.json();

//     return data?.data?.product?.collections?.nodes || [];
//   } catch (error) {
//     console.error('Error fetching product collections:', error);
//     return [];
//   }
// }

// /**
//  * Helper: Get orders containing specific products
//  */
// async function getOrdersWithProducts(admin, productIds) {
//   try {
//     const query = `
//       query GetOrdersWithProducts($first: Int!) {
//         orders(first: $first, reverse: true, sortKey: CREATED_AT) {
//           nodes {
//             id
//             createdAt
//             lineItems(first: 50) {
//               nodes {
//                 product {
//                   id
//                   title
//                   vendor
//                   productType
//                   variants(first: 1) {
//                     nodes {
//                       id
//                       price
//                       compareAtPrice
//                     }
//                   }
//                 }
//                 quantity
//               }
//             }
//           }
//         }
//       }
//     `;

//     const response = await admin.graphql(query, {
//       variables: { first: 150 }
//     });
//     const data = await response.json();

//     const orders = data?.data?.orders?.nodes || [];

//     // Filter orders that contain at least one of the selected products
//     const filteredOrders = orders.filter(order => {
//       const orderProductIds = order.lineItems.nodes
//         .map(item => item.product?.id)
//         .filter(Boolean);
//       return productIds.some(pid => orderProductIds.includes(pid));
//     });

//     return filteredOrders;

//   } catch (error) {
//     console.error('Error fetching orders with products:', error);
//     return [];
//   }
// }

// /**
//  * Helper: Analyze co-purchase patterns
//  */
// function analyzeCoPurchasePatterns(orders, selectedProductIds) {
//   const coPurchaseMap = new Map();

//   orders.forEach(order => {
//     const productIds = order.lineItems.nodes
//       .map(item => item.product?.id)
//       .filter(id => id && !selectedProductIds.includes(id));

//     // Increment count for each co-purchased product
//     productIds.forEach(productId => {
//       coPurchaseMap.set(productId, (coPurchaseMap.get(productId) || 0) + 1);
//     });
//   });

//   return coPurchaseMap;
// }

// /**
//  * Helper: Get products by IDs
//  */
// async function getProductsByIds(admin, productIds) {
//   try {
//     const products = [];

//     // Fetch in batches to avoid query limits
//     for (let i = 0; i < productIds.length; i += 10) {
//       const batch = productIds.slice(i, i + 10);
//       for (const productId of batch) {
//         if (productId.shopifyId) {
//           try {
//             const product = await fetchProductDetails(admin, productId.shopifyId);
//             products.push(product);
//           } catch (error) {
//             console.warn(`Failed to fetch product ${productId}:`, error.message);
//           }
//         } else {
//           try {
//             const product = await fetchProductDetails(admin, productId);
//             products.push(product);
//           } catch (error) {
//             console.warn(`Failed to fetch product ${productId}:`, error.message);
//           }
//         }

//       }
//     }

//     return products;
//   } catch (error) {
//     console.error('Error fetching products by IDs:', error);
//     return [];
//   }
// }

// /**
//  * Helper: Get complementary products (fallback)
//  */
// async function getComplementaryProducts(admin, selectedItems) {
//   try {
//     const selectedProducts = await Promise.all(
//       selectedItems.map(id => fetchProductDetails(admin, id))
//     );

//     const productTypes = selectedProducts.map(p => p.productType).filter(Boolean);

//     if (productTypes.length === 0) {
//       return [];
//     }

//     const query = `
//       query GetComplementaryProducts($productType: String!, $first: Int!) {
//         products(first: $first, query: $productType) {
//           nodes {
//             id
//             title
//             vendor
//             productType
//             variants(first: 50) {
//               nodes {
//                 id
//                 price
//                 compareAtPrice
//                 selectedOptions {
//                   name
//                   value
//                 }
//               }
//             }
//           }
//         }
//       }
//     `;

//     const response = await admin.graphql(query, {
//       variables: {
//         productType: `product_type:${productTypes[0]}`,
//         first: 15
//       }
//     });
//     const data = await response.json();

//     let products = data?.data?.products?.nodes || [];

//     products = products.filter(p => !selectedItems.includes(p.id));

//     // ✅ FILTER: Remove products with more than 3 options
//     products = filterProductsByOptionCount(products);

//     return products.slice(0, 20); // Increased for rotation

//   } catch (error) {
//     console.error('Error fetching complementary products:', error);
//     return [];
//   }
// }

// /**
//  * Helper: Calculate trending score
//  */
// function calculateTrendingScore(product) {
//   let score = 0;

//   // Sales velocity (most important factor)
//   const salesCount = product.sales || 0;
//   score += salesCount * 10; // Higher weight for actual sales

//   // Inventory availability
//   const inventory = product.totalInventory || 0;
//   if (inventory > 0 && inventory < 1000) {
//     score += Math.min(inventory, 100) * 0.5;
//   }

//   // Sales count from metafield (if available)
//   const metafieldSales = parseInt(product.metafield?.value || '0', 10);
//   score += metafieldSales * 2;

//   // Price point analysis
//   const price = parseFloat(product.variants?.nodes?.[0]?.price || 0);
//   if (price > 10 && price < 200) {
//     score += 30; // Sweet spot pricing
//   } else if (price < 10) {
//     score += 15; // Low price items
//   } else if (price < 500) {
//     score += 10; // Premium items
//   }

//   return score;
// }


// /**
//  * Helper: Calculate related score
//  */
// function calculateRelatedScore(product, selectedItems) {
//   let score = 0;

//   // Base score from views
//   const viewCount = parseInt(product.metafield?.value || '0', 10);
//   score += viewCount * 0.5;

//   // Inventory availability
//   if (product.totalInventory > 0) {
//     score += 30;
//   }

//   // Price range similarity (would need selected product prices for true comparison)
//   const price = parseFloat(product.variants?.nodes?.[0]?.price || 0);
//   if (price > 0) {
//     score += 20; // Valid price
//   }

//   // Tag overlap bonus (if tags available)
//   if (product.tags && product.tags.length > 0) {
//     score += product.tags.length * 2;
//   }

//   return score;
// }

// /**
//  * Helper: Calculate view score
//  */
// function calculateViewScore(product) {
//   let score = 0;

//   // View count from metafield
//   const viewCount = parseInt(product.metafield?.value || '0', 10);
//   score += viewCount * 2; // Primary factor

//   // Recency boost
//   const updatedAt = new Date(product.updatedAt);
//   const daysSinceUpdate = (Date.now() - updatedAt.getTime()) / (1000 * 60 * 60 * 24);

//   if (daysSinceUpdate < 7) {
//     score += 50; // Very recent
//   } else if (daysSinceUpdate < 30) {
//     score += 25; // Recent
//   } else if (daysSinceUpdate < 90) {
//     score += 10; // Moderately recent
//   }

//   // Inventory availability
//   if (product.totalInventory > 0) {
//     score += 20;
//   }

//   return score;
// }

// /**
//  * Fallback: Get products by vendor (NEW)
//  */
// async function getProductsByVendor(admin, selectedItems) {
//   try {
//     const firstProduct = await fetchProductDetails(admin, selectedItems[0]);
//     const vendor = firstProduct.vendor;

//     if (!vendor) return [];

//     const query = `
//       query GetProductsByVendor($query: String!, $first: Int!) {
//         products(first: $first, query: $query) {
//           nodes {
//             id
//             title
//             vendor
//             productType
//             tags
//             totalInventory
//             variants(first: 50) {
//               nodes {
//                 id
//                 price
//                 compareAtPrice
//                 selectedOptions {
//                   name
//                   value
//                 }
//               }
//             }
//           }
//         }
//       }
//     `;

//     const response = await admin.graphql(query, {
//       variables: {
//         query: `vendor:${vendor}`,
//         first: 20
//       }
//     });
//     const data = await response.json();

//     let products = data?.data?.products?.nodes || [];

//     products = products.filter(p => !selectedItems.includes(p.id));

//     // ✅ FILTER: Remove products with more than 3 options
//     products = filterProductsByOptionCount(products);

//     return products.slice(0, 20); // Increased for rotation

//   } catch (error) {
//     console.error('Error fetching products by vendor:', error);
//     return [];
//   }
// }

// /**
//  * Helper: Remove duplicate products
//  */
// function removeDuplicateProducts(products) {
//   const seen = new Set();
//   return products.filter(product => {
//     if (seen.has(product.id)) {
//       return false;
//     }
//     seen.add(product.id);
//     return true;
//   });
// }
import { stringify } from "querystring";
import prisma from "../db.server"; // adjust path
import { writeFileSync } from "fs";
// Constants
const STATIC_PRODUCT_ID = "gid://shopify/Product/7574175383638";
const DEFAULT_DB_ID = 2;
const DEFAULT_BUNDLE_ID = 2;

/**
 * Create discount for a bundle
 */

/**
 * NEW: Store ALL variant IDs of bundle product
 */
async function storeBreakVariantIds(admin, breakId, productId) {
  try {
    console.log('=== storeBreakVariantIds START ===');
    console.log('Break ID:', breakId);
    console.log('Product ID:', productId);

    const query = `
        query GetVariants($id: ID!) {
          product(id: $id) {
            variants(first: 250) {
              nodes { id }
            }
          }
        }
      `;

    const resp = await admin.graphql(query, { variables: { id: productId } });
    const data = await resp.json();

    const variantIds =
      data?.data?.product?.variants?.nodes?.map((v) => v.id) || [];

    console.log('Fetched variant IDs count:', variantIds.length);
    console.log('Sample variant ID:', variantIds[0]);

    if (variantIds.length > 0) {
      // ✅ Prisma automatically converts array to JSON for SQLite
      const updated = await prisma.break.update({
        where: { id: breakId },
        data: {
          shopifyBundleProductVariantIds: variantIds  // Stored as JSON
        },
      });

      console.log('✅ Break variant IDs stored successfully');
      console.log('Stored variant count:',
        Array.isArray(updated.shopifyBundleProductVariantIds)
          ? updated.shopifyBundleProductVariantIds.length
          : 0
      );

      return variantIds;
    } else {
      console.warn('⚠️ No variants found for break product');
      return [];
    }
  } catch (err) {
    console.error("❌ Failed to store break variants:", err.message);
    console.error("Error code:", err.code);
    console.error("Error details:", err);
    return [];
  }
}


async function storeBundleVariantIds(admin, bundleId, productId) {
  try {
    const query = `
      query GetVariants($id: ID!) {
        product(id: $id) {
          variants(first: 250) {
            nodes { id }
          }
        }
      }
    `;

    const resp = await admin.graphql(query, { variables: { id: productId } });
    const data = await resp.json();

    const variantIds =
      data?.data?.product?.variants?.nodes?.map((v) => v.id) || [];

    if (variantIds.length > 0) {
      await prisma.bundle.update({
        where: { id: bundleId },
        data: { shopifyBundleProductVariantIds: variantIds },
      });
    }

    return variantIds;
  } catch (err) {
    console.error("Failed to store bundle variants:", err);
    return [];
  }
}


/**
 * Delete discounts for a bundle.
 * Note: Prisma schema may not have a Discount model (discounts live in Shopify).
 * This is a no-op when prisma.discount is undefined to avoid runtime errors.
 */
export async function deleteBundleDiscount(bundleId) {
  try {
    if (typeof prisma.discount !== 'undefined' && prisma.discount?.deleteMany) {
      await prisma.discount.deleteMany({ where: { bundleId } });
      return true;
    }
    return true; // no-op when no Discount model
  } catch (error) {
    console.error("Failed to delete discounts:", error);
    return false;
  }
}
export async function getShopDomain(admin) {
  try {
    const query = `
      query {
        shop {
          myshopifyDomain
        }
      }
    `;

    const response = await admin.graphql(query);
    const data = await response.json();

    return data?.data?.shop?.myshopifyDomain || null;
  } catch (error) {
    console.error("Error fetching shop domain:", error);
    throw error;
  }
}
export async function getBundlesWithShopifyProductId(admin) {

  const shopDomain = await getShopDomain(admin);
  try {
    const bundles = await prisma.bundle.findMany({
      where: {
        shopifyBundleProductId: {
          not: null, // Only get bundles where shopifyBundleProductId is not null
        },
        shop: shopDomain,
      },
      select: {
        shopifyBundleProductId: true
      }
    });

    const bundleIds = bundles.map(b => b.shopifyBundleProductId);
    return bundleIds;

  } catch (error) {
    console.error("Error fetching bundles with Shopify Product IDs:", error);
    throw error;
  }
}
// export async function getBreaksWithShopifyProductId(admin) {
//   try {
//     const shopDomain = await getShopDomain(admin);
//     // 
//     const breaks = await prisma.break.findMany({
//         where: {
//           shopifyBreakProductId: { not: null },
//           shop: shop
//         },
//         select: {
//           shopifyBreakProductId: true,
//           // shopifyBundleProductVariant ko remove karo ya model mein add karo
//         },
//         orderBy: { createdAt: "desc" }
//       });
//     const breakIds = breaks.map(b => b.shopifyBreakProductId);
//     return breakIds;

//   } catch (error) {
//     console.error("Error fetching breaks with Shopify Product IDs:", error);
//     throw error;
//   }
// }

/**
 * Prepare bundle flags from bundle data
 */
// function prepareBundleFlags(bundle) {
//   return {
//     freeShipping: Boolean(bundle.freeShipping),
//     freeGiftEnabled: Boolean(bundle.freeGiftEnabled),
//     freeGiftId: bundle.freeGiftId || null,
//     subscribeEnabled: Boolean(bundle.subscribeEnabled),
//     subscribePercentSavings: typeof bundle.percentSavings === "number" ? bundle.percentSavings : null,
//     maxBundles: typeof bundle.maxBundles === "number" && bundle.maxBundles > 0 ? bundle.maxBundles : null,
//   };
// }

/**
 * Update bundle record with Shopify product ID
 */
async function updateBundleRecord(bundle, result) {
  if (!result?.id || result.id === bundle?.shopifyBundleProductId) return;
  const bundleId = bundle?.id;
  if (bundleId == null || (typeof bundleId !== 'number' && isNaN(parseInt(bundleId, 10)))) {
    console.warn('updateBundleRecord: bundle.id missing or invalid, skipping');
    return;
  }
  const id = typeof bundleId === 'number' ? bundleId : parseInt(bundleId, 10);
  try {
    const existing = await prisma.bundle.findUnique({ where: { id } });
    if (!existing) {
      console.warn(`updateBundleRecord: Bundle id ${id} not found, skipping update`);
      return;
    }
    await prisma.bundle.update({
      where: { id },
      data: { shopifyBundleProductId: result.id },
    });
  } catch (err) {
    if (err?.code === 'P2025') {
      console.warn(`updateBundleRecord: Bundle id ${id} not found (P2025), skipping`);
      return;
    }
    throw err;
  }
}
/**
 * Update bundle Ai Product record with Shopify product ID
 */
async function updateBundleRecordAI(bundle, result) {
  console.log('result', result);
  try {
    const isBundleEntity = bundle && Object.prototype.hasOwnProperty.call(bundle, 'bundleType') && typeof bundle.id === 'number';
    if (!isBundleEntity) {
      return;
    }
    if (result && result !== bundle.bundleAiProduct) {
      const updated = await prisma.bundle.update({
        where: { id: bundle.id },
        data: { bundleAiProduct: result },
      });
      console.log('Saved AI-selected products to bundle:', updated);
    }
  } catch (error) {
    console.error('Error updating bundle:', error);
  }
}

/**
 * Update break record with Shopify product ID
 */
// async function updateBreakRecord(bundle, result) {
//   if (result?.id && result.id !== bundle.shopifyBreakProductId) {
//     await prisma.break.update({
//       where: { id: bundle.id },
//       data: { shopifyBreakProductId: result.id },
//     });
//   }
// }

/**
 * Fetch product details from Shopify
 */
async function fetchProductDetails(admin, productId) {
  const productQuery = `
    query GetProductBase($id: ID!) {
      product(id: $id) {
        id
        title
        vendor
        productType
        options {
          name
          values
        }
      }
    }`;

  const variantsQuery = `
    query GetProductVariants($id: ID!, $after: String) {
      product(id: $id) {
        variants(first: 100, after: $after) {
          pageInfo { hasNextPage endCursor }
          nodes {
            id
            sku
            price
            title
            inventoryQuantity
            inventoryItem { id tracked }
            selectedOptions { name value }
          }
        }
      }
    }`;

  const baseResp = await admin.graphql(productQuery, { variables: { id: productId } });
  const baseJson = await baseResp.json();
  if (baseJson.errors) {
    throw new Error(`Failed fetching product ${productId}: ${JSON.stringify(baseJson.errors)}`);
  }
  const baseProduct = baseJson?.data?.product;
  if (!baseProduct) throw new Error(`Product not found: ${productId}`);

  let allVariants = [];
  let after = null;
  for (let page = 0; page < 10; page++) {
    const vResp = await admin.graphql(variantsQuery, { variables: { id: productId, after } });
    const vJson = await vResp.json();
    if (vJson.errors) break;
    const conn = vJson?.data?.product?.variants;
    const nodes = conn?.nodes || [];
    allVariants = allVariants.concat(nodes);
    if (!conn?.pageInfo?.hasNextPage) break;
    after = conn?.pageInfo?.endCursor || null;
    if (!after) break;
    if (allVariants.length >= 500) break;
  }

  return {
    ...baseProduct,
    variants: { nodes: allVariants },
  };
}

/**
 * Fetch all products including static product
 */
async function fetchAllProducts(admin, products) {
  // Fetch dynamic products
  const dynamicProducts = await Promise.all(
    products.map(async (p) => {
      const shopifyProduct = await fetchProductDetails(admin, p.shopifyId);
      return { db: p, shopify: shopifyProduct };
    })
  );

  // Fetch static product
  // const staticProduct = await fetchProductDetails(admin, STATIC_PRODUCT_ID);
  // const staticDbProduct = {
  //   id: DEFAULT_DB_ID,
  //   bundleId: DEFAULT_BUNDLE_ID,
  //   shopifyId: staticProduct.id,
  //   name: staticProduct.title,
  //   discount: 10,
  //   discountType: "percent",
  // };

  // dynamicProducts.push({
  //   db: staticDbProduct,
  //   shopify: staticProduct,
  // });

  return dynamicProducts;
}
/**
 * Fetch all products including static product
 */
// async function fetchAllProducts(admin, products) {
//   // ✅ FIX: Check if products is defined and is an array
//   if (!products || !Array.isArray(products)) {
//     console.error('Invalid products parameter in fetchAllProducts:', products);
//     return []; // Return empty array instead of throwing error
//   }

//   try {
//     // Fetch dynamic products with safe mapping
//     const validProducts = products.filter(p => p && p.shopifyId);

//     if (validProducts.length === 0) {
//       console.warn('No valid products found in fetchAllProducts');
//       return [];
//     }

//     const dynamicProducts = await Promise.all(
//       validProducts.map(async (p) => {
//         try {
//           const shopifyProduct = await fetchProductDetails(admin, p.shopifyId);
//           return { db: p, shopify: shopifyProduct };
//         } catch (error) {
//           console.error(`Failed to fetch product ${p.shopifyId}:`, error);
//           return null;
//         }
//       })
//     );

//     // Filter out null results
//     const filteredProducts = dynamicProducts.filter(Boolean);

//     // ✅ REMOVED: Static product addition - अगर static product की जरूरत नहीं है तो
//     // अगर static product की जरूरत है तो comment को हटा दें

//     return filteredProducts;

//   } catch (error) {
//     console.error('Error in fetchAllProducts:', error);
//     return [];
//   }
// }  new
// ✅ Fix 1: getBreaksWithShopifyProductId (Line ~212)
export async function getBreaksWithShopifyProductId(admin) {
  try {
    const shopDomain = await getShopDomain(admin);

    if (!shopDomain) {
      console.error('getBreaksWithShopifyProductId: Shop domain not found');
      return [];
    }

    const breaks = await prisma.break.findMany({
      where: {
        shopifyBreakProductId: { not: null },
        shop: shopDomain  // ✅ Use shopDomain instead of undefined 'shop'
      },
      select: {
        shopifyBreakProductId: true,
      },
      orderBy: { createdAt: "desc" }
    });

    const breakIds = breaks.map(b => b.shopifyBreakProductId);
    console.log(`Found ${breakIds.length} break products`);
    return breakIds;
  } catch (error) {
    console.error("Error fetching breaks with Shopify Product IDs:", error);
    return []; // Return empty array instead of throwing
  }
}

// ✅ Fix 2: prepareBundleFlags (Line ~228)
function prepareBundleFlags(bundle) {
  // ✅ Add null/undefined check
  if (!bundle) {
    console.error('prepareBundleFlags: bundle is null or undefined');
    return {
      freeShipping: false,
      freeGiftEnabled: false,
      freeGiftId: null,
      subscribeEnabled: false,
      subscribePercentSavings: null,
      maxBundles: null,
      endDate: null,
    };
  }

  const rawPercentSavings = bundle.percentSavings;
  const parsedPercentSavings =
    rawPercentSavings == null
      ? null
      : Number(
          typeof rawPercentSavings === "object" && rawPercentSavings !== null && typeof rawPercentSavings.toString === "function"
            ? rawPercentSavings.toString()
            : rawPercentSavings
        );
  const subscribePercentSavings =
    Number.isFinite(parsedPercentSavings) && parsedPercentSavings > 0
      ? parsedPercentSavings
      : null;

  return {
    freeShipping: Boolean(bundle.freeShipping),
    freeGiftEnabled: Boolean(bundle.freeGiftEnabled),
    freeGiftId: bundle.freeGiftId || null,
    subscribeEnabled: Boolean(bundle.subscribeEnabled),
    subscribePercentSavings,
    maxBundles: typeof bundle.maxBundles === "number" && bundle.maxBundles > 0 ? bundle.maxBundles : null,
    endDate: bundle.endDate || null,
    selectedVariantOptions: bundle.selectedVariantOptions && typeof bundle.selectedVariantOptions === "object" ? bundle.selectedVariantOptions : null,
    bundleImageUrls: Array.isArray(bundle.bundleImageUrls) ? bundle.bundleImageUrls.filter((u) => u && typeof u === "string" && u.trim()) : (Array.isArray(bundle.imageUrls) ? bundle.imageUrls.filter((u) => u && typeof u === "string" && u.trim()) : []),
  };
}

// ✅ Fix 3: updateBreakRecord (Line ~286)
async function updateBreakRecord(bundle, result) {
  console.log('=== updateBreakRecord START ===');
  console.log('Bundle ID:', bundle?.id);
  console.log('Current shopifyBreakProductId:', bundle?.shopifyBreakProductId);
  console.log('New product ID from result:', result?.id);

  if (!bundle?.id) {
    console.error('updateBreakRecord: Bundle ID is missing');
    return;
  }

  if (!result?.id) {
    console.error('updateBreakRecord: No product ID in result');
    return;
  }

  if (result.id === bundle.shopifyBreakProductId) {
    console.log('Product ID unchanged, skipping update');
    return;
  }

  try {
    const updated = await prisma.break.update({
      where: { id: bundle.id },
      data: { shopifyBreakProductId: result.id },
    });

    console.log('✅ Break record updated successfully:', {
      id: updated.id,
      shopifyBreakProductId: updated.shopifyBreakProductId
    });
    return updated;
  } catch (error) {
    console.error('❌ Error updating break record:', error);
    throw error;
  }
}


export async function createBundleDiscount(admin, bundle) {
  try {
    if (!bundle) {
      console.log('createBundleDiscount: bundle is null or undefined, skipping');
      return false;
    }
    const bundleFlags = prepareBundleFlags(bundle);

    if (bundle.bundleType == "static") {
      const bundleProducts = bundle.products;

      const result = await createBundleWithVariants(
        admin,
        bundleProducts,
        bundle.title,
        bundleFlags,
        bundle.shopifyBundleProductId || null,
        bundle.selectedBundleOptionKeys || null,
        bundleFlags.bundleImageUrls || [],
        bundle.id  // stable bundleId for subscription merchantCode
      );

      await updateBundleRecord(bundle, result);

      // NEW → Save ALL variant IDs
      if (result?.id) {
        await storeBundleVariantIds(admin, bundle.id, result.id);
      }

      // Sync bundle status to Shopify product
      if (result?.id) {
        // Fetch latest bundle data from Prisma to ensure we have current status
        const latestBundle = await prisma.bundle.findUnique({
          where: { id: bundle.id }
        });
        if (latestBundle) {
          // Pass the product ID directly to ensure sync works even if bundle record update is pending
          try {
            await syncBundleStatusToShopify(admin, latestBundle, result.id);
            console.log(`✅ Bundle ${bundle.id}: Status synced to Shopify after creation`);
          } catch (statusError) {
            console.error(`⚠️ Bundle ${bundle.id}: Failed to sync status to Shopify:`, statusError);
            // Don't fail the entire operation if status sync fails
          }
        }
      }

      return true;
    } else if (bundle.bundleType == "ai") {
      const resultAI = await createBundleAIWithVariants(
        admin,
        bundle,
        bundle.aiStrategies,
        bundle.placement,
        bundle.selectedItems,
        bundle.title,
        bundleFlags,
        bundle.shopifyBundleProductId || "gid://shopify/Product/7732242186326",
        {
          discount2: bundle.discount2 || 0,
          discount3: bundle.discount3 || 0,
          discount4: bundle.discount4 || 0,
        }
      );

      await updateBundleRecord(bundle, resultAI);

      // NEW → Save ALL variant IDs
      if (resultAI?.id) {
        await storeBundleVariantIds(admin, bundle.id, resultAI.id);
      }

      // Sync bundle status to Shopify product
      if (resultAI?.id) {
        // Fetch latest bundle data from Prisma to ensure we have current status
        const latestBundle = await prisma.bundle.findUnique({
          where: { id: bundle.id }
        });
        if (latestBundle) {
          // Pass the product ID directly to ensure sync works even if bundle record update is pending
          try {
            await syncBundleStatusToShopify(admin, latestBundle, resultAI.id);
            console.log(`✅ Bundle ${bundle.id}: Status synced to Shopify after creation`);
          } catch (statusError) {
            console.error(`⚠️ Bundle ${bundle.id}: Failed to sync status to Shopify:`, statusError);
            // Don't fail the entire operation if status sync fails
          }
        }
      }

      return true;
    } else {
      // ============================================
      // ✅ BREAK BUNDLE SECTION
      // ============================================
      console.log('=== Processing BREAK bundle ===');

      let products = bundle.products;
      // When creating/updating from break editor, bundle is the raw Break record without .products;
      // load break with products and quantities from DB so discount creation works.
      if (!products || products.length === 0) {
        if (!bundle.id) {
          console.warn('Break bundle: Missing break id. Cannot load products.');
          return false;
        }
        const breakWithProducts = await prisma.break.findUnique({
          where: { id: bundle.id },
          include: { products: { include: { quantities: true } } },
        });
        if (!breakWithProducts?.products?.length) {
          console.warn('Break bundle: No products. Add products and save again.');
          return false;
        }
        products = breakWithProducts.products.map((bp) => ({
          productId: bp.shopifyId,
          name: bp.name,
          quantities: (bp.quantities || []).map((q) => ({
            quantity: q.quantity,
            discount: q.discount,
            discountType: q.discountType || 'percent',
          })),
        }));
      }

      const quantityDiscounts = {};
      products.forEach((product) => {
        (product.quantities || []).forEach((q) => {
          quantityDiscounts[`discount${q.quantity}`] = q.discount ?? 0;
          quantityDiscounts[`discount${q.quantity}Type`] = (q.discountType || 'percent').toLowerCase();
        });
      });

      const selectedItems = products.map((p) => p.productId || p.shopifyId).filter(Boolean);
      console.log('Quantity discounts:', quantityDiscounts);
      console.log('Selected products:', products.length, 'selectedItems:', selectedItems?.length);
      console.log('Existing shopifyBreakProductId:', bundle.shopifyBreakProductId);

      if (selectedItems.length === 0) {
        console.warn('Break bundle: No valid product IDs. Add products and save again.');
        return false;
      }

      const breakBundleFlags = { ...bundleFlags, isBreak: true };
      const resultAI = await createBundleAIWithVariants(
        admin,
        bundle,
        ["break"],
        null,
        selectedItems,
        bundle.title,
        breakBundleFlags,
        bundle.shopifyBreakProductId || null,
        quantityDiscounts
      );

      console.log('Break bundle created, result:', resultAI);

      // Update break record with product ID
      await updateBreakRecord(bundle, resultAI);

      // ✅ FIXED: Use storeBreakVariantIds for Break bundles (NOT storeBundleVariantIds)
      if (resultAI?.id) {
        await storeBreakVariantIds(admin, bundle.id, resultAI.id);
      }

      // Sync bundle status to Shopify product (for break bundles)
      if (resultAI?.id) {
        // Fetch latest break data from Prisma to ensure we have current status
        const latestBreak = await prisma.break.findUnique({
          where: { id: bundle.id }
        });
        if (latestBreak) {
          // For break bundles, we need to map it to bundle format for sync
          // Pass the product ID directly to ensure sync works
          const breakAsBundle = {
            ...latestBreak,
            shopifyBundleProductId: latestBreak.shopifyBreakProductId
          };
          try {
            await syncBundleStatusToShopify(admin, breakAsBundle, resultAI.id);
            console.log(`✅ Break Bundle ${bundle.id}: Status synced to Shopify after creation`);
          } catch (statusError) {
            console.error(`⚠️ Break Bundle ${bundle.id}: Failed to sync status to Shopify:`, statusError);
            // Don't fail the entire operation if status sync fails
          }
        }
      }

      console.log('✅ Break bundle process completed');
      return true;
    }
  } catch (error) {
    console.error("Discount creation failed:", error);
    return false;
  }
}
// ✅ Fix 5: getBreakProduct (Line ~1931)
async function getBreakProduct(admin, selectedItems = []) {
  try {
    console.log('=== getBreakProduct START ===');
    console.log('Selected items:', selectedItems);

    if (!selectedItems || selectedItems.length === 0) {
      console.warn('No selected items for break product');
      return [];
    }

    let products = await getProductsByIds(admin, selectedItems);
    console.log('Fetched products count:', products.length);

    const BreakProduct = await getBreaksWithShopifyProductId(admin);
    console.log('Existing break product IDs:', BreakProduct);

    products = products.filter(p => !BreakProduct.includes(p.id));
    console.log('Filtered products count:', products.length);

    // ✅ Apply option count filter
    products = filterProductsByOptionCount(products);
    console.log('Final products after option filter:', products.length);

    return products;

  } catch (error) {
    console.error('Error fetching break Product:', error);
    return [];
  }
}

/**
 * Enable inventory tracking for variants
 */
async function enableInventoryTracking(admin, variants) {
  const untrackedItems = variants
    .filter(v => v?.inventoryItem && v.inventoryItem.tracked === false)
    .map(v => v.inventoryItem.id);

  if (!untrackedItems.length) return;

  const trackMutation = `
    mutation TrackItem($id: ID!, $input: InventoryItemInput!) {
      inventoryItemUpdate(id: $id, input: $input) {
        inventoryItem { id tracked }
        userErrors { field message }
      }
    }
  `;

  await Promise.all(
    untrackedItems.map(async (id) => {
      const resp = await admin.graphql(trackMutation, {
        variables: { id, input: { tracked: true } }
      });
      const data = await resp.json();
      if (data?.data?.inventoryItemUpdate?.userErrors?.length) {
        console.error("Inventory track error:", id, data.data.inventoryItemUpdate.userErrors);
      }
    })
  );
}

/**
 * Generate product options from fetched products
 * Product-wise: each product gets its own option set (e.g. "Jeans - Size": [28], "T-Shirt - Size": [S])
 * If bundleProducts[].selectedOptionNames is set (max 3), only those options are used for that product.
 * If selectedBundleOptionKeys is set (bundle-level, exactly 3 keys), only those options are returned — no merge.
 * Otherwise if total > 3 we merge excess into the 3rd slot (legacy).
 */
function generateProductOptions(fetchedProducts, bundleProducts = [], selectedBundleOptionKeys = null) {
  const perProductOptions = [];

  fetchedProducts.forEach((f, productIndex) => {
    const productName = f.db?.name || f.shopify?.title || `Product ${productIndex + 1}`;
    const allowedNames = bundleProducts[productIndex]?.selectedOptionNames;
    const filterByNames = Array.isArray(allowedNames) && allowedNames.length > 0;
    const optionsMap = {};

    (f.shopify?.variants?.nodes || []).forEach((v) => {
      (v.selectedOptions || []).forEach((opt) => {
        if (opt.name === 'Title' && opt.value === 'Default Title') return;
        if (filterByNames && !allowedNames.includes(opt.name)) return;
        const optionKey = `${productName} - ${opt.name}`;
        if (!optionsMap[optionKey]) optionsMap[optionKey] = new Set();
        const val = opt.value == null ? '' : String(opt.value).trim();
        if (val) optionsMap[optionKey].add(val);
      });
    });

    // Always union product.options values (more reliable full list than variants in some cases)
    if (Array.isArray(f.shopify?.options)) {
      (f.shopify.options || []).forEach((opt) => {
        if (!opt?.name) return;
        if (opt.name === 'Title') return;
        if (filterByNames && !allowedNames.includes(opt.name)) return;
        const optionKey = `${productName} - ${opt.name}`;
        if (!optionsMap[optionKey]) optionsMap[optionKey] = new Set();
        (opt.values || []).forEach((val) => {
          const v = val == null ? '' : String(val).trim();
          if (v) optionsMap[optionKey].add(v);
        });
      });
    }

    const productOpts = Object.entries(optionsMap).map(([name, valuesSet]) => ({
      name,
      values: Array.from(valuesSet).map(value => ({ name: value })),
    }));

    if (productOpts.length === 0) {
      productOpts.push({ name: `${productName} - Variant`, values: [{ name: 'Default' }] });
    }
    perProductOptions.push(...productOpts);
  });

  const MAX_OPTIONS = 3;

  // Bundle-level: user chose exactly 3 options — use only those, no merge
  const useBundleKeys = Array.isArray(selectedBundleOptionKeys) && selectedBundleOptionKeys.length > 0;
  if (useBundleKeys) {
    const keySet = new Set(selectedBundleOptionKeys);
    const filtered = perProductOptions.filter((o) => keySet.has(o.name));
    if (filtered.length > 0) {
      return filtered.length <= MAX_OPTIONS ? filtered : filtered.slice(0, MAX_OPTIONS);
    }
  }

  if (perProductOptions.length <= MAX_OPTIONS) {
    return perProductOptions.length ? perProductOptions : [{
      name: "Bundle Options",
      values: [{ name: "Default" }]
    }];
  }

  // Legacy: merge excess options into the 3rd slot
  const keep = perProductOptions.slice(0, MAX_OPTIONS - 1);
  const merge = perProductOptions.slice(MAX_OPTIONS - 1);
  const mergedValues = cartesian(merge.map(o => o.values.map(v => v.name)))
    .map(combo => ({ name: combo.join(' / ') }));
  keep.push({
    name: merge.map(o => o.name).join(' + ').slice(0, 50),
    values: mergedValues.length ? mergedValues : [{ name: 'Default' }],
  });
  return keep;
}

/**
 * Create product input for Shopify
 */
function createProductInput(bundleTitle, products, productOptions) {
  return {
    title: bundleTitle,
    descriptionHtml: `Includes: ${products.map((p) => p.name).join(", ")}`,
    productType: "Bundle",
    productOptions,
  };
}

/**
 * Create new product in Shopify
 */
async function createNewProduct(admin, productInput) {
  const createProductMutation = `
    mutation CreateBundle($product: ProductInput!) {
      productCreate(input: $product) {
        product { id title options { id name values } }
        userErrors { field message }
      }
    }
  `;

  const createResp = await admin.graphql(createProductMutation, {
    variables: { product: productInput }
  });
  const createData = await createResp.json();

  if (!createData?.data?.productCreate?.product || createData.data.productCreate.userErrors?.length) {
    throw new Error("Failed to create bundle product: " + JSON.stringify(createData?.data?.productCreate?.userErrors));
  }

  return createData.data.productCreate.product;
}

/**
 * Fetch existing product details
 */
async function fetchExistingProduct(admin, productId) {
  const existingProductQuery = `
    query GetExistingProduct($id: ID!) {
      product(id: $id) {
        id
        title
        options { id name values }
        variants(first: 250) {
          nodes {
            id
            title
            price
            compareAtPrice
            selectedOptions { name value }
            inventoryItem { id tracked }
          }
        }
      }
    }
  `;

  const existResp = await admin.graphql(existingProductQuery, {
    variables: { id: productId }
  });
  const existData = await existResp.json();

  return existData?.data?.product;
}

/**
 * Replace product options with desired set (for bundle update when option selection changes).
 * Deletes existing options then creates new ones so variant structure matches configuration.
 */
async function replaceProductOptions(admin, productId, desiredProductOptions = []) {
  const desired = Array.isArray(desiredProductOptions) ? desiredProductOptions : [];
  if (desired.length === 0) return await fetchExistingProduct(admin, productId);

  const current = await fetchExistingProduct(admin, productId);
  const optionIds = (current?.options || []).map((o) => o?.id).filter(Boolean);

  if (optionIds.length > 0) {
    const deleteMutation = `
      mutation ProductOptionsDelete($productId: ID!, $options: [ID!]!, $strategy: ProductOptionDeleteStrategy) {
        productOptionsDelete(productId: $productId, options: $options, strategy: $strategy) {
          deletedOptionsIds
          userErrors { field message }
        }
      }
    `;
    const delResp = await admin.graphql(deleteMutation, {
      variables: { productId, options: optionIds, strategy: "POSITION" },
    });
    const delData = await delResp.json();
    if (delData?.data?.productOptionsDelete?.userErrors?.length) {
      console.warn("Product options delete errors:", delData.data.productOptionsDelete.userErrors);
    }
  }

  const optionsForCreate = desired.map((o, idx) => ({
    name: o?.name,
    position: idx + 1,
    values: (o?.values || []).map((v) => ({ name: (v && v.name) || v })),
  }));

  const createMutation = `
    mutation ProductOptionsCreate($productId: ID!, $options: [OptionCreateInput!]!, $variantStrategy: ProductOptionCreateVariantStrategy) {
      productOptionsCreate(productId: $productId, options: $options, variantStrategy: $variantStrategy) {
        product { id options { id name values } }
        userErrors { field message }
      }
    }
  `;
  const createResp = await admin.graphql(createMutation, {
    variables: { productId, options: optionsForCreate, variantStrategy: "CREATE" },
  });
  const createData = await createResp.json();
  if (createData?.data?.productOptionsCreate?.userErrors?.length) {
    console.warn("Product options create errors:", createData.data.productOptionsCreate.userErrors);
  }

  return await fetchExistingProduct(admin, productId);
}

/**
 * Update existing product in Shopify (title, description, productType)
 */
async function updateProduct(admin, productId, productInput) {
  try {
    console.log(`🔄 Updating Shopify product ${productId} with title: ${productInput.title}`);

    // Use productUpdate mutation with ProductInput (same as productCreate)
    const updateProductMutation = `
      mutation UpdateBundleProduct($input: ProductInput!) {
        productUpdate(input: $input) {
          product { 
            id 
            title 
            descriptionHtml 
            productType 
            options {
              id
              name
              values
            }
          }
          userErrors { 
            field 
            message 
          }
        }
      }
    `;

    // ProductInput requires id, title, and optionally descriptionHtml, productType, vendor
    const updateInput = {
      id: productId,
      title: productInput.title,
      descriptionHtml: productInput.descriptionHtml || "",
      productType: productInput.productType || "Bundle",
      vendor: "Bundle App", // Optional but helps identify bundle products
    };

    console.log('📤 Product update input:', JSON.stringify(updateInput, null, 2));

    const updateResp = await admin.graphql(updateProductMutation, {
      variables: { input: updateInput }
    });
    const updateData = await updateResp.json();

    console.log('📥 Product update response:', JSON.stringify(updateData, null, 2));

    if (updateData?.data?.productUpdate?.userErrors?.length) {
      const errors = updateData.data.productUpdate.userErrors;
      console.error('❌ Product update errors:', errors);
      throw new Error("Failed to update bundle product: " + JSON.stringify(errors));
    }

    const updatedProduct = updateData?.data?.productUpdate?.product;
    if (updatedProduct) {
      console.log('✅ Product updated successfully in Shopify Admin:', updatedProduct.id, updatedProduct.title);
      return updatedProduct;
    } else {
      console.error('❌ No product returned from update mutation');
      throw new Error("No product returned from update mutation");
    }
  } catch (error) {
    console.error('❌ Error updating product:', error);
    throw error;
  }
}

/**
 * Parse money value safely
 */
function parseMoney(value) {
  const num = typeof value === "number" ? value : parseFloat(String(value));
  return Number.isFinite(num) ? num : 0;
}

/**
 * Apply discount to price
 */
function applyDiscount(price, dbProduct) {
  const base = parseMoney(price);
  const hasDiscount = dbProduct && dbProduct.discount && parseMoney(dbProduct.discount) > 0;

  if (!hasDiscount) return base;

  const discountType = (dbProduct.discountType || "percent").toLowerCase();
  const discountVal = parseMoney(dbProduct.discount);

  if (discountType === "percent") {
    return Math.max(0, base * (1 - discountVal / 100));
  }
  if (discountType === "flat") {
    return Math.max(0, base - discountVal);
  }

  return base;
}

/**
 * Calculate pricing totals
 */
function calculatePricingTotals(fetchedProducts) {
  return fetchedProducts.reduce(
    (acc, fp) => {
      const minVariant = fp.shopify.variants.nodes.reduce((min, v) => {
        const p = parseMoney(v.price);
        return p < min ? p : min;
      }, Infinity);

      const compareAt = Number.isFinite(minVariant) ? minVariant : 0;
      const discounted = applyDiscount(compareAt, fp.db);

      acc.compareAt += compareAt;
      acc.price += discounted;
      return acc;
    },
    { compareAt: 0, price: 0 }
  );
}

/**
 * Check if product options match
 */
function checkOptionsMatch(desiredOptions, existingOptions) {
  const namesMatch = desiredOptions.length === existingOptions.length &&
    desiredOptions.every((o, i) => o.name === existingOptions[i].name);

  let valuesMatch = namesMatch;

  if (valuesMatch) {
    for (let i = 0; i < desiredOptions.length; i++) {
      const dv = desiredOptions[i].values;
      const ev = existingOptions[i].values;
      if (dv.length !== ev.length || dv.some((v, idx) => v !== ev[idx])) {
        valuesMatch = false;
        break;
      }
    }
  }

  return { namesMatch, valuesMatch };
}

/**
 * Generate cartesian product of arrays
 */
function cartesian(arrays) {
  return arrays.reduce((acc, curr) => {
    const res = [];
    acc.forEach(a => {
      curr.forEach(c => {
        res.push([...a, c]);
      });
    });
    return res;
  }, [[]]);
}

/**
 * Build option key for variant mapping
 */
function buildOptionKey(opts = [], optionNames = []) {
  return optionNames
    .map(name => {
      const found = opts.find(o => o.name === name);
      return found ? `${name}:${found.value}` : "";
    })
    .filter(Boolean)
    .join('|');
}

/**
 * Generate desired variants
 */
function generateDesiredVariants(productInput, createdProduct, totals) {
  const optionValuesArrays = (productInput.productOptions ?? []).map(opt =>
    opt.values.map(v => v.name)
  );
  const variantCombinations = cartesian(optionValuesArrays);
  const createdOptionNames = (createdProduct?.options || []).map(o => o?.name).filter(Boolean);

  const computedCompareAt = totals.compareAt.toFixed(2);
  const computedPrice = totals.price.toFixed(2);

  return variantCombinations.map(values => ({
    price: computedPrice,
    compareAtPrice: computedCompareAt,
    optionValues: values.map((value, idx) => ({
      optionName: createdOptionNames[idx],
      name: value
    }))
  }));
}

/**
 * Calculate variant changes needed
 */
function calculateVariantChanges(desiredVariants, existingVariants, createdOptionNames) {

  // Helper: normalize desired variant options to match existing variant structure
  const normalizeOptions = (optionValues) =>
    optionValues.map(o => ({ name: o.optionName, value: o.name }));

  // Helper: normalize prices to avoid minor formatting issues
  const normalizePrice = (p) => parseFloat(p).toFixed(2);

  const buildKey = (opts) => buildOptionKey(opts, createdOptionNames);

  // Map existing variants by their option key
  const existingByKey = new Map();
  existingVariants.forEach(v => {
    const key = buildKey(v.selectedOptions || []);
    if (key) existingByKey.set(key, v);
  });

  // Map desired variants by their option key
  // ✅ FIX: Store normalizedOptions separately, don't spread it into the variant object
  const desiredByKey = new Map();
  const normalizedOptionsMap = new Map(); // Store normalized options separately

  desiredVariants.forEach(dv => {
    const normalizedOptions = normalizeOptions(dv.optionValues || []);
    const key = buildKey(normalizedOptions);
    if (key) {
      desiredByKey.set(key, dv); // Don't include normalizedOptions
      normalizedOptionsMap.set(key, normalizedOptions); // Store separately
    }
  });

  const toCreate = [];
  const toUpdate = [];
  const seenKeys = new Set();

  for (const [key, dv] of desiredByKey.entries()) {
    seenKeys.add(key);
    const ev = existingByKey.get(key);

    if (!ev) {
      // ✅ FIX: Only include fields that Shopify accepts
      toCreate.push({
        price: dv.price,
        compareAtPrice: dv.compareAtPrice,
        optionValues: dv.optionValues
      });
    } else {
      const needsUpdate =
        normalizePrice(ev.price) !== normalizePrice(dv.price) ||
        normalizePrice(ev.compareAtPrice) !== normalizePrice(dv.compareAtPrice);
      if (needsUpdate) {
        toUpdate.push({
          id: ev.id,
          price: dv.price,
          compareAtPrice: dv.compareAtPrice
        });
      }
    }
  }

  const toDeleteIds = [];
  for (const [key, ev] of existingByKey.entries()) {
    if (!seenKeys.has(key)) {
      toDeleteIds.push(ev.id);
    }
  }

  // Filter out duplicates that already exist
  const existingKeys = new Set(existingVariants.map(v =>
    buildKey(v.selectedOptions || [])
  ));

  const safeToCreate = toCreate.filter((dv, index) => {
    // ✅ FIX: Use the stored normalized options for comparison
    const key = Array.from(desiredByKey.keys())[
      Array.from(desiredByKey.values()).indexOf(
        desiredVariants.find(d =>
          d.price === dv.price &&
          d.compareAtPrice === dv.compareAtPrice &&
          JSON.stringify(d.optionValues) === JSON.stringify(dv.optionValues)
        )
      )
    ];
    return key && !existingKeys.has(key);
  });

  return { toCreate: safeToCreate, toUpdate, toDeleteIds };
}

/**
 * Create variants in Shopify
 */
async function createVariants(admin, productId, variants) {
  if (!variants.length) return;
  const createVariantsMutation = `
    mutation ProductVariantsBulkCreate($productId: ID!, $variants: [ProductVariantsBulkInput!]!, $strategy: ProductVariantsBulkCreateStrategy) {
      productVariantsBulkCreate(productId: $productId, variants: $variants, strategy: $strategy) {
        productVariants { id }
        userErrors { field message }
      }
    }
  `;
  const variantsResp = await admin.graphql(createVariantsMutation, {
    variables: {
      productId: productId,
      variants,
      strategy: "REMOVE_STANDALONE_VARIANT"
    }
  });
  const variantsData = await variantsResp.json();


  if (variantsData?.data?.productVariantsBulkCreate?.userErrors?.length) {
    console.error('Variant create errors:', variantsData.data.productVariantsBulkCreate.userErrors);
  } else {
    const createdVariants = variantsData.data.productVariantsBulkCreate.productVariants || [];

    // ✅ Step 2: For each variant, fetch its inventoryItem.id
    for (const v of createdVariants) {
      const inventoryQuery = `
        query GetInventoryItem($id: ID!) {
          productVariant(id: $id) {
            id
            inventoryItem { id tracked }
          }
        }
      `;
      const invResp = await admin.graphql(inventoryQuery, { variables: { id: v.id } });
      const invData = await invResp.json();
      const inventoryItemId = invData.data.productVariant.inventoryItem.id;

      // ✅ Step 3: Disable tracking
      const inventoryUpdateMutation = `
        mutation DisableTracking($id: ID!) {
          inventoryItemUpdate(id: $id, input: { tracked: false }) {
            inventoryItem { id tracked }
            userErrors { field message }
          }
        }
      `;
      await admin.graphql(inventoryUpdateMutation, { variables: { id: inventoryItemId } });
    }
  }
}

/**
 * Update variants in Shopify
 */
async function updateVariants(admin, productId, variants) {
  if (!variants.length) return;

  const updatesLiteral = variants
    .map(u => `{ id: "${u.id}", price: "${u.price}", compareAtPrice: "${u.compareAtPrice}" }`)
    .join(",\n          ");

  const updateMutation = `
    mutation {
      productVariantsBulkUpdate(
        productId: "${productId}",
        variants: [
          ${updatesLiteral}
        ]
      ) {
        productVariants { id }
        userErrors { field message }
      }
    }
  `;

  const updResp = await admin.graphql(updateMutation);
  const updData = await updResp.json();

  if (updData?.data?.productVariantsBulkUpdate?.userErrors?.length) {
    console.error('Variant update errors:', updData.data.productVariantsBulkUpdate.userErrors);
  }
}

/**
 * Delete variants in Shopify
 */
async function deleteVariants(admin, productId, variantIds) {
  if (!variantIds.length) return;

  console.log('productId : ', productId);
  console.log('variantIds : ', variantIds);

  const deleteMutation = `
    mutation productVariantsBulkDelete($productId: ID!, $variantIds: [ID!]!) {
      productVariantsBulkDelete(productId: $productId, variantIds: $variantIds) {
        product {
          id
          title
        }
        userErrors {
          field
          message
        }
      }
    }
  `;

  try {
    // Shopify Admin client returns a Response, so you MUST parse JSON
    const response = await admin.graphql({
      query: deleteMutation,
      variables: { productId, variantIds }
    });

    const delData = await response.json();

    if (delData.errors) {
      // GraphQL syntax or schema errors
      console.error("GraphQL top-level errors:", delData.errors);
    } else if (
      delData?.data?.productVariantsBulkDelete?.userErrors?.length
    ) {
      console.error(
        "Variant delete userErrors:",
        delData.data.productVariantsBulkDelete.userErrors
      );
    } else {
      console.log(
        "Deleted variant IDs:",
        delData.data.productVariantsBulkDelete.deletedVariantIds
      );
    }
  } catch (err) {
    console.error("GraphQL delete error:", err);
  }

}

/**
 * Deactivate existing Shopify automatic discounts for a bundle/break (by title containing [Bundle X])
 * Used before creating new discounts on Bundle AI update, and when deleting collections.
 */
function buildDiscountTitleSuffix(discountTag, id) {
  if (id == null) return '';
  const tag = (discountTag && String(discountTag).trim()) || 'Bundle';
  return ` [${tag} ${id}]`;
}

export async function deleteShopifyAutomaticDiscountsForBundle(admin, bundleId, bundleTitle = null, discountTag = 'Bundle') {
  if (bundleId == null) return;
  try {
    const query = `
      query FindDiscounts($query: String!) {
        automaticDiscountNodes(first: 50, query: $query) {
          nodes { id }
        }
      }
    `;

    const tag = (discountTag && String(discountTag).trim()) || 'Bundle';
    const searchTerms = new Set([`Bundle ${bundleId}`]); // legacy + static bundles
    // Also delete discounts for the requested tag (e.g. Break / BundleAI)
    searchTerms.add(`${tag} ${bundleId}`);
    // Free shipping / free gift discounts historically did not include the suffix.
    // If caller provides bundleTitle, also clean those up by exact title (with and without suffix).
    if (bundleTitle && typeof bundleTitle === 'string' && bundleTitle.trim()) {
      const t = bundleTitle.trim().replace(/"/g, '\\"');
      searchTerms.add(`title:"${t} - Free Shipping"`);
      searchTerms.add(`title:"${t} - Free Gift"`);
      const suffix = buildDiscountTitleSuffix(tag, bundleId).replace(/"/g, '\\"');
      searchTerms.add(`title:"${t}${suffix} - Free Shipping"`);
      searchTerms.add(`title:"${t}${suffix} - Free Gift"`);
    }

    const allNodes = [];
    for (const term of searchTerms) {
      try {
        const resp = await admin.graphql(query, { variables: { query: term } });
        const data = await resp.json();
        const nodes = data?.data?.automaticDiscountNodes?.nodes || [];
        allNodes.push(...nodes);
      } catch (e) {
        console.warn('Failed to query automaticDiscountNodes for term:', term, e?.message);
      }
    }

    const nodes = Array.from(new Map(allNodes.map((n) => [n.id, n])).values());
    if (nodes.length === 0) return;
    for (const node of nodes) {
      try {
        // Prefer delete over deactivate because Shopify requires automatic discount titles to be globally unique
        // even for inactive/expired discounts. Deleting avoids "Title must be unique" errors on re-create.
        const deleteMutation = `
          mutation DeleteDiscount($id: ID!) {
            discountAutomaticDelete(id: $id) {
              deletedAutomaticDiscountId
              userErrors { field message }
            }
          }
        `;
        const delResp = await admin.graphql(deleteMutation, { variables: { id: node.id } });
        const delData = await delResp.json();
        const userErrors = delData?.data?.discountAutomaticDelete?.userErrors || [];
        if (userErrors.length > 0) {
          console.warn('discountAutomaticDelete userErrors:', userErrors);
          throw new Error(userErrors.map((e) => e.message).join(', '));
        }
        console.log(`Deleted old discount ${node.id} for ${tag} ${bundleId}`);
      } catch (e) {
        // Fallback to deactivation if delete is not allowed (permissions / older API behavior)
        try {
          const deactivateMutation = `
            mutation DeactivateDiscount($id: ID!) {
              discountAutomaticDeactivate(id: $id) {
                automaticDiscountNode { id }
                userErrors { field message }
              }
            }
          `;
          await admin.graphql(deactivateMutation, { variables: { id: node.id } });
          console.log(`Deactivated old discount ${node.id} for ${tag} ${bundleId}`);
        } catch (e2) {
          console.warn('Failed to delete/deactivate discount', node.id, e2?.message || e?.message);
        }
      }
    }
  } catch (err) {
    console.warn('deleteShopifyAutomaticDiscountsForBundle:', err?.message);
  }
}

/**
 * Delete a product from Shopify Admin.
 */
export async function deleteShopifyProduct(admin, productId) {
  if (!productId) return;
  try {
    const id = String(productId).startsWith('gid://') ? productId : `gid://shopify/Product/${productId}`;
    const mutation = `
      mutation productDelete($input: ProductDeleteInput!) {
        productDelete(input: $input) {
          deletedProductId
          userErrors { field message }
        }
      }
    `;
    const resp = await admin.graphql(mutation, { variables: { input: { id } } });
    const data = await resp.json();
    const errs = data?.data?.productDelete?.userErrors || [];
    if (errs.length > 0) {
      console.warn('productDelete userErrors:', errs);
    } else {
      console.log('Deleted Shopify product:', id);
    }
  } catch (err) {
    console.warn('deleteShopifyProduct:', err?.message);
  }
}

/**
 * Create quantity-based automatic discounts for bundle products
 * Creates separate discount for each tier (Buy 2, Buy 3, Buy 4)
 * @param {object} admin - Shopify admin API
 * @param {string} productId - Bundle product ID (used for static/break)
 * @param {string} bundleTitle - Bundle title
 * @param {object} quantityDiscounts - { discount2, discount3, discount4 }
 * @param {string[]} [sourceProductIds] - For AI bundle: specific product IDs from AI strategies. When provided, discount targets these products instead of bundle product.
 * @param {number} [bundleId] - Bundle ID for unique discount title (avoids "Title must be unique" on update).
 * @param {object} [bundleFlags] - Bundle flags; when freeShipping is true, discount Combinations will include shippingDiscounts.
 */
async function createQuantityDiscounts(admin, productId, bundleTitle, quantityDiscounts = {}, sourceProductIds = null, bundleId = null, bundleFlags = null) {
  try {
    // Unique title per bundle/tier so updates don't conflict with existing discounts
    const discountTag = bundleFlags?.isBreak === true ? 'Break' : (bundleFlags?.isAi === true ? 'BundleAI' : 'Bundle');
    const titleSuffix = buildDiscountTitleSuffix(discountTag, bundleId);
    // Extract discount values and type from the quantityDiscounts object (Break can have discountType per tier)
    const tiers = Object.entries(quantityDiscounts)
      .filter(([key]) => /^discount\d+$/.test(key))
      .map(([key, discount]) => {
        const match = key.match(/discount(\d+)/);
        const quantity = match ? parseInt(match[1], 10) : null;
        if (!quantity || (discount !== 0 && !Number(discount))) return null;
        const discountType = (quantityDiscounts[`${key}Type`] || 'percent').toLowerCase();
        const isFixed = discountType === 'fixed' || discountType === 'fixed_amount' || discountType === 'flat';
        return { quantity, discount: Number(discount), discountType: isFixed ? 'fixed' : 'percent' };
      })
      .filter(t => t && t.discount > 0);

    // If no valid discounts, exit early
    if (tiers.length === 0) {
      console.log(`No quantity discounts configured for ${bundleTitle}`);
      return null;
    }

    // AI bundle: target specific source products; else target bundle product
    // For Admin visibility + consistency, include the created Bundle AI product as well.
    let productIdsToTarget = (sourceProductIds && Array.isArray(sourceProductIds) && sourceProductIds.length > 0)
      ? sourceProductIds
      : [productId];
    if (bundleFlags?.isAi === true && Array.isArray(sourceProductIds) && sourceProductIds.length > 0) {
      productIdsToTarget = Array.from(new Set([...(sourceProductIds || []), productId].filter(Boolean)));
    }

    console.log(`Creating ${tiers.length} quantity discount(s) for ${bundleTitle} (${productIdsToTarget.length} target product(s))`);

    const isBreak = bundleFlags?.isBreak === true; // Break only – static & AI never set this

    async function findAutomaticDiscountNodeIdByExactTitle(title) {
      // IMPORTANT: Shopify discount search is not guaranteed to return exact-title match as the first node.
      // We must fetch multiple nodes + compare returned title client-side.
      const query = `
        query FindDiscountByTitle($query: String!) {
          automaticDiscountNodes(first: 25, query: $query) {
            nodes {
              id
              automaticDiscount {
                __typename
                ... on DiscountAutomaticBasic { title }
                ... on DiscountAutomaticFreeShipping { title }
                ... on DiscountAutomaticBxgy { title }
              }
            }
          }
        }
      `;
      const q = `title:"${String(title).replace(/"/g, '\\"')}"`;
      const resp = await admin.graphql(query, { variables: { query: q } });
      const data = await resp.json();
      const nodes = data?.data?.automaticDiscountNodes?.nodes || [];
      const match = nodes.find((n) => n?.automaticDiscount?.title === title && n?.automaticDiscount?.__typename === 'DiscountAutomaticBasic');
      return match?.id || null;
    }
    async function findAutomaticDiscountNodeIdByTitleContains(token) {
      if (!token) return null;
      const query = `
        query FindDiscountByTitleToken($query: String!) {
          automaticDiscountNodes(first: 50, query: $query) {
            nodes {
              id
              automaticDiscount {
                __typename
                ... on DiscountAutomaticBasic { title }
              }
            }
          }
        }
      `;
      const q = `title:"${String(token).replace(/"/g, '\\"')}"`;
      const resp = await admin.graphql(query, { variables: { query: q } });
      const data = await resp.json();
      const nodes = data?.data?.automaticDiscountNodes?.nodes || [];
      const match = nodes.find(
        (n) =>
          n?.automaticDiscount?.__typename === 'DiscountAutomaticBasic' &&
          String(n?.automaticDiscount?.title || '').includes(token),
      );
      return match?.id || null;
    }
    async function findAutomaticDiscountNodeIdByTitleFragments(baseToken, fragments = []) {
      if (!baseToken) return null;
      const query = `
        query FindDiscountByTitleFragments($query: String!) {
          automaticDiscountNodes(first: 100, query: $query) {
            nodes {
              id
              automaticDiscount {
                __typename
                ... on DiscountAutomaticBasic { title }
              }
            }
          }
        }
      `;
      const q = `title:"${String(baseToken).replace(/"/g, '\\"')}"`;
      const resp = await admin.graphql(query, { variables: { query: q } });
      const data = await resp.json();
      const nodes = data?.data?.automaticDiscountNodes?.nodes || [];
      const normalizedFragments = (fragments || []).map((f) => String(f || '').toLowerCase()).filter(Boolean);
      const match = nodes.find((n) => {
        if (n?.automaticDiscount?.__typename !== 'DiscountAutomaticBasic') return false;
        const t = String(n?.automaticDiscount?.title || '').toLowerCase();
        if (!t.includes(String(baseToken).toLowerCase())) return false;
        return normalizedFragments.every((f) => t.includes(f));
      });
      return match?.id || null;
    }
    async function findFallbackBreakTierDiscountNodeId(tierQuantity) {
      const query = `
        query FindFallbackBreakTierDiscount($query: String!) {
          automaticDiscountNodes(first: 100, query: $query) {
            nodes {
              id
              automaticDiscount {
                __typename
                ... on DiscountAutomaticBasic { title }
              }
            }
          }
        }
      `;
      const q = `title:"Buy ${tierQuantity} Get"`;
      const resp = await admin.graphql(query, { variables: { query: q } });
      const data = await resp.json();
      const nodes = data?.data?.automaticDiscountNodes?.nodes || [];
      const match = nodes.find((n) => {
        if (n?.automaticDiscount?.__typename !== 'DiscountAutomaticBasic') return false;
        const t = String(n?.automaticDiscount?.title || '').toLowerCase();
        return t.includes(`buy ${tierQuantity} get`) && t.includes('break');
      });
      return match?.id || null;
    }
    async function findAnyActiveBasicDiscountNodeId() {
      const query = `
        query FindAnyActiveBasicDiscount($query: String!) {
          automaticDiscountNodes(first: 100, query: $query) {
            nodes {
              id
              automaticDiscount {
                __typename
                ... on DiscountAutomaticBasic { title status }
              }
            }
          }
        }
      `;
      const resp = await admin.graphql(query, { variables: { query: 'status:active' } });
      const data = await resp.json();
      const nodes = data?.data?.automaticDiscountNodes?.nodes || [];
      const basic = nodes.filter((n) => n?.automaticDiscount?.__typename === 'DiscountAutomaticBasic');
      const preferred = basic.find((n) => {
        const t = String(n?.automaticDiscount?.title || '').toLowerCase();
        return t.includes('break') || (t.includes('buy') && t.includes('get'));
      });
      return (preferred || basic[0])?.id || null;
    }

    const createDiscountMutation = `
      mutation CreateQuantityDiscount($discount: DiscountAutomaticBasicInput!) {
        discountAutomaticBasicCreate(automaticBasicDiscount: $discount) {
          automaticDiscountNode {
            id
            automaticDiscount {
              ... on DiscountAutomaticBasic {
                title
                startsAt
                status
              }
            }
          }
          userErrors {
            field
            message
          }
        }
      }
    `;
    const updateDiscountMutation = `
      mutation UpdateQuantityDiscount($id: ID!, $discount: DiscountAutomaticBasicInput!) {
        discountAutomaticBasicUpdate(id: $id, automaticBasicDiscount: $discount) {
          automaticDiscountNode { id }
          userErrors { field message }
        }
      }
    `;
    const purchaseTypeBoth = isBreak || bundleFlags?.isAi === true;

    const tierResults = await Promise.all(
      tiers.map(async (tier) => {
        try {
          const tierSuffix = (isBreak && bundleId != null) ? ` Tier ${tier.quantity}` : '';
          const isFixedAmount = tier.discountType === 'fixed';
          const customerGets = {
            value: isFixedAmount
              ? { discountAmount: { amount: String(Number(tier.discount).toFixed(2)), appliesOnEachItem: false } }
              : { percentage: tier.discount / 100 },
            items: { products: { productsToAdd: productIdsToTarget } },
            ...(purchaseTypeBoth && { appliesOnOneTimePurchase: true, appliesOnSubscription: true })
          };
          const discountInput = {
            title: isFixedAmount
              ? `${bundleTitle}${titleSuffix}${tierSuffix} - Buy ${tier.quantity} Get $${Number(tier.discount).toFixed(2)} Off`
              : `${bundleTitle}${titleSuffix}${tierSuffix} - Buy ${tier.quantity} Get ${tier.discount}% Off`,
            startsAt: new Date().toISOString(),
            customerGets,
            minimumRequirement: {
              quantity: { greaterThanOrEqualToQuantity: tier.quantity.toString() }
            },
            ...(bundleFlags?.freeShipping === true && {
              // Allow product-discount stacking (user request) while keeping the existing
              // behavior for order discounts and shipping discounts.
              combinesWith: { orderDiscounts: false, productDiscounts: true, shippingDiscounts: true }
            })
          };
          // Upsert: update existing discount with same title; else create new.
          const existingId = await findAutomaticDiscountNodeIdByExactTitle(discountInput.title);
          console.log(`[discount upsert] ${discountTag} ${bundleId ?? ''} tier=${tier.quantity} title="${discountInput.title}" matchId=${existingId || 'none'}`);
          let didUpdate = false;
          let payload = null;
          if (existingId) {
            const updResp = await admin.graphql(updateDiscountMutation, { variables: { id: existingId, discount: discountInput } });
            const updData = await updResp.json();
            payload = updData?.data?.discountAutomaticBasicUpdate;
            const errs = payload?.userErrors || [];
            // Some shops return "Discount does not exist" even if search matched a node (stale index / wrong type).
            // In that case, fall back to create.
            const notFound = errs.some((e) => String(e?.message || '').toLowerCase().includes('discount does not exist'));
            if (errs.length === 0) {
              didUpdate = true;
            } else if (notFound) {
              payload = null; // will create below
            } else {
              console.error(`❌ Failed to update discount for tier ${tier.quantity}:`, errs);
              return null;
            }
          }
          if (!didUpdate) {
            const createResp = await admin.graphql(createDiscountMutation, { variables: { discount: discountInput } });
            const createData = await createResp.json();
            payload = createData?.data?.discountAutomaticBasicCreate;
            const errs = payload?.userErrors || [];
            if (errs.length > 0) {
              const hasOverlap = errs.some((e) => String(e?.message || '').toLowerCase().includes('overlaps with that of another price rule'));
              if (hasOverlap) {
                const overlapId = await findAutomaticDiscountNodeIdByTitleFragments(
                  bundleTitle,
                  [`Buy ${tier.quantity} Get`],
                );
                const fallbackOverlapId = overlapId || await findFallbackBreakTierDiscountNodeId(tier.quantity);
                const anyActiveId = fallbackOverlapId || await findAnyActiveBasicDiscountNodeId();
                if (anyActiveId) {
                  const updResp2 = await admin.graphql(updateDiscountMutation, { variables: { id: anyActiveId, discount: discountInput } });
                  const updData2 = await updResp2.json();
                  const payload2 = updData2?.data?.discountAutomaticBasicUpdate;
                  const errs2 = payload2?.userErrors || [];
                  if (errs2.length === 0) {
                    payload = payload2;
                    didUpdate = true;
                    console.log(`[discount overlap fallback] Updated existing basic discount id=${anyActiveId}`);
                  } else {
                    console.error(`❌ Failed overlap fallback update for tier ${tier.quantity}:`, errs2);
                    return null;
                  }
                } else {
                  console.error(`❌ Failed to create discount for tier ${tier.quantity}:`, errs);
                  return null;
                }
              } else {
                console.error(`❌ Failed to create discount for tier ${tier.quantity}:`, errs);
                return null;
              }
            }
          }
          const discountNode = payload?.automaticDiscountNode;
          if (discountNode) {
            const label = isFixedAmount ? `$${Number(tier.discount).toFixed(2)}` : `${tier.discount}%`;
            console.log(`✅ ${didUpdate ? 'Updated' : 'Created'}: Buy ${tier.quantity} Get ${label} Off (ID: ${discountNode.id})`);
          }
          return discountNode;
        } catch (tierError) {
          console.error(`Error creating discount for tier ${tier.quantity}:`, tierError.message);
          return null;
        }
      })
    );
    const createdDiscounts = tierResults.filter(Boolean);

    // Return created discounts or null if none were created
    if (createdDiscounts.length > 0) {
      console.log(`✅ Successfully created ${createdDiscounts.length} quantity discount(s) for ${bundleTitle}`);
      return createdDiscounts;
    } else {
      console.warn(`⚠️ No quantity discounts were created for ${bundleTitle}`);
      return null;
    }

  } catch (error) {
    console.error("Failed to create quantity discounts:", error.message);
    console.error("Stack trace:", error.stack);
    return null;
  }
}

/**
 * Create subscription selling plan
 *
 * @param {Object} admin         - Shopify admin client
 * @param {string} bundleTitle   - Title used for the selling plan group name
 * @param {string|string[]} productId - Single product GID or array of GIDs to attach the plan to.
 *                                     For Bundle AI, pass the actual source product IDs so the
 *                                     subscription appears on each individual product, not on the
 *                                     generated bundle product.
 * @param {Object} bundleFlags   - Feature flags (subscribeEnabled, subscribePercentSavings, …)
 * @param {number|string} bundleId - DB bundle id used to build a STABLE merchantCode so repeated
 *                                   saves always produce the same code and never create duplicates.
 */
async function createSubscriptionPlan(admin, bundleTitle, productId, bundleFlags, bundleId = null) {
  if (bundleFlags?.subscribeEnabled !== true) return;

  // Normalise productId → always an array of GIDs
  const productIds = Array.isArray(productId)
    ? productId.filter(Boolean)
    : productId
      ? [productId]
      : [];

  if (productIds.length === 0) {
    console.warn("createSubscriptionPlan: no valid productId(s) provided, skipping.");
    return;
  }

  // Build a STABLE merchantCode so re-saves don't create duplicate selling plan groups.
  // Format: "bundle-subscription-{bundleId}" when bundleId is available.
  // Falls back to a timestamp only when bundleId is missing (first-time creation without DB id).
  const stableMerchantCode = bundleId != null
    ? `bundle-subscription-${bundleId}`
    : `bundle-subscription-${Date.now()}`;

  try {
    // Step 1: Check existing selling plans on the FIRST target product.
    // All target products share the same selling plan group (same merchantCode), so checking
    // any one of them is sufficient to detect whether the group already exists.
    const query = `
      query GetSPG($id: ID!) {
        product(id: $id) {
          sellingPlanGroups(first: 10) {
            edges {
              node {
                id
                name
                merchantCode
              }
            }
          }
        }
      }
    `;

    const queryResp = await admin.graphql(query, { variables: { id: productIds[0] } });
    const queryData = await queryResp.json();
    const existingSPGs = queryData?.data?.product?.sellingPlanGroups?.edges || [];

    // Step 2: Skip creation if the EXACT same merchantCode already exists on this product.
    // Previously this checked only the prefix ("bundle-subscription-"), which caused every
    // re-save to skip creation even when a different bundle's plan was attached.
    const existingGroup = existingSPGs.find(edge => edge.node.merchantCode === stableMerchantCode)?.node;
    if (existingGroup?.id) {
      // Recreate the group to guarantee pricing policy matches current subscribePercentSavings.
      // This also repairs older groups created without pricing policy.
      try {
        const deleteMutation = `
          mutation DeleteSPG($id: ID!) {
            sellingPlanGroupDelete(id: $id) {
              deletedSellingPlanGroupId
              userErrors { field message }
            }
          }
        `;
        const deleteResp = await admin.graphql(deleteMutation, { variables: { id: existingGroup.id } });
        const deleteData = await deleteResp.json();
        const deleteErrors = deleteData?.data?.sellingPlanGroupDelete?.userErrors || [];
        if (deleteErrors.length > 0) {
          console.error("Selling plan delete errors:", deleteErrors);
          console.log(`Subscription plan "${stableMerchantCode}" already exists and could not be recreated; keeping existing plan.`);
          return;
        }
        console.log(`♻️ Recreating subscription plan group "${stableMerchantCode}" to sync latest discount.`);
      } catch (deleteErr) {
        console.error("Failed deleting existing selling plan group", deleteErr);
        console.log(`Subscription plan "${stableMerchantCode}" already exists; keeping existing plan.`);
        return;
      }
    }

    // Step 3: Create new selling plan group and attach ALL target products at once.
    const spMutation = `
      mutation CreateSPG($input: SellingPlanGroupInput!, $resources: SellingPlanGroupResourceInput) {
        sellingPlanGroupCreate(input: $input, resources: $resources) {
          sellingPlanGroup { id name merchantCode }
          userErrors { field message }
        }
      }
    `;

    const spInput = {
      name: `${bundleTitle} Subscription`,
      merchantCode: stableMerchantCode,
      options: ["Delivery every"],
      position: 1,
      sellingPlansToCreate: [
        {
          name: "Every month",
          options: ["1 month"],
          position: 1,
          category: "SUBSCRIPTION",
          billingPolicy: { recurring: { interval: "MONTH", intervalCount: 1 } },
          deliveryPolicy: { recurring: { interval: "MONTH", intervalCount: 1 } },
        }
      ]
    };

    if (typeof bundleFlags?.subscribePercentSavings === "number" && bundleFlags.subscribePercentSavings > 0) {
      const pct = Math.min(100, Math.max(0, bundleFlags.subscribePercentSavings));
      spInput.sellingPlansToCreate[0].pricingPolicies = [
        {
          fixed: {
            adjustmentType: "PERCENTAGE",
            adjustmentValue: { percentage: pct }
          }
        }
      ];
    }

    // Attach the plan to all target products in one API call.
    const spResources = { productIds };
    const spResp = await admin.graphql(spMutation, { variables: { input: spInput, resources: spResources } });
    const spData = await spResp.json();

    if (spData?.data?.sellingPlanGroupCreate?.userErrors?.length) {
      console.error("Selling plan create errors:", spData.data.sellingPlanGroupCreate.userErrors);
    } else {
      const createdGroup = spData?.data?.sellingPlanGroupCreate?.sellingPlanGroup;
      console.log(`✅ Subscription selling plan group created: "${createdGroup?.merchantCode}" on ${productIds.length} product(s).`);
    }
  } catch (spErr) {
    console.error("Failed creating subscription selling plan group", spErr);
  }
}

/**
 * Remove the bundle subscription selling plan group from Shopify when a bundle is deleted.
 * Uses merchantCode `bundle-subscription-{bundleId}` (same as createSubscriptionPlan).
 * For bundle-ai, the group is attached to source products — deleting the group removes the plan from those products.
 *
 * @param {object} admin - Shopify admin client
 * @param {number} bundleId - Prisma bundle id
 * @param {object} bundle - Row with bundleType, bundleAiProduct, shopifyBundleProductId, subscribeEnabled (optional)
 */
export async function deleteBundleSubscriptionSellingPlan(admin, bundleId, bundle) {
  if (bundleId == null || !admin) return;
  const merchantCode = `bundle-subscription-${bundleId}`;

  /** @type {string[]} */
  const probeProductIds = [];
  const bt = bundle?.bundleType;
  const rawAi = bundle?.bundleAiProduct;

  if (bt === "ai" && rawAi) {
    let arr = [];
    if (Array.isArray(rawAi)) arr = rawAi;
    else if (typeof rawAi === "string") {
      try {
        arr = JSON.parse(rawAi || "[]");
      } catch (_) {
        arr = [];
      }
    } else if (typeof rawAi === "object") {
      arr = [rawAi];
    }
    for (const p of arr) {
      const gid = p?.id || p?.shopifyId;
      if (gid && !probeProductIds.includes(gid)) probeProductIds.push(gid);
    }
  }

  if (bundle?.shopifyBundleProductId && !probeProductIds.includes(bundle.shopifyBundleProductId)) {
    probeProductIds.push(bundle.shopifyBundleProductId);
  }

  if (probeProductIds.length === 0) {
    console.warn(
      "deleteBundleSubscriptionSellingPlan: no product to resolve selling plan group, bundleId=",
      bundleId
    );
    return;
  }

  const query = `
    query GetSPGForDelete($id: ID!) {
      product(id: $id) {
        sellingPlanGroups(first: 50) {
          edges {
            node {
              id
              merchantCode
            }
          }
        }
      }
    }
  `;

  const deleteMutation = `
    mutation DeleteSPGOnBundleDelete($id: ID!) {
      sellingPlanGroupDelete(id: $id) {
        deletedSellingPlanGroupId
        userErrors { field message }
      }
    }
  `;

  try {
    let matchId = null;
    for (const probeProductId of probeProductIds) {
      const queryResp = await admin.graphql(query, { variables: { id: probeProductId } });
      const queryData = await queryResp.json();
      const edges = queryData?.data?.product?.sellingPlanGroups?.edges || [];
      const match = edges.find((e) => e?.node?.merchantCode === merchantCode)?.node;
      if (match?.id) {
        matchId = match.id;
        break;
      }
    }

    if (!matchId) {
      console.log(
        `deleteBundleSubscriptionSellingPlan: no selling plan group "${merchantCode}" on any probe product`
      );
      return;
    }

    const delResp = await admin.graphql(deleteMutation, { variables: { id: matchId } });
    const delData = await delResp.json();
    const errs = delData?.data?.sellingPlanGroupDelete?.userErrors || [];
    if (errs.length > 0) {
      console.warn("deleteBundleSubscriptionSellingPlan userErrors:", errs);
    } else {
      console.log(
        `✅ Removed subscription selling plan group ${matchId} (${merchantCode}) for bundle ${bundleId}`
      );
    }
  } catch (err) {
    console.warn("deleteBundleSubscriptionSellingPlan failed:", err?.message || err);
  }
}

/**
 * Apply bundle subscription discount using Subscription Contract API.
 * Use when subscription is enabled: applies percentSavings to the subscription contract (via draft).
 * Requires write_own_subscription_contracts scope.
 * @param {Object} admin - Shopify Admin API client
 * @param {string} subscriptionContractId - GID of the subscription contract (e.g. gid://shopify/SubscriptionContract/123)
 * @param {number} percentSavings - Discount percentage (0-100)
 * @returns {{ success: boolean, error?: string }}
 */
export async function applyBundleSubscriptionDiscountViaContract(admin, subscriptionContractId, percentSavings) {
  if (!subscriptionContractId || typeof percentSavings !== "number" || percentSavings <= 0) {
    return { success: false, error: "Invalid contract id or percentSavings" };
  }
  const pct = Math.min(100, Math.max(0, percentSavings));
  try {
    const draftQuery = `
      query getContract($id: ID!) {
        subscriptionContract(id: $id) {
          id
          status
          draft { id }
        }
      }
    `;
    const draftResp = await admin.graphql(draftQuery, { variables: { id: subscriptionContractId } });
    const draftData = await draftResp.json();
    const contract = draftData?.data?.subscriptionContract;
    if (!contract) {
      return { success: false, error: "Subscription contract not found" };
    }
    let draftId = contract.draft?.id;
    if (!draftId) {
      const createDraftMutation = `
        mutation subscriptionContractUpdate($contractId: ID!, $contract: SubscriptionContractUpdateInput!) {
          subscriptionContractUpdate(contractId: $contractId, contract: $contract) {
            contract { id draft { id } }
            userErrors { field message }
          }
        }
      `;
      const updateResp = await admin.graphql(createDraftMutation, {
        variables: {
          contractId: subscriptionContractId,
          contract: {},
        },
      });
      const updateData = await updateResp.json();
      const errs = updateData?.data?.subscriptionContractUpdate?.userErrors || [];
      if (errs.length) {
        return { success: false, error: errs.map((e) => e.message).join("; ") };
      }
      draftId = updateData?.data?.subscriptionContractUpdate?.contract?.draft?.id;
    }
    if (!draftId) {
      return { success: false, error: "Could not get or create draft" };
    }
    const discountMutation = `
      mutation subscriptionDraftDiscountAdd($draftId: ID!, $input: SubscriptionManualDiscountInput!) {
        subscriptionDraftDiscountAdd(draftId: $draftId, input: $input) {
          draft { id }
          userErrors { field message }
        }
      }
    `;
    const discountResp = await admin.graphql(discountMutation, {
      variables: {
        draftId,
        input: {
          title: "Bundle subscription savings",
          value: { percentage: pct },
          recurringCycleLimit: null,
          entitledLines: { all: true },
        },
      },
    });
    const discountData = await discountResp.json();
    const discountErrs = discountData?.data?.subscriptionDraftDiscountAdd?.userErrors || [];
    if (discountErrs.length) {
      return { success: false, error: discountErrs.map((e) => e.message).join("; ") };
    }
    return { success: true };
  } catch (err) {
    console.error("applyBundleSubscriptionDiscountViaContract:", err);
    return { success: false, error: err?.message || "Unknown error" };
  }
}

/**
 * Create freeShippingGift plan
 */
function toProductGid(id) {
  if (!id) return null;
  const s = String(id).trim();
  if (s.startsWith('gid://shopify/Product/')) return s;
  const num = s.replace(/^gid:\/\/shopify\/Product\//i, '').replace(/\D/g, '') || s;
  return `gid://shopify/Product/${num}`;
}

async function freeShippingGift(admin, bundleTitle, productId, bundleFlags, bundleId = null, discountTag = 'Bundle') {
  if (!bundleFlags?.freeShipping && !bundleFlags?.freeGiftEnabled) {
    return { message: 'no flags enabled' };
  }
  const titleSuffix = buildDiscountTitleSuffix(discountTag, bundleId);
  const freeGiftIdRaw = bundleFlags.freeGiftId;
  const freeGiftId = freeGiftIdRaw ? toProductGid(freeGiftIdRaw) : null;
  const bundleProductGid = productId ? toProductGid(productId) : null;
  // small helper to call different client shapes (official client, older wrappers, etc.)
  async function sendGQL(client, query, variables) {
    // official @shopify/shopify-api Graphql client: client.query({ data: { query, variables } })
    if (typeof client.query === 'function') {
      return await client.query({ data: { query, variables } });
    }
    // some wrappers expose admin.graphql(query, { variables })
    if (typeof client.graphql === 'function') {
      try {
        // try object form first
        return await client.graphql({ data: { query, variables } });
      } catch (e) {
        // fallback to string + vars
        return await client.graphql(query, { variables });
      }
    }
    // some libraries use request()
    if (typeof client.request === 'function') {
      return await client.request({ query, variables });
    }
    throw new Error('Unsupported admin GraphQL client shape. Expected client.query / client.graphql / client.request');
  }

  const results = { freeShippingId: null, freeGiftDiscountId: null, errors: [] };

  try {
    // --- 1) Create automatic free shipping (if requested) ---
    console.log('🚚 freeShippingGift - Checking freeShipping flag:', bundleFlags?.freeShipping);
    if (bundleFlags?.freeShipping === true) {
      console.log('✅ Creating free shipping discount for bundle:', bundleTitle);
      // NOTE:
      // This uses the automatic free-shipping mutation: discountAutomaticFreeShippingCreate
      // Input type: DiscountAutomaticFreeShippingInput. See Shopify docs for examples and fields.
      // If you need the free-shipping to apply only when a specific product is in cart,
      // you can target via minimumRequirement / customer context — adapt as needed.
      const freeShippingGQL = `mutation CreateFreeShipping($input: DiscountAutomaticFreeShippingInput!) {
        discountAutomaticFreeShippingCreate(freeShippingAutomaticDiscount: $input) {
          automaticDiscountNode { id }
          userErrors { field message }
        }
      }`;

      // Example variables: this gives free shipping for carts with quantity >= 1 (adjust minimumRequirement as needed)
      const now = new Date().toISOString();
      // Set endsAt if bundle has endDate - if endDate is in past, set to current time to expire immediately
      let endsAt = undefined;
      if (bundleFlags?.endDate) {
        const endDate = new Date(bundleFlags.endDate);
        const currentDate = new Date();
        // If endDate is in the past, set endsAt to current time to expire immediately
        // Otherwise, set to endDate so discount expires when bundle expires
        endsAt = endDate < currentDate ? now : endDate.toISOString();
      }

      const freeShippingVars = {
        input: {
          title: `${bundleTitle}${titleSuffix} - Free Shipping`,
          startsAt: now,
          ...(endsAt && { endsAt }), // Set endsAt if bundle endDate exists - will expire in Shopify when date passes
          // Purchase type: Both (one-time + subscription)
          appliesOnOneTimePurchase: true,
          appliesOnSubscription: true,
          destination: { all: true },               // apply to all destinations; change if needed
          minimumRequirement: {
            // simplest: require at least 1 item in cart — change to subtotal/quantity or other rules per your needs
            quantity: { greaterThanOrEqualToQuantity: "1" }
          },
          // Note: Free shipping discount class does not allow combinesWith.shippingDiscounts in API
          combinesWith: { orderDiscounts: true, productDiscounts: true }
        }
      };

      // Upsert by exact title (avoid deleting old discounts)
      const findByTitleQuery = `
        query FindDiscountByTitle($query: String!) {
          automaticDiscountNodes(first: 25, query: $query) {
            nodes {
              id
              automaticDiscount {
                __typename
                ... on DiscountAutomaticFreeShipping { title }
                ... on DiscountAutomaticBasic { title }
                ... on DiscountAutomaticBxgy { title }
              }
            }
          }
        }
      `;
      const q = `title:"${String(freeShippingVars.input.title).replace(/"/g, '\\"')}"`;
      let existingNodeId = null;
      try {
        const findResp = await admin.graphql(findByTitleQuery, { variables: { query: q } });
        const findData = await findResp.json();
        const nodes = findData?.data?.automaticDiscountNodes?.nodes || [];
        const match = nodes.find((n) =>
          n?.automaticDiscount?.__typename === 'DiscountAutomaticFreeShipping' &&
          n?.automaticDiscount?.title === freeShippingVars.input.title
        );
        existingNodeId = match?.id || null;
      } catch (e) {
        existingNodeId = null;
      }
      console.log(`[free shipping upsert] ${discountTag} ${bundleId ?? ''} title="${freeShippingVars.input.title}" matchId=${existingNodeId || 'none'}`);

      const freeShippingUpdateGQL = `mutation UpdateFreeShipping($id: ID!, $input: DiscountAutomaticFreeShippingInput!) {
        discountAutomaticFreeShippingUpdate(id: $id, freeShippingAutomaticDiscount: $input) {
          automaticDiscountNode { id }
          userErrors { field message }
        }
      }`;

      let usedUpdate = false;
      let respFS = null;
      async function findAnyActiveFreeShippingNodeId() {
        const respAny = await admin.graphql(findByTitleQuery, { variables: { query: 'status:active' } });
        const dataAny = await respAny.json();
        const nodesAny = dataAny?.data?.automaticDiscountNodes?.nodes || [];
        const fs = nodesAny.filter((n) => n?.automaticDiscount?.__typename === 'DiscountAutomaticFreeShipping');
        const preferred = fs.find((n) => String(n?.automaticDiscount?.title || '').toLowerCase().includes('break'));
        return (preferred || fs[0])?.id || null;
      }
      if (existingNodeId) {
        respFS = await sendGQL(admin, freeShippingUpdateGQL, { id: existingNodeId, input: freeShippingVars.input });
        usedUpdate = true;
      } else {
        respFS = await sendGQL(admin, freeShippingGQL, freeShippingVars);
      }
      // Remix/Shopify admin.graphql returns a Response — parse with .json() first
      const parsedFS = typeof respFS?.json === 'function' ? await respFS.json() : respFS;
      const dataFS = (parsedFS?.body?.data ?? parsedFS?.data ?? parsedFS) || {};
      let payloadFS = usedUpdate ? dataFS.discountAutomaticFreeShippingUpdate : dataFS.discountAutomaticFreeShippingCreate;
      const errs = payloadFS?.userErrors || [];
      const notFound = errs.some((e) => String(e?.message || '').toLowerCase().includes('discount does not exist'));
      if (usedUpdate && errs.length && notFound) {
        // fallback to create if update failed due to stale/mismatched id
        const respCreate = await sendGQL(admin, freeShippingGQL, freeShippingVars);
        const parsedCreate = typeof respCreate?.json === 'function' ? await respCreate.json() : respCreate;
        const dataCreate = (parsedCreate?.body?.data ?? parsedCreate?.data ?? parsedCreate) || {};
        payloadFS = dataCreate.discountAutomaticFreeShippingCreate;
      }
      if (payloadFS?.userErrors?.length) {
        const fsErrs = payloadFS.userErrors || [];
        const hasOverlap = fsErrs.some((e) => String(e?.message || '').toLowerCase().includes('overlaps with that of another price rule'));
        if (hasOverlap) {
          const overlapToken = bundleTitle;
          try {
            const findResp2 = await admin.graphql(findByTitleQuery, { variables: { query: `title:"${String(overlapToken).replace(/"/g, '\\"')}"` } });
            const findData2 = await findResp2.json();
            const nodes2 = findData2?.data?.automaticDiscountNodes?.nodes || [];
            const match2 = nodes2.find((n) =>
              n?.automaticDiscount?.__typename === 'DiscountAutomaticFreeShipping' &&
              String(n?.automaticDiscount?.title || '').toLowerCase().includes(String(bundleTitle || '').toLowerCase()) &&
              String(n?.automaticDiscount?.title || '').toLowerCase().includes('free shipping'),
            );
            const overlapId = match2?.id || null;
            let retryTargetId = overlapId;
            if (!retryTargetId) {
              const findResp3 = await admin.graphql(findByTitleQuery, { variables: { query: `title:"Free Shipping"` } });
              const findData3 = await findResp3.json();
              const nodes3 = findData3?.data?.automaticDiscountNodes?.nodes || [];
              const anyBreakFs = nodes3.find((n) =>
                n?.automaticDiscount?.__typename === 'DiscountAutomaticFreeShipping' &&
                String(n?.automaticDiscount?.title || '').toLowerCase().includes('break'),
              );
              retryTargetId = anyBreakFs?.id || null;
            }
            if (!retryTargetId) {
              retryTargetId = await findAnyActiveFreeShippingNodeId();
            }
            if (retryTargetId) {
              const retryUpd = await sendGQL(admin, freeShippingUpdateGQL, { id: retryTargetId, input: freeShippingVars.input });
              const parsedRetry = typeof retryUpd?.json === 'function' ? await retryUpd.json() : retryUpd;
              const dataRetry = (parsedRetry?.body?.data ?? parsedRetry?.data ?? parsedRetry) || {};
              const payloadRetry = dataRetry.discountAutomaticFreeShippingUpdate;
              if (!payloadRetry?.userErrors?.length && payloadRetry?.automaticDiscountNode?.id) {
                console.log('✅ Free shipping discount updated successfully (overlap fallback):', payloadRetry.automaticDiscountNode.id);
                results.freeShippingId = payloadRetry.automaticDiscountNode.id;
              } else {
                console.error('❌ Free shipping discount creation errors:', fsErrs);
                results.errors.push({ freeShipping: fsErrs });
              }
            } else {
              console.error('❌ Free shipping discount creation errors:', fsErrs);
              results.errors.push({ freeShipping: fsErrs });
            }
          } catch (fsFallbackErr) {
            console.error('❌ Free shipping overlap fallback failed:', fsFallbackErr);
            results.errors.push({ freeShipping: fsErrs });
          }
        } else {
          console.error('❌ Free shipping discount creation errors:', fsErrs);
          results.errors.push({ freeShipping: fsErrs });
        }
      } else if (payloadFS?.automaticDiscountNode?.id) {
        console.log(`✅ Free shipping discount ${usedUpdate ? 'updated' : 'created'} successfully:`, payloadFS.automaticDiscountNode.id);
        results.freeShippingId = payloadFS.automaticDiscountNode.id;
      } else {
        console.warn('⚠️ Free shipping discount creation - unexpected response:', payloadFS, 'raw data:', JSON.stringify(dataFS).slice(0, 500));
      }
    }

    // --- 2) Create automatic Buy X Get Y (BXGY) for the free gift (if requested) ---
    if (bundleFlags?.freeGiftEnabled === true) {
      if (!freeGiftId) {
        console.warn('⚠️ Free gift discount skipped: freeGiftId missing or invalid', { freeGiftIdRaw: bundleFlags.freeGiftId });
        results.errors.push({ freeGift: 'freeGiftId is required when freeGiftEnabled is true' });
      } else if (!bundleProductGid) {
        console.warn('⚠️ Free gift discount skipped: bundle product ID missing', { productId });
        results.errors.push({ freeGift: 'Bundle product ID is required to create free gift discount' });
      } else {
        console.log('🎁 Creating free gift (BXGY) discount for bundle:', bundleTitle, { bundleProductGid, freeGiftId });
        const bxgyGQL = `mutation CreateBxgy($automaticBxgyDiscount: DiscountAutomaticBxgyInput!) {
          discountAutomaticBxgyCreate(automaticBxgyDiscount: $automaticBxgyDiscount) {
            automaticDiscountNode { id }
            userErrors { field message }
          }
        }`;

        const now = new Date().toISOString();
        let endsAt = undefined;
        if (bundleFlags?.endDate) {
          const endDate = new Date(bundleFlags.endDate);
          const currentDate = new Date();
          endsAt = endDate < currentDate ? now : endDate.toISOString();
        }

        const bxgyVars = {
          automaticBxgyDiscount: {
            title: `${bundleTitle}${titleSuffix} - Free Gift`,
            startsAt: now,
            ...(endsAt && { endsAt }),
            // Customer buys → Purchase type: Both (one-time + subscription) via DiscountCustomerBuysInput
            customerBuys: {
              isOneTimePurchase: true,
              isSubscription: true,
              items: {
                products: {
                  productsToAdd: [bundleProductGid]
                }
              },
              value: { quantity: "1" }
            },
            customerGets: {
              items: {
                products: {
                  productsToAdd: [freeGiftId]
                }
              },
              value: {
                discountOnQuantity: {
                  quantity: "1",
                  effect: { percentage: 1 }
                }
              }
            },
            // When free shipping enabled: Combinations → only Shipping discount enabled (baki disable)
            ...(bundleFlags?.freeShipping === true && {
              combinesWith: { orderDiscounts: false, productDiscounts: false, shippingDiscounts: true }
            })
          }
        };

        try {
          const findBxgyByTitleQuery = `
            query FindBxgyByTitle($query: String!) {
              automaticDiscountNodes(first: 50, query: $query) {
                nodes {
                  id
                  automaticDiscount {
                    __typename
                    ... on DiscountAutomaticBxgy { title }
                  }
                }
              }
            }
          `;
          const bxgyUpdateGQL = `mutation UpdateBxgy($id: ID!, $automaticBxgyDiscount: DiscountAutomaticBxgyInput!) {
            discountAutomaticBxgyUpdate(id: $id, automaticBxgyDiscount: $automaticBxgyDiscount) {
              automaticDiscountNode { id }
              userErrors { field message }
            }
          }`;

          const bxgyTitle = bxgyVars.automaticBxgyDiscount.title;
          const bxgyExactQ = `title:"${String(bxgyTitle).replace(/"/g, '\\"')}"`;
          let existingBxgyId = null;
          try {
            const findResp = await admin.graphql(findBxgyByTitleQuery, { variables: { query: bxgyExactQ } });
            const findData = await findResp.json();
            const nodes = findData?.data?.automaticDiscountNodes?.nodes || [];
            const exact = nodes.find((n) =>
              n?.automaticDiscount?.__typename === 'DiscountAutomaticBxgy' &&
              n?.automaticDiscount?.title === bxgyTitle
            );
            existingBxgyId = exact?.id || null;
          } catch (e) {
            existingBxgyId = null;
          }

          let usedUpdateBxgy = false;
          let respGX = null;
          if (existingBxgyId) {
            respGX = await sendGQL(admin, bxgyUpdateGQL, { id: existingBxgyId, automaticBxgyDiscount: bxgyVars.automaticBxgyDiscount });
            usedUpdateBxgy = true;
          } else {
            respGX = await sendGQL(admin, bxgyGQL, bxgyVars);
          }

          const parsedGX = typeof respGX?.json === 'function' ? await respGX.json() : respGX;
          const dataGX = (parsedGX?.body?.data ?? parsedGX?.data ?? parsedGX) || {};
          let payloadGX = usedUpdateBxgy ? dataGX.discountAutomaticBxgyUpdate : dataGX.discountAutomaticBxgyCreate;

          if (payloadGX?.userErrors?.length) {
            const gxErrs = payloadGX.userErrors || [];
            const hasOverlap = gxErrs.some((e) => String(e?.message || '').toLowerCase().includes('overlaps with that of another price rule'));
            if (hasOverlap) {
              let overlapBxgyId = null;
              try {
                const findResp2 = await admin.graphql(findBxgyByTitleQuery, { variables: { query: `title:"${String(bundleTitle).replace(/"/g, '\\"')}"` } });
                const findData2 = await findResp2.json();
                const nodes2 = findData2?.data?.automaticDiscountNodes?.nodes || [];
                const match2 = nodes2.find((n) =>
                  n?.automaticDiscount?.__typename === 'DiscountAutomaticBxgy' &&
                  String(n?.automaticDiscount?.title || '').toLowerCase().includes(String(bundleTitle || '').toLowerCase()) &&
                  String(n?.automaticDiscount?.title || '').toLowerCase().includes('free gift')
                );
                overlapBxgyId = match2?.id || null;
                if (!overlapBxgyId) {
                  const anyBxgy = nodes2.find((n) => n?.automaticDiscount?.__typename === 'DiscountAutomaticBxgy');
                  overlapBxgyId = anyBxgy?.id || null;
                }
              } catch (e) {
                overlapBxgyId = null;
              }

              if (overlapBxgyId) {
                const retryUpd = await sendGQL(admin, bxgyUpdateGQL, { id: overlapBxgyId, automaticBxgyDiscount: bxgyVars.automaticBxgyDiscount });
                const parsedRetry = typeof retryUpd?.json === 'function' ? await retryUpd.json() : retryUpd;
                const dataRetry = (parsedRetry?.body?.data ?? parsedRetry?.data ?? parsedRetry) || {};
                const payloadRetry = dataRetry.discountAutomaticBxgyUpdate;
                if (!payloadRetry?.userErrors?.length && payloadRetry?.automaticDiscountNode?.id) {
                  results.freeGiftDiscountId = payloadRetry.automaticDiscountNode.id;
                  console.log('✅ Free gift discount updated successfully (overlap fallback):', payloadRetry.automaticDiscountNode.id);
                } else {
                  console.error('❌ Free gift (BXGY) discount creation errors:', gxErrs);
                  results.errors.push({ freeGift: gxErrs });
                }
              } else {
                console.error('❌ Free gift (BXGY) discount creation errors:', gxErrs);
                results.errors.push({ freeGift: gxErrs });
              }
            } else {
              console.error('❌ Free gift (BXGY) discount creation errors:', gxErrs);
              results.errors.push({ freeGift: gxErrs });
            }
          } else if (payloadGX?.automaticDiscountNode?.id) {
            results.freeGiftDiscountId = payloadGX.automaticDiscountNode.id;
            console.log(`✅ Free gift discount ${usedUpdateBxgy ? 'updated' : 'created'} successfully:`, payloadGX.automaticDiscountNode.id);
          } else {
            console.warn('⚠️ Free gift discount - unexpected response:', payloadGX, 'raw:', JSON.stringify(dataGX).slice(0, 300));
          }
        } catch (bxgyErr) {
          console.error('❌ Free gift BXGY mutation failed:', bxgyErr);
          results.errors.push({ freeGift: [{ message: bxgyErr?.message || 'BXGY creation failed' }] });
        }
      }
    }

    return results;
  } catch (err) {
    // bubble up useful debug info
    return { error: true, message: err.message, stack: err.stack, partial: results };
  }
}

/**
 * Publish product to Online Store
 */
async function publishProduct(admin, productId) {
  try {
    const publicationsQuery = `
      query { publications(first: 20) { nodes { id name } } }
    `;

    const pubsResp = await admin.graphql(publicationsQuery);
    const pubsData = await pubsResp.json();
    const onlineStorePub = (pubsData?.data?.publications?.nodes || [])
      .find(p => p?.name === 'Online Store');

    if (onlineStorePub?.id) {
      const publishMutation = `
        mutation PublishProduct($id: ID!, $pubId: ID!) {
          publishablePublish(id: $id, input: { publicationId: $pubId }) {
            userErrors { field message }
          }
        }
      `;

      const pubResp = await admin.graphql(publishMutation, {
        variables: { id: productId, pubId: onlineStorePub.id }
      });
      const pubData = await pubResp.json();

      if (pubData?.data?.publishablePublish?.userErrors?.length) {
        console.error('Publish errors:', pubData.data.publishablePublish.userErrors);
      }
    }
  } catch (pubErr) {
    console.error('Failed to publish product', pubErr);
  }
}

/**
 * Schedule product publication to Online Store
 * Sets the publishOn date in Shopify's Schedule publishing section
 * 
 * @param {Object} admin - Shopify admin client
 * @param {String} productId - Shopify product ID (GID format)
 * @param {Date|String} publishDate - Date when product should be published
 */
async function scheduleProductPublication(admin, productId, publishDate) {
  try {
    console.log(`\n📅 ===== SCHEDULING PRODUCT PUBLICATION =====`);
    console.log(`🆔 Product ID: ${productId}`);
    console.log(`📅 Publish Date: ${publishDate}`);

    // Get Online Store publication
    const publicationsQuery = `
      query { publications(first: 20) { nodes { id name } } }
    `;

    const pubsResp = await admin.graphql(publicationsQuery);
    const pubsData = await pubsResp.json();
    const onlineStorePub = (pubsData?.data?.publications?.nodes || [])
      .find(p => p?.name === 'Online Store');

    if (!onlineStorePub?.id) {
      console.warn('⚠️ Online Store publication not found');
      return { success: false, message: 'Online Store publication not found' };
    }

    // Convert publishDate to ISO string format (DateTime format for Shopify)
    const publishOnDate = new Date(publishDate);
    const publishOnISO = publishOnDate.toISOString();

    console.log(`📅 Formatted Publish Date (ISO): ${publishOnISO}`);
    console.log(`📰 Publication ID: ${onlineStorePub.id}`);

    // First, check if product is already published and unpublish it if needed
    // This ensures the schedule date can be updated properly
    // NOTE: In 2025-01 API, publishedOnPublication is Boolean and requires publicationId arg,
    // so we only query publishedAt (DateTime) to decide unpublish.
    const checkPublicationQuery = `
      query CheckProductPublication($id: ID!) {
        product(id: $id) {
          id
          publishedAt
        }
      }
    `;

    const checkResp = await admin.graphql(checkPublicationQuery, {
      variables: { id: productId }
    });
    const checkData = await checkResp.json();

    if (checkData?.data?.product?.publishedAt) {
      // If publishedAt exists, unpublish first to allow schedule update
      console.log(`📰 Product is currently published (publishedAt=${checkData.data.product.publishedAt})`);
      console.log(`🔄 Unpublishing first to update schedule...`);

      // Unpublish first to allow schedule update
      // const unpublishMutation = `
      //   mutation UnpublishProduct($id: ID!, $publicationId: ID!) {
      //     publishableUnpublish(id: $id, input: { publicationId: $publicationId }) {
      //       publishable {
      //         id
      //       }
      //       userErrors {
      //         field
      //         message
      //       }
      //     }
      //   }
      // `;
      const unpublishMutation = `
      mutation UnpublishProduct($id: ID!, $publicationId: ID!) {
        publishableUnpublish(id: $id, input: { publicationId: $publicationId }) {
          publishable {
            __typename
            ... on Product {
              id
            }
          }
          userErrors {
            field
            message
          }
        }
      }
    `;

      const unpublishResp = await admin.graphql(unpublishMutation, {
        variables: {
          id: productId,
          publicationId: onlineStorePub.id
        }
      });

      const unpublishData = await unpublishResp.json();

      if (unpublishData?.data?.publishableUnpublish?.userErrors?.length > 0) {
        console.warn('⚠️ Unpublish warnings:', JSON.stringify(unpublishData.data.publishableUnpublish.userErrors, null, 2));
      } else {
        console.log(`✅ Product unpublished successfully`);
      }
    }

    // Schedule publication with publishOn date
    // Using publishOn (DateTime) to set the scheduled publication date in Shopify's publishing calendar
    // Note: Product must be ACTIVE status for scheduled publishing to work
    const scheduleMutation = `
      mutation ScheduleProductPublication($id: ID!, $publicationId: ID!, $publishDate: DateTime) {
        publishablePublish(id: $id, input: { publicationId: $publicationId, publishDate: $publishDate }) {
          publishable {
            __typename
            ... on Product {
              id
            }
          }
          userErrors {
            field
            message
          }
        }
      }
    `;

    console.log(`🚀 Executing schedule mutation with publishDate (from Prisma startDate): ${publishOnISO}`);
    console.log(`📝 Mutation variables:`, JSON.stringify({
      id: productId,
      publicationId: onlineStorePub.id,
      publishDate: publishOnISO
    }, null, 2));

    // Call Shopify GraphQL – publishOn is exactly what we send from Prisma startDate
    const scheduleResp = await admin.graphql(scheduleMutation, {
      variables: {
        id: productId,
        publicationId: onlineStorePub.id,
        publishDate: publishOnISO
      }
    });

    const scheduleData = await scheduleResp.json();

    // Check for GraphQL errors
    if (scheduleData?.errors) {
      console.error('❌ GraphQL Errors:', JSON.stringify(scheduleData.errors, null, 2));
      throw new Error(`GraphQL errors: ${JSON.stringify(scheduleData.errors)}`);
    }

    if (scheduleData?.data?.publishablePublish?.userErrors?.length > 0) {
      console.error('❌ Schedule publication errors:', JSON.stringify(scheduleData.data.publishablePublish.userErrors, null, 2));
      throw new Error(`Failed to schedule publication: ${JSON.stringify(scheduleData.data.publishablePublish.userErrors)}`);
    }

    // Verify the scheduled publication was set
    const scheduledPublishable = scheduleData?.data?.publishablePublish?.publishable;
    if (scheduledPublishable) {
      console.log(`✅ Successfully scheduled product publication!`);
      console.log(`📅 Scheduled Date: ${publishOnISO}`);
      console.log(`📰 Publication: Online Store`);
      console.log(`🆔 Publishable ID: ${scheduledPublishable.id}`);
      console.log(`📅 Date should now appear in Shopify admin's "Schedule publishing" calendar`);
      console.log(`==========================================\n`);
    } else {
      console.warn('⚠️ No publishable returned from mutation, but no errors reported');
    }

    return {
      success: true,
      publishOn: publishOnISO,
      publicationId: onlineStorePub.id,
      publishable: scheduledPublishable
    };

  } catch (error) {
    console.error('❌ Failed to schedule product publication:', error);
    console.error('Error details:', {
      message: error.message,
      stack: error.stack,
      productId: productId,
      publishDate: publishDate
    });
    throw error;
  }
}

/**
 * Map Prisma bundle status to Shopify product status
 * Rules:
 * - Bundle = Active → product.status = ACTIVE
 * - Bundle = Draft / Inactive → product.status = DRAFT
 * - Bundle = Scheduled:
 *   - start_date > today → DRAFT
 *   - start_date <= today → ACTIVE
 * 
 * Prisma: Active, Draft, Inactive, Scheduled
 * Shopify: ACTIVE, DRAFT, ARCHIVED
 */
function mapBundleStatusToShopify(bundleStatus, startDate, endDate) {
  const status = (bundleStatus || '').toLowerCase();
  const now = new Date();

  // Handle scheduled bundles
  // IMPORTANT: For scheduled publishing to work in Shopify, product status must be ACTIVE
  // The publishOn date in publishablePublish mutation will handle the scheduling
  if (status === 'scheduled') {
    if (startDate) {
      const start = new Date(startDate);
      // For scheduled bundles, always set to ACTIVE so publishOn can work
      // Shopify requires ACTIVE status for scheduled publishing to function
      console.log(`📅 Scheduled bundle: start_date (${startDate}) → ACTIVE (publishOn will handle scheduling)`);
      return 'ACTIVE';
    }
    // No start date, default to ACTIVE
    return 'ACTIVE';
  }

  // Map other statuses
  switch (status) {
    case 'active':
      // Bundle = Active → product.status = ACTIVE
      console.log(`✅ Bundle = Active → product.status = ACTIVE`);
      return 'ACTIVE';

    case 'draft':
      // Bundle = Draft → product.status = DRAFT
      // Draft products are not published to Online Store
      console.log(`📝 Bundle = Draft → product.status = DRAFT`);
      return 'DRAFT';

    case 'inactive':
      // Bundle = Inactive → product.status = DRAFT
      console.log(`🚫 Bundle = Inactive → product.status = ARCHIVED`);
      return 'ARCHIVED';

    default:
      // Default to ACTIVE for unknown statuses
      console.log(`⚠️ Unknown bundle status: ${status}, defaulting to ACTIVE`);
      return 'ACTIVE';
  }
}

/**
 * Sync bundle status from Prisma to Shopify product
 * This ensures Prisma is the single source of truth for bundle status
 * 
 * @param {Object} admin - Shopify admin client
 * @param {Object} bundle - Bundle object from Prisma
 * @param {String} [productId] - Optional Shopify product ID (if bundle doesn't have it yet)
 */
export async function syncBundleStatusToShopify(admin, bundle, productId = null) {
  try {
    // Use provided productId or get from bundle
    const shopifyProductId = productId || bundle?.shopifyBundleProductId;

    // Check if we have a Shopify product ID
    if (!shopifyProductId) {
      console.log('⚠️ Bundle has no Shopify product ID, skipping status sync');
      return { success: false, message: 'No Shopify product ID available' };
    }

    // Get bundle status from Prisma (handle case variations)
    const bundleStatusRaw = bundle.status || 'Active';
    const bundleStatus = bundleStatusRaw.trim(); // Remove any whitespace

    console.log(`\n🔄 ===== SYNCING BUNDLE STATUS TO SHOPIFY =====`);
    console.log(`📦 Bundle ID: ${bundle.id || 'N/A'}`);
    console.log(`📦 Bundle Title: ${bundle.title || 'N/A'}`);
    console.log(`📊 Prisma Status: "${bundleStatus}"`);
    console.log(`📅 Start Date: ${bundle.startDate || 'N/A'}`);
    console.log(`📅 End Date: ${bundle.endDate || 'N/A'}`);
    console.log(`🆔 Shopify Product ID: ${shopifyProductId}`);

    // Map Prisma status to Shopify status
    const shopifyStatus = mapBundleStatusToShopify(
      bundleStatus,
      bundle.startDate,
      bundle.endDate
    );

    console.log(`✅ Mapped Status: "${bundleStatus}" → Shopify: "${shopifyStatus}"`);

    // First, fetch current product status to verify
    const getProductQuery = `
      query GetProductStatus($id: ID!) {
        product(id: $id) {
          id
          status
          title
          publishedAt
        }
      }
    `;

    console.log(`🔍 Fetching current product status from Shopify...`);
    const currentStatusResponse = await admin.graphql(getProductQuery, {
      variables: { id: shopifyProductId }
    });
    const currentStatusData = await currentStatusResponse.json();

    let needsStatusUpdate = true;
    let needsPublishedAtUpdate = false;

    if (currentStatusData?.data?.product) {
      console.log(`📊 Current Shopify Product Status: "${currentStatusData.data.product.status}"`);
      console.log(`📦 Product Title: "${currentStatusData.data.product.title}"`);
      console.log(`📅 Current PublishedAt: "${currentStatusData.data.product.publishedAt || 'not set'}"`);

      // Check if status needs update
      if (currentStatusData.data.product.status === shopifyStatus) {
        console.log(`✅ Product status is already "${shopifyStatus}"`);
        needsStatusUpdate = false;
      }

      // For bundles with a startDate, we always need to call scheduleProductPublication
      // to set the publishOn date in Shopify's publishing calendar
      // Note: publishedAt is read-only, so we can't update it directly
      if (bundle.startDate) {
        const scheduledDate = new Date(bundle.startDate);
        const currentPublishedAt = currentStatusData.data.product.publishedAt
          ? new Date(currentStatusData.data.product.publishedAt)
          : null;

        // Check if we need to update the scheduled date
        if (!currentPublishedAt || Math.abs(currentPublishedAt.getTime() - scheduledDate.getTime()) > 60000) { // 1 minute tolerance
          needsPublishedAtUpdate = true;
          console.log(`📅 Scheduled date needs update: Current="${currentPublishedAt?.toISOString() || 'not set'}", Scheduled="${scheduledDate.toISOString()}"`);
        } else {
          console.log(`✅ Scheduled date is already set correctly: ${currentPublishedAt.toISOString()}`);
        }
      }

      // If status is correct and scheduled date is also correct, still call scheduleProductPublication
      // to ensure publishOn is properly set in the publishing calendar
      // NOTE: publishOn is taken directly from Prisma's bundle.startDate
      if (!needsStatusUpdate && !needsPublishedAtUpdate) {
        console.log(`✅ Product status is already correct`);
        // Still call scheduleProductPublication to ensure publishOn is set in publishing calendar
        if (bundle.startDate) {
          try {
            console.log(`📅 Ensuring publishOn is set in Shopify's publishing calendar using Prisma startDate...`);
            await scheduleProductPublication(admin, shopifyProductId, bundle.startDate);
          } catch (scheduleError) {
            console.error('⚠️ Failed to schedule product publication:', scheduleError);
          }
        }
        return {
          success: true,
          shopifyStatus,
          message: 'Status already correct, scheduled date will be set via publishablePublish',
          updatedProduct: currentStatusData.data.product
        };
      }
    } else {
      console.warn(`⚠️ Could not fetch current product status`);
      // If we can't check, assume we need to update if it's scheduled
      if (bundleStatus.toLowerCase() === 'scheduled' && bundle.startDate) {
        needsPublishedAtUpdate = true;
      }
    }

    // Update Shopify product status
    // Using productUpdate mutation with correct structure
    // According to Shopify API: productUpdate(product: ProductUpdateInput!)
    const updateProductMutation = `
      mutation UpdateProductStatus($product: ProductUpdateInput!) {
        productUpdate(product: $product) {
          product {
            id
            status
            title
            publishedAt
          }
          userErrors {
            field
            message
          }
        }
      }
    `;

    // ProductUpdateInput structure: { id: ID!, status: ProductStatus, publishedAt?: DateTime }
    // For scheduled bundles, also set publishedAt to show in Shopify's publishing calendar
    const productUpdateInput = {
      id: shopifyProductId
    };

    // Only add status if it needs to be updated
    if (needsStatusUpdate) {
      productUpdateInput.status = shopifyStatus;
    }

    // Note: publishedAt is NOT supported in ProductUpdateInput (it's read-only)
    // For scheduled publishing, we use publishablePublish with publishOn instead
    // This will be called after the product status update

    console.log(`🚀 Executing GraphQL mutation to update product status from "${currentStatusData?.data?.product?.status || 'unknown'}" to "${shopifyStatus}"...`);
    console.log(`📝 Mutation input:`, JSON.stringify(productUpdateInput, null, 2));

    const response = await admin.graphql(updateProductMutation, {
      variables: {
        product: productUpdateInput
      }
    });

    const data = await response.json();

    // Check for GraphQL errors
    if (data?.errors) {
      console.error('❌ GraphQL Errors:', JSON.stringify(data.errors, null, 2));
      throw new Error(`GraphQL errors: ${JSON.stringify(data.errors)}`);
    }

    // Check for user errors
    if (data?.data?.productUpdate?.userErrors?.length > 0) {
      console.error('❌ User Errors:', JSON.stringify(data.data.productUpdate.userErrors, null, 2));
      throw new Error(`Failed to sync status: ${JSON.stringify(data.data.productUpdate.userErrors)}`);
    }

    // Verify the update was successful
    const updatedProduct = data?.data?.productUpdate?.product;
    if (updatedProduct) {
      console.log(`✅ Successfully synced bundle status to Shopify!`);
      console.log(`📊 Updated Product Status: "${updatedProduct.status}"`);
      console.log(`📅 Updated PublishedAt: "${updatedProduct.publishedAt || 'not set'}"`);
      console.log(`🆔 Product ID: ${updatedProduct.id}`);

      // If bundle has a startDate, set up scheduled publishing
      // IMPORTANT: This must happen AFTER status is set to ACTIVE and publishedAt is set
      // Shopify requires ACTIVE status for publishOn to work
      // The publishablePublish mutation with publishOn will set the date in the publishing calendar
      // NOTE: publishOn is taken directly from Prisma's bundle.startDate
      if (bundle.startDate) {
        try {
          console.log(`📅 Scheduling publication for bundle with startDate (Prisma): ${bundle.startDate}`);
          console.log(`📅 This will set the date in Shopify's "Schedule publishing" calendar`);
          const scheduleResult = await scheduleProductPublication(admin, shopifyProductId, bundle.startDate);
          if (scheduleResult.success) {
            console.log(`✅ Publication scheduled successfully for ${scheduleResult.publishOn}`);
            console.log(`📅 Date should now appear in Shopify admin's publishing calendar`);
          }
        } catch (scheduleError) {
          console.error('⚠️ Failed to schedule product publication:', scheduleError);
          console.error('Schedule error details:', {
            message: scheduleError.message,
            stack: scheduleError.stack,
            productId: shopifyProductId,
            startDate: bundle.startDate
          });
          // Don't fail the entire operation if scheduling fails, but log it
        }
      }

      console.log(`==========================================\n`);
      return { success: true, shopifyStatus, updatedProduct };
    } else {
      console.error('❌ No product returned from mutation');
      throw new Error('No product returned from mutation');
    }

  } catch (error) {
    console.error('❌ Failed to sync bundle status to Shopify:', error);
    console.error('Error details:', {
      message: error.message,
      stack: error.stack,
      bundleId: bundle?.id,
      bundleStatus: bundle?.status,
      shopifyProductId: productId || bundle?.shopifyBundleProductId
    });
    throw error;
  }
}

/**
 * Sync product images: replace existing media with given URLs.
 */
async function syncProductImages(admin, productId, imageUrls = []) {
  if (!productId) return;
  const urls = Array.isArray(imageUrls) ? imageUrls.filter((u) => u && typeof u === "string" && u.trim()) : [];

  try {
    const mediaQuery = `
      query GetProductMedia($id: ID!) {
        product(id: $id) {
          media(first: 100) {
            nodes { id }
          }
        }
      }
    `;
    const mediaResp = await admin.graphql(mediaQuery, { variables: { id: productId } });
    const mediaData = await mediaResp.json();
    const existingIds = (mediaData?.data?.product?.media?.nodes || []).map((m) => m?.id).filter(Boolean);

    if (existingIds.length > 0) {
      const deleteMutation = `
        mutation ProductDeleteMedia($productId: ID!, $mediaIds: [ID!]!) {
          productDeleteMedia(productId: $productId, mediaIds: $mediaIds) {
            deletedMediaIds
            mediaUserErrors { field message }
          }
        }
      `;
      await admin.graphql(deleteMutation, {
        variables: { productId, mediaIds: existingIds },
      });
    }

    if (urls.length > 0) {
      const mediaInput = urls.map((url) => ({
        mediaContentType: "IMAGE",
        originalSource: url.trim(),
        alt: "Bundle image",
      }));
      const createMutation = `
        mutation ProductCreateMedia($productId: ID!, $media: [CreateMediaInput!]!) {
          productCreateMedia(productId: $productId, media: $media) {
            media { id status }
            mediaUserErrors { field message }
          }
        }
      `;
      const createResp = await admin.graphql(createMutation, {
        variables: { productId, media: mediaInput },
      });
      const createData = await createResp.json();
      const errs = createData?.data?.productCreateMedia?.mediaUserErrors || [];
      if (errs.length > 0) {
        console.warn("⚠️ Some bundle images failed to add:", errs);
      }
    }
  } catch (err) {
    console.warn("⚠️ Failed to sync bundle product images:", err?.message);
  }
}

/**
 * Main function to create bundle static with variants
 */
async function createBundleWithVariants(admin, products, bundleTitle, bundleFlags = {}, existingProductId = null, selectedBundleOptionKeys = null, bundleImageUrls = [], bundleId = null) {
  try {
    // 1. Fetch all products
    const fetchedProducts = await fetchAllProducts(admin, products);

    // 2. Enable inventory tracking for source products
    const allSourceVariants = fetchedProducts.flatMap(fp => fp?.shopify?.variants?.nodes || []);
    await enableInventoryTracking(admin, allSourceVariants);

    // 3. Generate product options (bundle-level selectedBundleOptionKeys when set; else per-product selectedOptionNames; no merge when user chose 3)
    const productOptions = generateProductOptions(fetchedProducts, products, selectedBundleOptionKeys);
    const productInput = createProductInput(bundleTitle, products, productOptions);


    // 4. Handle product creation/update
    let createdProduct = null;
    let createdProductId = existingProductId || null;

    if (!existingProductId) {
      // Create new product
      console.log('🆕 Creating new Shopify product');
      createdProduct = await createNewProduct(admin, productInput);
      createdProductId = createdProduct.id;
    } else {
      // Update existing product
      console.log(`🔄 Updating existing Shopify product: ${existingProductId}`);
      createdProduct = await fetchExistingProduct(admin, existingProductId);

      if (!createdProduct) {
        // Product not found, create new one
        console.warn(`⚠️ Product ${existingProductId} not found, creating new product`);
        createdProduct = await createNewProduct(admin, productInput);
        createdProductId = createdProduct.id;
      } else {
        // Update product title, description, and productType
        console.log(`📝 Updating product ${existingProductId} with new title: ${productInput.title}`);
        try {
          await updateProduct(admin, existingProductId, productInput);
          // Fetch updated product to get latest data
          createdProduct = await fetchExistingProduct(admin, existingProductId);
          console.log('✅ Product updated successfully in Shopify');
        } catch (updateError) {
          console.error("❌ Error updating product:", updateError);
          // Continue with existing product data if update fails
          console.warn('⚠️ Continuing with existing product data despite update error');
        }
      }
    }

    // 5. Calculate pricing
    const totals = calculatePricingTotals(fetchedProducts);

    // 6. Full configuration sync: options and variants (create and update)
    const desiredOptions = (productInput.productOptions || []).map((o) => ({
      name: o.name,
      values: (o.values || []).map((v) => (v && v.name) || v),
    }));
    const existingOptions = (createdProduct?.options || []).map((o) => ({
      name: o?.name,
      values: o?.values || [],
    }));
    const { valuesMatch } = checkOptionsMatch(desiredOptions, existingOptions);

    if (existingProductId && !valuesMatch) {
      createdProduct = await replaceProductOptions(admin, existingProductId, productInput.productOptions);
    }

    const createdOptionNames = (createdProduct?.options || []).map((o) => o?.name).filter(Boolean);
    const desiredVariants = generateDesiredVariants(productInput, createdProduct, totals);
    const existingVariants = createdProduct?.variants?.nodes || [];
    const { toCreate, toUpdate, toDeleteIds } = calculateVariantChanges(
      desiredVariants,
      existingVariants,
      createdOptionNames
    );

    if (toCreate.length > 0) await createVariants(admin, createdProductId, toCreate);
    if (toUpdate.length > 0) await updateVariants(admin, createdProductId, toUpdate);
    if (toDeleteIds.length > 0) await deleteVariants(admin, createdProductId, toDeleteIds);

    // 8. Sync bundle product images (from media picker)
    await syncProductImages(admin, createdProductId, bundleImageUrls);

    // 9. Create subscription plan if enabled
    await createSubscriptionPlan(admin, bundleTitle, createdProductId, bundleFlags, bundleId);

    // 10. Create freeShippingGift plan if enabled
    await freeShippingGift(admin, bundleTitle, createdProductId, bundleFlags);

    // 11. Publish product
    await publishProduct(admin, createdProductId);

    return { id: createdProductId };

  } catch (error) {
    console.error("Bundle creation failed:", error);
    throw error;
  }
}

/**
 * Bundle AI: Shopify automatic discounts + metafields should only include the tier that matches
 * how many products are in the bundle (2 → discount2, 3 → discount3, 4+ → discount4).
 */
function filterQuantityDiscountsForAiProductCount(quantityDiscounts, productCount) {
  if (!quantityDiscounts || typeof quantityDiscounts !== 'object') return quantityDiscounts;
  const n = Math.max(0, parseInt(productCount, 10) || 0);
  const d2 = parseFloat(quantityDiscounts.discount2 ?? 0) || 0;
  const d3 = parseFloat(quantityDiscounts.discount3 ?? 0) || 0;
  const d4 = parseFloat(quantityDiscounts.discount4 ?? 0) || 0;
  const out = { ...quantityDiscounts };
  if (n <= 2) {
    out.discount2 = d2;
    out.discount3 = 0;
    out.discount4 = 0;
  } else if (n === 3) {
    out.discount2 = 0;
    out.discount3 = d3;
    out.discount4 = 0;
  } else {
    out.discount2 = 0;
    out.discount3 = 0;
    out.discount4 = d4;
  }
  return out;
}

/**
 * Set discount metafields on AI bundle source products so discount values appear in Shopify Admin
 * Only used for bundle type AI - does not affect static or break bundles
 */
async function setAIBundleDiscountMetafieldsOnProducts(admin, fetchedProducts, quantityDiscounts) {
  try {
    const d2 = quantityDiscounts.discount2 ?? 0;
    const d3 = quantityDiscounts.discount3 ?? 0;
    const d4 = quantityDiscounts.discount4 ?? 0;
    if (d2 === 0 && d3 === 0 && d4 === 0) return;

    const metafields = [];
    for (const fp of fetchedProducts || []) {
      const productId = fp?.shopify?.id;
      if (!productId) continue;
      if (d2 > 0) metafields.push({ ownerId: productId, namespace: 'bundle_ai', key: 'discount_2_items', value: String(d2), type: 'single_line_text_field' });
      if (d3 > 0) metafields.push({ ownerId: productId, namespace: 'bundle_ai', key: 'discount_3_items', value: String(d3), type: 'single_line_text_field' });
      if (d4 > 0) metafields.push({ ownerId: productId, namespace: 'bundle_ai', key: 'discount_4_items', value: String(d4), type: 'single_line_text_field' });
    }
    if (metafields.length === 0) return;

    const mutation = `
      mutation MetafieldsSet($metafields: [MetafieldsSetInput!]!) {
        metafieldsSet(metafields: $metafields) {
          metafields { id key namespace value }
          userErrors { field message }
        }
      }
    `;
    const response = await admin.graphql(mutation, { variables: { metafields } });
    const data = await response.json();
    const errors = data?.data?.metafieldsSet?.userErrors || [];
    if (errors.length > 0) {
      console.warn('⚠️ AI bundle discount metafields (partial) error:', errors);
    } else {
      console.log('✅ AI bundle discount metafields set on', fetchedProducts.length, 'products');
    }
  } catch (err) {
    console.warn('⚠️ Failed to set AI bundle discount metafields on products:', err.message);
  }
}

/**
 * Create AI-powered bundle with variants based on different strategies
 */
async function createBundleAIWithVariants(
  admin,
  bundle,
  aiStrategies,
  placement,
  selectedItems,
  bundleTitle,
  bundleFlags = {},
  existingProductId = null,
  quantityDiscounts = {}
) {
  try {
    // Parse AI strategies if it's a string
    const strategies = typeof aiStrategies === 'string'
      ? JSON.parse(aiStrategies)
      : aiStrategies;

    const isBreak = Array.isArray(aiStrategies) && aiStrategies[0] === 'break';

    // IMPORTANT: Do NOT auto-change AI bundle composition "by itself".
    // If a Bundle AI already has `bundleAiProduct` saved and we're updating an existing Shopify product,
    // reuse the saved list to keep the created product stable.
    const tryParseSavedAiProducts = () => {
      const raw = bundle?.bundleAiProduct;
      if (!raw) return [];
      if (Array.isArray(raw)) return raw;
      if (typeof raw === 'string') {
        try { return JSON.parse(raw || '[]'); } catch (_) { return []; }
      }
      if (typeof raw === 'object') return [raw];
      return [];
    };

    let aiProducts = null;

    if (!isBreak && bundle?.bundleType === 'ai' && existingProductId) {
      const saved = tryParseSavedAiProducts();
      if (Array.isArray(saved) && saved.length > 0) {
        aiProducts = saved;
      }
    }

    if (!aiProducts) {
      // Use configured maxBundles (no randomness).
      // NOTE:
      // `bundle.maxBundles` is used in the UI as "Maximum Bundles to Generate",
      // but in practice this field is also being forced to `1` for each AI bundle row.
      // That unintentionally capped AI recommendations to a single product inside `bundleAiProduct`.
      // For `bundleAiProduct`, we want multiple products based on the provided seed selection size.
      const MAX_AI_PRODUCTS_PER_BUNDLE = 4;

      // Get products based on AI strategy (up to MAX for Bundle AI).
      const fetchedProducts = await getAIRecommendedProducts(
        admin,
        strategies,
        placement,
        selectedItems,
        bundle?.bundleType === 'ai' && !isBreak ? MAX_AI_PRODUCTS_PER_BUNDLE : 10
      );

      if (bundle?.bundleType === 'ai' && !isBreak) {
        // Use all recommended products (up to max), no random subset — tier discounts must match result size
        const available = Array.isArray(fetchedProducts) ? fetchedProducts.length : 0;
        const cap = Math.min(Math.max(available, 0), MAX_AI_PRODUCTS_PER_BUNDLE);
        aiProducts = fetchedProducts.slice(0, cap);
      } else {
        // Break or other types: keep as-is to avoid changing bundle composition unexpectedly
        aiProducts = fetchedProducts;
      }

      // Save AI-selected products for preview/rendering (first-time generation)
      await updateBundleRecordAI(bundle, aiProducts);
    }

    if (!aiProducts || aiProducts.length === 0) {
      throw new Error('No products found for AI bundle generation');
    }
    // Convert AI products to bundle format
    const bundleProducts = aiProducts.map((product, index) => ({
      id: index + 1,
      shopifyId: product.id,
      name: product.title
    }));

    // 1. Fetch all products
    const fetchedProducts = await fetchAllProducts(admin, bundleProducts);

    const filteredQtyDiscounts =
      bundle.bundleType === 'ai' && !isBreak
        ? filterQuantityDiscountsForAiProductCount(quantityDiscounts, aiProducts.length)
        : quantityDiscounts;

    // 2 & 2b. Run in parallel: inventory tracking + AI discount metafields (Bundle AI only)
    const allSourceVariants = fetchedProducts.flatMap(fp => fp?.shopify?.variants?.nodes || []);
    const inventoryPromise = enableInventoryTracking(admin, allSourceVariants);
    const metafieldsPromise = (bundle.bundleType === 'ai' && filteredQtyDiscounts && Object.keys(filteredQtyDiscounts).length > 0)
      ? setAIBundleDiscountMetafieldsOnProducts(admin, fetchedProducts, filteredQtyDiscounts)
      : Promise.resolve();
    await Promise.all([inventoryPromise, metafieldsPromise]);

    // 3. Generate product options and input
    let productOptions = generateProductOptions(fetchedProducts);

    // Break bundles: ALWAYS include all option values so the created Break product contains all variants.
    // (Previously we filtered using `selectedVariantOptions`, which caused only 1 variant to remain and
    // the sync step deleted the rest.)
    if (!isBreak) {
      const selectedBreakOptions = bundleFlags.selectedVariantOptions;
      if (selectedBreakOptions && typeof selectedBreakOptions === "object" && Object.keys(selectedBreakOptions).length > 0) {
        productOptions = productOptions.map((opt) => {
          const allowed = selectedBreakOptions[opt.name];
          if (Array.isArray(allowed) && allowed.length > 0) {
            const values = (opt.values || []).filter((v) => allowed.includes(v.name));
            return values.length ? { ...opt, values } : opt;
          }
          return opt;
        }).filter((opt) => !opt.values || opt.values.length > 0);
      }
    }
    const productInput = createProductInput(bundleTitle, bundleProducts, productOptions);

    // 4. Handle product creation/update
    let createdProduct = null;
    let createdProductId = existingProductId || null;
    const isNewProduct = !existingProductId;

    if (!existingProductId) {
      createdProduct = await createNewProduct(admin, productInput);
      createdProductId = createdProduct.id;
    } else {
      createdProduct = await fetchExistingProduct(admin, existingProductId);

      if (!createdProduct) {
        createdProduct = await createNewProduct(admin, productInput);
        createdProductId = createdProduct.id;
      } else if (bundle.bundleType === 'ai') {
        try {
          await updateProduct(admin, existingProductId, productInput);
          createdProduct = await fetchExistingProduct(admin, existingProductId);
        } catch (updateErr) {
          console.warn('Bundle AI product update (title/description):', updateErr?.message);
        }
      }
    }

    // Important: after create/update, refetch to ensure options/variants are fully populated.
    // Otherwise `valuesMatch` can be false on newly created products and variant sync is skipped,
    // leaving only the default standalone variant.
    createdProduct = await fetchExistingProduct(admin, createdProductId);

    // 5. Calculate pricing
    const totals = calculatePricingTotals(fetchedProducts);
    // 6. Handle option compatibility
    const desiredOptions = (productInput.productOptions || []).map(o => ({
      name: o.name,
      values: (o.values || []).map(v => v.name)
    }));

    const existingOptions = (createdProduct?.options || []).map(o => ({
      name: o?.name,
      values: o?.values || []
    }));

    const { valuesMatch } = checkOptionsMatch(desiredOptions, existingOptions);
    // isBreak already computed above

    if (!valuesMatch && existingProductId) {
      if (isBreak) {
        createdProduct = await replaceProductOptions(admin, existingProductId, productInput.productOptions);
        createdProduct = await fetchExistingProduct(admin, existingProductId);
      } else {
        const optionValuesArraysForSet = desiredOptions.map(opt => opt.values);
        const variantCombinationsForSet = cartesian(optionValuesArraysForSet);
        const desiredVariantsForCreate = variantCombinationsForSet.map(values => ({
          price: totals.price.toFixed(2),
          compareAtPrice: totals.compareAt.toFixed(2),
          optionValues: values.map((value, idx) => ({
            optionName: desiredOptions[idx].name,
            name: value
          }))
        }));
        if (desiredVariantsForCreate.length) {
          await createVariants(admin, createdProductId, desiredVariantsForCreate);
        }
      }
    }

    // For new products we always need to create variants from desired option values.
    if (isNewProduct || valuesMatch || (isBreak && existingProductId && !valuesMatch)) {
      const createdOptionNames = (createdProduct?.options || []).map(o => o?.name).filter(Boolean);
      const desiredVariants = generateDesiredVariants(productInput, createdProduct, totals);
      const existingVariants = createdProduct?.variants?.nodes || [];

      const { toCreate, toUpdate, toDeleteIds } = calculateVariantChanges(
        desiredVariants,
        existingVariants,
        createdOptionNames
      );

      // New products can have a transient "standalone" variant which is removed by our bulk-create strategy.
      // Updating/deleting based on pre-create IDs can cause noisy "variant does not exist" errors.
      // For new products: create first, then refetch and reconcile once.
      if (toCreate.length > 0) {
        await createVariants(admin, createdProductId, toCreate);
      }

      if (!isNewProduct) {
        if (toUpdate.length > 0) {
          await updateVariants(admin, createdProductId, toUpdate);
        }

        if (toDeleteIds.length > 0) {
          await deleteVariants(admin, createdProductId, toDeleteIds);
        }
      }

      // Break: retry once if any variants are still missing after creation.
      if (isBreak) {
        const refreshed = await fetchExistingProduct(admin, createdProductId);
        const refreshedVariants = refreshed?.variants?.nodes || [];
        const { toCreate: retryCreate, toUpdate: retryUpdate, toDeleteIds: retryDelete } = calculateVariantChanges(
          desiredVariants,
          refreshedVariants,
          (refreshed?.options || []).map(o => o?.name).filter(Boolean)
        );

        if (retryCreate.length > 0) {
          await createVariants(admin, createdProductId, retryCreate);
        }
        // Only attempt updates/deletes on existing products (avoid noise on new creates)
        if (!isNewProduct) {
          if (retryUpdate.length > 0) await updateVariants(admin, createdProductId, retryUpdate);
          if (retryDelete.length > 0) await deleteVariants(admin, createdProductId, retryDelete);
        }
      }
    }

    // 7. Sync product images (from media picker)
    const imageUrls = bundleFlags.bundleImageUrls || [];
    const syncImagesPromise = syncProductImages(admin, createdProductId, imageUrls);

    // AI bundle: target the actual AI source products (so Shopify Admin shows products
    // inside the discount entitled items).
    const sourceProductIds = bundle?.bundleType === 'ai'
      ? (fetchedProducts || [])
          .map((fp) => fp?.shopify?.id || fp?.shopifyId || fp?.id || null)
          .filter(Boolean)
      : null;
    const aiBundleFlags = bundle.bundleType === 'ai'
      ? { ...bundleFlags, isAi: true }
      : bundleFlags;

    const quantityDiscountPromise = createQuantityDiscounts(
      admin,
      createdProductId,
      bundleTitle,
      filteredQtyDiscounts,
      sourceProductIds,
      bundle.id,
      aiBundleFlags
    );

//     // Replace with:
// if (bundle.bundleType === 'ai' && Array.isArray(sourceProductIds) && sourceProductIds.length > 0) {
//   // Har source product ke liye alag discount set
//   await Promise.all(
//     sourceProductIds.map((productId, index) =>
//       createQuantityDiscounts(
//         admin,
//         createdProductId,
//         `${bundleTitle} P${index + 1}`,  // unique title per product
//         quantityDiscounts,
//         [productId],  // ek product at a time
//         bundle.id,
//         aiBundleFlags
//       )
//     )
//   );
// } else {
//   await createQuantityDiscounts(
//     admin,
//     createdProductId,
//     bundleTitle,
//     quantityDiscounts,
//     sourceProductIds,
//     bundle.id,
//     aiBundleFlags
//   );
// }
    // 8 & 9. Run in parallel: subscription plan + freeShippingGift (if enabled)
    //
    // For Bundle AI: attach the subscription to the ACTUAL source products (the individual
    // products the shopper sees) so the subscribe option appears on each product page.
    // For Break / other types: attach to the generated bundle product as before.
    const subscriptionTargetProductIds =
      bundle.bundleType === 'ai' && !isBreak && Array.isArray(sourceProductIds) && sourceProductIds.length > 0
        ? sourceProductIds
        : createdProductId;

    const subPromise = createSubscriptionPlan(
      admin,
      bundleTitle,
      subscriptionTargetProductIds,
      bundleFlags,
      bundle.id  // stable bundleId -> merchantCode stays bundle-subscription-{id} on every save
    );
    const tag = isBreak ? 'Break' : (bundle.bundleType === 'ai' ? 'BundleAI' : 'Bundle');
    const freeShipPromise = freeShippingGift(admin, bundleTitle, createdProductId, bundleFlags, bundle.id, tag);
    await Promise.all([syncImagesPromise, quantityDiscountPromise, subPromise, freeShipPromise]);

    // 10. Publish product
    await publishProduct(admin, createdProductId);
    return { id: createdProductId };

  } catch (error) {
    console.error("AI Bundle creation failed:", error);
    throw error;
  }
}

/**
 * Get AI-recommended products based on strategy (exported for preview API)
 */
export async function getAIRecommendedProducts(admin, strategies, placement, selectedItems, maxBundles = null) {
  const allRecommendations = [];

  for (const strategy of strategies) {
    let products = [];

    switch (strategy) {
      case 'trending':
        products = await getTrendingProducts(admin, selectedItems);
        break;

      case 'related':
        products = await getRelatedProducts(admin, placement, selectedItems);
        break;

      case 'recentlyViewed':
      case 'recently_viewed':
        products = await getRecentlyViewedProducts(admin, selectedItems);
        break;

      case 'frequentlyBought':
      case 'fbt':
        products = await getFrequentlyBoughtTogether(admin, selectedItems);
        break;

      case 'break':
        products = await getBreakProduct(admin, selectedItems);
        break;

      default:
        console.warn(`Unknown AI strategy: ${strategy}`);
    }

    allRecommendations.push(...products);
  }
  // Remove duplicates
  const uniqueProducts = removeDuplicateProducts(allRecommendations);

  // ✅ Apply maxBundles limit
  const productLimit = maxBundles && maxBundles > 0 ? maxBundles : 10;

  // For Bundle AI (non-break), we want variety between generated bundles.
  // Shuffle recommendations so repeated calls don't always pick the same top product.
  // IMPORTANT: do NOT shuffle for "break" strategy to avoid unexpected changes there.
  const isBreakStrategy = Array.isArray(strategies) && strategies.includes('break');
  const list = isBreakStrategy ? uniqueProducts : (() => {
    const copy = [...uniqueProducts];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  })();

  return list.slice(0, productLimit);
}

/**
 * DYNAMIC HELPER: Check if product has valid option count (3 or fewer)
 * Returns true if product is safe to include in bundle
 */
function hasValidOptionCount(product) {
  if (!product?.variants?.nodes || product.variants.nodes.length === 0) {
    return true; // No variants = default product = safe
  }

  // Collect unique option names from all variants
  const optionNames = new Set();

  product.variants.nodes.forEach(variant => {
    if (variant.selectedOptions) {
      variant.selectedOptions.forEach(opt => {
        // Skip default titles
        if (opt.name === 'Title' && opt.value === 'Default Title') {
          return;
        }
        optionNames.add(opt.name);
      });
    }
  });

  const optionCount = optionNames.size;

  if (optionCount > 3) {
    console.log(`⚠️ Filtering out "${product.title}" - has ${optionCount} options (max 3 allowed)`);
    return false;
  }

  return true;
}

/**
 * DYNAMIC HELPER: Filter products array to only include valid products
 */
function filterProductsByOptionCount(products) {
  const validProducts = products.filter(hasValidOptionCount);

  const filtered = products.length - validProducts.length;
  if (filtered > 0) {
    console.log(`✓ Filtered ${filtered} products with too many options. ${validProducts.length} valid products remaining.`);
  }

  return validProducts;
}
/**
 * Strategy 1: Get trending products
 * Based on recent sales velocity and popularity
 */
async function getTrendingProducts(admin, selectedItems = []) {
  try {
    const ordersQuery = `
      query GetRecentOrders($first: Int!) {
        orders(first: $first, reverse: true, sortKey: CREATED_AT) {
          edges {
            node {
              id
              createdAt
              lineItems(first: 50) {
                edges {
                  node {
                    product {
                      id
                      title
                      vendor
                      productType
                      tags
                      totalInventory
                      variants(first: 10) {
                        nodes {
                          id
                          price
                          compareAtPrice
                          selectedOptions {
                            name
                            value
                          }
                        }
                      }
                      metafield(namespace: "analytics", key: "sales_count") {
                        value
                      }
                    }
                    quantity
                  }
                }
              }
            }
          }
        }
      }
    `;

    const response = await admin.graphql(ordersQuery, {
      variables: { first: 100 }
    });
    const data = await response.json();

    if (!data?.data?.orders?.edges) {
      console.warn('No orders data returned');
      return [];
    }

    const productSales = new Map();
    const productDetails = new Map();

    for (const orderEdge of data.data.orders.edges) {
      for (const lineItemEdge of orderEdge.node.lineItems.edges) {
        const { product, quantity } = lineItemEdge.node;
        if (!product?.id) continue;

        const currentSales = productSales.get(product.id) || 0;
        productSales.set(product.id, currentSales + quantity);

        if (!productDetails.has(product.id)) {
          productDetails.set(product.id, product);
        }
      }
    }


    let productsArray = Array.from(productSales.entries()).map(([id, sales]) => {
      const product = productDetails.get(id);
      return {
        id,
        title: product.title,
        vendor: product.vendor,
        productType: product.productType,
        tags: product.tags || [],
        totalInventory: product.totalInventory || 0,
        variants: product.variants,
        metafield: product.metafield,
        sales,
      };
    });
    const BundleProduct = await getBundlesWithShopifyProductId(admin);

    productsArray = productsArray.filter(p => !BundleProduct.includes(p.id));
    // ✅ FILTER: Remove products with more than 3 options
    productsArray = filterProductsByOptionCount(productsArray);
    // Filter out already selected products
    if (selectedItems && selectedItems.length > 0) {
      productsArray = productsArray.filter(p => !selectedItems.includes(p.id));
    }

    const scoredProducts = productsArray.map(product => ({
      ...product,
      score: calculateTrendingScore(product)
    }));

    return scoredProducts
      .sort((a, b) => b.score - a.score)
      .slice(0, 20); // Increased for rotation

  } catch (error) {
    console.error('Error fetching trending products:', error);
    return [];
  }
}

/**
 * Strategy 2: Get related products (Cross-sell within collection)
 * Products from the same collections as selected items
 */
async function getRelatedProducts(admin, placement, selectedItems = []) {
  try {
    if (!selectedItems || selectedItems.length === 0) {
      console.warn('No selected items provided for related products');
      return [];
    }

    const collections = await getProductCollections(admin, selectedItems[0]);

    if (!collections || collections.length === 0) {
      console.warn('No collections found for selected product');
      return await getProductsByVendor(admin, selectedItems);
    }

    const query = `
      query GetRelatedProducts($collectionId: ID!, $first: Int!) {
        collection(id: $collectionId) {
          products(first: $first) {
            nodes {
              id
              title
              vendor
              productType
              tags
              totalInventory
              variants(first: 50) {
                nodes {
                  id
                  price
                  compareAtPrice
                  selectedOptions {
                    name
                    value
                  }
                }
              }
              metafield(namespace: "analytics", key: "view_count") {
                value
              }
            }
          }
        }
      }
    `;

    const response = await admin.graphql(query, {
      variables: {
        collectionId: collections[0].id,
        first: 25
      }
    });
    const data = await response.json();

    let products = data?.data?.collection?.products?.nodes || [];
    const BundleProduct = await getBundlesWithShopifyProductId(admin);

    products = products.filter(p => !BundleProduct.includes(p.id));
    // Filter out selected items
    products = products.filter(p => !selectedItems.includes(p.id));

    // ✅ FILTER: Remove products with more than 3 options
    products = filterProductsByOptionCount(products);

    if (products.length === 0) {
      return [];
    }

    return products
      .map(product => ({
        ...product,
        score: calculateRelatedScore(product, selectedItems)
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 20); // Increased for rotation

  } catch (error) {
    console.error('Error fetching related products:', error);
    return [];
  }
}


/**
 * Strategy 3: Get recently viewed products (Personalized bundles)
 * Based on customer behavior and analytics
 */
async function getRecentlyViewedProducts(admin, selectedItems = []) {
  try {
    const query = `
      query GetRecentlyViewedProducts($first: Int!) {
        products(first: $first, sortKey: UPDATED_AT, reverse: true) {
          nodes {
            id
            title
            vendor
            productType
            updatedAt
            totalInventory
            variants(first: 50) {
              nodes {
                id
                price
                compareAtPrice
                selectedOptions {
                  name
                  value
                }
              }
            }
            viewCountMetafield: metafield(namespace: "analytics", key: "view_count") {
              value
            }
            lastViewedMetafield: metafield(namespace: "analytics", key: "last_viewed") {
              value
            }
          }
        }
      }
    `;

    const response = await admin.graphql(query, {
      variables: { first: 30 }
    });
    const data = await response.json();

    let products = data?.data?.products?.nodes || [];

    const BundleProduct = await getBundlesWithShopifyProductId(admin);

    products = products.filter(p => !BundleProduct.includes(p.id));
    // Filter out selected items
    if (selectedItems && selectedItems.length > 0) {
      products = products.filter(p => !selectedItems.includes(p.id));
    }

    // ✅ FILTER: Remove products with more than 3 options
    products = filterProductsByOptionCount(products);

    return products
      .map(product => ({
        ...product,
        score: calculateViewScore(product)
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 20); // Increased for rotation

  } catch (error) {
    console.error('Error fetching recently viewed products:', error);
    return [];
  }
}

/**
 * Strategy 4: Get frequently bought together products
 * Based on order history and co-purchase patterns
 */
async function getFrequentlyBoughtTogether(admin, selectedItems = []) {
  try {
    if (!selectedItems || selectedItems.length === 0) {
      console.warn('No selected items for frequently bought together');
      return [];
    }

    const orders = await getOrdersWithProducts(admin, selectedItems);

    if (!orders || orders.length === 0) {
      const complementary = await getComplementaryProducts(admin, selectedItems);
      if (Array.isArray(complementary) && complementary.length > 0) return complementary;

      // Last-resort fallback: recently viewed (more likely to yield results)
      const fallback = await getRecentlyViewedProducts(admin, selectedItems);
      return Array.isArray(fallback) ? fallback : [];
    }

    const coPurchaseMap = analyzeCoPurchasePatterns(orders, selectedItems);

    const topProductIds = Array.from(coPurchaseMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 15)
      .map(entry => entry[0]);

    if (topProductIds.length === 0) {
      const complementary = await getComplementaryProducts(admin, selectedItems);
      if (Array.isArray(complementary) && complementary.length > 0) return complementary;

      const fallback = await getRecentlyViewedProducts(admin, selectedItems);
      return Array.isArray(fallback) ? fallback : [];
    }

    let products = await getProductsByIds(admin, topProductIds);
    const BundleProduct = await getBundlesWithShopifyProductId(admin);

    products = products.filter(p => !BundleProduct.includes(p.id));
    // ✅ FILTER: Remove products with more than 3 options
    products = filterProductsByOptionCount(products);

    if (Array.isArray(products) && products.length > 0) {
      return products
      .map(product => ({
        ...product,
        score: coPurchaseMap.get(product.id) || 0,
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 20); // Increased for rotation
    }

    // If filtering removed everything, fall back to complementary/recently-viewed
    const complementary = await getComplementaryProducts(admin, selectedItems);
    if (Array.isArray(complementary) && complementary.length > 0) return complementary;
    const fallback = await getRecentlyViewedProducts(admin, selectedItems);
    return Array.isArray(fallback) ? fallback : [];

  } catch (error) {
    console.error('Error fetching frequently bought together:', error);
    return [];
  }
}

// async function getBreakProduct(admin, selectedItems = []) {
//   try {
//     if (!selectedItems || selectedItems.length === 0) {
//       console.warn('No selected items for break product');
//       return [];
//     }

//     let products = await getProductsByIds(admin, selectedItems);
//     const BreakProduct = await getBreaksWithShopifyProductId(admin);

//     products = products.filter(p => !BreakProduct.includes(p.id));
//     // ✅ FILTER: Remove products with more than 3 options
//     return products;

//   } catch (error) {
//     console.error('Error fetching break Product:', error);
//     return [];
//   }
// }

/**
 * Helper: Get collections for a product
 */
async function getProductCollections(admin, productId) {
  try {
    const query = `
      query GetProductCollections($id: ID!) {
        product(id: $id) {
          collections(first: 5) {
            nodes {
              id
              title
            }
          }
        }
      }
    `;

    const response = await admin.graphql(query, {
      variables: { id: productId }
    });
    const data = await response.json();

    return data?.data?.product?.collections?.nodes || [];
  } catch (error) {
    console.error('Error fetching product collections:', error);
    return [];
  }
}

/**
 * Helper: Get orders containing specific products
 */
async function getOrdersWithProducts(admin, productIds) {
  try {
    const query = `
      query GetOrdersWithProducts($first: Int!) {
        orders(first: $first, reverse: true, sortKey: CREATED_AT) {
          nodes {
            id
            createdAt
            lineItems(first: 50) {
              nodes {
                product {
                  id
                  title
                  vendor
                  productType
                  variants(first: 1) {
                    nodes {
                      id
                      price
                      compareAtPrice
                    }
                  }
                }
                quantity
              }
            }
          }
        }
      }
    `;

    const response = await admin.graphql(query, {
      variables: { first: 150 }
    });
    const data = await response.json();

    const orders = data?.data?.orders?.nodes || [];

    // Filter orders that contain at least one of the selected products
    const filteredOrders = orders.filter(order => {
      const orderProductIds = order.lineItems.nodes
        .map(item => item.product?.id)
        .filter(Boolean);
      return productIds.some(pid => orderProductIds.includes(pid));
    });

    return filteredOrders;

  } catch (error) {
    console.error('Error fetching orders with products:', error);
    return [];
  }
}

/**
 * Helper: Analyze co-purchase patterns
 */
function analyzeCoPurchasePatterns(orders, selectedProductIds) {
  const coPurchaseMap = new Map();

  orders.forEach(order => {
    const productIds = order.lineItems.nodes
      .map(item => item.product?.id)
      .filter(id => id && !selectedProductIds.includes(id));

    // Increment count for each co-purchased product
    productIds.forEach(productId => {
      coPurchaseMap.set(productId, (coPurchaseMap.get(productId) || 0) + 1);
    });
  });

  return coPurchaseMap;
}

/**
 * Helper: Get products by IDs
 */
async function getProductsByIds(admin, productIds) {
  try {
    const products = [];

    // Fetch in batches to avoid query limits
    for (let i = 0; i < productIds.length; i += 10) {
      const batch = productIds.slice(i, i + 10);
      for (const productId of batch) {
        if (productId.shopifyId) {
          try {
            const product = await fetchProductDetails(admin, productId.shopifyId);
            products.push(product);
          } catch (error) {
            console.warn(`Failed to fetch product ${productId}:`, error.message);
          }
        } else {
          try {
            const product = await fetchProductDetails(admin, productId);
            products.push(product);
          } catch (error) {
            console.warn(`Failed to fetch product ${productId}:`, error.message);
          }
        }

      }
    }

    return products;
  } catch (error) {
    console.error('Error fetching products by IDs:', error);
    return [];
  }
}

/**
 * Helper: Get complementary products (fallback)
 */
async function getComplementaryProducts(admin, selectedItems) {
  try {
    const selectedProducts = await Promise.all(
      selectedItems.map(id => fetchProductDetails(admin, id))
    );

    const productTypes = selectedProducts.map(p => p.productType).filter(Boolean);

    if (productTypes.length === 0) {
      return [];
    }

    const query = `
      query GetComplementaryProducts($productType: String!, $first: Int!) {
        products(first: $first, query: $productType) {
          nodes {
            id
            title
            vendor
            productType
            variants(first: 50) {
              nodes {
                id
                price
                compareAtPrice
                selectedOptions {
                  name
                  value
                }
              }
            }
          }
        }
      }
    `;

    const response = await admin.graphql(query, {
      variables: {
        productType: `product_type:${productTypes[0]}`,
        first: 15
      }
    });
    const data = await response.json();

    let products = data?.data?.products?.nodes || [];

    products = products.filter(p => !selectedItems.includes(p.id));

    // ✅ FILTER: Remove products with more than 3 options
    products = filterProductsByOptionCount(products);

    return products.slice(0, 20); // Increased for rotation

  } catch (error) {
    console.error('Error fetching complementary products:', error);
    return [];
  }
}

/**
 * Helper: Calculate trending score
 */
function calculateTrendingScore(product) {
  let score = 0;

  // Sales velocity (most important factor)
  const salesCount = product.sales || 0;
  score += salesCount * 10; // Higher weight for actual sales

  // Inventory availability
  const inventory = product.totalInventory || 0;
  if (inventory > 0 && inventory < 1000) {
    score += Math.min(inventory, 100) * 0.5;
  }

  // Sales count from metafield (if available)
  const metafieldSales = parseInt(product.metafield?.value || '0', 10);
  score += metafieldSales * 2;

  // Price point analysis
  const price = parseFloat(product.variants?.nodes?.[0]?.price || 0);
  if (price > 10 && price < 200) {
    score += 30; // Sweet spot pricing
  } else if (price < 10) {
    score += 15; // Low price items
  } else if (price < 500) {
    score += 10; // Premium items
  }

  return score;
}


/**
 * Helper: Calculate related score
 */
function calculateRelatedScore(product, selectedItems) {
  let score = 0;

  // Base score from views
  const viewCount = parseInt(product.metafield?.value || '0', 10);
  score += viewCount * 0.5;

  // Inventory availability
  if (product.totalInventory > 0) {
    score += 30;
  }

  // Price range similarity (would need selected product prices for true comparison)
  const price = parseFloat(product.variants?.nodes?.[0]?.price || 0);
  if (price > 0) {
    score += 20; // Valid price
  }

  // Tag overlap bonus (if tags available)
  if (product.tags && product.tags.length > 0) {
    score += product.tags.length * 2;
  }

  return score;
}

/**
 * Helper: Calculate view score
 */
function calculateViewScore(product) {
  let score = 0;

  // View count from metafield
  const viewCount = parseInt(product.metafield?.value || '0', 10);
  score += viewCount * 2; // Primary factor

  // Recency boost
  const updatedAt = new Date(product.updatedAt);
  const daysSinceUpdate = (Date.now() - updatedAt.getTime()) / (1000 * 60 * 60 * 24);

  if (daysSinceUpdate < 7) {
    score += 50; // Very recent
  } else if (daysSinceUpdate < 30) {
    score += 25; // Recent
  } else if (daysSinceUpdate < 90) {
    score += 10; // Moderately recent
  }

  // Inventory availability
  if (product.totalInventory > 0) {
    score += 20;
  }

  return score;
}

/**
 * Fallback: Get products by vendor (NEW)
 */
async function getProductsByVendor(admin, selectedItems) {
  try {
    const firstProduct = await fetchProductDetails(admin, selectedItems[0]);
    const vendor = firstProduct.vendor;

    if (!vendor) return [];

    const query = `
      query GetProductsByVendor($query: String!, $first: Int!) {
        products(first: $first, query: $query) {
          nodes {
            id
            title
            vendor
            productType
            tags
            totalInventory
            variants(first: 50) {
              nodes {
                id
                price
                compareAtPrice
                selectedOptions {
                  name
                  value
                }
              }
            }
          }
        }
      }
    `;

    const response = await admin.graphql(query, {
      variables: {
        query: `vendor:${vendor}`,
        first: 20
      }
    });
    const data = await response.json();

    let products = data?.data?.products?.nodes || [];

    products = products.filter(p => !selectedItems.includes(p.id));

    // ✅ FILTER: Remove products with more than 3 options
    products = filterProductsByOptionCount(products);

    return products.slice(0, 20); // Increased for rotation

  } catch (error) {
    console.error('Error fetching products by vendor:', error);
    return [];
  }
}

/**
 * Helper: Remove duplicate products
 */
function removeDuplicateProducts(products) {
  const seen = new Set();
  return products.filter(product => {
    if (seen.has(product.id)) {
      return false;
    }
    seen.add(product.id);
    return true;
  });
}