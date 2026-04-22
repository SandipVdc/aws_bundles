import { useState, useEffect } from "react";
import { useNavigate, useLoaderData, useSubmit, useRevalidator, useActionData, useNavigation } from "@remix-run/react";
import { json } from "@remix-run/node";
import {
  Page,
  Layout,
  Text,
  Card,
  Button,
  BlockStack,
  Box,
  List,
  InlineStack,
  TextField,
  Badge,
  Tooltip,
  Divider,
  DataTable,
  InlineGrid,
  Modal,
} from "@shopify/polaris";
import prisma from "../db.server.js";
import shopify from "../shopify.server";
import { computeRevenueByBundleAndBreakIdsThisUtcMonth } from "../utils/orderMetrics.server.js";
import { deleteShopifyAutomaticDiscountsForBundle, deleteShopifyProduct, deleteBundleDiscount } from "../utils/discountUtils";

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

// Loader function to fetch collections from database
export async function loader({ request }) {
  
  try {
    const { admin, session } = await shopify.authenticate.admin(request);
    const shop = session?.shop;
    if (!shop) {
      return json({ collections: [] }, { status: 401 });
    }

    // Get shop currency for formatting (same as analytics page)
    let shopCurrency = 'USD';
    try {
      const shopResponse = await admin.graphql(`
        query {
          shop {
            currencyCode
          }
        }
      `);
      const shopData = await shopResponse.json();
      shopCurrency = shopData?.data?.shop?.currencyCode || 'USD';
    } catch (error) {
      console.error('Error fetching shop currency:', error);
    }

    // Fetch bundle collections
    const bundleCollections = await prisma.bundleCollection.findMany({
      where: { shop },
      include: {
        bundles: {
          select: {
            id: true,
            status: true,
            startDate: true,
            endDate: true,
            shopifyBundleProductId: true,
            bundleType: true,
            bundleAiProduct: true,
            products: { select: { shopifyId: true } },
          }
        }
      },
      orderBy: {
        createdAt: 'desc'
      }
    });

    // Fetch break collections
    const breakCollections = await prisma.breakCollection.findMany({
      where: { shop },
      include: {
        breaks: {
          select: {
            id: true,
            status: true,
            startDate: true,
            endDate: true,
            shopifyBreakProductId: true,
            products: { select: { shopifyId: true } },
          }
        }
      },
      orderBy: {
        createdAt: 'desc'
      }
    });

    const formatMoney = (value) => {
      const v = typeof value === 'number' && !Number.isNaN(value) ? value : 0;
      return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: shopCurrency || 'USD',
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }).format(v);
    };

    // "Add. rev. / Conv. this month" — same attribution as Analytics (UTC month).
    // Conv. = distinct orders with ≥1 attributed line (completed purchase).
    let revenueByBundleId = {};
    let revenueByBreakId = {};
    let conversionsByBundleCollectionId = {};
    let conversionsByBreakCollectionId = {};
    try {
      const monthRev = await computeRevenueByBundleAndBreakIdsThisUtcMonth(
        admin,
        bundleCollections,
        breakCollections,
      );
      revenueByBundleId = monthRev.revenueByBundleId || {};
      revenueByBreakId = monthRev.revenueByBreakId || {};
      conversionsByBundleCollectionId =
        monthRev.conversionsByBundleCollectionId || {};
      conversionsByBreakCollectionId =
        monthRev.conversionsByBreakCollectionId || {};
    } catch (error) {
      console.error('Error calculating monthly revenue for table:', error);
    }

    // Helper: get placement label based on placement value
    const getPlacementText = (placement, selectedItems) => {
      const count = Array.isArray(selectedItems) ? selectedItems.length : 0;
      switch (placement) {
        case 'selectedProducts':
          return `Selected products (${count})`;
        case 'selectedCollections':
          return `Selected collections (${count})`;
        case 'allProducts':
          return 'All products';
        case 'allButSelected':
          return `All but selected (${count})`;
        case 'cart':
          return 'Cart';
        default:
          return placement || 'All products';
      }
    };

    // Helper: get status label from collection's items (bundles or breaks) - status by collection type
    const getStatusFromItems = (items) => {
      if (!items || items.length === 0) return 'Inactive';
      const normalized = (s) => String(s || '').trim().toLowerCase();
      const has = (val) => items.some((b) => normalized(b.status) === val);
      if (has('active')) return 'Active';
      if (has('scheduled')) return 'Scheduled';
      if (has('draft')) return 'Draft';
      if (has('archived')) return 'Archived';
      return 'Inactive';
    };

    // Transform data for display
    const allCollections = [
      ...bundleCollections.map(bc => {
        const revenue = (bc.bundles || []).reduce((sum, b) => {
          const id = b?.id;
          const amt = id != null ? (revenueByBundleId[id] ?? revenueByBundleId[String(id)]) : 0;
          return sum + (typeof amt === 'number' ? amt : 0);
        }, 0);

        const placementText = getPlacementText(bc.placement, bc.selectedItems);
        const statusText = getStatusFromItems(bc.bundles);
        return {
          id: bc.id,
          title: bc.title,
          type: 'Bundle',
          placement: placementText,
          status: statusText,
          conv:
            conversionsByBundleCollectionId[bc.id] ??
            conversionsByBundleCollectionId[String(bc.id)] ??
            0,
          revenue: formatMoney(revenue),
          collectionType: 'bundle',
          bundles: bc.bundles || [], // Include bundles array for filtering
        };
      }),
      ...breakCollections.map(bc => {
        const revenue = (bc.breaks || []).reduce((sum, b) => {
          const id = b?.id;
          const amt = id != null ? (revenueByBreakId[id] ?? revenueByBreakId[String(id)]) : 0;
          return sum + (typeof amt === 'number' ? amt : 0);
        }, 0);

        const placementText = getPlacementText(bc.placement, bc.selectedItems);
        const statusText = getStatusFromItems(bc.breaks);
        return {
          id: bc.id,
          title: bc.title,
          type: 'Break',
          placement: placementText,
          status: statusText,
          conv:
            conversionsByBreakCollectionId[bc.id] ??
            conversionsByBreakCollectionId[String(bc.id)] ??
            0,
          revenue: formatMoney(revenue),
          collectionType: 'break',
          breaks: bc.breaks || [], // Include breaks array for filtering
        };
      })
    ];

    return json({ collections: allCollections });
  } catch (error) {
    console.error('Error loading collections:', error);
    return json({ collections: [] });
  }
}

