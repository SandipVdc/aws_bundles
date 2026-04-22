
// // app/components/BundleCollectionForm.jsx
// import { useEffect, useState } from "react";
// import createApp from '@shopify/app-bridge';
// import { ResourcePicker, Redirect } from '@shopify/app-bridge/actions';
// import { useAppBridge } from '@shopify/app-bridge-react';
// import { useNavigate, useParams, useLoaderData, useSubmit, useActionData } from "@remix-run/react";
// import {
//   Modal,
//   Page,
//   Layout,
//   Text,
//   Card,
//   Button,
//   BlockStack,
//   Box,
//   InlineStack,
//   TextField,
//   Badge,
//   Divider,
//   DataTable,
//   RadioButton,
//   InlineGrid,
//   Toast,
//   Checkbox,
//   Frame,
// } from "@shopify/polaris";
// import BundleCollectionPreview from "./BundleCollectionPreview";

// const ICON_URLS = {
//   plus: "/icons/plus.png",
//   search: "/icons/search.png",
//   edit: "/icons/edit.png",
//   analytics: "/icons/analytics.png",
//   delete: "/icons/delete.png",
//   info: "/icons/info.png",
//   bundle: "/icons/bundle.png",
//   break: "/icons/break.png",
// };

// export default function BundleCollectionForm({ isEdit = false, initialTitle = "", bundles = [], bundleCollection = null, getProduct = null, shopCurrency = 'USD' }) {
//   const app = useAppBridge();
//   const navigate = useNavigate();
//   const submit = useSubmit();
//   const actionData = useActionData();
//   const { title: urlTitle } = useParams();
//   const [formTitle, setFormTitle] = useState(initialTitle || urlTitle || "");
//   const [name, setName] = useState("");
//   const [headerText, setHeaderText] = useState("");
//   const [status, setStatus] = useState("Active");
//   const [startDate, setStartDate] = useState("");
//   const [endDate, setEndDate] = useState("");
//   const [placement, setPlacement] = useState("selectedProducts");
//   const [selectedItems, setSelectedItems] = useState([]);
//   const [totalProductCount, setTotalProductCount] = useState(null);

//   // Error handling state
//   const [error, setError] = useState(null);
//   const [showToast, setShowToast] = useState(false);
//   const [isSubmitting, setIsSubmitting] = useState(false);
//   const [isDeleting, setIsDeleting] = useState(false);

//   // Add state for collection products
//   const [collectionProducts, setCollectionProducts] = useState({});
//   const [loadingProducts, setLoadingProducts] = useState(false);

//   // Handle action response
//   useEffect(() => {
//     if (actionData) {
//       console.log('Action response received:', actionData);
//       setIsSubmitting(false);
//       setIsDeleting(false);
      
//       if (actionData.success) {
//         // Show success message
//         setError(null);
//         setShowToast(false);
        
//         // Navigate to the updated/created bundle collection
//         if (actionData.redirectUrl) {
//           navigate(actionData.redirectUrl);
//         }
//       } else {
//         // Show error message
//         setError(actionData.message || "An error occurred");
//         setShowToast(true);
//       }
//     }
//   }, [actionData, navigate]);

//   // Define bundleItems early so it can be used in useEffect
//   const bundleItems = bundles || [];

//   // Add state for selected bundles
//   const [selectedBundles, setSelectedBundles] = useState([]);

//   // Initialize form with bundle collection data when editing
//   useEffect(() => {
//     if (isEdit && bundleCollection) {
//       try {
//         setFormTitle(bundleCollection.title || "");
//         setName(bundleCollection.name || "");
//         setHeaderText(bundleCollection.headerText || "");
//         setPlacement(bundleCollection.placement || "selectedProducts");
        
//         // Parse selectedItems if it exists
//         if (bundleCollection.selectedItems) {
//           try {
//             const parsedItems = typeof bundleCollection.selectedItems === 'string' 
//               ? JSON.parse(bundleCollection.selectedItems) 
//               : bundleCollection.selectedItems;
//             setSelectedItems(parsedItems || []);
//           } catch (err) {
//             console.error("Error parsing selectedItems:", err);
//             setSelectedItems([]);
//           }
//         }

//         // Set selected bundles from the collection
//         if (bundleCollection.bundles && Array.isArray(bundleCollection.bundles)) {
//           const bundleIds = bundleCollection.bundles.map(bundleItem => {
//             // Handle both object format {id: 110} and direct ID
//             const id = bundleItem.id || bundleItem;
//             // Ensure consistent type (number)
//             return typeof id === 'number' ? id : parseInt(id);
//           }).filter(id => !isNaN(id));
          
//           console.log('Setting selected bundles:', {
//             bundleCollectionBundles: bundleCollection.bundles,
//             extractedBundleIds: bundleIds,
//             bundleItemsAvailable: bundleItems.map(b => ({ id: b.id, title: b.title, idType: typeof b.id }))
//           });
          
//           setSelectedBundles(bundleIds);
//         }
//       } catch (err) {
//         console.error("Error initializing form with bundle collection data:", err);
//         setError("Failed to load bundle collection data");
//         setShowToast(true);
//       }
//     }
//   }, [isEdit, bundleCollection]);

//   // Fetch total product count when "All products" selected
//   useEffect(() => {
//     try {
//       if (placement === "allProducts") {
//         setTotalProductCount("all");
//       }
//     } catch (err) {
//       console.error("Error setting total product count:", err);
//       setError("Failed to set product count");
//       setShowToast(true);
//     }
//   }, [placement]);

  
//   // Function to fetch products from collections
// const fetchCollectionProducts = async (collectionId) => {
//   // 🔥 DEBUGGING - Yeh console logs add karo
//   console.log("🚀 fetchCollectionProducts called with:", {
//     collectionId,
//     type: typeof collectionId,
//     length: collectionId?.length
//   });
  
//   try {
//     setLoadingProducts(true);
    
//     const url = `/api/collection-products?collectionId=${collectionId}`;
//     console.log("📡 Calling API:", url);
    
//     const response = await fetch(url);
    
//     console.log("📊 Response status:", response.status, response.statusText);
    
//     const data = await response.json();
    
//     console.log("📦 API Response:", data);
    
//     if (data.success) {
//       console.log("✅ Products received:", data.products.length);
//       setCollectionProducts(prev => ({
//         ...prev,
//         [collectionId]: data.products
//       }));
//     } else {
//       console.error("❌ Failed to fetch collection products:", data.message);
//       shopify.toast.show(`Error: ${data.message}`, { isError: true });
//     }
//   } catch (err) {
//     console.error("💥 Error fetching collection products:", err);
//     shopify.toast.show("Failed to fetch collection products", { isError: true });
//   } finally {
//     setLoadingProducts(false);
//   }
// };

// // Fetch collection products when collections are selected
// useEffect(() => {
//   if (placement === "selectedCollections" && selectedItems.length > 0) {
//     console.log("🔍 useEffect triggered - checking collections");
//     console.log("Selected items:", selectedItems);
    
//     selectedItems.forEach((item, index) => {
//       const collectionId = typeof item === 'object' && item.id ? item.id : item;
//       const normalizedId = typeof collectionId === 'string' && collectionId.includes('/Collection/')
//         ? collectionId.split('/Collection/')[1]
//         : collectionId;
      
//       console.log(`Collection ${index}:`, {
//         rawItem: item,
//         collectionId,
//         normalizedId,
//         alreadyHaveProducts: !!collectionProducts[normalizedId]
//       });
      
//       // Only fetch if we don't already have the products
//       if (!collectionProducts[normalizedId]) {
//         console.log(`⏳ Fetching products for collection: ${normalizedId}`);
//         fetchCollectionProducts(normalizedId);
//       } else {
//         console.log(`✓ Already have products for collection: ${normalizedId}`);
//       }
//     });
//   }
// }, [placement, selectedItems]);

//   const handlePick = async () => {
//     if (placement === "allProducts") {
//       setSelectedItems(["allproducts"]);
//       return;
//     }

//     const host = new URLSearchParams(window.location.search).get("host") || sessionStorage.getItem("shopify-host") || window.__SHOPIFY_HOST__;

//     const app = createApp({
//       apiKey: import.meta.env.VITE_SHOPIFY_API_KEY,
//       host,
//       forceRedirect: true,
//     });

