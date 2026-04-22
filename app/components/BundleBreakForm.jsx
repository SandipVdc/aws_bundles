// // app/components/BundleBreakForm.jsx
// import { useEffect, useState } from "react";
// import { ResourcePicker } from '@shopify/app-bridge/actions';
// import createApp from '@shopify/app-bridge';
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
// import BundleBreakPreview from "./BundleBreakPreview";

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

// export default function BundleBreakForm({ isEdit = false, initialTitle = "", breaks = [], breakCollection = null, getProduct = null, shopCurrency = 'USD' }) {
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
        
//         // Navigate to the updated/created break collection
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

//   // Define breakItems early so it can be used in useEffect
//   const breakItems = breaks || [];

//   // Add state for selected breaks
//   const [selectedBreaks, setSelectedBreaks] = useState([]);

//   // Initialize form with break collection data when editing
//   useEffect(() => {
//     if (isEdit && breakCollection) {
//       try {
//         setFormTitle(breakCollection.title || "");
//         setName(breakCollection.name || "");
//         setHeaderText(breakCollection.headerText || "");
//         setPlacement(breakCollection.placement || "selectedProducts");
        
//         // Parse selectedItems if it exists
//         if (breakCollection.selectedItems) {
//           try {
//             const parsedItems = typeof breakCollection.selectedItems === 'string' 
//               ? JSON.parse(breakCollection.selectedItems) 
//               : breakCollection.selectedItems;
//             setSelectedItems(parsedItems || []);
//           } catch (err) {
//             console.error("Error parsing selectedItems:", err);
//             setSelectedItems([]);
//           }
//         }

//         // Set selected breaks from the collection
//         if (breakCollection.breaks && Array.isArray(breakCollection.breaks)) {
//           const breakIds = breakCollection.breaks.map(breakItem => breakItem.id);
//           setSelectedBreaks(breakIds);
//         }
//       } catch (err) {
//         console.error("Error initializing form with break collection data:", err);
//         setError("Failed to load break collection data");
//         setShowToast(true);
//       }
//     }
//   }, [isEdit, breakCollection]);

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

//   // Keep selectedItems consistent with placement (same behavior as BundleCollection)
//   useEffect(() => {
//     try {
//       if (placement === "allProducts") {
//         setSelectedItems(["allproducts"]);
//       } else if (placement === "cart") {
//         // No picker needed for cart placement; keep a marker for consistency if needed downstream
//         setSelectedItems(["cart"]);
//       } else {
//         // If previously set to special markers, clear when switching to other placement types
//         if (Array.isArray(selectedItems) && (selectedItems.includes("allproducts") || selectedItems.includes("cart"))) {
//           setSelectedItems([]);
//         }
//       }
//     } catch (err) {
//       console.error("Error syncing selectedItems with placement:", err);
//     }
//     // eslint-disable-next-line react-hooks/exhaustive-deps
//   }, [placement]);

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

//   const getPlacementItemLabel = () => {
//     if (placement === "selectedCollections") return "collections";
//     return "products";
//   };

//   const [searchValue, setSearchValue] = useState("");
//   const filteredBreaks = breakItems.filter((item) => {
//     try {
//       return item.title.toLowerCase().includes(searchValue.toLowerCase());
//     } catch (err) {
//       console.error("Error filtering breaks:", err);
//       return false;
//     }
//   });
//   const [deleteIndex, setDeleteIndex] = useState(null);
//   const [activeModal, setActiveModal] = useState(false);
  
//   // Handle checkbox selection (multiple selection)
//   const handleBreakSelection = (breakId, checked) => {
//     try {
//       if (checked) {
//         setSelectedBreaks(prev => [...prev, breakId]);
//       } else {
//         setSelectedBreaks(prev => prev.filter(id => id !== breakId));
//       }
//     } catch (err) {
//       console.error("Error handling break selection:", err);
//       setError("Failed to select break");
//       setShowToast(true);
//     }
//   };

//   // Handle select all
//   const handleSelectAll = (checked) => {
//     try {
//       if (checked) {
//         setSelectedBreaks(filteredBreaks.map(item => item.id));
//       } else {
//         setSelectedBreaks([]);
//       }
//     } catch (err) {
//       console.error("Error handling select all:", err);
//       setError("Failed to select all breaks");
//       setShowToast(true);
//     }
//   };

//   // Check if all items are selected
//   const allSelected = filteredBreaks.length > 0 && selectedBreaks.length === filteredBreaks.length;
//   const someSelected = selectedBreaks.length > 0 && selectedBreaks.length < filteredBreaks.length;


  
//   const rows = filteredBreaks.map((item, index) => {
//     try {
//       // Calculate total quantity from all products and their quantities
//       const totalQuantity = item.products?.reduce((total, product) => {
//         return total + (product.quantities?.reduce((sum, qty) => sum + qty.quantity, 0) || 0);
//       }, 0) || 0;
//       // Calculate average discount from all products and their quantities
//       let totalDiscount = 0;
//       let discountCount = 0;
//       let discountType = 'percent'; // default
      
//       item.products?.forEach(product => {
//         product.quantities?.forEach(qty => {
//           totalDiscount += qty.discount || 0;
//           discountCount++;
//           discountType = qty.discountType || 'percent';
//         });
//       });
      
//       const averageDiscount = discountCount > 0 ? totalDiscount / discountCount : 0;
//       const discountDisplay = averageDiscount > 0 ? `${averageDiscount.toFixed(1)}${discountType === "fixed" ? "$" : "%"}` : "0%";
      
//       return [
//         <Box>
//           <Checkbox
//             checked={selectedBreaks.includes(item.id)}
//             onChange={(checked) => handleBreakSelection(item.id, checked)}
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
//           {totalQuantity}
//         </Box>,
//         <Box>
//           <Badge tone={item.status === "Active" ? "success" : "critical"}>
//             {item.status.charAt(0).toUpperCase() + item.status.slice(1)}
//           </Badge>
//         </Box>,
//         <Box>
//           {discountDisplay}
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
//                 navigate(`/break/${encodedTitle}`);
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
//               try {
//                 setDeleteIndex(item.id);
//                 setActiveModal(true);
//               } catch (err) {
//                 console.error("Error opening delete modal:", err);
//                 setError("Failed to open delete modal");
//                 setShowToast(true);
//               }
//             }}
//           />
//         </InlineStack>,
//       ];
//     } catch (err) {
//       console.error("Error creating table row:", err);
//       return ["Error", "Error", "Error", "Error", "Error", "Error", "Error", "Error"];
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

//     if (selectedBreaks.length === 0) {
//       setError("Please select at least one break");
//       setShowToast(true);
//       return;
//     }

//     // Get selected break objects
//     const selectedBreakObjects = breakItems.filter(item => selectedBreaks.includes(item.id));
//     console.log('Selected break objects:', selectedBreakObjects);

//     // Prepare form data
//     const formData = new FormData();
//     formData.append('title', formTitle);
//     formData.append('name', name);
//     formData.append('headerText', headerText);
//     formData.append('placement', placement);
//     formData.append('selectedItems', JSON.stringify(selectedItems));
//     formData.append('selectedBreaks', JSON.stringify(selectedBreakObjects));
//     if (breakCollection?.id) {
//       formData.append('id', breakCollection.id.toString());
//     }
    
//     setIsSubmitting(true);
    
//     console.log('Form will submit with method:', isEdit ? "put" : "post");
//     console.log('=== FORM SUBMISSION COMPLETED ===');
    
//     // Submit the form data
//     submit(formData, { method: isEdit ? "PUT" : "POST",encType: "application/x-www-form-urlencoded" });
//     setIsSubmitting(false);
//   };

//   // const handleDelete = () => {
//   //   if (deleteIndex) {
//   //     setIsDeleting(true);
//   //     submit(
//   //       { bundleId: deleteIndex.toString(), _method: "delete" },
//   //       { method: "post" }
//   //     );

