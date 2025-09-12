import { useState } from "react";
import { json } from "@remix-run/node";
import { useLoaderData } from "@remix-run/react";
import shopify from "../shopify.server";
import {
  Page,
  Box,
  Card,
  BlockStack,
  Text,
  RadioButton,
  Button,
  TextField,
  InlineStack,
  Autocomplete,
  Modal,
  Checkbox,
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

export async function loader({ request }) {
  const { admin } = await shopify.authenticate.admin(request);
  const url = new URL(request.url);
  const search = url.searchParams.get("q") || "";

  const response = await admin.graphql(`
    {
      products(first: 20, query: "${search}") {
        nodes {
          id
          title
          variants(first: 1) {
            nodes {
              availableForSale
            }
          }
        }
      }
    }
  `);

  const parsed = await response.json();
  return json({
    products: parsed.data.products.nodes.map((p) => ({
      id: p.id,
      title: p.title,
      available: p.variants.nodes[0].availableForSale,
    })),
  });
}

export default function Searchproduct() {
  const loaderData = useLoaderData();
  const allProducts = loaderData.products;

  const [products, setProducts] = useState([
    {
      id: 1,
      name: "",
      productId: "",
      discount: "",
      discountType: "percent",
      suggestions: [],
      loading: false,
    },
  ]);
  const [maxProducts] = useState(4);

  const [modalOpen, setModalOpen] = useState(false);
  const [deleteIndex, setDeleteIndex] = useState(null);

  const [freeGiftEnabled, setFreeGiftEnabled] = useState(true);
  const [giftSearch, setGiftSearch] = useState("");
  const [giftOptions, setGiftOptions] = useState([]);
  const [loadingGiftOptions, setLoadingGiftOptions] = useState(false);
  const [selectedGiftId, setSelectedGiftId] = useState([]);
  const [freeGift, setFreeGift] = useState(null);

  const bundleType = "static"; // Assume static for demo

  const openDeleteModal = (index) => {
    setDeleteIndex(index);
    setModalOpen(true);
  };

  const confirmDelete = () => {
    if (deleteIndex !== null) {
      const updated = [...products];
      updated.splice(deleteIndex, 1);
      setProducts(updated);
    }
    setModalOpen(false);
    setDeleteIndex(null);
  };

  const fetchProductSuggestions = async (query) => {
    if (!query || query.length < 3) return [];

    try {
      return allProducts
        .filter((p) => p.title.toLowerCase().includes(query.toLowerCase()))
        .map((p) => ({ id: p.id, title: p.title }));
    } catch (error) {
      console.error("Failed to fetch products:", error);
      return [];
    }
  };

  const handleChange = async (index, field, value) => {
    const updated = [...products];
    updated[index][field] = value;

    if (field === "name") {
      if (value.length >= 3) {
        updated[index].loading = true;
        setProducts([...updated]);

        const suggestions = await fetchProductSuggestions(value);
        updated[index].suggestions = suggestions;
        updated[index].loading = false;
      } else {
        updated[index].suggestions = [];
        updated[index].productId = "";
      }
    }

    setProducts(updated);
  };

  const selectSuggestion = (index, selectedValue) => {
    const selected = products[index].suggestions.find((s) => s.id === selectedValue);
    if (!selected) return;

    const updated = [...products];
    updated[index].name = selected.title;
    updated[index].productId = selected.id;
    setProducts(updated);
  };

  const addProduct = () => {
    if (products.length < maxProducts) {
      setProducts([
        ...products,
        {
          id: products.length + 1,
          name: "",
          productId: "",
          discount: "",
          discountType: "percent",
          suggestions: [],
          loading: false,
        },
      ]);
    }
  };

  const updateGiftOptions = (val) => {
    setGiftSearch(val);

    if (val.length < 3) {
      setGiftOptions([]);
      return;
    }

    setLoadingGiftOptions(true);

    const matches = allProducts.filter((p) =>
      p.title.toLowerCase().includes(val.toLowerCase())
    );

    setGiftOptions(matches.map((p) => ({ value: p.id, label: p.title })));
    setLoadingGiftOptions(false);
  };

  return (
    <Page fullWidth>
      <Card title="Select Products" padding="400">
        <Box paddingBlockEnd="400" paddingInline="0" width="300px">
          <BlockStack gap="400">
            {/* Free Gift */}
            {bundleType === "static" && (
              <Card>
                <Box paddingBlockEnd="400" paddingInline="0" width="300px">
                  <BlockStack gap="300">
                    <Checkbox
                      label="Free gift"
                      checked={freeGiftEnabled}
                      onChange={setFreeGiftEnabled}
                    />
                    {freeGiftEnabled && (
                      <Autocomplete
                        options={giftOptions}
                        selected={selectedGiftId}
                        textField={
                          <Autocomplete.TextField
                            placeholder="Search"
                            value={giftSearch}
                            onChange={updateGiftOptions}
                            autoComplete="off"
                          />
                        }
                        onSelect={(selected) => {
                          const selectedId = selected[0];
                          const selectedProduct = allProducts.find(
                            (p) => p.id === selectedId
                          );
                          if (selectedProduct) {
                            setSelectedGiftId([selectedId]);
                            setGiftSearch(selectedProduct.title);
                            setFreeGift(selectedProduct);
                          }
                        }}
                        loading={loadingGiftOptions}
                      />
                    )}
                    {freeGift && (
                      <Text variant="bodySm" tone="subdued">
                        Free gift availability:{" "}
                        {freeGift.available ? "In stock" : "Out of stock"}
                      </Text>
                    )}
                  </BlockStack>
                </Box>
              </Card>
            )}

            {/* Bundle only if gift is not selected or is in stock */}
            {(!freeGift || freeGift.available) &&
              products.map((product, index) => (
                <Box key={product.id} borderColor="border-subdued">
                  <Text fontWeight="medium" as="p" paddingBlockEnd="200">
                    {product.name || `Product ${index + 1}`}
                  </Text>

                  <BlockStack gap="200">
                    <Autocomplete
                      options={product.suggestions.map((s) => ({
                        value: s.id,
                        label: s.title,
                      }))}
                      selected={product.productId ? [product.productId] : []}
                      onSelect={(selected) =>
                        selectSuggestion(index, selected[0])
                      }
                      loading={product.loading}
                      textField={
                        <Autocomplete.TextField
                          placeholder="Search products"
                          value={product.name}
                          onChange={(val) => handleChange(index, "name", val)}
                          autoComplete="off"
                        />
                      }
                    />

                    {product.productId && (
                      <Text variant="bodySm" tone="subdued">
                        Product ID: {product.productId}
                      </Text>
                    )}

                    <TextField
                      label="Discount"
                      value={product.discount}
                      onChange={(val) =>
                        handleChange(index, "discount", val)
                      }
                    />

                    <RadioButton
                      label="Percent"
                      checked={product.discountType === "percent"}
                      name={`discountType${product.id}`}
                      onChange={() =>
                        handleChange(index, "discountType", "percent")
                      }
                    />
                    <RadioButton
                      label="Fixed amount"
                      checked={product.discountType === "fixed"}
                      name={`discountType${product.id}`}
                      onChange={() =>
                        handleChange(index, "discountType", "fixed")
                      }
                    />

                    <InlineStack align="start">
                      <Button
                        icon={
                          <img
                            src={ICON_URLS.delete}
                            alt="Delete"
                            style={{ width: 16, height: 16 }}
                          />
                        }
                        tone="critical"
                        onClick={() => openDeleteModal(index)}
                      >
                        Remove
                      </Button>
                    </InlineStack>
                  </BlockStack>
                </Box>
              ))}

            {freeGift && !freeGift.available && (
              <Card tone="critical">
                <Text>
                  The selected free gift is out of stock. This bundle is
                  unavailable.
                </Text>
              </Card>
            )}

            {products.length < maxProducts &&
              (!freeGift || freeGift.available) && (
                <Button onClick={addProduct} variant="primary">
                  Add Another Product
                </Button>
              )}
          </BlockStack>
        </Box>
      </Card>

      {/* Delete confirmation modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Confirm Delete"
        primaryAction={{
          content: "Yes",
          destructive: true,
          onAction: confirmDelete,
        }}
        secondaryActions={[
          {
            content: "Cancel",
            onAction: () => setModalOpen(false),
          },
        ]}
      >
        <Modal.Section>
          <Text>
            Are you sure you want to delete this product from the bundle?
          </Text>
        </Modal.Section>
      </Modal>
    </Page>
  );
}