//     let resourceType = ResourcePicker.ResourceType.Product;
//     let initialSelectionIds = [];

//     if (placement === "selectedCollections") {
//       resourceType = ResourcePicker.ResourceType.Collection;
//     }

//     if (placement === "allButSelected") {
//       initialSelectionIds = selectedItems.map((item) => ({
//         id: item.id,
//       }));
//     }

//     const picker = ResourcePicker.create(app, {
//       resourceType,
//       options: {
//         showVariants: false,
//         initialSelectionIds,
//       },
//     });

//     picker.subscribe(ResourcePicker.Action.SELECT, ({ selection }) => {
//       console.log("Selected:", selection);
//       setSelectedItems(selection);
//     });

//     picker.subscribe(ResourcePicker.Action.CANCEL, () => {
//       console.log("Picker closed.");
//     });

//     picker.dispatch(ResourcePicker.Action.OPEN);
//   };

//   const getButtonLabel = () => {
//     try {
//       if (placement === "allProducts") {
//         return `Choose products (${totalProductCount ?? "..."})`;
//       } else if (placement === "selectedCollections") {
//         return `Choose collections (${selectedItems.length})`;
//       } else {
//         return `Choose products (${selectedItems.length})`;
//       }
//     } catch (err) {
//       console.error("Error getting button label:", err);
//       return "Choose products";
//     }
//   };

//   const [searchValue, setSearchValue] = useState("");
//   const filteredBundles = bundleItems.filter((item) => {
//     try {
//       return item.title.toLowerCase().includes(searchValue.toLowerCase());
//     } catch (err) {
//       console.error("Error filtering bundles:", err);
//       return false;
//     }
//   });
//   const [deleteIndex, setDeleteIndex] = useState(null);
//   const [activeModal, setActiveModal] = useState(false);
  
//   // Handle checkbox selection (multiple selection)
//   const handleBundleSelection = (bundleId, checked) => {
//     try {
//       if (checked) {
//         setSelectedBundles(prev => [...prev, bundleId]);
//       } else {
//         setSelectedBundles(prev => prev.filter(id => id !== bundleId));
//       }
//     } catch (err) {
//       console.error("Error handling bundle selection:", err);
//       setError("Failed to select bundle");
//       setShowToast(true);
//     }
//   };

//   // Handle select all
//   const handleSelectAll = (checked) => {
//     try {
//       if (checked) {
//         setSelectedBundles(filteredBundles.map(item => item.id));
//       } else {
//         setSelectedBundles([]);
//       }
//     } catch (err) {
//       console.error("Error handling select all:", err);
//       setError("Failed to select all bundles");
//       setShowToast(true);
//     }
//   };

//   // Check if all items are selected
//   const allSelected = filteredBundles.length > 0 && selectedBundles.length === filteredBundles.length;
//   const someSelected = selectedBundles.length > 0 && selectedBundles.length < filteredBundles.length;

//   const rows = filteredBundles.map((item, index) => {
//     try {
//       return [
//         <Box>
//           <Checkbox
//             checked={selectedBundles.includes(item.id)}
//             onChange={(checked) => handleBundleSelection(item.id, checked)}
//             label=""
//           />
//         </Box>,
//         <Box>
//           {item.order}
//         </Box>,
//         <Box>
//           {item.title}
//         </Box>,
//         <Box>
//          <Badge
//   tone={
//     item.status === "active" || item.status === "Active"
//       ? "success"
//       : item.status === "draft" || item.status === "Draft"
//       ? "info"
//       : item.status === "scheduled" || item.status === "Scheduled"
//       ? "warning"
//       : "critical"
//   }
// >
//   {item.status.charAt(0).toUpperCase() + item.status.slice(1)}
// </Badge>
//         </Box>,
//         <Box>
//           {item.type}
//         </Box>,
//         <Box>
//           {item.conversion}
//         </Box>,
//         <Box>
//           {item.revenue}
//         </Box>,
//         <InlineStack gap="2">
//           <Button
//             icon={
//               <img src={ICON_URLS.edit} alt="Edit" style={{ width: 16, height: 16 }} />
//             }
//             size="micro"
//             variant="tertiary"
//             onClick={(e) => {
//               e.stopPropagation();
//               try {
//                 const encodedTitle = encodeURIComponent(item.title);
//                 navigate(`/bundle/${encodedTitle}`);
//               } catch (err) {
//                 console.error("Error navigating to edit:", err);
//                 setError("Failed to navigate to edit page");
//                 setShowToast(true);
//               }
//             }}
//           />
//           <Button
//             icon={
//               <img src={ICON_URLS.analytics} alt="Analytics" style={{ width: 16, height: 16 }} />
//             }
//             size="micro"
//             variant="tertiary"
//             onClick={(e) => {
//               e.stopPropagation();
//               try {
//                 const host = new URLSearchParams(window.location.search).get("host") || 
//                             sessionStorage.getItem("shopify-host") || 
//                             window.__SHOPIFY_HOST__;
//                 const url = host ? `/app/analytics?host=${host}` : `/app/analytics`;
//                 navigate(url);
//               } catch (err) {
//                 console.error("Error opening analytics:", err);
//                 setError("Failed to open analytics");
//                 setShowToast(true);
//               }
//             }}
//           />
//           <Button
//             icon={
//               <img src={ICON_URLS.delete} alt="Delete" style={{ width: 16, height: 16 }} />
//             }
//             size="micro"
//             variant="tertiary"
//             tone="critical"
//             onClick={(e) => {
//               e.stopPropagation();
//               setDeleteIndex(item.id);
//               setActiveModal(true);
//             }}
//           />
//         </InlineStack>,
//       ];
//     } catch (err) {
//       console.error("Error creating table row:", err);
//       return ["Error", "Error", "Error", "Error", "Error", "Error", "Error"];
//     }
//   });
  
//   const handleFormSubmission = (event) => {
//     event.preventDefault();
//     console.log('=== FORM SUBMISSION STARTED ===');
    
//     // Simple validation
//     if (!formTitle.trim()) {
//       setError("Title is required");
//       setShowToast(true);
//       return;
//     }

//     if (!name.trim()) {
//       setError("Name is required");
//       setShowToast(true);
//       return;
//     }

//     if (selectedBundles.length === 0) {
//       setError("Please select at least one bundle");
//       setShowToast(true);
//       return;
//     }

//     // Get selected bundle objects
//     const selectedBundleObjects = bundleItems.filter(item => selectedBundles.includes(item.id));
//     console.log('Selected bundle objects:', selectedBundleObjects);

//     // Prepare form data
//     const formData = new FormData();
//     formData.append('title', formTitle);
//     formData.append('name', name);
//     formData.append('headerText', headerText);
//     formData.append('placement', placement);
    
//     // Log selectedItems before sending
//     console.log('=== FORM SUBMISSION ===');
//     console.log('Placement:', placement);
//     console.log('Selected Items (raw):', selectedItems);
//     console.log('Selected Items (stringified):', JSON.stringify(selectedItems));
    
//     formData.append('selectedItems', JSON.stringify(selectedItems));
//     formData.append('selectedBundles', JSON.stringify(selectedBundleObjects));
//     if (bundleCollection?.id) {
//       formData.append('id', bundleCollection.id.toString());
//     }
    
//     setIsSubmitting(true);
    
//     console.log('Form will submit with method:', isEdit ? "put" : "post");
//     console.log('=== FORM SUBMISSION COMPLETED ===');
    
//     // Submit the form data
//     submit(formData, { method: isEdit ? "PUT" : "POST" });
//     setIsSubmitting(false);
//   };

//   const handleDelete = async () => {
//     if (deleteIndex) {
//       setIsDeleting(true);
//       setError(null);

//       try {
//         // Create FormData with the correct field name
//         const formData = new FormData();
//         formData.append("id", deleteIndex.toString());

//         const response = await fetch("/api/bundle", {
//           method: "DELETE",
//           body: formData,
//         });

//         const result = await response.json();