//   //   }
//   //   setActiveModal(false);
//   // };

//   const handleDelete = () => {
//     setIsDeleting(true);
  
//     submit(
//       { intent: "delete-break", breakId: deleteIndex },
//       { method: "post" }
//     );
  
//     setActiveModal(false);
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

        
//         <Box paddingBlockEnd="200" paddingInline="0">
//           <Text variant="headingLg" as="h4">
//           Bundle Break &gt; {isEdit ? formTitle : "New"}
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
//                   <Text variant="bodyMd" fontWeight="medium">Where to show this break</Text>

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

//                   {/* Display Selected Items (Products/Collections) */}
//                   {selectedItems && selectedItems.length > 0 && placement !== "cart" ? (
//                     <Box paddingBlockStart="400">
//                       <Text variant="bodyMd" fontWeight="medium" paddingBlockEnd="200">
//                         Selected Items ({selectedItems?.length || 0} {getPlacementItemLabel()})
//                       </Text>
//                       <BlockStack gap="200">
//                         {selectedItems.map((item, index) => {
//                           const itemId = typeof item === 'object' && item.id ? item.id : item;
//                           const itemTitle = typeof item === 'object' && item.title ? item.title : (typeof item === 'string' ? item : `Item ${index + 1}`);
//                           const normalizedId = typeof itemId === 'string' && itemId.includes('/Product/') 
//                             ? itemId.split('/Product/')[1] 
//                             : (typeof itemId === 'string' && itemId.includes('/Collection/')
//                               ? itemId.split('/Collection/')[1]
//                               : itemId);

//                           return (
//                             <Box key={`item-${index}`} padding="200" background="bg-surface-secondary" borderRadius="200">
//                               <InlineStack gap="200" align="space-between">
//                                 <InlineStack gap="100" align="start">
//                                   <Badge tone="info">{placement === "selectedCollections" ? "Collection" : "Product"}</Badge>
//                                   <Text variant="bodySm">{itemTitle}</Text>
//                                 </InlineStack>
//                                 {/* <Text variant="bodySm" tone="subdued">ID: {normalizedId}</Text> */}
//                               </InlineStack>
//                             </Box>
//                           );
//                         })}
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
//                       : (isEdit ? "Update Break Collection" : `Create Break Collection (${selectedBreaks.length} breaks)`)
//                     }
//                   </Button>

//                 </BlockStack>
//               </Card>
//             </Box>
//           </Box>

//         {/* Center: Selected Breaks Preview */}
//         <Layout.Section>
//           <Box paddingBlockEnd="400" paddingInline="0">
//             <Text variant="headingLg" as="h5">
//               Preview {selectedBreaks.length > 0 ? `(${selectedBreaks.length} selected)` : ""}
//             </Text>
//           </Box>
//           <InlineStack wrap={false}>
//             {selectedBreaks.length === 0 ? (
//               <Text>Select breaks from the table below to preview them.</Text>
//             ) : (
//               <InlineStack gap="400">
//                 {breakItems
//                   .filter(breakItem => selectedBreaks.includes(breakItem.id))
//                   .map((breakItem, index) => (
//                     <Box key={breakItem.id || index}>
//                       <BundleBreakPreview
//                         bundle={breakItem}
//                         getProduct={getProduct}
//                         currency={shopCurrency}
//                       />
//                       hello
//                     </Box>
//                   ))}
//               </InlineStack>
//             )}
//           </InlineStack>
//         </Layout.Section>

//         {/* Right: Breaks Table */}
//         <Layout.Section>
//           <Box paddingBlockEnd="400" paddingInline="0">
//             <Text variant="headingLg" as="h5">
//               Breaks
//             </Text>
//           </Box>
//           <Card title="Breaks">
//             <InlineGrid columns={{ xs: "1fr", sm: "1fr auto auto" }} gap="4" alignItems="end">
//               <Box paddingBlockEnd="200" paddingInline="100">
//                 <InlineStack align="space-between" blockAlign="left">
//                   <InlineStack gap="200">
//                     <Button 
//                       variant="primary" 
//                       onClick={() => {
//                         try {
//                           navigate("/break/new");
//                         } catch (err) {
//                           console.error("Error navigating to new break:", err);
//                           setError("Failed to navigate to new break page");
//                           setShowToast(true);
//                         }
//                       }}
//                     >
//                       New Break
//                     </Button>
//                   </InlineStack>
//                 </InlineStack>
//               </Box>
//             </InlineGrid>
//             <Card padding="4" rounded="2" shadow="sm">
//               <DataTable
//                 columnContentTypes={["text", "text", "text", "text", "text", "text", "numeric", "numeric", "text"]}
//                 headings={[
//                                       <Checkbox
//                       checked={allSelected}
//                       indeterminate={someSelected}
//                       onChange={handleSelectAll}
//                       label={`Select all (${selectedBreaks.length}/${filteredBreaks.length})`}
//                     />,
//                   "Order", 
//                   "Title", 
//                   "Break Qty", 
//                   "Status", 
//                   "Discount", 
//                   "Conv. this month", 
//                   "Add. rev. this month", 
//                   "Actions"
//                 ]}
//                 rows={rows}
//                 hoverable
//               />
//               {/* {activeModal && (
//                 <Modal
//                   open={activeModal}
//                   onClose={() => setActiveModal(false)}
//                   title="Delete Break"
//                   primaryAction={{
//                     content: isDeleting ? "Deleting..." : "Yes, delete",
//                     onAction: handleDelete,
//                     destructive: true,
//                     loading: isDeleting,
//                     disabled: isDeleting,
//                   }}
//                   secondaryActions={[
//                     {
//                       content: "Cancel",
//                       onAction: () => setActiveModal(false),
//                     },
//                   ]}
//                 >
//                   <Modal.Section>
//                     <Text as="p">Are you sure you want to delete this break?</Text>
//                   </Modal.Section>
//                 </Modal>
//               )} */}
//               {activeModal && (
//   <Modal
//     open={activeModal}
//     onClose={() => setActiveModal(false)}
//     title="Delete Break"
//   >
//     <Modal.Section>
//       <Text>Are you sure you want to delete this break?</Text>

//       <InlineStack gap="4" mt="4">
//         <Button onClick={() => setActiveModal(false)} disabled={isDeleting}>
//           Cancel
//         </Button>

//         <Button
//           tone="critical"
//           loading={isDeleting}
//           onClick={handleDelete}
//         >
//           Delete
//         </Button>
//       </InlineStack>
//     </Modal.Section>
//   </Modal>
// )}

//             </Card>
//           </Card>
//         </Layout.Section>
//               </Layout>
//         </form>
//       </Page>
//     </Frame>
//   );
// }
// // app/components/BundleBreakForm.jsx
// import { useEffect, useState } from "react";
// import { ResourcePicker } from '@shopify/app-bridge/actions';
// import createApp from '@shopify/app-bridge';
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
// import BundleBreakPreview from "./BundleBreakPreview";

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
// // Computes total original & discounted price from breakItem.products[].quantities[]
// // and renders Add to Cart + Subscribe rows.

// function BreakItemPriceSummary({ breakItem, getProduct, currency = "USD" }) {
//   const [totalOriginalPrice, setTotalOriginalPrice]   = useState(0);
//   const [totalDiscountedPrice, setTotalDiscountedPrice] = useState(0);
//   const [loading, setLoading] = useState(true);

//   const subscribeEnabled = breakItem?.subscribeEnabled;
//   const percentSavings   = parseFloat(breakItem?.percentSavings) || 0;

//   const buttonBgLabelColor  = breakItem?.colorSettings?.buttonBgLabelColor  || "#bf0711";
//   const buttonLabelColor    = breakItem?.colorSettings?.buttonLabelColor    || "#ffffff";
//   const productPriceColor   = breakItem?.colorSettings?.productPriceColor   || "#202223";
//   const productDiscountColor = breakItem?.colorSettings?.productDiscountColor || "#bf0711";
//   const productDiscountBg   = breakItem?.colorSettings?.productDiscountBg   || "#ff6b35";

