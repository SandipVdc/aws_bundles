// app/routes/bundle.$title.jsx
import { useParams, useLoaderData, Navigate } from "@remix-run/react";
import { json } from "@remix-run/node";
import BundleCollectionForm from "../components/BundleCollectionForm";
import prisma from "../db.server.js";
import shopify from "../shopify.server";
import { getAllProductData } from "../utils/auth.server";

export async function loader({ request, params }) {
  try {
    const { title } = params;
    console.log('Bundle collection title from params:', title);
    const { admin } = await shopify.authenticate.admin(request);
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
          shop: "bundle-ai.myshopify.com",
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

    // If editing, also fetch the specific bundle collection
    if (title && title !== 'new') {
      try {
        bundleCollection = await prisma.bundleCollection.findFirst({
          where: {
            title: decodeURIComponent(title),
            shop: "bundle-ai.myshopify.com",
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

    // Transform the data to match the expected format with complete bundle data
    const transformedBundles = allBundles?.map((bundle, index) => ({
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

    return json({ getProduct, bundles: transformedBundles, bundleCollection: transformedBundleCollection });
  } catch (error) {
    console.error("Error in loader:", error);
    return json({ getProduct: [], bundles: [], bundleCollection: null });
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
    
    if (method === "DELETE") {
      const bundleCollectionId = formData.get("bundleCollectionId");
      
      try {
        await prisma.bundleCollection.delete({
          where: { 
            id: parseInt(bundleCollectionId),
            shop: 'bundle-ai.myshopify.com' // Add shop filter for security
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
        
        const bundleCollectionId = formData.get("id");
        console.log('bundleCollectionId:', bundleCollectionId);
        console.log('selectedBundles:', selectedBundles);
        
        // Validate that at least one bundle is selected
        if (!selectedBundles || selectedBundles.length === 0) {
          return json({ 
            success: false, 
            message: "At least one bundle must be selected" 
          }, { status: 400 });
        }
        
        if (bundleCollectionId && method === 'PUT') {
          // Update existing bundle collection
          const updatedBundleCollection = await prisma.bundleCollection.update({
            where: { 
              id: parseInt(bundleCollectionId),
              shop: 'bundle-ai.myshopify.com' // Add shop filter for security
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

            // Then assign selected bundles to this collection
            for (let i = 0; i < selectedBundles.length; i++) {
              const bundleItem = selectedBundles[i];
              if (bundleItem.id) {
                await prisma.bundle.update({
                  where: {
                    id: parseInt(bundleItem.id)
                  },
                  data: {
                    bundleCollectionID: updatedBundleCollection.id
                  }
                });
              }
            }
          }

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
  const { bundles, bundleCollection, getProduct } = useLoaderData();

  if (title === 'new') {
    return <BundleCollectionForm isEdit={false} bundles={bundles || []} bundleCollection={bundleCollection} getProduct={getProduct || []} />;
  }
  
  if (title) {
    return <BundleCollectionForm isEdit={true} initialTitle={title} bundles={bundles || []} bundleCollection={bundleCollection} getProduct={getProduct || []} />; 
  }
  
  return <Navigate to="/bundle-collection/new" />;
}
