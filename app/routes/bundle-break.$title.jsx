// app/routes/bundle-break.$title.jsx
import { useParams, useLoaderData, Navigate } from "@remix-run/react";
import { json } from "@remix-run/node";
import BundleBreakForm from "../components/BundleBreakForm";
import shopify from "../shopify.server";
import prisma from "../db.server";
import { deleteShopifyAutomaticDiscountsForBundle, deleteShopifyProduct } from "../utils/discountUtils";
import { getAllProductData } from "../utils/auth.server";
import {
  computeRevenueByBundleAndBreakIdsThisUtcMonth,
  loadShopCollectionsForOrderMetrics,
} from "../utils/orderMetrics.server.js";

/** Remove break collections with no breaks (e.g. after breaks moved to another collection). */
async function deleteOrphanBreakCollections(shop) {
  const result = await prisma.breakCollection.deleteMany({
    where: {
      shop,
      breaks: { none: {} },
    },
  });
  if (result.count > 0) {
    console.log(`deleteOrphanBreakCollections: removed ${result.count} empty break collection(s) for shop ${shop}`);
  }
}

export async function loader({ request, params }) {
  try {
    const { title } = params;
    console.log('title from params:', title);
    const { admin, session } = await shopify.authenticate.admin(request);
    const shop = session?.shop;
    if (!shop) {
      throw new Response("Shop not found", { status: 401 });
    }
    const getProduct = await getAllProductData(request);
    let Breaks = null;
    try {
      const response = await admin.graphql(`
        {
          products(first: 100) {
            nodes {
              id
              title
              description
              handle
              status
              productType
              vendor
              tags
              images(first: 5) {
                nodes {
                  url
                  altText
                  width
                  height
                }
              }
              variants(first: 10) {
                nodes {
                  id
                  title
                  availableForSale
                  price
                  compareAtPrice
                  selectedOptions {
                    name
                    value
                  }
                }
              }
              options {
                name
                values
              }
            }
          }
        }
      `);
      
      const parsed = await response.json();
      
      if (parsed.errors?.length) {
        console.error('GraphQL errors:', parsed.errors);
        throw new Error('GraphQL query failed');
      }
    
      if (!parsed.data?.products?.nodes) {
        console.error('Invalid GraphQL response structure:', parsed);
        throw new Error('Invalid GraphQL response structure');
      }
    
      const products = parsed.data.products.nodes || [];
      
     
      
    } catch (productError) {
      console.error('Error fetching product data:', productError);
      // Don't overwrite getProduct here - it already has valid data from getAllProductData
    }
    
    // Fetch break collection from the database for preview
    let breakCollection = null;
    let allBreaks = null;

    // Always fetch all breaks for the table
    try {
      allBreaks = await prisma.Break.findMany({
        where: {
          shop,
        },
        include: {
          products: {
            include: {
              quantities: true
            }
          }
        }
      });
      console.log('Database query result - allBreaks:', JSON.stringify(allBreaks, null, 2));
      // console.log('Found all Breaks:', allBreaks);
    } catch (error) {
      console.error('Error fetching all Breaks:', error);
      allBreaks = null;
    }

    // If editing, also fetch the specific break collection
    if (title && title !== 'new') {
      try {
        breakCollection = await prisma.breakCollection.findFirst({
          where: {
            title: decodeURIComponent(title),
            shop,
          },
          include: {
            breaks: {
              include: {
                products: {
                  include: {
                    quantities: true
                  }
                }
              }
            }
          }
        });
        
        // console.log('Database query result - breakCollection:', JSON.stringify(breakCollection, null, 2));
        console.log('Found break collection:', breakCollection);
      } catch (error) {
        console.error('Error fetching break collection:', error);
        breakCollection = null;
      }
    }

    // Transform break collection for preview
    const transformedBreakCollection = breakCollection ? {
      order: 1,
      title: breakCollection.title,
      name: breakCollection.name,
      headerText: breakCollection.headerText,
      id: breakCollection.id,
      placement: breakCollection.placement,
      selectedItems: breakCollection.selectedItems,
      breaks: breakCollection.breaks || [],
    } : null;




    // Fetch shop currency for preview
    let shopCurrency = 'USD';
    try {
      const shopResp = await admin.graphql(`query { shop { currencyCode } }`);
      const shopData = await shopResp.json();
      shopCurrency = shopData?.data?.shop?.currencyCode || 'USD';
    } catch (e) {
      console.warn('Could not fetch shop currency:', e);
    }

    const formatMoney = (value) => new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: shopCurrency || 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(Number(value || 0));

    let revenueByBreakId = {};
    let conversionsByBreakId = {};
    try {
      const { bundleCollections, breakCollections } =
        await loadShopCollectionsForOrderMetrics(prisma, shop);
      const monthRev = await computeRevenueByBundleAndBreakIdsThisUtcMonth(
        admin,
        bundleCollections,
        breakCollections,
      );
      revenueByBreakId = monthRev.revenueByBreakId || {};
      conversionsByBreakId = monthRev.conversionsByBreakId || {};
    } catch (e) {
      console.error('Error calculating monthly break metrics:', e);
    }

    // Transform the data to match the expected format with complete break data
    // Always use allBreaks for the table data
    const transformedBreak = allBreaks?.map((breakItem, index) => ({
      order: breakItem.order || index + 1,
      title: breakItem.title,
      status: breakItem.status,
      conversion:
        conversionsByBreakId[breakItem.id] ??
        conversionsByBreakId[String(breakItem.id)] ??
        0,
      revenue: formatMoney(
        revenueByBreakId[breakItem.id] ?? revenueByBreakId[String(breakItem.id)] ?? 0,
      ),
      id: breakItem.id,
      labelOption: breakItem.labelOption,
      subscribeEnabled: breakItem.subscribeEnabled,
      percentSavings: breakItem.percentSavings,
      colorSettings: breakItem.colorSettings,
      products: breakItem.products,
      startDate: breakItem.startDate,
      endDate: breakItem.endDate,
      customLabel: breakItem.customLabel,
      freeShipping: breakItem.freeShipping
    }));
    
    console.log('Transformed break data:', JSON.stringify(transformedBreak, null, 2));
    // console.log('transformedBreak',transformedBreak);
    // If no break collection found and we're not on the 'new' page, return a 404
    if (!transformedBreakCollection && title && title !== 'new') {
      console.log('No break collection found for title:', title);
      throw new Response('Break collection not found', { status: 404 });
    }

    console.log('Route loader returning data:', {
      getProductLength: getProduct?.length,
      breaksLength: transformedBreak?.length,
      breakCollection: transformedBreakCollection
    });

    return json({ getProduct, breaks: transformedBreak, breakCollection: transformedBreakCollection, shopCurrency });
  } catch (error) {
    console.error("Error in loader:", error);
    return json({ getProduct: [], breaks: [], breakCollection: null, shopCurrency: 'USD' });
  }
}