//   useEffect(() => {
//     let cancelled = false;

//     const computePrices = async () => {
//       setLoading(true);
//       try {
//         const breakProducts = breakItem?.products || [];
//         if (!breakProducts.length) { setLoading(false); return; }

//         let origSum = 0;
//         let discSum = 0;

//         for (const bp of breakProducts) {
//           const prodId = bp.shopifyId || bp.productId || bp.id;

//           // Get base price — from bp directly or via getProduct lookup
//           let basePrice = parseFloat(bp.price || 0);
//           if (!basePrice && getProduct && prodId) {
//             try {
//               const prod = typeof getProduct === "function"
//                 ? await getProduct(prodId)
//                 : (Array.isArray(getProduct)
//                     ? getProduct.find(p => p.id === prodId)
//                     : null);
//               basePrice = parseFloat(
//                 prod?.variants?.[0]?.price ?? prod?.price ?? 0
//               );
//             } catch (_) {}
//           }

//           // Quantities array holds per-qty discount config
//           const quantities = bp.quantities || [];

//           if (quantities.length > 0) {
//             for (const qty of quantities) {
//               const qtyCount  = parseInt(qty.quantity) || 1;
//               const disc      = parseFloat(qty.discount) || 0;
//               const discType  = qty.discountType || "percent";

//               const lineOrig = basePrice * qtyCount;
//               let lineDisc   = lineOrig;

//               if (discType === "percent") {
//                 lineDisc = lineOrig * (1 - disc / 100);
//               } else if (discType === "fixed") {
//                 lineDisc = Math.max(0, lineOrig - disc * qtyCount);
//               }

//               origSum += lineOrig;
//               discSum += lineDisc;
//             }
//           } else {
//             // No quantities config — use product-level discount if present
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
//         console.error("BreakItemPriceSummary error:", e);
//       } finally {
//         if (!cancelled) setLoading(false);
//       }
//     };

//     computePrices();
//     return () => { cancelled = true; };
//   }, [breakItem, getProduct]);

//   const hasDiscount     = totalOriginalPrice > totalDiscountedPrice;
//   const discountPercent = hasDiscount
//     ? (((totalOriginalPrice - totalDiscountedPrice) / totalOriginalPrice) * 100).toFixed(0)
//     : 0;

//   const displayPrice   = totalDiscountedPrice > 0 ? totalDiscountedPrice : totalOriginalPrice;
//   const subscribePrice = subscribeEnabled && percentSavings > 0 && totalDiscountedPrice > 0
//     ? totalDiscountedPrice - (totalDiscountedPrice * percentSavings) / 100
//     : null;

//   return (
//     <div style={{ padding: "8px 0" }}>
//       {loading || totalDiscountedPrice <= 0 ? (
//         <div style={{ display: "flex", gap: "8px" }}>
//           <ShimmerBox width="80px" height="24px" borderRadius="6px" />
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
//           {subscribeEnabled !== "disable" && subscribePrice !== null && (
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

// // ─── Main Component ───────────────────────────────────────────────────────────

// export default function BundleBreakForm({ isEdit = false, initialTitle = "", breaks = [], breakCollection = null, getProduct = null, shopCurrency = 'USD' }) {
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

//   const [error, setError] = useState(null);
//   const [showToast, setShowToast] = useState(false);
//   const [isSubmitting, setIsSubmitting] = useState(false);
//   const [isDeleting, setIsDeleting] = useState(false);

//   useEffect(() => {
//     if (actionData) {
//       console.log('Action response received:', actionData);
//       setIsSubmitting(false);
//       setIsDeleting(false);

//       if (actionData.success) {
//         setError(null);
//         setShowToast(false);
//         if (actionData.redirectUrl) navigate(actionData.redirectUrl);
//       } else {
//         setError(actionData.message || "An error occurred");
//         setShowToast(true);
//       }
//     }
//   }, [actionData, navigate]);

//   const breakItems = breaks || [];
//   const [selectedBreaks, setSelectedBreaks] = useState([]);

//   useEffect(() => {
//     if (isEdit && breakCollection) {
//       try {
//         setFormTitle(breakCollection.title || "");
//         setName(breakCollection.name || "");
//         setHeaderText(breakCollection.headerText || "");
//         setPlacement(breakCollection.placement || "selectedProducts");

//         if (breakCollection.selectedItems) {
//           try {
//             const parsedItems = typeof breakCollection.selectedItems === 'string'
//               ? JSON.parse(breakCollection.selectedItems)
//               : breakCollection.selectedItems;
//             setSelectedItems(parsedItems || []);
//           } catch (err) {
//             console.error("Error parsing selectedItems:", err);
//             setSelectedItems([]);
//           }
//         }

//         if (breakCollection.breaks && Array.isArray(breakCollection.breaks)) {
//           const breakIds = breakCollection.breaks.map(breakItem => breakItem.id);
//           setSelectedBreaks(breakIds);
//         }
//       } catch (err) {
//         console.error("Error initializing form with break collection data:", err);
//         setError("Failed to load break collection data");
//         setShowToast(true);
//       }
//     }
//   }, [isEdit, breakCollection]);

//   useEffect(() => {
//     try {
//       if (placement === "allProducts") setTotalProductCount("all");
//     } catch (err) {
//       console.error("Error setting total product count:", err);
//       setError("Failed to set product count");
//       setShowToast(true);
//     }
//   }, [placement]);

//   useEffect(() => {
//     try {
//       if (placement === "allProducts") {
//         setSelectedItems(["allproducts"]);
//       } else if (placement === "cart") {
//         setSelectedItems(["cart"]);
//       } else {
//         if (Array.isArray(selectedItems) && (selectedItems.includes("allproducts") || selectedItems.includes("cart"))) {
//           setSelectedItems([]);
//         }
//       }
//     } catch (err) {
//       console.error("Error syncing selectedItems with placement:", err);
//     }
//     // eslint-disable-next-line react-hooks/exhaustive-deps
//   }, [placement]);

//   const handlePick = async () => {
//     if (placement === "allProducts") { setSelectedItems(["allproducts"]); return; }

//     const host = new URLSearchParams(window.location.search).get("host") ||
//       sessionStorage.getItem("shopify-host") || window.__SHOPIFY_HOST__;
//     const app = createApp({ apiKey: import.meta.env.VITE_SHOPIFY_API_KEY, host, forceRedirect: true });

//     let resourceType = ResourcePicker.ResourceType.Product;
//     let initialSelectionIds = [];

//     if (placement === "selectedCollections") resourceType = ResourcePicker.ResourceType.Collection;
//     if (placement === "allButSelected") initialSelectionIds = selectedItems.map(item => ({ id: item.id }));

//     const picker = ResourcePicker.create(app, {
//       resourceType,
//       options: { showVariants: false, initialSelectionIds },
//     });

//     picker.subscribe(ResourcePicker.Action.SELECT, ({ selection }) => {
//       console.log("Selected:", selection);
//       setSelectedItems(selection);
//     });
//     picker.subscribe(ResourcePicker.Action.CANCEL, () => console.log("Picker closed."));
//     picker.dispatch(ResourcePicker.Action.OPEN);
//   };

//   const getButtonLabel = () => {
//     try {
//       if (placement === "allProducts") return `Choose products (${totalProductCount ?? "..."})`;
//       else if (placement === "selectedCollections") return `Choose collections (${selectedItems.length})`;
//       else return `Choose products (${selectedItems.length})`;
//     } catch (err) { return "Choose products"; }
//   };

//   const getPlacementItemLabel = () => placement === "selectedCollections" ? "collections" : "products";

//   const [searchValue, setSearchValue] = useState("");
//   const filteredBreaks = breakItems.filter((item) => {
//     try { return item.title.toLowerCase().includes(searchValue.toLowerCase()); }
//     catch (err) { return false; }
//   });