//         if (result.success) {
//           // Show success message
//           setShowToast(true);
//           // Refresh the data or remove from UI
//           // You might need to call a function to refresh your bundle list here
//         } else {
//           setError(result.message || "Failed to delete bundle");
//           setShowToast(true);
//         }
//       } catch (err) {
//         console.error("Error deleting bundle:", err);
//         setError("Failed to delete bundle");
//         setShowToast(true);
//       } finally {
//         setIsDeleting(false);
//         setActiveModal(false);
//         setDeleteIndex(null);
//       }
//     }
//   };
  
//   return (
//     <Frame>
//       <Page fullWidth>
//         {showToast && error && (
//           <Toast
//             content={error}
//             error
//             onDismiss={() => {
//               setShowToast(false);
//               setError(null);
//             }}
//           />
//         )}
//         {actionData?.success && (
//           <Toast
//             content={actionData.message || "Operation completed successfully!"}
//             onDismiss={() => {
//               // Toast will auto-dismiss
//             }}
//           />
//         )}
//         {showToast && (
//           <Toast
//             content={error || "Bundle deleted successfully"}
//             error={!!error}
//             onDismiss={() => {
//               setShowToast(false);
//               setError(null);
//             }}
//           />
//         )}

        
//         <Box paddingBlockEnd="200" paddingInline="0">
//           <Text variant="headingLg" as="h4">
//           Bundle Collection &gt; {isEdit ? formTitle : "New"}
//           </Text>
//         </Box>
//         <Box paddingBlockEnd="800" paddingInline="0">
//           <Divider borderColor="border" />
//         </Box>
      
//       <form onSubmit={handleFormSubmission}>
        
//         <Layout>
//           {/* Left: Form */}
//           <Box display="flex" gap="400" paddingInline="400">
//             {/* Section 1: Basic Details */}
//             <Box paddingBlockEnd="400" paddingInline="0" width="300px">
//               <Card title="Details" padding="400">
//                 <BlockStack gap="400">
//                   <TextField 
//                     label="Title (only you can see)" 
//                     value={formTitle} 
//                     onChange={setFormTitle} 
//                   />
//                   <TextField 
//                     label="Name (shown in cart)" 
//                     value={name} 
//                     onChange={setName} 
//                   />
//                   <TextField 
//                     label="Header text (above carousel)" 
//                     value={headerText} 
//                     onChange={setHeaderText} 
//                   />
//                 </BlockStack>
//               </Card>
//             </Box>
            
//             {/* Section 3: Placement */}
//             <Box paddingBlockEnd="200" paddingInline="0" width="300px">
//               <Card title="Placement" padding="400">
//                 <BlockStack gap="400">
//                   <Text variant="bodyMd" fontWeight="medium">Where to show this collection</Text>

//                   <RadioButton
//                     label="Selected products"
//                     checked={placement === "selectedProducts"}
//                     onChange={() => setPlacement("selectedProducts")}
//                     name="placement"
//                   />
//                   <RadioButton
//                     label="Selected collections"
//                     checked={placement === "selectedCollections"}
//                     onChange={() => setPlacement("selectedCollections")}
//                     name="placement"
//                   />
//                   <RadioButton
//                     label="All products but selected"
//                     checked={placement === "allButSelected"}
//                     onChange={() => setPlacement("allButSelected")}
//                     name="placement"
//                   />
//                   <RadioButton
//                     label="All products"
//                     checked={placement === "allProducts"}
//                     onChange={() => setPlacement("allProducts")}
//                     name="placement"
//                   />
//                   <RadioButton
//                     label="Cart"
//                     checked={placement === "cart"}
//                     onChange={() => setPlacement("cart")}
//                     name="placement"
//                   />

//                   {placement !== "allProducts" && placement !== "cart" && (
//                     <Button variant="primary" onClick={handlePick}>
//                       {getButtonLabel()}
//                     </Button>
//                   )}

//                   {/* Display Selected Items (Products/Collections + Bundles combined) */}
//                   {(selectedItems && selectedItems.length > 0) || (selectedBundles && selectedBundles.length > 0) ? (
//                     <Box paddingBlockStart="400">
//                       <Text variant="bodyMd" fontWeight="medium" paddingBlockEnd="200">
//                         Selected Items ({selectedItems?.length || 0} {placement === "selectedCollections" ? "collections" : "products"} + {selectedBundles?.length || 0} bundles)
//                       </Text>
//                       <BlockStack gap="200">
//                         {/* Show Products/Collections */}
//                         {selectedItems && selectedItems.length > 0 && selectedItems.map((item, index) => {
//                           const itemId = typeof item === 'object' && item.id ? item.id : item;
//                           const itemTitle = typeof item === 'object' && item.title ? item.title : (typeof item === 'string' ? item : `Item ${index + 1}`);
//                           const normalizedId = typeof itemId === 'string' && itemId.includes('/Product/') 
//                             ? itemId.split('/Product/')[1] 
//                             : (typeof itemId === 'string' && itemId.includes('/Collection/')
//                               ? itemId.split('/Collection/')[1]
//                               : itemId);
                          
//                           const isCollection = placement === "selectedCollections";
//                           const products = isCollection ? collectionProducts[normalizedId] : null;
                          
//                           return (
//                             <Box key={`item-${index}`} padding="200" background="bg-surface-secondary" borderRadius="200">
//                               <BlockStack gap="200">
//                                 <InlineStack gap="200" align="space-between">
//                                   <InlineStack gap="100" align="start">
//                                     <Badge tone="info">{isCollection ? "Collection" : "Product"}</Badge>
//                                     <Text variant="bodySm">{itemTitle}</Text>
//                                   </InlineStack>
//                                   <Text variant="bodySm" tone="subdued">ID: {normalizedId}</Text>
//                                 </InlineStack>
                                
//                                 {/* Show products in collection */}
//                                 {isCollection && products && products.length > 0 && (
//                                   <Box paddingBlockStart="200" paddingInlineStart="400">
//                                     <BlockStack gap="100">
//                                       <Text variant="bodySm" fontWeight="semibold">
//                                         Products in collection ({products.length}):
//                                       </Text>
//                                       {products.map((product, pIndex) => (
//                                         <InlineStack key={`product-${pIndex}`} gap="100">
//                                           <Badge tone="success">Product</Badge>
//                                           <Text variant="bodySm" tone="subdued">
//                                             {product.title} - ID: {product.id}
//                                           </Text>
//                                         </InlineStack>
//                                       ))}
//                                     </BlockStack>
//                                   </Box>
//                                 )}
                                
//                                 {isCollection && loadingProducts && !products && (
//                                   <Box paddingBlockStart="200" paddingInlineStart="400">
//                                     <Text variant="bodySm" tone="subdued">Loading products...</Text>
//                                   </Box>
//                                 )}
//                               </BlockStack>
//                             </Box>
//                           );
//                         })}
                        
//                         {/* Show Bundles */}
//                         {selectedBundles && selectedBundles.length > 0 && (() => {
//                           console.log('Rendering bundles:', {
//                             selectedBundles,
//                             bundleItemsLength: bundleItems?.length || 0,
//                             bundleItems: bundleItems?.map(b => ({ id: b.id, title: b.title, idType: typeof b.id })) || []
//                           });
                          
//                           return selectedBundles.map((bundleId) => {
//                             // Handle type mismatch - compare as both number and string
//                             const bundle = bundleItems.find(b => {
//                               const bId = typeof b.id === 'number' ? b.id : parseInt(b.id);
//                               const sId = typeof bundleId === 'number' ? bundleId : parseInt(bundleId);
//                               const match = bId === sId || String(b.id) === String(bundleId);
                              
//                               if (match) {
//                                 console.log('✅ Bundle found:', { bundleId, bundleTitle: b.title, bId, sId });
//                               }
                              
//                               return match;
//                             });
                            
//                             // If bundle not found, still show it with fallback
//                             if (!bundle) {
//                               console.warn('❌ Bundle not found in bundleItems:', {
//                                 bundleId,
//                                 bundleIdType: typeof bundleId,
//                                 availableBundleIds: bundleItems?.map(b => ({ id: b.id, title: b.title, idType: typeof b.id })) || []
//                               });
                              
//                               return (
//                                 <Box key={`bundle-${bundleId}`} padding="200" background="bg-surface-secondary" borderRadius="200">
//                                   <InlineStack gap="200" align="space-between">
//                                     <InlineStack gap="100" align="start">
//                                       <Badge tone="success">Bundle</Badge>
//                                       <Text variant="bodySm">Bundle {bundleId}</Text>
//                                     </InlineStack>
//                                     <Text variant="bodySm" tone="subdued">ID: {bundleId}</Text>
//                                   </InlineStack>
//                                 </Box>
//                               );
//                             }
                            
