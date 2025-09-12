import { useEffect, useState, useCallback } from "react";
import { useNavigate } from "@remix-run/react";
import { TitleBar, useAppBridge } from "@shopify/app-bridge-react";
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
  IndexTable,
  useIndexResourceState,
  Thumbnail
} from "@shopify/polaris";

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

export default function CuratedCollections() {
  const [searchValue, setSearchValue] = useState("");
  const [activeModal, setActiveModal] = useState(false);
  const [deleteIndex, setDeleteIndex] = useState(null);

  const navigate = useNavigate();

  const handleSearchChange = (value) => setSearchValue(value);

  const collections = [
    {
      title: "T-Shirts",
      status: "Active",
      placement: "Selected products (7)",
      groupType: "Bundle",
      conv: 82,
      revenue: "$9,762.21",
    },
    {
      title: "Hats",
      status: "Inactive",
      placement: "All products but selected (2)",
      groupType: "Break",
      conv: 0,
      revenue: "$0.00",
    },
    {
      title: "Belts",
      status: "Active",
      placement: "All products",
      groupType: "Break",
      conv: 27,
      revenue: "$4,559.21",
    },
  ];
  

  const filteredCollections = collections.filter((item) =>
    item.title.toLowerCase().includes(searchValue.toLowerCase())
  );

  const rows = filteredCollections.map((item, index) => [
    item.title,
    <Badge tone={item.status === "Active" ? "success" : "critical"}>
      {item.status}
    </Badge>,
    item.placement,
    item.groupType,
    item.conv,
    item.revenue,
    <InlineStack gap="2">
      <Button
        icon={
          <img src={ICON_URLS.edit} alt="Edit" style={{ width: 16, height: 16 }} />
        }
        size="micro"
        variant="tertiary"
        onClick={() => navigate(`/bundle-collection/${item.title}`)}
      />
      <Button
        icon={
          <img src={ICON_URLS.analytics} alt="Analytics" style={{ width: 16, height: 16 }} />
        }
        size="micro"
        variant="tertiary"
        onClick={() => console.log("Analytics", item.title)}
      />
      <Button
        icon={
          <img src={ICON_URLS.delete} alt="Delete" style={{ width: 16, height: 16 }} />
        }
        size="micro"
        variant="tertiary"
        tone="critical"
        onClick={() => {
          setDeleteIndex(index);
          setActiveModal(true);
        }}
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
                        <Button style={{ bottom: "0"}}>Create Break Collection</Button>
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
              <InlineGrid columns={{ xs: "1fr", sm: "1fr auto auto" }} gap="4" alignItems="end">
              <Box paddingBlockEnd="200" paddingInline="400">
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
                    <Button variant="primary" onClick={() => console.log("New Break")}>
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

              {activeModal && (
                <Modal
                  open={activeModal}
                  onClose={() => setActiveModal(false)}
                  title="Delete Collection"
                  primaryAction={{
                    content: "Yes, delete",
                    onAction: () => {
                      console.log("Deleted collection at index:", deleteIndex);
                      setActiveModal(false);
                    },
                    destructive: true,
                  }}
                  secondaryActions={[
                    {
                      content: "Cancel",
                      onAction: () => setActiveModal(false),
                    },
                  ]}
                >
                  <Modal.Section>
                    <Text as="p">Are you sure you want to delete this collection?</Text>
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