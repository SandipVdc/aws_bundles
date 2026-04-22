// app/routes/bundle-collection.new.jsx
import { useParams, useLoaderData } from "@remix-run/react";
import { json } from "@remix-run/node";
import BundleCollectionForm from "../components/BundleCollectionForm";
import prisma from "../db.server.js";
import shopify from "../shopify.server";
import {
  computeRevenueByBundleAndBreakIdsThisUtcMonth,
  loadShopCollectionsForOrderMetrics,
} from "../utils/orderMetrics.server.js";

/** Remove bundle collections that have no bundles linked anymore. */
async function deleteOrphanBundleCollections(shop) {
  const result = await prisma.bundleCollection.deleteMany({
    where: {
      shop,
      bundles: { none: {} },
    },
  });
  if (result.count > 0) {
    console.log(`deleteOrphanBundleCollections(new): removed ${result.count} empty bundle collection(s) for shop ${shop}`);
  }
}

export async function loader({ request }) {
  try {
    const { admin, session } = await shopify.authenticate.admin(request);
    const shop = session?.shop;
    if (!shop) {
      throw new Response("Shop not found", { status: 401 });
    }
    let getProduct = null;
    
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
      
      if (response.errors?.length) {
        console.error('GraphQL errors:', response.errors);
        throw new Error('GraphQL query failed');
      }

      const products = parsed.data.products.nodes || [];
      
      // Transform products to match the expected format
      getProduct = products.map(product => {
        const images = product.images?.nodes || [];
        const variants = product.variants?.nodes || [];
        const primaryVariant = variants[0] || {};

        return {
          id: product.id,
          title: product.title,
          description: product.description,
          handle: product.handle,
          status: product.status,
          vendor: product.vendor,
          productType: product.productType,
          tags: product.tags,
          images: images.map(img => ({
            url: img.url,
            altText: img.altText,
            width: img.width,
            height: img.height,
          })),
          primaryImage: images[0]?.url || "https://via.placeholder.com/300x300",
          variants: variants.map(variant => ({
            id: variant.id,
            title: variant.title,
            availableForSale: variant.availableForSale,
            price: variant.price || "0.00",
            compareAtPrice: variant.compareAtPrice || null,
            selectedOptions: variant.selectedOptions || [],
          })),
          options: product.options || [],
          available: primaryVariant.availableForSale || false,
          price: primaryVariant.price || "0.00",
          compareAtPrice: primaryVariant.compareAtPrice || null,
        };
      });
      
    } catch (productError) {
      console.error('Error fetching product data:', productError);
      getProduct = [];
    }
    
    // Fetch all bundles from the database with products and complete data
    const bundles = await prisma.bundle.findMany({
      where: { shop },
      include: {
        products: true
      },
      orderBy: {
        createdAt: 'desc'
      }
    });

    // Table: only show AI bundles that are fully created (Shopify product exists). Pending AI rows stay in DB until background job finishes.
    const bundlesForTable = (bundles || []).filter(
      (b) =>
        b.bundleType !== "ai" ||
        (b.shopifyBundleProductId != null && String(b.shopifyBundleProductId).trim() !== "")
    );

    // Fetch Bundle AI product images from Shopify (bundleAiProduct may not have images stored)
    let enrichedGetProduct = getProduct || [];
    try {
      const bundleAiProductIds = new Set();
      (bundles || []).forEach((b) => {
        if (b.bundleType !== 'ai' || !b.bundleAiProduct) return;
        const raw = b.bundleAiProduct;
        const list = Array.isArray(raw) ? raw : (typeof raw === 'string' ? JSON.parse(raw || '[]') : []);
        (Array.isArray(list) ? list : []).forEach((p) => {
          const id = p.id || p.shopifyId || p.productId;
          if (id) bundleAiProductIds.add(String(id).startsWith('gid://') ? id : `gid://shopify/Product/${id}`);
        });
      });
      const existingIds = new Set((getProduct || []).map((p) => p.id));
      const idsToFetch = [...bundleAiProductIds].filter((id) => !existingIds.has(id));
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
      console.error('Error calculating monthly bundle metrics (new):', e);
    }

    // Transform the data to match the expected format with complete bundle data
    const transformedBundles = bundlesForTable.map((bundle, index) => ({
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
      aiStrategies: bundle.aiStrategies,
      bundleAiProduct: bundle.bundleAiProduct, // AI bundle created products for preview
      startDate: bundle.startDate,
      endDate: bundle.endDate,
      customLabel: bundle.customLabel,
      freeShipping: bundle.freeShipping
    }));

    return json({ bundles: transformedBundles, getProduct: enrichedGetProduct, shopCurrency });
  } catch (error) {
    console.error("Error in loader:", error);
    return json({ bundles: [], getProduct: [] });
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
            console.log('Parsed selectedItems:', selectedItems);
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

        console.log('Normalized selectedItems:', normalizedSelectedItems);
        console.log('Placement:', formData.get("placement"));

        const bundleCollectionData = {
          shop,
          title: formData.get("title"),
          name: formData.get("name"),
          headerText: formData.get("headerText"),
          placement: formData.get("placement") || "selectedProducts",
          selectedItems: normalizedSelectedItems.length > 0 ? normalizedSelectedItems : null
        };
        
        console.log('BundleCollection data to be saved:', bundleCollectionData);
        
        // Validate that at least one bundle is selected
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
        
        // Create new bundle collection
        const createdBundleCollection = await prisma.bundleCollection.create({
          data: bundleCollectionData,
        });
        
        // Connect selected bundles in one updateMany instead of N updates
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
  const { bundles, getProduct, shopCurrency = 'USD' } = useLoaderData();
  return (
    <BundleCollectionForm isEdit={false} initialTitle={title} bundles={bundles} getProduct={getProduct} shopCurrency={shopCurrency} />
  );
}