//                             return (
//                               <Box key={`bundle-${bundleId}`} padding="200" background="bg-surface-secondary" borderRadius="200">
//                                 <InlineStack gap="200" align="space-between">
//                                   <InlineStack gap="100" align="start">
//                                     <Badge tone="success">Bundle</Badge>
//                                     <Text variant="bodySm">{bundle.title || `Bundle ${bundleId}`}</Text>
//                                   </InlineStack>
//                                   <Text variant="bodySm" tone="subdued">ID: {bundleId}</Text>
//                                 </InlineStack>
//                               </Box>
//                             );
//                           });
//                         })()}
//                       </BlockStack>
//                     </Box>
//                   ) : null}
//                 </BlockStack>
//               </Card>
//             </Box>

//             {/* Section 4: Save Button */}
//             <Box paddingBlockEnd="400" paddingInline="0" width="300px">
//               <Card padding="400">
//                 <BlockStack gap="400">
//                   <Button 
//                     variant="primary" 
//                     size="large"
//                     submit={true}
//                     loading={isSubmitting}
//                     disabled={isSubmitting}
//                   >
//                     {isSubmitting 
//                       ? (isEdit ? "Updating..." : "Creating...") 
//                       : (isEdit ? "Update Bundle Collection" : `Create Bundle Collection (${selectedBundles.length} bundles)`)
//                     }
//                   </Button>

//                 </BlockStack>
//               </Card>
//             </Box>
//           </Box>

//             <Layout.Section>
//               <Box paddingBlockEnd="400" paddingInline="0">
//                 <Text variant="headingLg" as="h5">

//                   Preview {selectedBundles.length > 0 ? `(${selectedBundles.length} selected)` : ""}
//                 </Text>
//               </Box>
//               <InlineStack wrap={false}>
//                 {selectedBundles.length === 0 ? (
//                   <Text>Select bundles from the table below to preview them.</Text>
//                 ) : (
//                   <InlineStack gap="400">
//                     {bundleItems
//                       .filter(bundleItem => selectedBundles.includes(bundleItem.id))
//                       .map((bundleItem, index) => (
//                         <Box key={bundleItem.id || index}>
//                           <BundleCollectionPreview
//                             bundle={bundleItem}
//                             getProduct={getProduct}
//                             currency={shopCurrency}
//                           />
//                             hello
//                         </Box>
//                       ))}

//                   </InlineStack>
//                 )}

//               </InlineStack>
//         </Layout.Section>



//         {/* Right: Bundles Table */}
//         <Layout.Section>
//           <Box paddingBlockEnd="400" paddingInline="0">
//             <Text variant="headingLg" as="h5">
//               Bundles
//             </Text>
//           </Box>
//           <Card title="Bundles">
//             <InlineGrid columns={{ xs: "1fr", sm: "1fr auto auto" }} gap="4" alignItems="end">
//               <Box paddingBlockEnd="200" paddingInline="100">
//                 <InlineStack align="space-between" blockAlign="left">
//                   <InlineStack gap="200">
//                     <Button 
//                       variant="primary" 
//                       onClick={() => {
//                         try {
//                           navigate("/bundle/new");
//                         } catch (err) {
//                           console.error("Error navigating to new bundle:", err);
//                           setError("Failed to navigate to new bundle page");
//                           setShowToast(true);
//                         }
//                       }}
//                     >
//                       New Bundle
//                     </Button>
//                   </InlineStack>
//                 </InlineStack>
//               </Box>
//             </InlineGrid>
//             <Card padding="4" rounded="2" shadow="sm">
//               <DataTable
//                 columnContentTypes={["text", "text", "text", "text", "text", "text", "numeric", "numeric", "text"]}
//                 headings={[
//                   <Checkbox
//                     checked={allSelected}
//                     indeterminate={someSelected}
//                     onChange={handleSelectAll}
//                     label={`Select all (${selectedBundles.length}/${filteredBundles.length})`}
//                   />,
//                   "Order", 
//                   "Title", 
//                   "Status", 
//                   "Bundle Type", 
//                   "Conv. this month", 
//                   "Add. rev. this month", 
//                   "Actions"
//                 ]}
//                 rows={rows}
//                 hoverable
//               />
//               {activeModal && (
//                 <Modal
//                       open={activeModal}
//                       onClose={() => {
//                         setActiveModal(false);
//                         setDeleteIndex(null);
//                       }}
//                       title="Delete Bundle Collection"
//                       primaryAction={{
//                         content: isDeleting ? "Deleting..." : "Yes, delete",
//                         onAction: handleDelete,
//                         destructive: true,
//                         loading: isDeleting,
//                         disabled: isDeleting,
//                       }}
//                       secondaryActions={[
//                         {
//                           content: "Cancel",
//                           onAction: () => {
//                             setActiveModal(false);
//                             setDeleteIndex(null);
//                           },
//                         },
//                       ]}
//                     >
//                       <Modal.Section>
//                         <Text as="p">Are you sure you want to delete this bundle collection?</Text>
//                       </Modal.Section>
//                     </Modal>
//               )}
//             </Card>
//           </Card>
//         </Layout.Section>
//               </Layout>
//         </form>
//       </Page>
//     </Frame>
//   );
// }

// app/components/BundleCollectionForm.jsx
import { useEffect, useState, useRef } from "react";
import createApp from '@shopify/app-bridge';
import { ResourcePicker, Redirect } from '@shopify/app-bridge/actions';
import { useAppBridge } from '@shopify/app-bridge-react';
import { useNavigate, useParams, useLoaderData, useSubmit, useActionData, useNavigation, useLocation } from "@remix-run/react";
import {
  Modal,
  Page,
  Layout,
  Text,
  Card,
  Button,
  BlockStack,
  Box,
  InlineStack,
  TextField,
  Badge,
  Divider,
  DataTable,
  RadioButton,
  InlineGrid,
  Toast,
  Checkbox,
  Frame,
} from "@shopify/polaris";
import BundleCollectionPreview from "./BundleCollectionPreview";

