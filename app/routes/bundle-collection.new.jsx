// app/routes/bundle.$title.jsx
import { useParams, useLoaderData } from "@remix-run/react";
import { json } from "@remix-run/node";
import BundleCollectionForm from "../components/BundleCollectionForm";
import prisma from "../db.server.js";
import shopify from "../shopify.server";

export async function loader({ request }) {
  try {
    const { admin } = await shopify.authenticate.admin(request);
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
      include: {
        products: true
      },
      orderBy: {
        createdAt: 'desc'
      }
    });


    // Transform the data to match the expected format with complete bundle data
    const transformedBundles = bundles.map((bundle, index) => ({
      order: index + 1,
      title: bundle.title,
      subtitle: bundle.subtitle,
      status: bundle.status,
      type: bundle.bundleType === 'static' ? 'Static' : 'AI',
      bundleType: bundle.bundleType,
      conversion: 0, // This would need to be calculated from analytics data
      revenue: "$0", // This would need to be calculated from analytics data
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
      startDate: bundle.startDate,
      endDate: bundle.endDate,
      customLabel: bundle.customLabel,
      freeShipping: bundle.freeShipping
    }));

    return json({ bundles: transformedBundles, getProduct });
  } catch (error) {
    console.error("Error in loader:", error);
    return json({ bundles: [], getProduct: [] });
  }
}

export const action = async ({ request, params }) => {
  console.log('=== BUNDLE COLLECTION ACTION FUNCTION CALLED ===');
  console.log('Action params:', params);
  try {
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
          } catch (parseError) {
            console.error('Error parsing selectedItems:', parseError);
            return json({ 
              success: false, 
              message: "Invalid selectedItems data format" 
            }, { status: 400 });
          }
        }

        const bundleCollectionData = {
          shop: 'bundle-ai.myshopify.com',
          title: formData.get("title"),
          name: formData.get("name"),
          headerText: formData.get("headerText"),
          placement: formData.get("placement") || "selectedProducts",
          selectedItems: selectedItems
        };
        
        // Validate that at least one bundle is selected
        if (!selectedBundles || selectedBundles.length === 0) {
          return json({ 
            success: false, 
            message: "At least one bundle must be selected" 
          }, { status: 400 });
        }
        
        // Create new bundle collection
        const createdBundleCollection = await prisma.bundleCollection.create({
          data: bundleCollectionData,
        });
        
        // Connect selected bundles to the new collection using direct relationship
        if (selectedBundles.length > 0) {
          for (let i = 0; i < selectedBundles.length; i++) {
            const bundleItem = selectedBundles[i];
            if (bundleItem.id) {
              await prisma.bundle.update({
                where: {
                  id: parseInt(bundleItem.id)
                },
                data: {
                  bundleCollectionID: createdBundleCollection.id
                }
              });
            }
          }
        }
        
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
  const { bundles, getProduct } = useLoaderData();
  return <BundleCollectionForm isEdit={false} initialTitle={title} bundles={bundles} getProduct={getProduct} />;
}