// export const action = async ({ request, params }) => {
//   console.log('=== ACTION FUNCTION CALLED ===');
//   console.log('Action params:', params);
//   try {
//     const formData = await request.formData();
//     const method = request.method;
//     console.log('Action method:', method);
//     console.log('FormData entries:', Object.fromEntries(formData.entries()));
    
//     if (method === "DELETE") {
//       const breakId = formData.get("breakId");
      
//       try {
//         await prisma.break.delete({
//           where: { 
//             id: parseInt(breakId),
//             shop: 'bundle-ai.myshopify.com' // Add shop filter for security
//           }
//         });
//         return json({
//           success: true,
//           action: 'delete',
//           message: "Break deleted successfully!"
//         });
//       } catch (error) {
//         console.error('Delete error:', error);
//         return json({ 
//           success: false,
//           message: "Failed to delete break", 
//           details: error.message 
//         }, { status: 500 });
//       }
//     }

//     if (method === "POST" || method === "PUT") {
      
//       try {
//         // Validate required fields
//         const title = formData.get("title");
//         const name = formData.get("name");
        
//         if (!title || title.trim() === "") {
//           return json({ 
//             success: false, 
//             message: "Title is required" 
//           }, { status: 400 });
//         }
        
//         if (!name || name.trim() === "") {
//           return json({ 
//             success: false, 
//             message: "Name is required" 
//           }, { status: 400 });
//         }

//         // Parse selectedBreaks from form data
//         const selectedBreaksJson = formData.get("selectedBreaks");
//         let selectedBreaks = [];
        
//         if (selectedBreaksJson) {
//           try {
//             selectedBreaks = JSON.parse(selectedBreaksJson);
//           } catch (parseError) {
//             console.error('Error parsing selectedBreaks:', parseError);
//             return json({ 
//               success: false, 
//               message: "Invalid selectedBreaks data format" 
//             }, { status: 400 });
//           }
//         }