const ICON_URLS = {
  plus: "/icons/plus.png",
  search: "/icons/search.png",
  edit: "/icons/edit.png",
  analytics: "/icons/analytics.png",
  delete: "/icons/delete.png",
  info: "/icons/info.png",
  bundle: "/icons/bundle.png",
  break: "/icons/break.png",
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

const formatPrice = (amount, currency = "USD") => {
  if (!amount || isNaN(parseFloat(amount))) return "";
  return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(parseFloat(amount));
};

// ─── Price Summary per bundle item in the preview ────────────────────────────
// Shows Add to Cart price (with discount badge) and Subscribe row if enabled.

function BundleItemPriceSummary({ bundle, getProduct, currency = "USD" }) {
  const [totalOriginalPrice, setTotalOriginalPrice] = useState(0);
  const [totalDiscountedPrice, setTotalDiscountedPrice] = useState(0);
  const [loading, setLoading] = useState(true);

  const bundleType    = bundle?.bundleType || bundle?.type || "static";
  const discount2     = parseFloat(bundle?.discount2) || 0;
  const discount3     = parseFloat(bundle?.discount3) || 0;
  const discount4     = parseFloat(bundle?.discount4) || 0;
  const subscribeEnabled = bundle?.subscribeEnabled;
  const percentSavings   = parseFloat(bundle?.percentSavings) || 0;

  const buttonBgLabelColor  = bundle?.colorSettings?.buttonBgLabelColor  || "#bf0711";
  const buttonLabelColor    = bundle?.colorSettings?.buttonLabelColor    || "#ffffff";
  const productPriceColor   = bundle?.colorSettings?.productPriceColor   || "#202223";
  const productDiscountColor = bundle?.colorSettings?.productDiscountColor || "#bf0711";
  const productDiscountBg   = bundle?.colorSettings?.productDiscountBg   || "#ff6b35";

  useEffect(() => {
    let cancelled = false;

    const computePrices = async () => {
      setLoading(true);
      try {
        // ── Static bundle: use bundle.products ──────────────────────────────
        if (bundleType === "static") {
          const bundleProducts = bundle?.products || [];
          if (!bundleProducts.length) { setLoading(false); return; }

          let origSum = 0;
          let discSum = 0;

          for (const bp of bundleProducts) {
            const prodId = bp.shopifyId || bp.productId || bp.id;
            let basePrice = parseFloat(bp.price || 0);

            // Try to get price from getProduct if not on bp directly
            if (!basePrice && getProduct && prodId) {
              try {
                const prod = typeof getProduct === "function"
                  ? await getProduct(prodId)
                  : (Array.isArray(getProduct)
                      ? getProduct.find(p => p.id === prodId || p.id === prodId)
                      : null);
                basePrice = parseFloat(
                  prod?.variants?.[0]?.price ?? prod?.price ?? 0
                );
              } catch (_) {}
            }

            origSum += basePrice;

            const disc     = parseFloat(bp.discount) || 0;
            const discType = bp.discountType || "percent";
            let discPrice  = basePrice;

            if (discType === "percent") {
              discPrice = basePrice * (1 - disc / 100);
            } else if (discType === "fixed") {
              discPrice = Math.max(0, basePrice - disc);
            }
            discSum += discPrice;
          }

          if (!cancelled) {
            setTotalOriginalPrice(origSum);
            setTotalDiscountedPrice(discSum);
          }
        }

        // ── AI bundle: use savedAiProduct / bundleAiProduct ─────────────────
        if (bundleType === "ai") {
          const aiItems = bundle?.bundleAiProduct || bundle?.savedAiProducts || [];
          if (!aiItems.length) { setLoading(false); return; }

          let origSum = 0;
          for (const item of aiItems) {
            const directPrice = parseFloat(item.price ?? 0);
            if (directPrice > 0) {
              origSum += directPrice;
            } else if (getProduct) {
              const matchId = item.shopifyId || item.id || item.productId;
              try {
                const prod = typeof getProduct === "function"
                  ? await getProduct(matchId)
                  : (Array.isArray(getProduct)
                      ? getProduct.find(p => p.id === matchId)
                      : null);
                origSum += parseFloat(prod?.variants?.[0]?.price ?? prod?.price ?? 0);
              } catch (_) {}
            }
          }

          const count = aiItems.length;
          let tierDiscount = 0;
          if (count >= 4 && discount4) tierDiscount = discount4;
          else if (count >= 3 && discount3) tierDiscount = discount3;
          else if (count >= 2 && discount2) tierDiscount = discount2;

          const discSum = tierDiscount > 0 ? origSum * (1 - tierDiscount / 100) : origSum;

          if (!cancelled) {
            setTotalOriginalPrice(origSum);
            setTotalDiscountedPrice(discSum);
          }
        }
      } catch (e) {
        console.error("BundleItemPriceSummary error:", e);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    computePrices();
    return () => { cancelled = true; };
  }, [bundle, getProduct, bundleType, discount2, discount3, discount4]);

  if (loading || totalDiscountedPrice <= 0) return null;

  const hasDiscount     = totalOriginalPrice > totalDiscountedPrice;
  const discountPercent = hasDiscount
    ? (((totalOriginalPrice - totalDiscountedPrice) / totalOriginalPrice) * 100).toFixed(0)
    : 0;
  const subscribePrice  = subscribeEnabled && percentSavings > 0
    ? totalDiscountedPrice - (totalDiscountedPrice * percentSavings) / 100
    : null;

  const btnStyle = {
    backgroundColor: buttonBgLabelColor,
    color: buttonLabelColor,
    padding: "8px 16px",
    borderRadius: "6px",
    border: "none",
    fontSize: "14px",
    fontWeight: "500",
    cursor: "pointer",
    whiteSpace: "nowrap",
  };

  const badgeStyle = {
    backgroundColor: productDiscountBg,
    color: productDiscountColor,
    padding: "2px 6px",
    borderRadius: "4px",
    fontSize: "12px",
    display: "inline-block",
    whiteSpace: "nowrap",
  };

  return (
    <BlockStack gap="200">
      {/* Add to Cart row */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", flexWrap: "nowrap" }}>
        <Text variant="bodyLg" fontWeight="bold">
          <span style={{ color: productPriceColor }}>
            {formatPrice(totalDiscountedPrice, currency)}
          </span>
        </Text>
        {hasDiscount && <span style={badgeStyle}>{discountPercent}% Off</span>}
        <button style={btnStyle}>Add to cart</button>
      </div>

      {/* Subscribe row */}
      {subscribePrice !== null && (
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", flexWrap: "nowrap" }}>
          <Text variant="bodyLg" fontWeight="bold">
            <span style={{ color: productPriceColor }}>
              {formatPrice(subscribePrice, currency)}
            </span>
          </Text>
          <span style={badgeStyle}>{percentSavings}% Off</span>
          <button style={btnStyle}>Subscribe</button>
        </div>
      )}
    </BlockStack>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function BundleCollectionForm({ isEdit = false, initialTitle = "", bundles = [], bundleCollection = null, getProduct = null, shopCurrency = 'USD' }) {
  const app = useAppBridge();
  const navigate = useNavigate();
  const submit = useSubmit();
  const navigation = useNavigation();
  const location = useLocation();
  const actionData = useActionData();
  const { title: urlTitle } = useParams();
  const [formTitle, setFormTitle] = useState(initialTitle || urlTitle || "");
  const [name, setName] = useState("");
  const [headerText, setHeaderText] = useState("");
  const [status, setStatus] = useState("Active");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [placement, setPlacement] = useState("selectedProducts");
  const [selectedItems, setSelectedItems] = useState([]);
  const [totalProductCount, setTotalProductCount] = useState(null);

  const [error, setError] = useState(null);
  const [showToast, setShowToast] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  /** After successful create/update, while client redirect runs — covers gap before `navigation` becomes "loading" */
  const [navigatingAfterSave, setNavigatingAfterSave] = useState(false);

  /** Disabled until action finishes, next route loads, or client redirect completes */
  const isFormSubmitting =
    navigation.state === "submitting" ||
    navigatingAfterSave;

  useEffect(() => {
    setNavigatingAfterSave(false);
  }, [location.key]);

  const prevNavStateRef = useRef(navigation.state);
  useEffect(() => {
    const prev = prevNavStateRef.current;
    prevNavStateRef.current = navigation.state;
    if (prev === "loading" && navigation.state === "idle") {
      setNavigatingAfterSave(false);
    }
  }, [navigation.state]);

  const [collectionProducts, setCollectionProducts] = useState({});
  const [loadingProducts, setLoadingProducts] = useState(false);

  useEffect(() => {
    if (actionData) {
      console.log('Action response received:', actionData);
      setIsDeleting(false);

      if (actionData.success) {
        setError(null);
        setShowToast(false);
        if (actionData.redirectUrl) {
          setNavigatingAfterSave(true);
          navigate(actionData.redirectUrl);
        }
      } else {
        setError(actionData.message || "An error occurred");
        setShowToast(true);
      }
    }
  }, [actionData, navigate]);

  // const bundleItems = bundles || [];
  const [bundleItems, setBundleItems] = useState(bundles || []);
  const [selectedBundles, setSelectedBundles] = useState([]);

  useEffect(() => {
    setBundleItems(bundles || []);
  }, [bundles]);

  useEffect(() => {
    if (isEdit && bundleCollection) {
      try {
        setFormTitle(bundleCollection.title || "");
        setName(bundleCollection.name || "");
        setHeaderText(bundleCollection.headerText || "");
        setPlacement(bundleCollection.placement || "selectedProducts");

        if (bundleCollection.selectedItems) {
          try {
            const parsedItems = typeof bundleCollection.selectedItems === 'string'
              ? JSON.parse(bundleCollection.selectedItems)
              : bundleCollection.selectedItems;
            setSelectedItems(parsedItems || []);
          } catch (err) {
            console.error("Error parsing selectedItems:", err);
            setSelectedItems([]);
          }
        }

        if (bundleCollection.bundles && Array.isArray(bundleCollection.bundles)) {
          const bundleIds = bundleCollection.bundles.map(bundleItem => {
            const id = bundleItem.id || bundleItem;
            return typeof id === 'number' ? id : parseInt(id);
          }).filter(id => !isNaN(id));

          console.log('Setting selected bundles:', {
            bundleCollectionBundles: bundleCollection.bundles,
            extractedBundleIds: bundleIds,
            bundleItemsAvailable: bundleItems.map(b => ({ id: b.id, title: b.title, idType: typeof b.id }))
          });

          setSelectedBundles(bundleIds);
        }
      } catch (err) {
        console.error("Error initializing form with bundle collection data:", err);
        setError("Failed to load bundle collection data");
        setShowToast(true);
      }
    }
  }, [isEdit, bundleCollection]);

  useEffect(() => {
    const list = bundles || [];
    setSelectedBundles((prev) => prev.filter((id) => list.some((b) => b.id === id)));
  }, [bundles]);

  useEffect(() => {
    try {
      if (placement === "allProducts") {
        setTotalProductCount("all");
      }
    } catch (err) {
      console.error("Error setting total product count:", err);
      setError("Failed to set product count");
      setShowToast(true);
    }
  }, [placement]);

  const fetchCollectionProducts = async (collectionId) => {
    console.log("🚀 fetchCollectionProducts called with:", { collectionId, type: typeof collectionId });
    try {
      setLoadingProducts(true);
      const url = `/api/collection-products?collectionId=${collectionId}`;
      console.log("📡 Calling API:", url);
      const response = await fetch(url);
      console.log("📊 Response status:", response.status, response.statusText);
      const data = await response.json();
      console.log("📦 API Response:", data);
      if (data.success) {
        console.log("✅ Products received:", data.products.length);
        setCollectionProducts(prev => ({ ...prev, [collectionId]: data.products }));
      } else {
        console.error("❌ Failed to fetch collection products:", data.message);
        shopify.toast.show(`Error: ${data.message}`, { isError: true });
      }
    } catch (err) {
      console.error("💥 Error fetching collection products:", err);
      shopify.toast.show("Failed to fetch collection products", { isError: true });
    } finally {
      setLoadingProducts(false);
    }
  };

  useEffect(() => {
    if (placement === "selectedCollections" && selectedItems.length > 0) {
      console.log("🔍 useEffect triggered - checking collections");
      console.log("Selected items:", selectedItems);
      selectedItems.forEach((item, index) => {
        const collectionId = typeof item === 'object' && item.id ? item.id : item;
        const normalizedId = typeof collectionId === 'string' && collectionId.includes('/Collection/')
          ? collectionId.split('/Collection/')[1]
          : collectionId;
        console.log(`Collection ${index}:`, { rawItem: item, collectionId, normalizedId, alreadyHaveProducts: !!collectionProducts[normalizedId] });
        if (!collectionProducts[normalizedId]) {
          console.log(`⏳ Fetching products for collection: ${normalizedId}`);
          fetchCollectionProducts(normalizedId);
        } else {
          console.log(`✓ Already have products for collection: ${normalizedId}`);
        }
      });
    }
  }, [placement, selectedItems]);

  const handlePick = async () => {
    if (placement === "allProducts") {
      setSelectedItems(["allproducts"]);
      return;
    }

    const host = new URLSearchParams(window.location.search).get("host") || sessionStorage.getItem("shopify-host") || window.__SHOPIFY_HOST__;
    const app = createApp({ apiKey: import.meta.env.VITE_SHOPIFY_API_KEY, host, forceRedirect: true });

    let resourceType = ResourcePicker.ResourceType.Product;
    let initialSelectionIds = [];

    if (placement === "selectedCollections") {
      resourceType = ResourcePicker.ResourceType.Collection;
    }
    if (placement === "allButSelected") {
      initialSelectionIds = selectedItems.map((item) => ({ id: item.id }));
    }

    const picker = ResourcePicker.create(app, {
      resourceType,
      options: { showVariants: false, initialSelectionIds },
    });

    picker.subscribe(ResourcePicker.Action.SELECT, ({ selection }) => {
      console.log("Selected:", selection);
      setSelectedItems(selection);
    });
    picker.subscribe(ResourcePicker.Action.CANCEL, () => { console.log("Picker closed."); });
    picker.dispatch(ResourcePicker.Action.OPEN);
  };

  const getButtonLabel = () => {
    try {
      if (placement === "allProducts") return `Choose products (${totalProductCount ?? "..."})`;
      else if (placement === "selectedCollections") return `Choose collections (${selectedItems.length})`;
      else return `Choose products (${selectedItems.length})`;
    } catch (err) {
      console.error("Error getting button label:", err);
      return "Choose products";
    }
  };

  const [searchValue, setSearchValue] = useState("");
  const filteredBundles = bundleItems.filter((item) => {
    try { return item.title.toLowerCase().includes(searchValue.toLowerCase()); }
    catch (err) { console.error("Error filtering bundles:", err); return false; }
  });

  const [deleteIndex, setDeleteIndex] = useState(null);
  const [activeModal, setActiveModal] = useState(false);

  const handleBundleSelection = (bundleId, checked) => {
    try {
      if (checked) setSelectedBundles(prev => [...prev, bundleId]);
      else setSelectedBundles(prev => prev.filter(id => id !== bundleId));
    } catch (err) {
      console.error("Error handling bundle selection:", err);
      setError("Failed to select bundle");
      setShowToast(true);
    }
  };

  const handleSelectAll = (checked) => {
    try {
      if (checked) setSelectedBundles(filteredBundles.map(item => item.id));
      else setSelectedBundles([]);
    } catch (err) {
      console.error("Error handling select all:", err);
      setError("Failed to select all bundles");
      setShowToast(true);
    }
  };

  const allSelected  = filteredBundles.length > 0 && selectedBundles.length === filteredBundles.length;
  const someSelected = selectedBundles.length > 0 && selectedBundles.length < filteredBundles.length;

  const rows = filteredBundles.map((item, index) => {
    try {
      return [
        <Box>
          <Checkbox
            checked={selectedBundles.includes(item.id)}
            onChange={(checked) => handleBundleSelection(item.id, checked)}
            label=""
          />
        </Box>,
        <Box>{item.order}</Box>,
        <Box>{item.title}</Box>,
        <Box>
          <Badge
            tone={
              item.status === "active" || item.status === "Active" ? "success"
              : item.status === "draft"  || item.status === "Draft"  ? "info"
              : item.status === "scheduled" || item.status === "Scheduled" ? "warning"
              : "critical"
            }
          >
            {item.status.charAt(0).toUpperCase() + item.status.slice(1)}
          </Badge>
        </Box>,
        <Box>{item.type}</Box>,
        <Box>{item.conversion}</Box>,
        <Box>{item.revenue}</Box>,
        <InlineStack gap="2">
          <Button
            icon={<img src={ICON_URLS.edit} alt="Edit" style={{ width: 16, height: 16 }} />}
            size="micro"
            variant="tertiary"
            onClick={(e) => {
              e.stopPropagation();
              try {
                navigate(`/bundle/${item.id}`);
              } catch (err) {
                console.error("Error navigating to edit:", err);
                setError("Failed to navigate to edit page");
                setShowToast(true);
              }
            }}
          />
          <Button
            icon={<img src={ICON_URLS.analytics} alt="Analytics" style={{ width: 16, height: 16 }} />}
            size="micro"
            variant="tertiary"
            onClick={(e) => {
              e.stopPropagation();
              try {
                const host = new URLSearchParams(window.location.search).get("host") ||
                             sessionStorage.getItem("shopify-host") ||
                             window.__SHOPIFY_HOST__;
                const url = host ? `/app/analytics?host=${host}` : `/app/analytics`;
                navigate(url);
              } catch (err) {
                console.error("Error opening analytics:", err);
                setError("Failed to open analytics");
                setShowToast(true);
              }
            }}
          />
          <Button
            icon={<img src={ICON_URLS.delete} alt="Delete" style={{ width: 16, height: 16 }} />}
            size="micro"
            variant="tertiary"
            tone="critical"
            onClick={(e) => {
              e.stopPropagation();
              setDeleteIndex(item.id);
              setActiveModal(true);
            }}
          />
        </InlineStack>,
      ];
    } catch (err) {
      console.error("Error creating table row:", err);
      return ["Error", "Error", "Error", "Error", "Error", "Error", "Error"];
    }
  });

  const handleFormSubmission = (event) => {
    event.preventDefault();
    console.log('=== FORM SUBMISSION STARTED ===');

    if (!formTitle.trim()) { setError("Title is required"); setShowToast(true); return; }
    if (!name.trim()) { setError("Name is required"); setShowToast(true); return; }
    if (selectedBundles.length === 0) { setError("Please select at least one bundle"); setShowToast(true); return; }

    const selectedBundleObjects = bundleItems.filter(item => selectedBundles.includes(item.id));
    console.log('Selected bundle objects:', selectedBundleObjects);

    const formData = new FormData();
    formData.append('title', formTitle);
    formData.append('name', name);
    formData.append('headerText', headerText);
    formData.append('placement', placement);
    console.log('=== FORM SUBMISSION ===');
    console.log('Placement:', placement);
    console.log('Selected Items (raw):', selectedItems);
    console.log('Selected Items (stringified):', JSON.stringify(selectedItems));
    formData.append('selectedItems', JSON.stringify(selectedItems));
    formData.append('selectedBundles', JSON.stringify(selectedBundleObjects));
    if (bundleCollection?.id) formData.append('id', bundleCollection.id.toString());

    console.log('Form will submit with method:', isEdit ? "put" : "post");
    console.log('=== FORM SUBMISSION COMPLETED ===');
    submit(formData, { method: isEdit ? "PUT" : "POST" });
  };

  // const handleDelete = async () => {
  //   if (deleteIndex) {
  //     setIsDeleting(true);
  //     setError(null);
  //     try {
  //       const formData = new FormData();
  //       formData.append("id", deleteIndex.toString());
  //       const response = await fetch("/api/bundle", { method: "DELETE", body: formData });
  //       const result = await response.json();
  //       if (result.success) {
  //         setShowToast(true);
  //       } else {
  //         setError(result.message || "Failed to delete bundle");
  //         setShowToast(true);
  //       }
  //     } catch (err) {
  //       console.error("Error deleting bundle:", err);
  //       setError("Failed to delete bundle");
  //       setShowToast(true);
  //     } finally {
  //       setIsDeleting(false);
  //       setActiveModal(false);
  //       setDeleteIndex(null);
  //     }
  //   }
  // };
  const handleDelete = async () => {
    if (deleteIndex) {
      setIsDeleting(true);
      setError(null);
      try {
        const formData = new FormData();
        formData.append("id", deleteIndex.toString());
        const response = await fetch("/api/bundle", { method: "DELETE", body: formData });
        const result = await response.json();
        if (result.success) {
          // ✅ આ line add કરો
          setBundleItems(prev => prev.filter(item => item.id !== deleteIndex));
          setSelectedBundles(prev => prev.filter(id => id !== deleteIndex));
          setShowToast(true);
        } else {
          setError(result.message || "Failed to delete bundle");
          setShowToast(true);
        }
      } catch (err) {
        console.error("Error deleting bundle:", err);
        setError("Failed to delete bundle");
        setShowToast(true);
      } finally {
        setIsDeleting(false);
        setActiveModal(false);
        setDeleteIndex(null);
      }
    }
  };

  const handleDeleteSelectedBundles = async () => {
    if (!selectedBundles || selectedBundles.length === 0 || isDeleting) return;

    setIsDeleting(true);
    setError(null);
    try {
      const ids = [...selectedBundles];
      const failed = [];
      for (const id of ids) {
        const formData = new FormData();
        formData.append("id", String(id));
        const response = await fetch("/api/bundle", { method: "DELETE", body: formData });
        const result = await response.json();
        if (!result.success) failed.push(id);
      }

      if (failed.length > 0) {
        setError(`Failed to delete ${failed.length} bundle(s).`);
      } else {
        setError(null);
      }

      setBundleItems(prev => prev.filter(item => !ids.includes(item.id)));
      setSelectedBundles(prev => prev.filter(id => failed.includes(id)));
      setShowToast(true);
    } catch (err) {
      console.error("Error deleting selected bundles:", err);
      setError("Failed to delete selected bundles");
      setShowToast(true);
    } finally {
      setIsDeleting(false);
    }
  };
  return (
    <Frame>
      <Page fullWidth>
        {showToast && error && (
          <Toast
            content={error}
            error
            onDismiss={() => { setShowToast(false); setError(null); }}
          />
        )}
        {actionData?.success && (
          <Toast
            content={actionData.message || "Operation completed successfully!"}
            onDismiss={() => {}}
          />
        )}
        {showToast && (
          <Toast
            content={error || "Bundle deleted successfully"}
            error={!!error}
            onDismiss={() => { setShowToast(false); setError(null); }}
          />
        )}

        <Box paddingBlockEnd="200" paddingInline="0">
          <Text variant="headingLg" as="h4">
            Bundle Collection &gt; {isEdit ? formTitle : "New"}
          </Text>
        </Box>
        <Box paddingBlockEnd="800" paddingInline="0">
          <Divider borderColor="border" />
        </Box>

        <form onSubmit={handleFormSubmission}>
          <Layout>
            {/* Left: Form */}
            <Box display="flex" gap="400" paddingInline="400">
              {/* Section 1: Basic Details */}
              <Box paddingBlockEnd="400" paddingInline="0" width="300px">
                <Card title="Details" padding="400">
                  <BlockStack gap="400">
                    <TextField
                      label="Title (only you can see)"
                      value={formTitle}
                      onChange={setFormTitle}
                    />
                    <TextField
                      label="Name (shown in cart)"
                      value={name}
                      onChange={setName}
                    />
                    <TextField
                      label="Header text (above carousel)"
                      value={headerText}
                      onChange={setHeaderText}
                    />
                  </BlockStack>
                </Card>
              </Box>

              {/* Section 3: Placement */}
              <Box paddingBlockEnd="200" paddingInline="0" width="300px">
                <Card title="Placement" padding="400">
                  <BlockStack gap="400">
                    <Text variant="bodyMd" fontWeight="medium">Where to show this collection</Text>

                    <RadioButton label="Selected products"    checked={placement === "selectedProducts"}   onChange={() => setPlacement("selectedProducts")}   name="placement" />
                    <RadioButton label="Selected collections" checked={placement === "selectedCollections"} onChange={() => setPlacement("selectedCollections")} name="placement" />
                    <RadioButton label="All products but selected" checked={placement === "allButSelected"} onChange={() => setPlacement("allButSelected")} name="placement" />
                    <RadioButton label="All products" checked={placement === "allProducts"} onChange={() => setPlacement("allProducts")} name="placement" />
                    <RadioButton label="Cart"         checked={placement === "cart"}        onChange={() => setPlacement("cart")}        name="placement" />

                    {placement !== "allProducts" && placement !== "cart" && (
                      <Button variant="primary" onClick={handlePick}>{getButtonLabel()}</Button>
                    )}

                    {((selectedItems && selectedItems.length > 0) || (selectedBundles && selectedBundles.length > 0)) ? (
                      <Box paddingBlockStart="400">
                        <Text variant="bodyMd" fontWeight="medium" paddingBlockEnd="200">
                          Selected Items ({selectedItems?.length || 0} {placement === "selectedCollections" ? "collections" : "products"} + {selectedBundles?.length || 0} bundles)
                        </Text>
                        <BlockStack gap="200">
                          {selectedItems && selectedItems.length > 0 && selectedItems.map((item, index) => {
                            const itemId    = typeof item === 'object' && item.id ? item.id : item;
                            const itemTitle = typeof item === 'object' && item.title ? item.title : (typeof item === 'string' ? item : `Item ${index + 1}`);
                            const normalizedId = typeof itemId === 'string' && itemId.includes('/Product/')
                              ? itemId.split('/Product/')[1]
                              : (typeof itemId === 'string' && itemId.includes('/Collection/')
                                ? itemId.split('/Collection/')[1]
                                : itemId);

                            const isCollection = placement === "selectedCollections";
                            const products     = isCollection ? collectionProducts[normalizedId] : null;

                            return (
                              <Box key={`item-${index}`} padding="200" background="bg-surface-secondary" borderRadius="200">
                                <BlockStack gap="200">
                                  <InlineStack gap="200" align="space-between">
                                    <InlineStack gap="100" align="start">
                                      <Badge tone="info">{isCollection ? "Collection" : "Product"}</Badge>
                                      <Text variant="bodySm">{itemTitle}</Text>
                                    </InlineStack>
                                    <Text variant="bodySm" tone="subdued">ID: {normalizedId}</Text>
                                  </InlineStack>

                                  {isCollection && products && products.length > 0 && (
                                    <Box paddingBlockStart="200" paddingInlineStart="400">
                                      <BlockStack gap="100">
                                        <Text variant="bodySm" fontWeight="semibold">Products in collection ({products.length}):</Text>
                                        {products.map((product, pIndex) => (
                                          <InlineStack key={`product-${pIndex}`} gap="100">
                                            <Badge tone="success">Product</Badge>
                                            <Text variant="bodySm" tone="subdued">{product.title} - ID: {product.id}</Text>
                                          </InlineStack>
                                        ))}
                                      </BlockStack>
                                    </Box>
                                  )}

                                  {isCollection && loadingProducts && !products && (
                                    <Box paddingBlockStart="200" paddingInlineStart="400">
                                      <Text variant="bodySm" tone="subdued">Loading products...</Text>
                                    </Box>
                                  )}
                                </BlockStack>
                              </Box>
                            );
                          })}

                          {selectedBundles && selectedBundles.length > 0 && (() => {
                            console.log('Rendering bundles:', {
                              selectedBundles,
                              bundleItemsLength: bundleItems?.length || 0,
                              bundleItems: bundleItems?.map(b => ({ id: b.id, title: b.title, idType: typeof b.id })) || []
                            });

                            return selectedBundles.map((bundleId) => {
                              const bundle = bundleItems.find(b => {
                                const bId = typeof b.id === 'number' ? b.id : parseInt(b.id);
                                const sId = typeof bundleId === 'number' ? bundleId : parseInt(bundleId);
                                const match = bId === sId || String(b.id) === String(bundleId);
                                if (match) console.log('✅ Bundle found:', { bundleId, bundleTitle: b.title, bId, sId });
                                return match;
                              });

                              if (!bundle) {
                                console.warn('❌ Bundle not found in bundleItems:', {
                                  bundleId,
                                  bundleIdType: typeof bundleId,
                                  availableBundleIds: bundleItems?.map(b => ({ id: b.id, title: b.title, idType: typeof b.id })) || []
                                });
                                return (
                                  <Box key={`bundle-${bundleId}`} padding="200" background="bg-surface-secondary" borderRadius="200">
                                    <InlineStack gap="200" align="space-between">
                                      <InlineStack gap="100" align="start">
                                        <Badge tone="success">Bundle</Badge>
                                        <Text variant="bodySm">Bundle {bundleId}</Text>
                                      </InlineStack>
                                      <Text variant="bodySm" tone="subdued">ID: {bundleId}</Text>
                                    </InlineStack>
                                  </Box>
                                );
                              }

                              return (
                                <Box key={`bundle-${bundleId}`} padding="200" background="bg-surface-secondary" borderRadius="200">
                                  <InlineStack gap="200" align="space-between">
                                    <InlineStack gap="100" align="start">
                                      <Badge tone="success">Bundle</Badge>
                                      <Text variant="bodySm">{bundle.title || `Bundle ${bundleId}`}</Text>
                                    </InlineStack>
                                    <Text variant="bodySm" tone="subdued">ID: {bundleId}</Text>
                                  </InlineStack>
                                </Box>
                              );
                            });
                          })()}
                        </BlockStack>
                      </Box>
                    ) : null}
                  </BlockStack>
                </Card>
              </Box>

              {/* Section 4: Save Button */}
              <Box paddingBlockEnd="400" paddingInline="0" width="300px">
                <Card padding="400">
                  <BlockStack gap="400">
                    <Button
                      variant="primary"
                      size="large"
                      submit={true}
                      loading={isFormSubmitting}
                      disabled={isFormSubmitting}
                    >
                      {isFormSubmitting
                        ? (navigatingAfterSave || navigation.state === "loading"
                            ? "Redirecting..."
                            : isEdit
                              ? "Updating..."
                              : "Creating...")
                        : (isEdit ? "Update Bundle Collection" : `Create Bundle Collection (${selectedBundles.length} bundles)`)
                      }
                    </Button>
                  </BlockStack>
                </Card>
              </Box>
            </Box>

            {/* Preview Section */}
            <Layout.Section>
              <Box paddingBlockEnd="400" paddingInline="0">
                <Text variant="headingLg" as="h5">
                  Preview {selectedBundles.length > 0 ? `(${selectedBundles.length} selected)` : ""}
                </Text>
              </Box>
              <InlineStack wrap={false}>
                {selectedBundles.length === 0 ? (
                  <Text>Select bundles from the table below to preview them.</Text>
                ) : (
                  <InlineStack gap="400">
                    {bundleItems
                      .filter(bundleItem => selectedBundles.includes(bundleItem.id))
                      .map((bundleItem, index) => (
                        <Box key={bundleItem.id || index}>
                          {/* Bundle preview card */}
                          <BundleCollectionPreview
                            bundle={bundleItem}
                            getProduct={getProduct}
                            currency={shopCurrency}
                          />

                          {/* ── Price Summary (replaces "hello") ── */}
                          <Box paddingBlockStart="300">
                            <BundleItemPriceSummary
                              bundle={bundleItem}
                              getProduct={getProduct}
                              currency={shopCurrency}
                            />
                          </Box>
                        </Box>
                      ))}
                  </InlineStack>
                )}
              </InlineStack>
            </Layout.Section>

            {/* Bundles Table */}
            <Layout.Section>
              <Box paddingBlockEnd="400" paddingInline="0">
                <Text variant="headingLg" as="h5">Bundles</Text>
              </Box>
              <Card title="Bundles">
                <InlineGrid columns={{ xs: "1fr", sm: "1fr auto auto" }} gap="4" alignItems="end">
                  <Box paddingBlockEnd="200" paddingInline="100">
                    <InlineStack align="space-between" blockAlign="left">
                      <InlineStack gap="200">
                        <Button
                          variant="primary"
                          onClick={() => {
                            try { navigate("/bundle/new"); }
                            catch (err) {
                              console.error("Error navigating to new bundle:", err);
                              setError("Failed to navigate to new bundle page");
                              setShowToast(true);
                            }
                          }}
                        >
                          New Bundle
                        </Button>
                        <Button
                          tone="critical"
                          onClick={handleDeleteSelectedBundles}
                          disabled={isDeleting || selectedBundles.length === 0}
                          loading={isDeleting}
                        >
                          Delete Selected ({selectedBundles.length})
                        </Button>
                      </InlineStack>
                    </InlineStack>
                  </Box>
                </InlineGrid>
                <Card padding="4" rounded="2" shadow="sm">
                  <DataTable
                    columnContentTypes={["text", "text", "text", "text", "text", "text", "numeric", "numeric", "text"]}
                    headings={[
                      <Checkbox
                        checked={allSelected}
                        indeterminate={someSelected}
                        onChange={handleSelectAll}
                        label={`Select all (${selectedBundles.length}/${filteredBundles.length})`}
                      />,
                      "Order",
                      "Title",
                      "Status",
                      "Bundle Type",
                      "Conv. this month",
                      "Add. rev. this month",
                      "Actions"
                    ]}
                    rows={rows}
                    hoverable
                  />
                  {activeModal && (
                    <Modal
                      open={activeModal}
                      onClose={() => { setActiveModal(false); setDeleteIndex(null); }}
                      title="Delete Bundle Collection"
                      primaryAction={{
                        content: isDeleting ? "Deleting..." : "Yes, delete",
                        onAction: handleDelete,
                        destructive: true,
                        loading: isDeleting,
                        disabled: isDeleting,
                      }}
                      secondaryActions={[{
                        content: "Cancel",
                        onAction: () => { setActiveModal(false); setDeleteIndex(null); },
                      }]}
                    >
                      <Modal.Section>
                        <Text as="p">Are you sure you want to delete this bundle collection?</Text>
                      </Modal.Section>
                    </Modal>
                  )}
                </Card>
              </Card>
            </Layout.Section>
          </Layout>
        </form>
      </Page>
    </Frame>
  );
}