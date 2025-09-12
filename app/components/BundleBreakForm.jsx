// app/components/BundleBreakForm.jsx
import { useEffect, useState } from "react";
import { ResourcePicker } from '@shopify/app-bridge/actions';
import createApp from '@shopify/app-bridge';
import { useAppBridge } from '@shopify/app-bridge-react';
import { useNavigate, useParams, useLoaderData, useSubmit, useActionData } from "@remix-run/react";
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

export default function BundleBreakForm({ isEdit = false, initialTitle = "", breaks = [], breakCollection = null, getProduct = null }) {
  const app = useAppBridge();
  const navigate = useNavigate();
  const submit = useSubmit();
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

  // Error handling state
  const [error, setError] = useState(null);
  const [showToast, setShowToast] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // Handle action response
  useEffect(() => {
    if (actionData) {
      console.log('Action response received:', actionData);
      setIsSubmitting(false);
      setIsDeleting(false);
      
      if (actionData.success) {
        // Show success message
        setError(null);
        setShowToast(false);
        
        // Navigate to the updated/created break collection
        if (actionData.redirectUrl) {
          navigate(actionData.redirectUrl);
        }
      } else {
        // Show error message
        setError(actionData.message || "An error occurred");
        setShowToast(true);
      }
    }
  }, [actionData, navigate]);

  // Define breakItems early so it can be used in useEffect
  const breakItems = breaks || [];

  // Add state for selected breaks
  const [selectedBreaks, setSelectedBreaks] = useState([]);

  // Initialize form with break collection data when editing
  useEffect(() => {
    if (isEdit && breakCollection) {
      try {
        setFormTitle(breakCollection.title || "");
        setName(breakCollection.name || "");
        setHeaderText(breakCollection.headerText || "");
        setPlacement(breakCollection.placement || "selectedProducts");
        
        // Parse selectedItems if it exists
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

        // Set selected breaks from the collection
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

  // Fetch total product count when "All products" selected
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

  const handlePick = async () => {
    if (placement === "allProducts") {
      setSelectedItems(["allproducts"]);
      return;
    }

    const host = new URLSearchParams(window.location.search).get("host") || sessionStorage.getItem("shopify-host") || window.__SHOPIFY_HOST__;

    const app = createApp({
      apiKey: import.meta.env.VITE_SHOPIFY_API_KEY,
      host,
      forceRedirect: true,
    });

    let resourceType = ResourcePicker.ResourceType.Product;
    let initialSelectionIds = [];

    if (placement === "selectedCollections") {
      resourceType = ResourcePicker.ResourceType.Collection;
    }

    if (placement === "allButSelected") {
      initialSelectionIds = selectedItems.map((item) => ({
        id: item.id,
      }));
    }

    const picker = ResourcePicker.create(app, {
      resourceType,
      options: {
        showVariants: false,
        initialSelectionIds,
      },
    });

    picker.subscribe(ResourcePicker.Action.SELECT, ({ selection }) => {
      console.log("Selected:", selection);
      setSelectedItems(selection);
    });

    picker.subscribe(ResourcePicker.Action.CANCEL, () => {
      console.log("Picker closed.");
    });

    picker.dispatch(ResourcePicker.Action.OPEN);
  };

  const getButtonLabel = () => {
    try {
      if (placement === "allProducts") {
        return `Choose products (${totalProductCount ?? "..."})`;
      } else if (placement === "selectedCollections") {
        return `Choose collections (${selectedItems.length})`;
      } else {
        return `Choose products (${selectedItems.length})`;
      }
    } catch (err) {
      console.error("Error getting button label:", err);
      return "Choose products";
    }
  };

  const [searchValue, setSearchValue] = useState("");
  const filteredBreaks = breakItems.filter((item) => {
    try {
      return item.title.toLowerCase().includes(searchValue.toLowerCase());
    } catch (err) {
      console.error("Error filtering breaks:", err);
      return false;
    }
  });
  const [deleteIndex, setDeleteIndex] = useState(null);
  const [activeModal, setActiveModal] = useState(false);
  
  // Handle checkbox selection (multiple selection)
  const handleBreakSelection = (breakId, checked) => {
    try {
      if (checked) {
        setSelectedBreaks(prev => [...prev, breakId]);
      } else {
        setSelectedBreaks(prev => prev.filter(id => id !== breakId));
      }
    } catch (err) {
      console.error("Error handling break selection:", err);
      setError("Failed to select break");
      setShowToast(true);
    }
  };

  // Handle select all
  const handleSelectAll = (checked) => {
    try {
      if (checked) {
        setSelectedBreaks(filteredBreaks.map(item => item.id));
      } else {
        setSelectedBreaks([]);
      }
    } catch (err) {
      console.error("Error handling select all:", err);
      setError("Failed to select all breaks");
      setShowToast(true);
    }
  };

  // Check if all items are selected
  const allSelected = filteredBreaks.length > 0 && selectedBreaks.length === filteredBreaks.length;
  const someSelected = selectedBreaks.length > 0 && selectedBreaks.length < filteredBreaks.length;


  
  const rows = filteredBreaks.map((item, index) => {
    try {
      // Calculate total quantity from all products and their quantities
      const totalQuantity = item.products?.reduce((total, product) => {
        return total + (product.quantities?.reduce((sum, qty) => sum + qty.quantity, 0) || 0);
      }, 0) || 0;
      // Calculate average discount from all products and their quantities
      let totalDiscount = 0;
      let discountCount = 0;
      let discountType = 'percent'; // default
      
      item.products?.forEach(product => {
        product.quantities?.forEach(qty => {
          totalDiscount += qty.discount || 0;
          discountCount++;
          discountType = qty.discountType || 'percent';
        });
      });
      
      const averageDiscount = discountCount > 0 ? totalDiscount / discountCount : 0;
      const discountDisplay = averageDiscount > 0 ? `${averageDiscount.toFixed(1)}${discountType === "fixed" ? "$" : "%"}` : "0%";
      
      return [
        <Box>
          <Checkbox
            checked={selectedBreaks.includes(item.id)}
            onChange={(checked) => handleBreakSelection(item.id, checked)}
            label=""
          />
        </Box>,
        <Box>
          {item.order}
        </Box>,
        <Box>
          {item.title}
        </Box>,
        <Box>
          {totalQuantity}
        </Box>,
        <Box>
          <Badge tone={item.status === "Active" ? "success" : "critical"}>
            {item.status.charAt(0).toUpperCase() + item.status.slice(1)}
          </Badge>
        </Box>,
        <Box>
          {discountDisplay}
        </Box>,
        <Box>
          {item.conversion}
        </Box>,
        <Box>
          {item.revenue}
        </Box>,
        <InlineStack gap="2">
          <Button
            icon={
              <img src={ICON_URLS.edit} alt="Edit" style={{ width: 16, height: 16 }} />
            }
            size="micro"
            variant="tertiary"
            onClick={(e) => {
              e.stopPropagation();
              try {
                const encodedTitle = encodeURIComponent(item.title);
                navigate(`/bundle/${encodedTitle}`);
              } catch (err) {
                console.error("Error navigating to edit:", err);
                setError("Failed to navigate to edit page");
                setShowToast(true);
              }
            }}
          />
          <Button
            icon={
              <img src={ICON_URLS.analytics} alt="Analytics" style={{ width: 16, height: 16 }} />
            }
            size="micro"
            variant="tertiary"
            onClick={(e) => {
              e.stopPropagation();
              try {
                console.log("Analytics", item.title);
              } catch (err) {
                console.error("Error opening analytics:", err);
                setError("Failed to open analytics");
                setShowToast(true);
              }
            }}
          />
          <Button
            icon={
              <img src={ICON_URLS.delete} alt="Delete" style={{ width: 16, height: 16 }} />
            }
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
    console.log('=== FORM SUBMISSION STARTED ===');
    
    // Simple validation
    if (!formTitle.trim()) {
      setError("Title is required");
      setShowToast(true);
      return;
    }

    if (!name.trim()) {
      setError("Name is required");
      setShowToast(true);
      return;
    }

    if (selectedBreaks.length === 0) {
      setError("Please select at least one break");
      setShowToast(true);
      return;
    }

    // Get selected break objects
    const selectedBreakObjects = breakItems.filter(item => selectedBreaks.includes(item.id));
    console.log('Selected break objects:', selectedBreakObjects);

    // Prepare form data
    const formData = new FormData();
    formData.append('title', formTitle);
    formData.append('name', name);
    formData.append('headerText', headerText);
    formData.append('placement', placement);
    formData.append('selectedItems', JSON.stringify(selectedItems));
    formData.append('selectedBreaks', JSON.stringify(selectedBreakObjects));
    if (breakCollection?.id) {
      formData.append('id', breakCollection.id.toString());
    }
    
    setIsSubmitting(true);
    
    console.log('Form will submit with method:', isEdit ? "put" : "post");
    console.log('=== FORM SUBMISSION COMPLETED ===');
    
    // Submit the form data
    submit(formData, { method: isEdit ? "PUT" : "POST",encType: "application/x-www-form-urlencoded" });
    setIsSubmitting(false);
  };

  const handleDelete = () => {
    if (deleteIndex) {
      setIsDeleting(true);
      submit(
        { breakId: deleteIndex.toString() },
        { method: "delete" }
      );
    }
    setActiveModal(false);
  };
  
  return (
    <Frame>
      <Page fullWidth>
        {showToast && error && (
          <Toast
            content={error}
            error
            onDismiss={() => {
              setShowToast(false);
              setError(null);
            }}
          />
        )}
        {actionData?.success && (
          <Toast
            content={actionData.message || "Operation completed successfully!"}
            onDismiss={() => {
              // Toast will auto-dismiss
            }}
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
                  <Text variant="bodyMd" fontWeight="medium">Where to show this break</Text>

                  <RadioButton
                    label="Selected products"
                    checked={placement === "selectedProducts"}
                    onChange={() => setPlacement("selectedProducts")}
                    name="placement"
                  />
                  <RadioButton
                    label="Selected collections"
                    checked={placement === "selectedCollections"}
                    onChange={() => setPlacement("selectedCollections")}
                    name="placement"
                  />
                  <RadioButton
                    label="All products but selected"
                    checked={placement === "allButSelected"}
                    onChange={() => setPlacement("allButSelected")}
                    name="placement"
                  />
                  <RadioButton
                    label="All products"
                    checked={placement === "allProducts"}
                    onChange={() => setPlacement("allProducts")}
                    name="placement"
                  />
                  <RadioButton
                    label="Cart"
                    checked={placement === "cart"}
                    onChange={() => setPlacement("cart")}
                    name="placement"
                  />

                  {placement !== "allProducts" && placement !== "cart" && (
                    <Button variant="primary" onClick={handlePick}>
                      {getButtonLabel()}
                    </Button>
                  )}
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
                    loading={isSubmitting}
                    disabled={isSubmitting}
                  >
                    {isSubmitting 
                      ? (isEdit ? "Updating..." : "Creating...") 
                      : (isEdit ? "Update Break Collection" : `Create Break Collection (${selectedBreaks.length} breaks)`)
                    }
                  </Button>

                </BlockStack>
              </Card>
            </Box>
          </Box>

        {/* Center: Selected Breaks Preview */}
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
                      />
                    </Box>
                  ))}
              </InlineStack>
            )}
          </InlineStack>
        </Layout.Section>

        {/* Right: Breaks Table */}
        <Layout.Section>
          <Box paddingBlockEnd="400" paddingInline="0">
            <Text variant="headingLg" as="h5">
              Breaks
            </Text>
          </Box>
          <Card title="Breaks">
            <InlineGrid columns={{ xs: "1fr", sm: "1fr auto auto" }} gap="4" alignItems="end">
              <Box paddingBlockEnd="200" paddingInline="400">
                <InlineStack align="space-between" blockAlign="left">
                  <InlineStack gap="200">
                    <Button 
                      variant="primary" 
                      onClick={() => {
                        try {
                          navigate("/bundle-break/new");
                        } catch (err) {
                          console.error("Error navigating to new break:", err);
                          setError("Failed to navigate to new break page");
                          setShowToast(true);
                        }
                      }}
                    >
                      New Break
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
                  primaryAction={{
                    content: isDeleting ? "Deleting..." : "Yes, delete",
                    onAction: handleDelete,
                    destructive: true,
                    loading: isDeleting,
                    disabled: isDeleting,
                  }}
                  secondaryActions={[
                    {
                      content: "Cancel",
                      onAction: () => setActiveModal(false),
                    },
                  ]}
                >
                  <Modal.Section>
                    <Text as="p">Are you sure you want to delete this break?</Text>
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