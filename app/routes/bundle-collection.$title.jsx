// app/routes/bundle.$title.jsx
import { useParams, useLoaderData, Navigate } from "@remix-run/react";
import { json } from "@remix-run/node";
import BundleCollectionForm from "../components/BundleCollectionForm";
import prisma from "../db.server.js";
import shopify from "../shopify.server";
import {
  deleteShopifyAutomaticDiscountsForBundle,
  deleteShopifyProduct,
  deleteBundleDiscount,
  deleteBundleSubscriptionSellingPlan,
} from "../utils/discountUtils";
import { getAllProductData } from "../utils/auth.server";
import {
  computeRevenueByBundleAndBreakIdsThisUtcMonth,
  loadShopCollectionsForOrderMetrics,
} from "../utils/orderMetrics.server.js";

/** Remove bundle collections with no bundles (e.g. after bundles moved to another collection). */
async function deleteOrphanBundleCollections(shop) {
  const result = await prisma.bundleCollection.deleteMany({
    where: {
      shop,
      bundles: { none: {} },
    },
  });
  if (result.count > 0) {
    console.log(`deleteOrphanBundleCollections: removed ${result.count} empty bundle collection(s) for shop ${shop}`);
  }
}

export async function loader({ request, params }) {
  try {
    const { title } = params;
    console.log('Bundle collection title from params:', title);
    const { admin, session } = await shopify.authenticate.admin(request);
    const shop = session?.shop;
    if (!shop) {
      throw new Response("Shop not found", { status: 401 });
    }
    const getProduct = await getAllProductData(request);
    let bundleCollection = null;
    
    try {
      // Use the same approach as bundle.$title.jsx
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
    
    // Always fetch all bundles for the table
    let allBundles = null;
    try {
      allBundles = await prisma.bundle.findMany({
        where: {
          shop,
        },
        include: {
          products: true
        },
        orderBy: {
          createdAt: 'desc'
        }
      });
      console.log('Database query result - allBundles:', JSON.stringify(allBundles, null, 2));
    } catch (error) {
      console.error('Error fetching all bundles:', error);
      allBundles = null;
    }

    const bundlesForTable = (allBundles || []).filter(
      (b) =>
        b.bundleType !== "ai" ||
        (b.shopifyBundleProductId != null && String(b.shopifyBundleProductId).trim() !== "")
    );

    // If editing, also fetch the specific bundle collection
    if (title && title !== 'new') {
      try {
        bundleCollection = await prisma.bundleCollection.findFirst({
          where: {
            title: decodeURIComponent(title),
            shop,
          },
          include: {
            bundles: {
              include: {
                products: true
              }
            }
          }
        });
        
        console.log('Database query result - bundleCollection:', JSON.stringify(bundleCollection, null, 2));
      } catch (error) {
        console.error('Error fetching bundle collection:', error);
        bundleCollection = null;
      }
    }

    // Fetch Bundle AI product images from Shopify (bundleAiProduct may not have images stored)
    let enrichedGetProduct = getProduct || [];
    try {
      const bundleAiProductIds = new Set();
      (allBundles || []).forEach((b) => {
        if (b.bundleType !== 'ai' || !b.bundleAiProduct) return;
        const raw = b.bundleAiProduct;
        const list = Array.isArray(raw) ? raw : (typeof raw === 'string' ? JSON.parse(raw || '[]') : []);
        (Array.isArray(list) ? list : []).forEach((p) => {
          const id = p.id || p.shopifyId || p.productId;
          if (id) bundleAiProductIds.add(String(id).startsWith('gid://') ? id : `gid://shopify/Product/${id}`);
        });
      });
      const idsToFetch = [...bundleAiProductIds].filter((id) => !(getProduct || []).some((p) => p.id === id || String(p.id) === id));
      if (idsToFetch.length > 0 && admin) {
        const nodesQuery = `
          query GetProductsByIds($ids: [ID!]!) {
            nodes(ids: $ids) {
              id
              ... on Product {
                title
                handle
                status
                images(first: 5) {
                  nodes { url altText width height }
                }
                variants(first: 10) {
                  nodes {
                    id
                    title
                    availableForSale
                    price
                    compareAtPrice
                    selectedOptions { name value }
                  }
                }
                options { name values }
              }
            }
          }
        `;
        const nodesResp = await admin.graphql(nodesQuery, { variables: { ids: idsToFetch } });
        const nodesData = (await nodesResp.json())?.data?.nodes || [];
        const existingIds = new Set((getProduct || []).map((p) => p.id));
        nodesData.forEach((node) => {
          if (!node?.id || existingIds.has(node.id)) return;
          const images = node.images?.nodes || [];
          const variants = node.variants?.nodes || [];
          const v0 = variants[0] || {};
          enrichedGetProduct = [
            ...enrichedGetProduct,
            {
              id: node.id,
              title: node.title,
              handle: node.handle,
              status: node.status,
              primaryImage: images[0]?.url || "https://cdn.shopify.com/s/files/1/0757/9955/files/placeholder-images-product-1_large.png",
              images: images.map((img) => ({ url: img.url, altText: img.altText, width: img.width, height: img.height })),
              variants: variants.map((v) => ({
                id: v.id,
                title: v.title,
                availableForSale: v.availableForSale,
                price: v.price || "0.00",
                compareAtPrice: v.compareAtPrice || null,
                selectedOptions: v.selectedOptions || [],
              })),
              price: v0.price || "0.00",
              compareAtPrice: v0.compareAtPrice || null,
            },
          ];
          existingIds.add(node.id);
        });
      }
    } catch (imgErr) {
      console.warn('Could not fetch Bundle AI product images:', imgErr);
    }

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

    let revenueByBundleId = {};
    let conversionsByBundleId = {};
    try {
      const { bundleCollections, breakCollections } =
        await loadShopCollectionsForOrderMetrics(prisma, shop);
      const monthRev = await computeRevenueByBundleAndBreakIdsThisUtcMonth(
        admin,
        bundleCollections,
        breakCollections,
      );
      revenueByBundleId = monthRev.revenueByBundleId || {};
      conversionsByBundleId = monthRev.conversionsByBundleId || {};
    } catch (e) {
      console.error('Error calculating monthly bundle metrics:', e);
    }

    // Transform the data to match the expected format with complete bundle data
    const transformedBundles = (bundlesForTable || []).map((bundle, index) => ({
      order: index + 1,
      title: bundle.title,
      subtitle: bundle.subtitle,
      status: bundle.status,
      type: bundle.bundleType === 'static' ? 'Static' : 'AI',
      bundleType: bundle.bundleType,
      conversion:
        conversionsByBundleId[bundle.id] ??
        conversionsByBundleId[String(bundle.id)] ??
        0,
      revenue: formatMoney(
        revenueByBundleId[bundle.id] ?? revenueByBundleId[String(bundle.id)] ?? 0,
      ),
      id: bundle.id,
      // Include all bundle data for the preview
      labelOption: bundle.labelOption,
      freeGiftEnabled: bundle.freeGiftEnabled,
      freeGiftId: bundle.freeGiftId,
      subscribeEnabled: bundle.subscribeEnabled,
      percentSavings: bundle.percentSavings,
      discount2: bundle.discount2,
      discount3: bundle.discount3,
      discount4: bundle.discount4,
      maxBundles: bundle.maxBundles,
      colorSettings: bundle.colorSettings,
      products: bundle.products,
      placement: bundle.placement,
      selectedItems: bundle.selectedItems,
      aiStrategies: bundle.aiStrategies, // Will be parsed in BundleCollectionPreview
      bundleAiProduct: bundle.bundleAiProduct, // AI bundle created products for preview
      startDate: bundle.startDate,
      endDate: bundle.endDate,
      customLabel: bundle.customLabel,
      freeShipping: bundle.freeShipping,
      shopifyBundleProductVariantIds: bundle.shopifyBundleProductVariantIds,
    }));

    // Transform bundle collection for preview
    const transformedBundleCollection = bundleCollection ? {
      order: 1,
      title: bundleCollection.title,
      name: bundleCollection.name,
      headerText: bundleCollection.headerText,
      id: bundleCollection.id,
      placement: bundleCollection.placement,
      selectedItems: bundleCollection.selectedItems,
      bundles: bundleCollection.bundles || [], // Direct relationship now
    } : null;

    // If no bundle collection found and we're not on the 'new' page, return a 404
    if (!transformedBundleCollection && title && title !== 'new') {
      console.log('No bundle collection found for title:', title);
      throw new Response('Bundle collection not found', { status: 404 });
    }

    console.log('Route loader returning data:', {
      getProductLength: getProduct?.length,
      bundlesLength: transformedBundles?.length,
      bundleCollection: transformedBundleCollection
    });

    return json({ getProduct: enrichedGetProduct, bundles: transformedBundles, bundleCollection: transformedBundleCollection, shopCurrency });
  } catch (error) {
    console.error("Error in loader:", error);
    return json({ getProduct: [], bundles: [], bundleCollection: null });
  }
}

export const action = async ({ request, params }) => {
  console.log('=== BUNDLE COLLECTION ACTION FUNCTION CALLED ===');
  console.log('Action params:', params);
  try {
    const { admin, session } = await shopify.authenticate.admin(request);
    const shop = session?.shop;
    if (!shop) {
      return json({ error: "Shop not found" }, { status: 401 });
    }
    const formData = await request.formData();
    const method = request.method;
    console.log('Action method:', method);
    console.log('FormData entries:', Object.fromEntries(formData.entries()));
    
    if (method === "DELETE") {
      const bundleCollectionId = formData.get("bundleCollectionId");
      const id = parseInt(bundleCollectionId, 10);
      
      try {
        const bundles = await prisma.bundle.findMany({
          where: { bundleCollectionID: id },
          select: {
            id: true,
            shopifyBundleProductId: true,
            bundleType: true,
            bundleAiProduct: true,
            subscribeEnabled: true,
            title: true,
          },
        });
        for (const b of bundles) {
          try {
            await deleteShopifyAutomaticDiscountsForBundle(admin, b.id, b?.title || null, "Bundle");
            await deleteShopifyAutomaticDiscountsForBundle(admin, b.id, b?.title || null, "BundleAI");
            await deleteBundleSubscriptionSellingPlan(admin, b.id, b);
            if (b.shopifyBundleProductId) {
              await deleteShopifyProduct(admin, b.shopifyBundleProductId);
            }
            await deleteBundleDiscount(b.id);
          } catch (e) {
            console.warn('Cleanup for bundle', b.id, e?.message);
          }
        }
        await prisma.bundleCollection.delete({
          where: { 
            id,
            shop
          }
        });
        return json({
          success: true,
          action: 'delete',
          message: "Bundle collection deleted successfully!"
        });
      } catch (error) {
        console.error('Delete error:', error);
        return json({ 
          success: false, 
          message: "Failed to delete bundle collection", 
          details: error.message 
        }, { status: 500 });
      }
    }

    if (method === "POST" || method === "PUT") {
      try {
        // Validate required fields
        const title = formData.get("title");
        const name = formData.get("name");
        
        if (!title || title.trim() === "") {
          return json({ 
            success: false, 
            message: "Title is required" 
          }, { status: 400 });
        }
        
        if (!name || name.trim() === "") {
          return json({ 
            success: false, 
            message: "Name is required" 
          }, { status: 400 });
        }

        // Parse selectedBundles from form data
        const selectedBundlesJson = formData.get("selectedBundles");
        let selectedBundles = [];
        
        if (selectedBundlesJson) {
          try {
            selectedBundles = JSON.parse(selectedBundlesJson);
          } catch (parseError) {
            console.error('Error parsing selectedBundles:', parseError);
            return json({ 
              success: false, 
              message: "Invalid selectedBundles data format" 
            }, { status: 400 });
          }
        }

        // Parse selectedItems from form data
        const selectedItemsJson = formData.get("selectedItems");
        let selectedItems = [];
        
        if (selectedItemsJson) {
          try {
            selectedItems = JSON.parse(selectedItemsJson);
            console.log('Parsed selectedItems (update):', selectedItems);
          } catch (parseError) {
            console.error('Error parsing selectedItems:', parseError);
            return json({ 
              success: false, 
              message: "Invalid selectedItems data format" 
            }, { status: 400 });
          }
        }

        // Ensure selectedItems is stored properly - normalize the format
        // ResourcePicker returns objects with {id: "gid://..."}, we need to store them as-is
        const normalizedSelectedItems = Array.isArray(selectedItems) 
          ? selectedItems.map(item => {
              // If it's already an object with id, keep it
              if (typeof item === 'object' && item !== null && item.id) {
                return item;
              }
              // If it's a string, convert to object with id
              if (typeof item === 'string') {
                return { id: item };
              }
              return item;
            })
          : [];

        console.log('Normalized selectedItems (update):', normalizedSelectedItems);
        console.log('Placement (update):', formData.get("placement"));

        const bundleCollectionData = {
          shop,
          title: formData.get("title"),
          name: formData.get("name"),
          headerText: formData.get("headerText"),
          placement: formData.get("placement") || "selectedProducts",
          selectedItems: normalizedSelectedItems.length > 0 ? normalizedSelectedItems : null
        };
        
        console.log('BundleCollection data to be updated:', bundleCollectionData);
        
        const bundleCollectionId = formData.get("id");
        console.log('bundleCollectionId:', bundleCollectionId);
        console.log('selectedBundles:', selectedBundles);
        
        // When editing: if user removed all products (bundles) from collection, delete the collection
        if (bundleCollectionId && method === 'PUT' && (!selectedBundles || selectedBundles.length === 0)) {
          try {
            await prisma.bundle.updateMany({
              where: { bundleCollectionID: parseInt(bundleCollectionId) },
              data: { bundleCollectionID: null }
            });
            await prisma.bundleCollection.delete({
              where: {
                id: parseInt(bundleCollectionId),
                shop
              }
            });
            return json({
              success: true,
              action: 'delete',
              message: "Collection had no products left and was deleted.",
              redirectUrl: '/app'
            });
          } catch (err) {
            console.error('Error deleting empty collection:', err);
            return json({ success: false, message: "Failed to delete collection" }, { status: 500 });
          }
        }
        
        // Validate that at least one bundle is selected (for create or when not deleting)
        if (!selectedBundles || selectedBundles.length === 0) {
          return json({ 
            success: false, 
            message: "At least one bundle must be selected" 
          }, { status: 400 });
        }

        // Validate selectedItems based on placement
        const placement = formData.get("placement") || "selectedProducts";
        if (placement === "selectedProducts" || placement === "selectedCollections" || placement === "allButSelected") {
          if (!normalizedSelectedItems || normalizedSelectedItems.length === 0) {
            return json({ 
              success: false, 
              message: `Please select at least one ${placement === "selectedCollections" ? "collection" : "product"} for this placement option` 
            }, { status: 400 });
          }
        }
        
        if (bundleCollectionId && method === 'PUT') {
          // Update existing bundle collection
          const updatedBundleCollection = await prisma.bundleCollection.update({
            where: { 
              id: parseInt(bundleCollectionId),
              shop // Add shop filter for security
            },
            data: {
              ...bundleCollectionData,
              updatedAt: new Date()
            }
          });

          // Update bundle associations using direct relationship
          if (selectedBundles.length > 0) {
            // First, remove all bundles from this collection
            await prisma.bundle.updateMany({
              where: {
                bundleCollectionID: updatedBundleCollection.id
              },
              data: {
                bundleCollectionID: null
              }
            });

            // Then assign selected bundles to this collection (single updateMany instead of N updates)
            const selectedBundleIds = selectedBundles
              .filter((b) => b.id)
              .map((b) => parseInt(b.id));
            if (selectedBundleIds.length > 0) {
              await prisma.bundle.updateMany({
                where: { id: { in: selectedBundleIds } },
                data: { bundleCollectionID: updatedBundleCollection.id },
              });
            }
          }

          await deleteOrphanBundleCollections(shop);

          return json({
            success: true,
            action: 'save',
            message: "Bundle collection updated successfully!",
            redirectUrl: `/bundle-collection/${encodeURIComponent(bundleCollectionData.title)}`,
          });
        } else {
          // Create new bundle collection
          const createdBundleCollection = await prisma.bundleCollection.create({
            data: bundleCollectionData,
          });
          
          // Connect selected bundles to the new collection (single updateMany instead of N updates)
          const selectedBundleIds = selectedBundles
            .filter((b) => b.id)
            .map((b) => parseInt(b.id));
          if (selectedBundleIds.length > 0) {
            await prisma.bundle.updateMany({
              where: { id: { in: selectedBundleIds } },
              data: { bundleCollectionID: createdBundleCollection.id },
            });
          }

          await deleteOrphanBundleCollections(shop);
          
          return json({
            success: true,
            action: 'save',
            message: "Bundle collection created successfully!",
            redirectUrl: `/bundle-collection/${encodeURIComponent(createdBundleCollection.title)}`,
          });
        }
      } catch (error) {
        console.error('Action error:', error);
        return json({ 
          success: false,
          message: "Failed to save bundle collection", 
          details: error.message 
        }, { status: 500 });
      }
    }

    return json({ 
      success: false,
      message: "Invalid method" 
    }, { status: 405 });
  } catch (outerError) {
    console.error('Outer action error:', outerError);
    return json({ 
      success: false,
      message: "Unexpected error in action", 
      details: outerError.message 
    }, { status: 500 });
  }
};

export default function EditBundleCollection() {
  const { title } = useParams();
  const { bundles, bundleCollection, getProduct, shopCurrency = 'USD' } = useLoaderData();

  if (title === 'new') {
    return <BundleCollectionForm isEdit={false} bundles={bundles || []} bundleCollection={bundleCollection} getProduct={getProduct || []} shopCurrency={shopCurrency} />;
  }
  
  if (title) {
    return <BundleCollectionForm isEdit={true} initialTitle={title} bundles={bundles || []} bundleCollection={bundleCollection} getProduct={getProduct || []} shopCurrency={shopCurrency} />; 
  }
  
  return <Navigate to="/bundle-collection/new" />;
}