// Action function to handle delete (POST with intent=delete so body is always received)
export async function action({ request }) {
  try {
    const { admin, session } = await shopify.authenticate.admin(request);
    const formData = await request.formData();
    const intent = formData.get("intent");
    const collectionId = formData.get("collectionId");
    const collectionType = formData.get("collectionType");
    const shop = session?.shop;
    if (!shop) {
      return json({ success: false, message: "Shop not found" }, { status: 401 });
    }

    if (intent !== "delete") {
      return json({ success: false, message: "Invalid action" }, { status: 400 });
    }

    if (!collectionId || !collectionType) {
      return json({
        success: false,
        message: "Missing collectionId or collectionType",
      }, { status: 400 });
    }

    const id = parseInt(collectionId, 10);
    if (Number.isNaN(id)) {
      return json({
        success: false,
        message: "Invalid collection ID",
      }, { status: 400 });
    }

    if (collectionType === "bundle") {
      const bundles = await prisma.bundle.findMany({
        where: { bundleCollectionID: id },
        select: { id: true, shopifyBundleProductId: true },
      });
      for (const b of bundles) {
        try {
          await deleteShopifyAutomaticDiscountsForBundle(admin, b.id, b?.title || null, "Bundle");
          await deleteShopifyAutomaticDiscountsForBundle(admin, b.id, b?.title || null, "BundleAI");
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
          shop,
        },
      });
    } else if (collectionType === "break") {
      const breaks = await prisma.break.findMany({
        where: { breakCollectionId: id },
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
          id,
          shop,
        },
      });
    } else {
      return json({
        success: false,
        message: "Invalid collection type",
      }, { status: 400 });
    }

    return json({
      success: true,
      message: "Collection deleted successfully!",
    });
  } catch (error) {
    console.error("Delete error:", error);
    return json({
      success: false,
      message: "Failed to delete collection",
      details: error?.message ?? String(error),
    }, { status: 500 });
  }
}