//   const [deleteIndex, setDeleteIndex] = useState(null);
//   const [activeModal, setActiveModal] = useState(false);

//   const handleBreakSelection = (breakId, checked) => {
//     try {
//       if (checked) setSelectedBreaks(prev => [...prev, breakId]);
//       else setSelectedBreaks(prev => prev.filter(id => id !== breakId));
//     } catch (err) {
//       console.error("Error handling break selection:", err);
//       setError("Failed to select break");
//       setShowToast(true);
//     }
//   };

//   const handleSelectAll = (checked) => {
//     try {
//       if (checked) setSelectedBreaks(filteredBreaks.map(item => item.id));
//       else setSelectedBreaks([]);
//     } catch (err) {
//       console.error("Error handling select all:", err);
//       setError("Failed to select all breaks");
//       setShowToast(true);
//     }
//   };

//   const allSelected  = filteredBreaks.length > 0 && selectedBreaks.length === filteredBreaks.length;
//   const someSelected = selectedBreaks.length > 0 && selectedBreaks.length < filteredBreaks.length;

//   const rows = filteredBreaks.map((item, index) => {
//     try {
//       const totalQuantity = item.products?.reduce((total, product) =>
//         total + (product.quantities?.reduce((sum, qty) => sum + qty.quantity, 0) || 0), 0) || 0;

//       let totalDiscount = 0;
//       let discountCount = 0;
//       let discountType  = 'percent';

//       item.products?.forEach(product => {
//         product.quantities?.forEach(qty => {
//           totalDiscount += qty.discount || 0;
//           discountCount++;
//           discountType = qty.discountType || 'percent';
//         });
//       });

//       const averageDiscount  = discountCount > 0 ? totalDiscount / discountCount : 0;
//       const discountDisplay  = averageDiscount > 0
//         ? `${averageDiscount.toFixed(1)}${discountType === "fixed" ? "$" : "%"}`
//         : "0%";

//       return [
//         <Box>
//           <Checkbox
//             checked={selectedBreaks.includes(item.id)}
//             onChange={(checked) => handleBreakSelection(item.id, checked)}
//             label=""
//           />
//         </Box>,
//         <Box>{item.order}</Box>,
//         <Box>{item.title}</Box>,
//         <Box>{totalQuantity}</Box>,
//         <Box>
//           <Badge tone={item.status === "Active" ? "success" : "critical"}>
//             {item.status.charAt(0).toUpperCase() + item.status.slice(1)}
//           </Badge>
//         </Box>,
//         <Box>{discountDisplay}</Box>,
//         <Box>{item.conversion}</Box>,
//         <Box>{item.revenue}</Box>,
//         <InlineStack gap="2">
//           <Button
//             icon={<img src={ICON_URLS.edit} alt="Edit" style={{ width: 16, height: 16 }} />}
//             size="micro"
//             variant="tertiary"
//             onClick={(e) => {
//               e.stopPropagation();
//               try {
//                 const encodedTitle = encodeURIComponent(item.title);
//                 navigate(`/break/${encodedTitle}`);
//               } catch (err) {
//                 console.error("Error navigating to edit:", err);
//                 setError("Failed to navigate to edit page");
//                 setShowToast(true);
//               }
//             }}
//           />
//           <Button
//             icon={<img src={ICON_URLS.analytics} alt="Analytics" style={{ width: 16, height: 16 }} />}
//             size="micro"
//             variant="tertiary"
//             onClick={(e) => {
//               e.stopPropagation();
//               try {
//                 const host = new URLSearchParams(window.location.search).get("host") ||
//                              sessionStorage.getItem("shopify-host") || window.__SHOPIFY_HOST__;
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
//             icon={<img src={ICON_URLS.delete} alt="Delete" style={{ width: 16, height: 16 }} />}
//             size="micro"
//             variant="tertiary"
//             tone="critical"
//             onClick={(e) => {
//               e.stopPropagation();
//               try {
//                 setDeleteIndex(item.id);
//                 setActiveModal(true);
//               } catch (err) {
//                 console.error("Error opening delete modal:", err);
//                 setError("Failed to open delete modal");
//                 setShowToast(true);
//               }
//             }}
//           />
//         </InlineStack>,
//       ];
//     } catch (err) {
//       console.error("Error creating table row:", err);
//       return ["Error", "Error", "Error", "Error", "Error", "Error", "Error", "Error"];
//     }
//   });

//   const handleFormSubmission = (event) => {
//     event.preventDefault();
//     console.log('=== FORM SUBMISSION STARTED ===');

//     if (!formTitle.trim()) { setError("Title is required"); setShowToast(true); return; }
//     if (!name.trim()) { setError("Name is required"); setShowToast(true); return; }
//     if (selectedBreaks.length === 0) { setError("Please select at least one break"); setShowToast(true); return; }

//     const selectedBreakObjects = breakItems.filter(item => selectedBreaks.includes(item.id));
//     console.log('Selected break objects:', selectedBreakObjects);

//     const formData = new FormData();
//     formData.append('title', formTitle);
//     formData.append('name', name);
//     formData.append('headerText', headerText);
//     formData.append('placement', placement);
//     formData.append('selectedItems', JSON.stringify(selectedItems));
//     formData.append('selectedBreaks', JSON.stringify(selectedBreakObjects));
//     if (breakCollection?.id) formData.append('id', breakCollection.id.toString());

//     setIsSubmitting(true);
//     console.log('Form will submit with method:', isEdit ? "put" : "post");
//     console.log('=== FORM SUBMISSION COMPLETED ===');
//     submit(formData, { method: isEdit ? "PUT" : "POST", encType: "application/x-www-form-urlencoded" });
//     setIsSubmitting(false);
//   };

//   const handleDelete = () => {
//     setIsDeleting(true);
//     submit(
//       { intent: "delete-break", breakId: deleteIndex },
//       { method: "post" }
//     );
//     setActiveModal(false);
//   };

//   return (
//     <Frame>
//       <Page fullWidth>
//         {showToast && error && (
//           <Toast
//             content={error}
//             error
//             onDismiss={() => { setShowToast(false); setError(null); }}
//           />
//         )}
//         {actionData?.success && (
//           <Toast
//             content={actionData.message || "Operation completed successfully!"}
//             onDismiss={() => {}}
//           />
//         )}

//         <Box paddingBlockEnd="200" paddingInline="0">
//           <Text variant="headingLg" as="h4">
//             Bundle Break &gt; {isEdit ? formTitle : "New"}
//           </Text>
//         </Box>
//         <Box paddingBlockEnd="800" paddingInline="0">
//           <Divider borderColor="border" />
//         </Box>

//         <form onSubmit={handleFormSubmission}>
//           <Layout>
//             {/* Left: Form */}
//             <Box display="flex" gap="400" paddingInline="400">
//               {/* Section 1: Basic Details */}
//               <Box paddingBlockEnd="400" paddingInline="0" width="300px">
//                 <Card title="Details" padding="400">
//                   <BlockStack gap="400">
//                     <TextField label="Title (only you can see)" value={formTitle} onChange={setFormTitle} />
//                     <TextField label="Name (shown in cart)"    value={name}       onChange={setName} />
//                     <TextField label="Header text (above carousel)" value={headerText} onChange={setHeaderText} />
//                   </BlockStack>
//                 </Card>
//               </Box> {showToast && error && (
//           <Toast
//             content={error}
//             error
//             onDismiss={() => { setShowToast(false); setError(null); }}
//           />
//         )}
//         {actionData?.success && (
//           <Toast
//             content={actionData.message || "Operation completed successfully!"}
//             onDismiss={() => {}}
//  onChange={setHeaderText} />
//                   </BlockStack>
//                 </Card>
//               </Box>

//               {/* Section 3: Placement */}
//               <Box paddingBlockEnd="200" paddingInline="0" width="300px">
//                 <Card title="Placement" padding="400">
//                   <BlockStack gap="400">
//                     <Text variant="bodyMd" fontWeight="medium">Where to show this break</Text>

