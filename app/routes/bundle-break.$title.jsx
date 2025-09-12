// app/routes/bundle-break.$title.jsx
import { useParams, useLoaderData, Navigate } from "@remix-run/react";
import { json } from "@remix-run/node";
import BundleBreakForm from "../components/BundleBreakForm";
import shopify from "../shopify.server";
import prisma from "../db.server";
import { getAllProductData } from "../utils/auth.server";
export async function loader({ request, params }) {
  try {
    const { title } = params;
    console.log('title from params:', title);
    const { admin } = await shopify.authenticate.admin(request);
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
          shop: "bundle-ai.myshopify.com",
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
            shop: "bundle-ai.myshopify.com",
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
        
        console.log('Database query result - breakCollection:', JSON.stringify(breakCollection, null, 2));
        // console.log('Found break collection:', breakCollection);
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




    // Transform the data to match the expected format with complete break data
    // Always use allBreaks for the table data
    const transformedBreak = allBreaks?.map((breakItem, index) => ({
      order: breakItem.order || index + 1,
      title: breakItem.title,
      status: breakItem.status,
      conversion: 0, // This would need to be calculated from analytics data
      revenue: "$0", // This would need to be calculated from analytics data
      id: breakItem.id,
      labelOption: breakItem.labelOption,
      subscribeEnabled: breakItem.subscribeEnabled,
      percentSavings: breakItem.percentSavings,
      colorSettings: breakItem.colorSettings,
      products: breakItem.products,
      startDate: breakItem.startDate,
      endDate: breakItem.endDate,
      customLabel: breakItem.customLabel,
      freeShipping: breakItem.freeShipping,
      products: breakItem.products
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

    return json({ getProduct, breaks: transformedBreak, breakCollection: transformedBreakCollection });
  } catch (error) {
    console.error("Error in loader:", error);
    return json({ getProduct: [], breaks: [], breakCollection: null });
  }
}

export const action = async ({ request, params }) => {
  console.log('=== ACTION FUNCTION CALLED ===');
  console.log('Action params:', params);
  try {
    const formData = await request.formData();
    const method = request.method;
    console.log('Action method:', method);
    console.log('FormData entries:', Object.fromEntries(formData.entries()));
    
    if (method === "DELETE") {
      const breakId = formData.get("breakId");
      
      try {
        await prisma.break.delete({
          where: { 
            id: parseInt(breakId),
            shop: 'bundle-ai.myshopify.com' // Add shop filter for security
          }
        });
        return json({
          success: true,
          action: 'delete',
          message: "Break deleted successfully!"
        });
      } catch (error) {
        console.error('Delete error:', error);
        return json({ 
          success: false,
          message: "Failed to delete break", 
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

        // Parse selectedBreaks from form data
        const selectedBreaksJson = formData.get("selectedBreaks");
        let selectedBreaks = [];
        
        if (selectedBreaksJson) {
          try {
            selectedBreaks = JSON.parse(selectedBreaksJson);
          } catch (parseError) {
            console.error('Error parsing selectedBreaks:', parseError);
            return json({ 
              success: false, 
              message: "Invalid selectedBreaks data format" 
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

        const breakCollectionData = {
          shop: 'bundle-ai.myshopify.com',
          title: formData.get("title"),
          name: formData.get("name"),
          headerText: formData.get("headerText"),
          placement: formData.get("placement") || "selectedProducts",
          selectedItems: selectedItems
        };
        
        const breakCollectionId = formData.get("id");
        console.log('breakCollectionId:', breakCollectionId);
        console.log('selectedBreaks:', selectedBreaks);
        
        // Validate that at least one break is selected
        if (!selectedBreaks || selectedBreaks.length === 0) {
          return json({ 
            success: false, 
            message: "At least one break must be selected" 
          }, { status: 400 });
        }
        
        if (breakCollectionId && method === 'PUT') {
          // Update existing break collection
          const updatedBreakCollection = await prisma.breakCollection.update({
            where: { 
              id: parseInt(breakCollectionId),
              shop: 'bundle-ai.myshopify.com' // Add shop filter for security
            },
            data: {
              ...breakCollectionData,
              updatedAt: new Date()
            }
          });

                            // Update break associations (one-to-many relationship)
          if (selectedBreaks.length > 0) {
            // First, remove all breaks from this collection
            await prisma.break.updateMany({
              where: {
                breakCollectionId: updatedBreakCollection.id
              },
              data: {
                breakCollectionId: null
              }
            });

            // Then assign selected breaks to this collection
            for (let i = 0; i < selectedBreaks.length; i++) {
              const breakItem = selectedBreaks[i];
              if (breakItem.id) {
                await prisma.break.update({
                  where: {
                    id: parseInt(breakItem.id)
                  },
                  data: {
                    breakCollectionId: updatedBreakCollection.id
                  }
                });
              }
            }
          }

          return json({
            success: true,
            action: 'save',
            message: "Break collection updated successfully!",
            redirectUrl: `/bundle-break/${encodeURIComponent(breakCollectionData.title)}`,
          });
        } else {
          // Create new break collection
          const createdBreakCollection = await prisma.breakCollection.create({
            data: breakCollectionData,
          });
          
          // Connect selected breaks to the new collection (one-to-many relationship)
          if (selectedBreaks.length > 0) {
            for (let i = 0; i < selectedBreaks.length; i++) {
              const breakItem = selectedBreaks[i];
              if (breakItem.id) {
                await prisma.break.update({
                  where: {
                    id: parseInt(breakItem.id)
                  },
                  data: {
                    breakCollectionId: createdBreakCollection.id
                  }
                });
              }
            }
          }
          
          return json({
            success: true,
            action: 'save',
            message: "Break collection created successfully!",
            redirectUrl: `/bundle-break/${encodeURIComponent(createdBreakCollection.title)}`,
          });
        }
      } catch (error) {
        console.error('Action error:', error);
        return json({ 
          success: false,
          message: "Failed to save break collection", 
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

export default function EditBundleBreak() {
  const { title } = useParams();
  const { breaks, breakCollection, getProduct } = useLoaderData();

  
  if (title === 'new') {
    return <BundleBreakForm isEdit={false} breaks={breaks || []} breakCollection={breakCollection} getProduct={getProduct || []} />;
  }
  
  if (title) {
    return <BundleBreakForm isEdit={true} initialTitle={title} breaks={breaks || []} breakCollection={breakCollection} getProduct={getProduct || []} />; 
  }
  
  return <Navigate to="/bundle-break/new" />;
}