export default function CuratedCollections() {
  const { collections } = useLoaderData();
  const actionData = useActionData();
  const navigation = useNavigation();
  const [searchValue, setSearchValue] = useState("");
  const [activeModal, setActiveModal] = useState(false);
  const [deleteItem, setDeleteItem] = useState(null);
  const navigate = useNavigate();
  const submit = useSubmit();
  const revalidator = useRevalidator();

  // Handle action response
  useEffect(() => {
    if (actionData?.success) {
      setActiveModal(false);
      setDeleteItem(null);
      // Revalidate to refresh the data
      revalidator.revalidate();
    } else if (actionData?.success === false) {
      console.error('Delete failed:', actionData.message);
      // You can show an error toast here if needed
    }
  }, [actionData, revalidator]);

  const handleSearchChange = (value) => setSearchValue(value);

  // Helper function to check if collection should be shown based on bundles/breaks status
  const shouldShowCollection = (collection) => {
    try {
      const now = new Date();
      
      if (collection.collectionType === 'bundle' && collection.bundles) {
        // Check if any bundle in the collection should be shown
        const visibleBundles = collection.bundles.filter(bundle => {
          const status = (bundle.status || '').toLowerCase();
          
          // Don't show Draft, Inactive, or Archived bundles
          if (status === 'draft' || status === 'inactive' || status === 'archived') {
            return false;
          }
          
          // For Scheduled bundles, only show if startDate has arrived
          if (status === 'scheduled') {
            if (bundle.startDate) {
              const startDate = new Date(bundle.startDate);
              return now >= startDate;
            }
            return false;
          }
          
          // For Active bundles, show them
          if (status === 'active') {
            return true;
          }
          
          return false;
        });
        
        // Collection is visible if it has at least one visible bundle
        return visibleBundles.length > 0;
      }
      
      if (collection.collectionType === 'break' && collection.breaks) {
        // Check if any break in the collection should be shown
        const visibleBreaks = collection.breaks.filter(breakItem => {
          const status = (breakItem.status || '').toLowerCase();
          
          // Don't show Draft, Inactive, or Archived breaks
          if (status === 'draft' || status === 'inactive' || status === 'archived') {
            return false;
          }
          
          // For Scheduled breaks, only show if startDate has arrived
          if (status === 'scheduled') {
            if (breakItem.startDate) {
              const startDate = new Date(breakItem.startDate);
              return now >= startDate;
            }
            return false;
          }
          
          // For Active breaks, show them
          if (status === 'active') {
            return true;
          }
          
          return false;
        });
        
        // Collection is visible if it has at least one visible break
        return visibleBreaks.length > 0;
      }
      
      // If no bundles/breaks, don't show
      return false;
    } catch (err) {
      console.error("Error checking collection visibility:", err);
      return false;
    }
  };

  const filteredCollections = collections.filter((item) => {
    // First filter by status and dates
    if (!shouldShowCollection(item)) {
      return false;
    }
    
    // Then filter by search text
    return item.title.toLowerCase().includes(searchValue.toLowerCase());
  });

  const handleDelete = (item) => {
    setDeleteItem(item);
    setActiveModal(true);
  };

  const confirmDelete = () => {
    if (deleteItem) {
      const formData = new FormData();
      formData.append("intent", "delete");
      formData.append("collectionId", deleteItem.id.toString());
      formData.append("collectionType", deleteItem.collectionType);

      submit(formData, { method: "POST" });
    }
  };

  const isDeleting = navigation.state === "submitting";

  const getStatusBadgeTone = (status) => {
    const s = (status || '').toLowerCase();
    if (s === 'active') return 'success';
    if (s === 'scheduled') return 'attention';
    if (s === 'draft') return 'info';
    if (s === 'archived') return 'neutral';
    return 'critical'; // Inactive
  };

  const rows = filteredCollections.map((item) => [
    item.title,
    <Badge tone={getStatusBadgeTone(item.status)}>
      {item.status}
    </Badge>,
    item.placement,
    item.type,
    item.conv,
    item.revenue,
    <InlineStack gap="2">
      <Button
        icon={
          <img src={ICON_URLS.edit} alt="Edit" style={{ width: 16, height: 16 }} />
        }
        size="micro"
        variant="tertiary"
        onClick={() => {
          const host = new URLSearchParams(window.location.search).get("host") || 
                      sessionStorage.getItem("shopify-host") || 
                      window.__SHOPIFY_HOST__;
          const route = item.collectionType === 'bundle' 
            ? `/bundle-collection/${encodeURIComponent(item.title)}`
            : `/bundle-break/${encodeURIComponent(item.title)}`;
          const url = host ? `${route}?host=${host}` : route;
          navigate(url);
        }}
      />
      <Button
        icon={
          <img src={ICON_URLS.analytics} alt="Analytics" style={{ width: 16, height: 16 }} />
        }
        size="micro"
        variant="tertiary"
        onClick={() => {
          const host = new URLSearchParams(window.location.search).get("host") || 
                      sessionStorage.getItem("shopify-host") || 
                      window.__SHOPIFY_HOST__;
          const url = host ? `/app/analytics?host=${host}` : `/app/analytics`;
          navigate(url);
        }}
      />
      <Button
        icon={
          <img src={ICON_URLS.delete} alt="Delete" style={{ width: 16, height: 16 }} />
        }
        size="micro"
        variant="tertiary"
        tone="critical"
        onClick={() => handleDelete(item)}
      />
    </InlineStack>,
  ]);

  return (
    <Page fullWidth>
      <Box paddingBlockEnd="200" paddingInline="0">
        <Text variant="headingXl" as="h4">
          Curated Collections
        </Text>
        <span style={{ position: "absolute", right: "0", margin: "-25px 30px" }} display="right">
          <Tooltip content="Learn more about curated collections" >
            <span style={{ cursor: "pointer" }} display="right">
              <img
                src={ICON_URLS.info}
                alt="Info"
                style={{ width: "16px", height: "16px", objectFit: "contain" }}
              />
            </span>
          </Tooltip>
        </span>
      </Box>
      <Divider borderColor="border"/>
      <Layout>
        <Layout.Section>
          <BlockStack gap="400">
            {/* Collection Type Cards */}
            <InlineStack gap="400" align="start">
              <Layout.Section variant="oneHalf" >
                <Card padding="400">
                  <InlineStack align="space-between">
                    <Box style={{ maxWidth: "270px", minHeight: "320px"}}>
                      <BlockStack gap="200">
                        <Text variant="headingLg" as="h5">Bundle Collection</Text>
                        <Text variant="bodyMd" color="subdued">Use this for:</Text>
                        <List>
                          <List.Item>Offering multiple products bundled at a discount</List.Item>
                          <List.Item>BOGO</List.Item>
                          <List.Item>Free Gifts</List.Item>
                          <List.Item>Free shipping</List.Item>
                          <List.Item>Frequently bought together (AI)</List.Item>
                          <List.Item>Personalized bundles (AI)</List.Item>
                          <List.Item>Cross sell bundles (AI)</List.Item>
                          <List.Item>Trending bundles (AI)</List.Item>
                        </List>
                        <Button onClick={() => {
                          const host = new URLSearchParams(window.location.search).get("host") || 
                                      sessionStorage.getItem("shopify-host") || 
                                      window.__SHOPIFY_HOST__;
                          const url = host ? `/bundle-collection/new?host=${host}` : `/bundle-collection/new`;
                          navigate(url);
                        }}>Create Bundle Collection</Button>
                      </BlockStack>
                    </Box>
                    <img
                      src={ICON_URLS.bundle}
                      alt="Bundle"
                      style={{ width: "140px", height: "auto", objectFit: "contain" }}
                    />
                  </InlineStack>
                </Card>
              </Layout.Section>
              <Layout.Section variant="oneHalf">
                <Card padding="400">
                  <InlineStack align="space-between">
                    <Box style={{ maxWidth: "200px", minHeight: "320px"}}>
                      <BlockStack gap="200">
                        <Text variant="headingLg" as="h5">Break Collection</Text>
                        <Text variant="bodyMd" color="subdued">Use this for:</Text>
                        <List>
                          <List.Item>Discounts when selling larger quantities of the same product</List.Item>
                          <List.Item>Free shipping</List.Item>
                        </List>
                        <Button style={{ bottom: "0"}}
                        onClick={() => {
                          const host =
                            new URLSearchParams(window.location.search).get("host") ||
                            sessionStorage.getItem("shopify-host") ||
                            window.__SHOPIFY_HOST__;
  
                          const url = host
                            ? `/bundle-break/new?host=${host}`
                            : `/bundle-break/new`;
  
                          navigate(url);
                        }}>Create Break Collection</Button>
                      </BlockStack>
                    </Box>
                    <img
                      src={ICON_URLS.break}
                      alt="Break"
                      style={{ width: "140px", height: "auto", objectFit: "contain" }}
                    />
                  </InlineStack>
                </Card>
              </Layout.Section>
            </InlineStack>

            

            {/* Table Header with Search */}
            <Layout.Section >
            <Card>
              <InlineGrid columns={{ xs: "1fr", sm: "1fr auto auto" }} gap="4"alignItems="end">
              <Box paddingBlockEnd="100" paddingInline="100">
                <InlineStack align="space-between" blockAlign="left">
                  {/* Action Buttons */}
                  <InlineStack gap="200">
                    <Button variant="primary" onClick={() => {
                      const host = new URLSearchParams(window.location.search).get("host") || 
                                  sessionStorage.getItem("shopify-host") || 
                                  window.__SHOPIFY_HOST__;
                      const url = host ? `/bundle-collection/new?host=${host}` : `/bundle-collection/new`;
                      navigate(url);
                    }}>
                      New Bundle Collection
                    </Button>
                    <Button
                      variant="primary"
                      onClick={() => {
                        const host =
                          new URLSearchParams(window.location.search).get("host") ||
                          sessionStorage.getItem("shopify-host") ||
                          window.__SHOPIFY_HOST__;

                        const url = host
                          ? `/bundle-break/new?host=${host}`
                          : `/bundle-break/new`;

                        navigate(url);
                      }}
                    >
                      New Break Collection
                    </Button>
                  </InlineStack>
                  <TextField
                    label="Search"
                    labelHidden
                    placeholder="Search collections"
                    value={searchValue}
                    onChange={handleSearchChange}
                    autoComplete="off"
                  />
                </InlineStack>
              </Box>
              </InlineGrid>

              <Card padding="4" rounded="2" shadow="sm">
                <DataTable
                  columnContentTypes={["text", "text", "text", "text", "numeric", "text", "text"]}
                  headings={[
                    "Title",
                    "Status",
                    "Placement",
                    "Group Type",
                    "Conv. this month",
                    "Add. rev. this month",
                    "Actions",
                  ]}
                  rows={rows}
                />
              </Card>

              {activeModal && deleteItem && (
                <Modal
                  open={activeModal}
                  onClose={() => {
                    if (!isDeleting) {
                      setActiveModal(false);
                      setDeleteItem(null);
                    }
                  }}
                  title="Delete Collection"
                  primaryAction={{
                    content: isDeleting ? "Deleting..." : "Yes, delete",
                    onAction: confirmDelete,
                    destructive: true,
                    loading: isDeleting,
                    disabled: isDeleting,
                  }}
                  secondaryActions={[
                    {
                      content: "Cancel",
                      onAction: () => {
                        if (!isDeleting) {
                          setActiveModal(false);
                          setDeleteItem(null);
                        }
                      },
                      disabled: isDeleting,
                    },
                  ]}
                >
                  <Modal.Section>
                    <Text as="p">
                      Are you sure you want to delete the collection "{deleteItem.title}"? 
                      This action cannot be undone.
                    </Text>
                    {actionData?.success === false && (
                      <Text as="p" tone="critical">
                        Error: {actionData.message}
                      </Text>
                    )}
                  </Modal.Section>
                </Modal>
              )}
            </Card>
            </Layout.Section>
          </BlockStack>
        </Layout.Section>
      </Layout>
    </Page>
    
  );
  
}