//                     <RadioButton label="Selected products"       checked={placement === "selectedProducts"}   onChange={() => setPlacement("selectedProducts")}   name="placement" />
//                     <RadioButton label="Selected collections"    checked={placement === "selectedCollections"} onChange={() => setPlacement("selectedCollections")} name="placement" />
//                     <RadioButton label="All products but selected" checked={placement === "allButSelected"}   onChange={() => setPlacement("allButSelected")}     name="placement" />
//                     <RadioButton label="All products"            checked={placement === "allProducts"}        onChange={() => setPlacement("allProducts")}        name="placement" />
//                     <RadioButton label="Cart"                    checked={placement === "cart"}               onChange={() => setPlacement("cart")}               name="placement" />

//                     {placement !== "allProducts" && placement !== "cart" && (
//                       <Button variant="primary" onClick={handlePick}>{getButtonLabel()}</Button>
//                     )}

//                     {selectedItems && selectedItems.length > 0 && placement !== "cart" ? (
//                       <Box paddingBlockStart="400">
//                         <Text variant="bodyMd" fontWeight="medium" paddingBlockEnd="200">
//                           Selected Items ({selectedItems?.length || 0} {getPlacementItemLabel()})
//                         </Text>
//                         <BlockStack gap="200">
//                           {selectedItems.map((item, index) => {
//                             const itemId    = typeof item === 'object' && item.id ? item.id : item;
//                             const itemTitle = typeof item === 'object' && item.title ? item.title : (typeof item === 'string' ? item : `Item ${index + 1}`);
//                             const normalizedId = typeof itemId === 'string' && itemId.includes('/Product/')
//                               ? itemId.split('/Product/')[1]
//                               : (typeof itemId === 'string' && itemId.includes('/Collection/')
//                                 ? itemId.split('/Collection/')[1]
//                                 : itemId);

//                             return (
//                               <Box key={`item-${index}`} padding="200" background="bg-surface-secondary" borderRadius="200">
//                                 <InlineStack gap="200" align="space-between">
//                                   <InlineStack gap="100" align="start">
//                                     <Badge tone="info">{placement === "selectedCollections" ? "Collection" : "Product"}</Badge>
//                                     <Text variant="bodySm">{itemTitle}</Text>
//                                   </InlineStack>
//                                 </InlineStack>
//                               </Box>
//                             );
//                           })}
//                         </BlockStack>
//                       </Box>
//                     ) : null}
//                   </BlockStack>
//                 </Card>
//               </Box>

//               {/* Section 4: Save Button */}
//               <Box paddingBlockEnd="400" paddingInline="0" width="300px">
//                 <Card padding="400">
//                   <BlockStack gap="400">
//                     <Button
//                       variant="primary"
//                       size="large"
//                       submit={true}
//                       loading={isSubmitting}
//                       disabled={isSubmitting}
//                     >
//                       {isSubmitting
//                         ? (isEdit ? "Updating..." : "Creating...")
//                         : (isEdit ? "Update Break Collection" : `Create Break Collection (${selectedBreaks.length} breaks)`)
//                       }
//                     </Button>
//                   </BlockStack>
//                 </Card>
//               </Box>
//             </Box>

//             {/* Preview Section */}
//             <Layout.Section>
//               <Box paddingBlockEnd="400" paddingInline="0">
//                 <Text variant="headingLg" as="h5">
//                   Preview {selectedBreaks.length > 0 ? `(${selectedBreaks.length} selected)` : ""}
//                 </Text>
//               </Box>
//               <InlineStack wrap={false}>
//                 {selectedBreaks.length === 0 ? (
//                   <Text>Select breaks from the table below to preview them.</Text>
//                 ) : (
//                   <InlineStack gap="400">
//                     {breakItems
//                       .filter(breakItem => selectedBreaks.includes(breakItem.id))
//                       .map((breakItem, index) => (
//                         <Box key={breakItem.id || index}>
//                           <BundleBreakPreview
//                             bundle={breakItem}
//                             getProduct={getProduct}
//                             currency={shopCurrency}
//                           />

//                           {/* ── Price Summary (replaces "hello") ── */}
//                           <BreakItemPriceSummary
//                             breakItem={breakItem}
//                             getProduct={getProduct}
//                             currency={shopCurrency}
//                           />
//                         </Box>
//                       ))}
//                   </InlineStack>
//                 )}
//               </InlineStack>
//             </Layout.Section>

//             {/* Breaks Table */}
//             <Layout.Section>
//               <Box paddingBlockEnd="400" paddingInline="0">
//                 <Text variant="headingLg" as="h5">Breaks</Text>
//               </Box>
//               <Card title="Breaks">
//                 <InlineGrid columns={{ xs: "1fr", sm: "1fr auto auto" }} gap="4" alignItems="end">
//                   <Box paddingBlockEnd="200" paddingInline="100">
//                     <InlineStack align="space-between" blockAlign="left">
//                       <InlineStack gap="200">
//                         <Button
//                           variant="primary"
//                           onClick={() => {
//                             try { navigate("/break/new"); }
//                             catch (err) {
//                               console.error("Error navigating to new break:", err);
//                               setError("Failed to navigate to new break page");
//                               setShowToast(true);
//                             }
//                           }}
//                         >
//                           New Break
//                         </Button>
//                       </InlineStack>
//                     </InlineStack>
//                   </Box>
//                 </InlineGrid>
//                 <Card padding="4" rounded="2" shadow="sm">
//                   <DataTable
//                     columnContentTypes={["text", "text", "text", "text", "text", "text", "numeric", "numeric", "text"]}
//                     headings={[
//                       <Checkbox
//                         checked={allSelected}
//                         indeterminate={someSelected}
//                         onChange={handleSelectAll}
//                         label={`Select all (${selectedBreaks.length}/${filteredBreaks.length})`}
//                       />,
//                       "Order",
//                       "Title",
//                       "Break Qty",
//                       "Status",
//                       "Discount",
//                       "Conv. this month",
//                       "Add. rev. this month",
//                       "Actions"
//                     ]}
//                     rows={rows}
//                     hoverable
//                   />

//                   {activeModal && (
//                     <Modal
//                       open={activeModal}
//                       onClose={() => setActiveModal(false)}
//                       title="Delete Break"
//                     >
//                       <Modal.Section>
//                         <Text>Are you sure you want to delete this break?</Text>
//                         <InlineStack gap="4" mt="4">
//                           <Button onClick={() => setActiveModal(false)} disabled={isDeleting}>Cancel</Button>
//                           <Button tone="critical" loading={isDeleting} onClick={handleDelete}>Delete</Button>
//                         </InlineStack>
//                       </Modal.Section>
//                     </Modal>
//                   )}
//                 </Card>
//               </Card>
//             </Layout.Section>
//           </Layout>
//         </form>
//       </Page>
//     </Frame>
//   );
// }
// app/components/BundleBreakForm.jsx
import { useEffect, useState, useRef } from "react";
import { ResourcePicker } from '@shopify/app-bridge/actions';
import createApp from '@shopify/app-bridge';
import { useAppBridge } from '@shopify/app-bridge-react';
import { useNavigate, useParams, useLoaderData, useSubmit, useActionData, useSearchParams, useNavigation, useLocation } from "@remix-run/react";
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
import BundleBreakPreview from "./BundleBreakPreview";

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

const ShimmerBox = ({ width, height, borderRadius }) => (
  <div
    style={{
      width,
      height,
      borderRadius,
      background: "linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%)",
      backgroundSize: "200% 100%",
      animation: "shimmer 1.5s infinite",
    }}
  />
);

// ─── Break Price Summary ──────────────────────────────────────────────────────
// Computes total original & discounted price from breakItem.products[].quantities[]
// and renders Add to Cart + Subscribe rows.