//         // Parse selectedItems from form data
//         const selectedItemsJson = formData.get("selectedItems");
//         let selectedItems = [];
        
//         if (selectedItemsJson) {
//           try {
//             selectedItems = JSON.parse(selectedItemsJson);
//           } catch (parseError) {
//             console.error('Error parsing selectedItems:', parseError);
//             return json({ 
//               success: false, 
//               message: "Invalid selectedItems data format" 
//             }, { status: 400 });
//           }
//         }

//         const breakCollectionData = {
//           shop: 'bundle-ai.myshopify.com',
//           title: formData.get("title"),
//           name: formData.get("name"),
//           headerText: formData.get("headerText"),
//           placement: formData.get("placement") || "selectedProducts",
//           selectedItems: selectedItems
//         };
        
//         const breakCollectionId = formData.get("id");
//         console.log('breakCollectionId:', breakCollectionId);
//         console.log('selectedBreaks:', selectedBreaks);
        
//         // Validate that at least one break is selected
//         if (!selectedBreaks || selectedBreaks.length === 0) {
//           return json({ 
//             success: false, 
//             message: "At least one break must be selected" 
//           }, { status: 400 });
//         }
        
//         if (breakCollectionId && method === 'PUT') {
//           // Update existing break collection
//           const updatedBreakCollection = await prisma.breakCollection.update({
//             where: { 
//               id: parseInt(breakCollectionId),
//               shop: 'bundle-ai.myshopify.com' // Add shop filter for security
//             },
//             data: {
//               ...breakCollectionData,
//               updatedAt: new Date()
//             }
//           });

//                             // Update break associations (one-to-many relationship)
//           if (selectedBreaks.length > 0) {
//             // First, remove all breaks from this collection
//             await prisma.break.updateMany({
//               where: {
//                 breakCollectionId: updatedBreakCollection.id
//               },
//               data: {
//                 breakCollectionId: null
//               }
//             });

//             // Then assign selected breaks to this collection
//             for (let i = 0; i < selectedBreaks.length; i++) {
//               const breakItem = selectedBreaks[i];
//               if (breakItem.id) {
//                 await prisma.break.update({
//                   where: {
//                     id: parseInt(breakItem.id)
//                   },
//                   data: {
//                     breakCollectionId: updatedBreakCollection.id
//                   }
//                 });
//               }
//             }
//           }

//           return json({
//             success: true,
//             action: 'save',
//             message: "Break collection updated successfully!",
//             redirectUrl: `/bundle-break/${encodeURIComponent(breakCollectionData.title)}`,
//           });
//         } else {
//           // Create new break collection
//           const createdBreakCollection = await prisma.breakCollection.create({
//             data: breakCollectionData,
//           });
          
//           // Connect selected breaks to the new collection (one-to-many relationship)
//           if (selectedBreaks.length > 0) {
//             for (let i = 0; i < selectedBreaks.length; i++) {
//               const breakItem = selectedBreaks[i];
//               if (breakItem.id) {
//                 await prisma.break.update({
//                   where: {
//                     id: parseInt(breakItem.id)
//                   },
//                   data: {
//                     breakCollectionId: createdBreakCollection.id
//                   }
//                 });
//               }
//             }
//           }
          
//           return json({
//             success: true,
//             action: 'save',
//             message: "Break collection created successfully!",
//             redirectUrl: `/bundle-break/${encodeURIComponent(createdBreakCollection.title)}`,
//           });
//         }
//       } catch (error) {
//         console.error('Action error:', error);
//         return json({ 
//           success: false,
//           message: "Failed to save break collection", 
//           details: error.message 
//         }, { status: 500 });
//       }
//     }

//     return json({ 
//       success: false,
//       message: "Invalid method" 
//     }, { status: 405 });
//   } catch (outerError) {
//     console.error('Outer action error:', outerError);
//     return json({ 
//       success: false,
//       message: "Unexpected error in action", 
//       details: outerError.message 
//     }, { status: 500 });
//   }
// };
// export async function action({ request }) {
//   const formData = await request.formData();
//   const intent = formData.get("intent");

//   // -------------------------
//   // DELETE BREAK
//   // -------------------------
//   if (intent === "delete-break") {
//     const breakId = Number(formData.get("breakId"));