function BreakItemPriceSummary({ breakItem, getProduct, currency = "USD" }) {
  const [totalOriginalPrice, setTotalOriginalPrice]   = useState(0);
  const [totalDiscountedPrice, setTotalDiscountedPrice] = useState(0);
  const [loading, setLoading] = useState(true);

  const subscribeEnabled = breakItem?.subscribeEnabled;
  const percentSavings   = parseFloat(breakItem?.percentSavings) || 0;

  const buttonBgLabelColor  = breakItem?.colorSettings?.buttonBgLabelColor  || "#bf0711";
  const buttonLabelColor    = breakItem?.colorSettings?.buttonLabelColor    || "#ffffff";
  const productPriceColor   = breakItem?.colorSettings?.productPriceColor   || "#202223";
  const productDiscountColor = breakItem?.colorSettings?.productDiscountColor || "#bf0711";
  const productDiscountBg   = breakItem?.colorSettings?.productDiscountBg   || "#ff6b35";

  useEffect(() => {
    let cancelled = false;

    const computePrices = async () => {
      setLoading(true);
      try {
        const breakProducts = breakItem?.products || [];
        if (!breakProducts.length) { setLoading(false); return; }

        let origSum = 0;
        let discSum = 0;

        for (const bp of breakProducts) {
          const prodId = bp.shopifyId || bp.productId || bp.id;

          // Get base price — from bp directly or via getProduct lookup
          let basePrice = parseFloat(bp.price || 0);
          if (!basePrice && getProduct && prodId) {
            try {
              const prod = typeof getProduct === "function"
                ? await getProduct(prodId)
                : (Array.isArray(getProduct)
                    ? getProduct.find(p => p.id === prodId)
                    : null);
              basePrice = parseFloat(
                prod?.variants?.[0]?.price ?? prod?.price ?? 0
              );
            } catch (_) {}
          }

          // Quantities array holds per-qty discount config
          const quantities = bp.quantities || [];

          if (quantities.length > 0) {
            for (const qty of quantities) {
              const qtyCount  = parseInt(qty.quantity) || 1;
              const disc      = parseFloat(qty.discount) || 0;
              const discType  = qty.discountType || "percent";

              const lineOrig = basePrice * qtyCount;
              let lineDisc   = lineOrig;

              if (discType === "percent") {
                lineDisc = lineOrig * (1 - disc / 100);
              } else if (discType === "fixed") {
                lineDisc = Math.max(0, lineOrig - disc * qtyCount);
              }

              origSum += lineOrig;
              discSum += lineDisc;
            }
          } else {
            // No quantities config — use product-level discount if present
            const disc     = parseFloat(bp.discount) || 0;
            const discType = bp.discountType || "percent";
            origSum += basePrice;

            if (discType === "percent") {
              discSum += basePrice * (1 - disc / 100);
            } else if (discType === "fixed") {
              discSum += Math.max(0, basePrice - disc);
            } else {
              discSum += basePrice;
            }
          }
        }

        if (!cancelled) {
          setTotalOriginalPrice(origSum);
          setTotalDiscountedPrice(discSum);
        }
      } catch (e) {
        console.error("BreakItemPriceSummary error:", e);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    computePrices();
    return () => { cancelled = true; };
  }, [breakItem, getProduct]);

  const hasDiscount     = totalOriginalPrice > totalDiscountedPrice;
  const discountPercent = hasDiscount
    ? (((totalOriginalPrice - totalDiscountedPrice) / totalOriginalPrice) * 100).toFixed(0)
    : 0;

  const displayPrice   = totalDiscountedPrice > 0 ? totalDiscountedPrice : totalOriginalPrice;
  const subscribePrice = subscribeEnabled && percentSavings > 0 && totalDiscountedPrice > 0
    ? totalDiscountedPrice - (totalDiscountedPrice * percentSavings) / 100
    : null;

  return (
    <div style={{ padding: "8px 0" }}>
      {loading || totalDiscountedPrice <= 0 ? (
        <div style={{ display: "flex", gap: "8px" }}>
          <ShimmerBox width="80px" height="24px" borderRadius="6px" />
          <ShimmerBox width="120px" height="36px" borderRadius="6px" />
        </div>
      ) : (
        <>
          {/* Add to Cart row */}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <Text variant="bodyLg" fontWeight="bold">
              <span style={{ color: productPriceColor }}>
                {!isNaN(parseFloat(displayPrice)) && parseFloat(displayPrice) > 0
                  ? formatPrice(displayPrice, currency)
                  : formatPrice(totalOriginalPrice, currency)}
              </span>
            </Text>

            {hasDiscount && (
              <span style={{
                backgroundColor: productDiscountBg,
                color: productDiscountColor,
                padding: "2px 6px",
                borderRadius: "4px",
                fontSize: "12px",
              }}>
                {discountPercent}% Off
              </span>
            )}

            <button style={{
              backgroundColor: buttonBgLabelColor,
              color: buttonLabelColor,
              padding: "8px 16px",
              borderRadius: "6px",
              border: "none",
              fontSize: "14px",
              fontWeight: "500",
              cursor: "pointer",
            }}>
              Add to cart
            </button>
          </div>

          {/* Subscribe row */}
          {subscribeEnabled !== "disable" && subscribePrice !== null && (
            <div style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              paddingTop: "10px",
            }}>
              <Text variant="bodyLg" fontWeight="bold">
                <span style={{ color: productPriceColor }}>
                  {formatPrice(subscribePrice, currency)}
                </span>
              </Text>

              <span style={{
                backgroundColor: productDiscountBg,
                color: productDiscountColor,
                padding: "2px 6px",
                borderRadius: "4px",
                fontSize: "12px",
              }}>
                {percentSavings}% Off
              </span>

              <button style={{
                backgroundColor: buttonBgLabelColor,
                color: buttonLabelColor,
                padding: "8px 16px",
                borderRadius: "6px",
                border: "none",
                fontSize: "14px",
                fontWeight: "500",
                cursor: "pointer",
              }}>
                Subscribe
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function BundleBreakForm({ isEdit = false, initialTitle = "", breaks = [], breakCollection = null, getProduct = null, shopCurrency = 'USD' }) {
  const app = useAppBridge();
  const navigate = useNavigate();
  const submit = useSubmit();
  const navigation = useNavigation();
  const location = useLocation();
  const actionData = useActionData();
  const [searchParams, setSearchParams] = useSearchParams();
  const { title: urlTitle } = useParams();
  // const [formTitle, setFormTitle] = useState(initialTitle || urlTitle || "");
  const [formTitle, setFormTitle] = useState(initialTitle || "");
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
  const [successToastMessage, setSuccessToastMessage] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  /** True after success until client redirect finishes (incl. pre-redirect delay) */
  const [navigatingAfterSave, setNavigatingAfterSave] = useState(false);

  const isFormSubmitting =
    navigation.state === "submitting" ||
    navigatingAfterSave;

  // After redirect, URL changes — clear guard so the button is not stuck disabled if this instance is reused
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

  useEffect(() => {
    if (actionData) {
      if (actionData.success) {
        setError(null);
        setSuccessToastMessage(actionData.message || (isEdit ? "Break Collection Updated Successfully" : "Break Collection Created Successfully"));
        setShowToast(false);
        if (actionData.redirectUrl) {
          setNavigatingAfterSave(true);
          const timeoutId = setTimeout(() => {
            setIsDeleting(false);
            navigate(actionData.redirectUrl);
          }, 1500);
          return () => clearTimeout(timeoutId);
        }
        setIsDeleting(false);
      } else {
        setError(actionData.message || "An error occurred");
        setShowToast(true);
        setIsDeleting(false);
      }
    }
  }, [actionData, navigate]);

  useEffect(() => {
    try {
      const toast = searchParams.get("toast");
      if (toast === "breakCollectionCreateSuccessfully") {
        setSuccessToastMessage("Break Collection Created Successfully");
        const next = new URLSearchParams(searchParams);
        next.delete("toast");
        setSearchParams(next, { replace: true });
      } else if (toast === "breakCollectionUpdateSuccessfully") {
        setSuccessToastMessage("Break Collection Updated Successfully");
        const next = new URLSearchParams(searchParams);
        next.delete("toast");
        setSearchParams(next, { replace: true });
      }
    } catch (err) {
      console.error("Error handling success toast query param:", err);
    }
  }, [searchParams, setSearchParams]);

  const [breakItems, setBreakItems] = useState(breaks || []);
  const [selectedBreaks, setSelectedBreaks] = useState([]);

  useEffect(() => {
    setBreakItems(breaks || []);
  }, [breaks]);

  useEffect(() => {
    if (isEdit && breakCollection) {
      try {
        setFormTitle(breakCollection.title || "");
        setName(breakCollection.name || "");
        setHeaderText(breakCollection.headerText || "");
        setPlacement(breakCollection.placement || "selectedProducts");

        if (breakCollection.selectedItems) {
          try {
            const parsedItems = typeof breakCollection.selectedItems === 'string'
              ? JSON.parse(breakCollection.selectedItems)
              : breakCollection.selectedItems;
            setSelectedItems(parsedItems || []);
          } catch (err) {
            console.error("Error parsing selectedItems:", err);
            setSelectedItems([]);
          }
        }

        if (breakCollection.breaks && Array.isArray(breakCollection.breaks)) {
          const breakIds = breakCollection.breaks.map(breakItem => breakItem.id);
          setSelectedBreaks(breakIds);
        }
      } catch (err) {
        console.error("Error initializing form with break collection data:", err);
        setError("Failed to load break collection data");
        setShowToast(true);
      }
    }
  }, [isEdit, breakCollection]);

  useEffect(() => {
    try {
      if (placement === "allProducts") setTotalProductCount("all");
    } catch (err) {
      console.error("Error setting total product count:", err);
      setError("Failed to set product count");
      setShowToast(true);
    }
  }, [placement]);

  useEffect(() => {
    try {
      if (placement === "allProducts") {
        setSelectedItems(["allproducts"]);
      } else if (placement === "cart") {
        setSelectedItems(["cart"]);
      } else {
        if (Array.isArray(selectedItems) && (selectedItems.includes("allproducts") || selectedItems.includes("cart"))) {
          setSelectedItems([]);
        }
      }
    } catch (err) {
      console.error("Error syncing selectedItems with placement:", err);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [placement]);

  const handlePick = async () => {
    if (placement === "allProducts") { setSelectedItems(["allproducts"]); return; }

    const host = new URLSearchParams(window.location.search).get("host") ||
      sessionStorage.getItem("shopify-host") || window.__SHOPIFY_HOST__;
    const app = createApp({ apiKey: import.meta.env.VITE_SHOPIFY_API_KEY, host, forceRedirect: true });

    let resourceType = ResourcePicker.ResourceType.Product;
    let initialSelectionIds = [];

    if (placement === "selectedCollections") resourceType = ResourcePicker.ResourceType.Collection;
    if (placement === "allButSelected") initialSelectionIds = selectedItems.map(item => ({ id: item.id }));

    const picker = ResourcePicker.create(app, {
      resourceType,
      options: { showVariants: false, initialSelectionIds },
    });

    picker.subscribe(ResourcePicker.Action.SELECT, ({ selection }) => {
      console.log("Selected:", selection);
      setSelectedItems(selection);
    });
    picker.subscribe(ResourcePicker.Action.CANCEL, () => console.log("Picker closed."));
    picker.dispatch(ResourcePicker.Action.OPEN);
  };

  const getButtonLabel = () => {
    try {
      if (placement === "allProducts") return `Choose products (${totalProductCount ?? "..."})`;
      else if (placement === "selectedCollections") return `Choose collections (${selectedItems.length})`;
      else return `Choose products (${selectedItems.length})`;
    } catch (err) { return "Choose products"; }
  };

  const getPlacementItemLabel = () => placement === "selectedCollections" ? "collections" : "products";

  const [searchValue, setSearchValue] = useState("");
  const filteredBreaks = breakItems.filter((item) => {
    try { return item.title.toLowerCase().includes(searchValue.toLowerCase()); }
    catch (err) { return false; }
  });

  const [deleteIndex, setDeleteIndex] = useState(null);
  const [activeModal, setActiveModal] = useState(false);

  const handleBreakSelection = (breakId, checked) => {
    try {
      if (checked) setSelectedBreaks(prev => [...prev, breakId]);
      else setSelectedBreaks(prev => prev.filter(id => id !== breakId));
    } catch (err) {
      console.error("Error handling break selection:", err);
      setError("Failed to select break");
      setShowToast(true);
    }
  };

  const handleSelectAll = (checked) => {
    try {
      if (checked) setSelectedBreaks(filteredBreaks.map(item => item.id));
      else setSelectedBreaks([]);
    } catch (err) {
      console.error("Error handling select all:", err);
      setError("Failed to select all breaks");
      setShowToast(true);
    }
  };

  const allSelected  = filteredBreaks.length > 0 && selectedBreaks.length === filteredBreaks.length;
  const someSelected = selectedBreaks.length > 0 && selectedBreaks.length < filteredBreaks.length;

  const rows = filteredBreaks.map((item, index) => {
    try {
      const totalQuantity = item.products?.reduce((total, product) =>
        total + (product.quantities?.reduce((sum, qty) => sum + qty.quantity, 0) || 0), 0) || 0;

      let totalDiscount = 0;
      let discountCount = 0;
      let discountType  = 'percent';

      item.products?.forEach(product => {
        product.quantities?.forEach(qty => {
          totalDiscount += qty.discount || 0;
          discountCount++;
          discountType = qty.discountType || 'percent';
        });
      });

      const averageDiscount  = discountCount > 0 ? totalDiscount / discountCount : 0;
      const discountDisplay  = averageDiscount > 0
        ? `${averageDiscount.toFixed(1)}${discountType === "fixed" ? "$" : "%"}`
        : "0%";

      return [
        <Box>
          <Checkbox
            checked={selectedBreaks.includes(item.id)}
            onChange={(checked) => handleBreakSelection(item.id, checked)}
            label=""
          />
        </Box>,
        <Box>{item.order}</Box>,
        <Box>{item.title}</Box>,
        <Box>{totalQuantity}</Box>,
        <Box>
          <Badge tone={item.status === "Active" ? "success" : "critical"}>
            {item.status.charAt(0).toUpperCase() + item.status.slice(1)}
          </Badge>
        </Box>,
        <Box>{discountDisplay}</Box>,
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
                const encodedTitle = encodeURIComponent(item.title);
                navigate(`/break/${encodedTitle}`);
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
                             sessionStorage.getItem("shopify-host") || window.__SHOPIFY_HOST__;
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
              try {
                setDeleteIndex(item.id);
                setActiveModal(true);
              } catch (err) {
                console.error("Error opening delete modal:", err);
                setError("Failed to open delete modal");
                setShowToast(true);
              }
            }}
          />
        </InlineStack>,
      ];
    } catch (err) {
      console.error("Error creating table row:", err);
      return ["Error", "Error", "Error", "Error", "Error", "Error", "Error", "Error"];
    }
  });

  const handleFormSubmission = (event) => {
    event.preventDefault();
    if (isFormSubmitting) return;

    if (!formTitle.trim()) { setError("Title is required"); setShowToast(true); return; }
    if (!name.trim()) { setError("Name is required"); setShowToast(true); return; }
    // For new collections, at least one break is required; for edits, an empty selection triggers auto-delete on the server
    if (!isEdit && selectedBreaks.length === 0) { setError("Please select at least one break"); setShowToast(true); return; }

    const selectedBreakObjects = breakItems.filter(item => selectedBreaks.includes(item.id));
    console.log('Selected break objects:', selectedBreakObjects);

    const formData = new FormData();
    formData.append('title', formTitle);
    formData.append('name', name);
    formData.append('headerText', headerText);
    formData.append('placement', placement);
    formData.append('selectedItems', JSON.stringify(selectedItems));
    formData.append('selectedBreaks', JSON.stringify(selectedBreakObjects));
    if (breakCollection?.id) formData.append('id', breakCollection.id.toString());

    submit(formData, { method: isEdit ? "PUT" : "POST", encType: "application/x-www-form-urlencoded" });
  };

  const handleDelete = () => {
    setIsDeleting(true);
    submit(
      { intent: "delete-break", breakId: deleteIndex },
      { method: "post" }
    );
    setActiveModal(false);
  };


  const handleDeleteSelectedBreaks = async () => {
    if (!selectedBreaks || selectedBreaks.length === 0 || isDeleting) return;

    setIsDeleting(true);
    setError(null);
    try {
      const ids = [...selectedBreaks].map((id) => String(id));
      const failed = [];
      const actionUrl = `${window.location.pathname}${window.location.search || ""}`;
      for (const id of ids) {
        const formData = new FormData();
        formData.append("intent", "delete-break");
        formData.append("breakId", String(id));
        const response = await fetch(actionUrl, { method: "POST", body: formData });
        const raw = await response.text();
        let result = null;
        try {
          result = raw ? JSON.parse(raw) : null;
        } catch (_) {
          result = null;
        }
        // Treat HTTP success as success even if response body is not JSON (some setups return redirect/html).
        const requestFailed = !response.ok || (result && result.success === false);
        if (requestFailed) failed.push(id);
      }

      if (failed.length > 0) {
        setError(`Failed to delete ${failed.length} break(s).`);
      } else {
        setError(null);
      }

      const idsSet = new Set(ids);
      const failedSet = new Set(failed);
      setBreakItems(prev => prev.filter(item => !idsSet.has(String(item.id))));
      setSelectedBreaks(prev => prev.filter(id => failedSet.has(String(id))));
      setShowToast(true);
    } catch (err) {
      console.error("Error deleting selected breaks:", err);
      setError("Failed to delete selected breaks");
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
        {successToastMessage && (
          <Toast
            content={successToastMessage}
            duration={3000}
            onDismiss={() => setSuccessToastMessage(null)}
          />
        )}

        <Box paddingBlockEnd="200" paddingInline="0">
          <Text variant="headingLg" as="h4">
            Bundle Break &gt; {isEdit ? formTitle : "New"}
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
                    <TextField label="Title (only you can see)" value={formTitle} onChange={setFormTitle} />
                    <TextField label="Name (shown in cart)"    value={name}       onChange={setName} />
                    <TextField label="Header text (above carousel)" value={headerText} onChange={setHeaderText} />
                  </BlockStack>
                </Card>
              </Box>

              {/* Section 3: Placement */}
              <Box paddingBlockEnd="200" paddingInline="0" width="300px">
                <Card title="Placement" padding="400">
                  <BlockStack gap="400">
                    <Text variant="bodyMd" fontWeight="medium">Where to show this break</Text>

                    <RadioButton label="Selected products"       checked={placement === "selectedProducts"}   onChange={() => setPlacement("selectedProducts")}   name="placement" />
                    <RadioButton label="Selected collections"    checked={placement === "selectedCollections"} onChange={() => setPlacement("selectedCollections")} name="placement" />
                    <RadioButton label="All products but selected" checked={placement === "allButSelected"}   onChange={() => setPlacement("allButSelected")}     name="placement" />
                    <RadioButton label="All products"            checked={placement === "allProducts"}        onChange={() => setPlacement("allProducts")}        name="placement" />
                    <RadioButton label="Cart"                    checked={placement === "cart"}               onChange={() => setPlacement("cart")}               name="placement" />

                    {placement !== "allProducts" && placement !== "cart" && (
                      <Button variant="primary" onClick={handlePick}>{getButtonLabel()}</Button>
                    )}

                    {selectedItems && selectedItems.length > 0 && placement !== "cart" ? (
                      <Box paddingBlockStart="400">
                        <Text variant="bodyMd" fontWeight="medium" paddingBlockEnd="200">
                          Selected Items ({selectedItems?.length || 0} {getPlacementItemLabel()})
                        </Text>
                        <BlockStack gap="200">
                          {selectedItems.map((item, index) => {
                            const itemId    = typeof item === 'object' && item.id ? item.id : item;
                            const itemTitle = typeof item === 'object' && item.title ? item.title : (typeof item === 'string' ? item : `Item ${index + 1}`);
                            const normalizedId = typeof itemId === 'string' && itemId.includes('/Product/')
                              ? itemId.split('/Product/')[1]
                              : (typeof itemId === 'string' && itemId.includes('/Collection/')
                                ? itemId.split('/Collection/')[1]
                                : itemId);

                            return (
                              <Box key={`item-${index}`} padding="200" background="bg-surface-secondary" borderRadius="200">
                                <InlineStack gap="200" align="space-between">
                                  <InlineStack gap="100" align="start">
                                    <Badge tone="info">{placement === "selectedCollections" ? "Collection" : "Product"}</Badge>
                                    <Text variant="bodySm">{itemTitle}</Text>
                                  </InlineStack>
                                </InlineStack>
                              </Box>
                            );
                          })}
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
                        : (isEdit ? "Update Break Collection" : `Create Break Collection (${selectedBreaks.length} breaks)`)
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
                  Preview {selectedBreaks.length > 0 ? `(${selectedBreaks.length} selected)` : ""}
                </Text>
              </Box>
              <InlineStack wrap={false}>
                {selectedBreaks.length === 0 ? (
                  <Text>Select breaks from the table below to preview them.</Text>
                ) : (
                  <InlineStack gap="400">
                    {breakItems
                      .filter(breakItem => selectedBreaks.includes(breakItem.id))
                      .map((breakItem, index) => (
                        <Box key={breakItem.id || index}>
                          <BundleBreakPreview
                            bundle={breakItem}
                            getProduct={getProduct}
                            currency={shopCurrency}
                          />

                          {/* ── Price Summary (replaces "hello") ── */}
                          <BreakItemPriceSummary
                            breakItem={breakItem}
                            getProduct={getProduct}
                            currency={shopCurrency}
                          />
                        </Box>
                      ))}
                  </InlineStack>
                )}
              </InlineStack>
            </Layout.Section>

            {/* Breaks Table */}
            <Layout.Section>
              <Box paddingBlockEnd="400" paddingInline="0">
                <Text variant="headingLg" as="h5">Breaks</Text>
              </Box>
              <Card title="Breaks">
                <InlineGrid columns={{ xs: "1fr", sm: "1fr auto auto" }} gap="4" alignItems="end">
                  <Box paddingBlockEnd="200" paddingInline="100">
                    <InlineStack align="space-between" blockAlign="left">
                      <InlineStack gap="200">
                        <Button
                          variant="primary"
                          onClick={() => {
                            try { navigate("/break/new"); }
                            catch (err) {
                              console.error("Error navigating to new break:", err);
                              setError("Failed to navigate to new break page");
                              setShowToast(true);
                            }
                          }}
                        >
                          New Break
                        </Button>
                        <Button
                          tone="critical"
                          onClick={handleDeleteSelectedBreaks}
                          disabled={isDeleting || selectedBreaks.length === 0}
                          loading={isDeleting}
                        >
                          Delete Selected ({selectedBreaks.length})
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
                        label={`Select all (${selectedBreaks.length}/${filteredBreaks.length})`}
                      />,
                      "Order",
                      "Title",
                      "Break Qty",
                      "Status",
                      "Discount",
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
                      onClose={() => setActiveModal(false)}
                      title="Delete Break"
                    >
                      <Modal.Section>
                        <Text>Are you sure you want to delete this break?</Text>
                        <InlineStack gap="4" mt="4">
                          <Button onClick={() => setActiveModal(false)} disabled={isDeleting}>Cancel</Button>
                          <Button tone="critical" loading={isDeleting} onClick={handleDelete}>Delete</Button>
                        </InlineStack>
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