//     try {
//       await prisma.break.delete({
//         where: { id: breakId }
//       });

//       return json({
//         success: true,
//         message: "Break deleted successfully",
//         redirectUrl: "/bundle-break/new"
//       });
//     } catch (err) {
//       console.error("Error deleting break:", err);

//       return json({
//         success: false,
//         message: "Failed to delete break"
//       });
//     }
//   }

//   // -------------------------
//   // बाकी create/update logic
//   // -------------------------


  
//   return json({
//     success: false,
//     message: "Invalid action"
//   });
// }

export async function action({ request, params }) {
  console.log("=== ACTION FUNCTION CALLED ===");

  const { admin, session } = await shopify.authenticate.admin(request);
  const shop = session?.shop;
  if (!shop) {
    return json({ error: "Shop not found" }, { status: 401 });
  }

  const formData = await request.formData();
  const intent = formData.get("intent");
  const method = request.method;

  console.log("Intent:", intent);
  console.log("FormData:", Object.fromEntries(formData.entries()));

  // ----------------------------------------------------
  // 1) DELETE BREAK (WORKING)
  // ----------------------------------------------------
  if (intent === "delete-break") {
    const breakId = Number(formData.get("breakId"));

    try {
      const breakToDelete = await prisma.break.findUnique({
        where: { id: breakId },
        select: { shopifyBreakProductId: true, breakCollectionId: true }
      });

      const shopifyProductId = breakToDelete?.shopifyBreakProductId;
      const breakCollectionId = breakToDelete?.breakCollectionId;

      // Delete from Shopify first (discounts + product)
      await deleteShopifyAutomaticDiscountsForBundle(admin, breakId, breakToDelete?.title || null, "Break");
      if (shopifyProductId) {
        await deleteShopifyProduct(admin, shopifyProductId);
      }

      await prisma.break.delete({
        where: { id: breakId },
      });

      // If this was the only break in its collection, delete the empty break collection
      if (breakCollectionId) {
        const remainingBreaks = await prisma.break.count({
          where: { breakCollectionId }
        });
        if (remainingBreaks === 0) {
          await prisma.breakCollection.delete({
            where: {
              id: breakCollectionId,
              shop,
            },
          });
        }
      }

      return json({
        success: true,
        message: "Break deleted successfully",
        redirectUrl: "/bundle-break/new",
      });
    } catch (err) {
      console.error("Error deleting break:", err);
      return json({
        success: false,
        message: "Failed to delete break",
      });
    }
  }

  // ----------------------------------------------------
  // 2) CREATE OR UPDATE BREAK COLLECTION (POST / PUT)
  // ----------------------------------------------------
  if (method === "POST" || method === "PUT") {
    try {
      const title = formData.get("title");
      const name = formData.get("name");

      // ---------------- Required Fields ----------------
      if (!title || title.trim() === "") {
        return json({ success: false, message: "Title is required" }, { status: 400 });
      }

      if (!name || name.trim() === "") {
        return json({ success: false, message: "Name is required" }, { status: 400 });
      }

      // ---------------- Parse selected breaks ----------------
      let selectedBreaks = [];
      const selectedBreaksJson = formData.get("selectedBreaks");

      if (selectedBreaksJson) {
        try {
          selectedBreaks = JSON.parse(selectedBreaksJson);
        } catch (err) {
          return json({
            success: false,
            message: "Invalid selectedBreaks JSON",
          });
        }
      }

      // Validation: for NEW collections we require at least one break;
      // for existing collections, an empty selection means delete the collection (handled below).
      if ((!selectedBreaks || selectedBreaks.length === 0) && !formData.get("id")) {
        return json({
          success: false,
          message: "At least one break must be selected",
        });
      }

      // ---------------- Parse selected items ----------------
      let selectedItems = [];
      const selectedItemsJson = formData.get("selectedItems");

      if (selectedItemsJson) {
        try {
          selectedItems = JSON.parse(selectedItemsJson);
        } catch (err) {
          return json({
            success: false,
            message: "Invalid selectedItems JSON",
          });
        }
      }
      const placement = formData.get("placement");
      if (!placement) {
        return json({
          success: false,
          message: "Please select one placement option",
        }, { status: 400 });
      }
      const needsSelection =
        placement === "selectedProducts" ||
        placement === "selectedCollections" ||
        placement === "allButSelected";
      if (needsSelection && (!selectedItems || selectedItems.length === 0)) {
        return json({
          success: false,
          message: `Please select at least one ${placement === "selectedCollections" ? "collection" : "product"} for this placement option`,
        }, { status: 400 });
      }

      // ---------------- Prepare Break Collection Data ----------------
      const breakCollectionData = {
        shop,
        title,
        name,
        headerText: formData.get("headerText"),
        placement,
        selectedItems,
      };

      const breakCollectionId = formData.get("id");

      // When editing: if user removed all breaks from collection, delete the collection
      if (breakCollectionId && method === "PUT" && (!selectedBreaks || selectedBreaks.length === 0)) {
        try {
          const breaks = await prisma.break.findMany({
            where: { breakCollectionId: parseInt(breakCollectionId) },
            select: { id: true, shopifyBreakProductId: true },
          });
          for (const br of breaks) {
            try {
              await deleteShopifyAutomaticDiscountsForBundle(admin, br.id, br?.title || null, "Break");
              if (br.shopifyBreakProductId) {
                await deleteShopifyProduct(admin, br.shopifyBreakProductId);
              }
            } catch (e) {
              console.warn('Cleanup for break', br.id, e?.message);
            }
          }
          await prisma.breakCollection.delete({
            where: {
              id: parseInt(breakCollectionId),
              shop,
            },
          });
          return json({
            success: true,
            action: "delete",
            message: "Break collection had no breaks left and was deleted.",
            redirectUrl: "/app",
          });
        } catch (err) {
          console.error("Error deleting empty break collection:", err);
          return json({ success: false, message: "Failed to delete break collection" }, { status: 500 });
        }
      }

      // ----------------------------------------------------
      // 2A) UPDATE EXISTING BREAK COLLECTION
      // ----------------------------------------------------
      if (breakCollectionId && method === "PUT") {
        const updatedBreakCollection = await prisma.breakCollection.update({
          where: {
            id: Number(breakCollectionId),
            shop,
          },
          data: {
            ...breakCollectionData,
            updatedAt: new Date(),
          },
        });

        // Clear old breaks → Set new breaks
        await prisma.break.updateMany({
          where: { breakCollectionId: updatedBreakCollection.id },
          data: { breakCollectionId: null },
        });

        for (let b of selectedBreaks) {
          if (b.id) {
            await prisma.break.update({
              where: { id: Number(b.id) },
              data: { breakCollectionId: updatedBreakCollection.id },
            });
          }
        }

        await deleteOrphanBreakCollections(shop);

        return json({
          success: true,
          action: "update",
          message: "Break Collection Updated Successfully",
          redirectUrl: `/bundle-break/${encodeURIComponent(title)}`,
        });
      }

      // ----------------------------------------------------
      // 2B) CREATE NEW BREAK COLLECTION
      // ----------------------------------------------------
      const createdBreakCollection = await prisma.breakCollection.create({
        data: breakCollectionData,
      });

      for (let b of selectedBreaks) {
        if (b.id) {
          await prisma.break.update({
            where: { id: Number(b.id) },
            data: { breakCollectionId: createdBreakCollection.id },
          });
        }
      }

      await deleteOrphanBreakCollections(shop);

      return json({
        success: true,
        action: "create",
        message: "Break Collection Created Successfully",
        redirectUrl: `/bundle-break/${encodeURIComponent(createdBreakCollection.title)}`,
      });
    } catch (err) {
      console.error("Action error:", err);
      return json({
        success: false,
        message: "Failed to save break collection",
        details: err.message,
      });
    }
  }

  // ----------------------------------------------------
  // Invalid method or unknown action
  // ----------------------------------------------------
  return json({
    success: false,
    message: "Invalid action/method",
  });
}


export default function EditBundleBreak() {
  const { title } = useParams();
  const { breaks, breakCollection, getProduct, shopCurrency = 'USD' } = useLoaderData();

  if (title === 'new') {
    return <BundleBreakForm isEdit={false} breaks={breaks || []} breakCollection={breakCollection} getProduct={getProduct || []} shopCurrency={shopCurrency} />;
  }
  
  if (title) {
    return <BundleBreakForm isEdit={true} initialTitle={title} breaks={breaks || []} breakCollection={breakCollection} getProduct={getProduct || []} shopCurrency={shopCurrency} />; 
  }
  
  return <Navigate to="/bundle-break/new" />;
}