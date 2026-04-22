// app/components/BundleForm.jsx
import { useState, useCallback } from "react";
import { useNavigate, useParams } from "@remix-run/react";
import { BundleColorSection } from "../components/BundleColorSection";
import {
  Page,
  Layout,
  Text,
  Card,
  Button,
  BlockStack,
  Box,
  InlineStack,
  TextField,
  Divider,
  RadioButton,
  OptionList,
  Popover,
  Checkbox,
  Autocomplete,
  Tooltip,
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


  const handleUpdate = () => {
    const errors = {};

    if (bundleType === "ai") {
      if (!aiSource) {
        errors.aiSource = "You must select a source for AI bundles.";
      }
      if (aiStrategies.length === 0) {
        errors.aiStrategies = "You must select at least one AI strategy.";
      }
      if (!discount2 || isNaN(discount2)) {
        errors.discount2 = "Required and must be a number.";
      }
      if (!discount3 || isNaN(discount3)) {
        errors.discount3 = "Required and must be a number.";
      }
      if (!discount4 || isNaN(discount4)) {
        errors.discount4 = "Required and must be a number.";
      }
    }

    setFormErrors(errors);
    if (Object.keys(errors).length === 0) {
      console.log("Form submitted successfully.");
    }
  };


export default function BundleForm({ isEdit = false, initialTitle = "" }) {
  const { title } = useParams(); 
  const [formTitle, setFormTitle] = useState(initialTitle || title || "");
  const [name, setName] = useState("");
  const [headerText, setHeaderText] = useState("");
  const [status, setStatus] = useState("Active");
  const [placement, setPlacement] = useState("selectedProducts");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const [freeGiftEnabled, setFreeGiftEnabled] = useState(true);
  const [giftSearch, setGiftSearch] = useState("");
  const [giftOptions, setGiftOptions] = useState([]);
  const [loadingGiftOptions, setLoadingGiftOptions] = useState(false);

  const [freeShippingEnabled, setFreeShippingEnabled] = useState(false);

  const [subscribeEnabled, setSubscribeEnabled] = useState("enable");
  const [percentSavings, setPercentSavings] = useState("");
  const [savingsError, setSavingsError] = useState("");

  const [labelOption, setLabelOption] = useState("most");
  const [customLabel, setCustomLabel] = useState("");

  const [bundleType, setBundleType] = useState("static"); // default: "static"

  const navigate = useNavigate();

  const [products, setProducts] = useState([
    { id: 1, name: "", discount: "", discountType: "percent", showPopover: false },
    { id: 2, name: "", discount: "", discountType: "percent", showPopover: false },
  ]);

  const maxProducts = 4;

  const suggestions = [
    "Ultra fit T-shirt",
    "Skinny jeans",
    "Premium leather belt",
    "Pullover hoodie boxed logo",
    "Athletic socks",
  ];

  const handleChange = (index, field, value) => {
    const updated = [...products];
    updated[index][field] = value;

    // Show popover if typing in name
    if (field === "name") {
      updated[index].showPopover = value.length > 0;
    }

    setProducts(updated);
  };

  const selectSuggestion = (index, value) => {
    const updated = [...products];
    updated[index].name = value;
    updated[index].showPopover = false;
    setProducts(updated);
  };

  const addProduct = () => {
    if (products.length < maxProducts) {
      setProducts([
        ...products,
        {
          id: products.length + 1,
          name: "",
          discount: "",
          discountType: "percent",
          showPopover: false,
        },
      ]);
    }
  };

  const removeProduct = (index) => {
    const updated = [...products];
    updated.splice(index, 1);
    setProducts(updated);
  };

  // Simulate fetch
  const updateGiftOptions = useCallback((value) => {
    setGiftSearch(value);
    setLoadingGiftOptions(true);
    setTimeout(() => {
      const sampleProducts = [
        "Athletic socks",
        "Gift mug",
        "Promo notebook",
        "Holiday cap",
      ].filter((item) =>
        item.toLowerCase().includes(value.toLowerCase())
      );

      setGiftOptions(sampleProducts.map((item) => ({ value: item, label: item })));
      setLoadingGiftOptions(false);
    }, 300);
  }, []);
  
  return (
    <Page fullWidth>
      <Box paddingBlockEnd="200" paddingInline="0">
        <Text variant="headingLg" as="h4">
        Bundle Collection &gt; Bundles &gt; {isEdit ? formTitle : "New"}
        </Text>
      </Box>
      <Box paddingBlockEnd="500" paddingInline="0">
        <Divider borderColor="border" />
      </Box>
      <Layout>
        <Layout.Section>
          <BlockStack gap="400">
            <Card title="Bundle Type" padding="400">
              <BlockStack>
                <RadioButton
                  label="AI (Related, trending, recently viewed, & frequently bought together)"
                  name="bundleType"
                  checked={bundleType === "ai"}
                  onChange={() => setBundleType("ai")}
                />
                <RadioButton
                  label="Static (you select products for the bundle)"
                  name="bundleType"
                  checked={bundleType === "static"}
                  onChange={() => setBundleType("static")}
                />
              </BlockStack>
            </Card>

            <Card title="Details" padding="400">
              <Box paddingBlockEnd="400" paddingInline="0" width="300px">
                <BlockStack gap="400">
                  <TextField label="Title" value={formTitle} onChange={setFormTitle} />
                  <TextField label="Subtitle" value={headerText} onChange={setHeaderText} />
                </BlockStack>
              </Box>
            </Card>

            <Card title="Status" padding="400">
              <Box paddingBlockEnd="400" paddingInline="0" width="300px">
                <BlockStack gap="400">
                  <RadioButton label="Active" checked={status === "Active"} onChange={() => setStatus("Active")} name="status" />
                  <RadioButton label="Inactive" checked={status === "Inactive"} onChange={() => setStatus("Inactive")} name="status" />
                  <TextField label="Start date (optional)" value={startDate} onChange={setStartDate} type="date" />
                  <TextField label="End date (optional)" value={endDate} onChange={setEndDate} type="date" />
                </BlockStack>
              </Box>
            </Card>

            {bundleType === "ai" && (
              <Card title="Allow AI to bundle & discount products from" padding="400">
                <Box paddingBlockEnd="400" paddingInline="0" width="300px">
                  <BlockStack gap="300">
                    <RadioButton
                      label="Selected products"
                      name="aiSource"
                      checked
                      onChange={() => {}}
                    />
                    <RadioButton
                      label="Selected collections"
                      name="aiSource"
                      onChange={() => {}}
                    />
                    <RadioButton
                      label="All products but selected"
                      name="aiSource"
                      onChange={() => {}}
                    />
                    <RadioButton
                      label="All products"
                      name="aiSource"
                      onChange={() => {}}
                    />

                    <Text variant="headingSm" fontWeight="medium">Enabled AI strategies</Text>
                    <RadioButton name="aiStrategies" label="Related (Cross sell within collection)" checked={false} onChange={() => {}} />
                    <RadioButton name="aiStrategies" label="Recently viewed (personalized bundles)" checked={false} onChange={() => {}} />
                    <RadioButton name="aiStrategies" label="Frequently bought together" checked={false} onChange={() => {}} />
                    <RadioButton name="aiStrategies" label="Trending products" checked={false} onChange={() => {}} />

                    <TextField label="Maximum bundles allowed (1–25)" type="number" autoComplete="off" />
                    <TextField label="Percent discount for 2-item bundles" type="number" autoComplete="off" />
                    <TextField label="Percent discount for 3-item bundles" type="number" autoComplete="off" />
                    <TextField label="Percent discount for 4-item bundles" type="number" autoComplete="off" />
                  </BlockStack>
                </Box>
              </Card>
            )}
            {bundleType === "static" && (
              <Card title="Select Products" padding="400">
                <Box paddingBlockEnd="400" paddingInline="0" width="300px">
                  <BlockStack gap="400">
                    {products.map((product, index) => (
                      <Box key={product.id} borderColor="border-subdued">
                        <Text fontWeight="medium" as="p" paddingBlockEnd="200">
                          {product.name || `Product ${index + 1}`}
                        </Text>

                        <BlockStack gap="200">
                          <Popover
                            active={product.showPopover}
                            activator={
                              <div style={{ display: "block" }}>
                                <TextField
                                  placeholder="Search"
                                  value={product.name}
                                  onChange={(val) => handleChange(index, "name", val)}
                                  autoComplete="off"
                                />
                              </div>
                            }
                            onClose={() => {
                              const updated = [...products];
                              updated[index].showPopover = false;
                              setProducts(updated);
                            }}
                          >
                            <OptionList
                              options={suggestions
                                .filter((s) =>
                                  s.toLowerCase().includes(product.name.toLowerCase())
                                )
                                .map((s) => ({ value: s, label: s }))}
                              onChange={(selected) =>
                                selectSuggestion(index, selected[0])
                              }
                              
                              selected={[]}
                            />
                          </Popover>

                          <TextField
                            label="Discount"
                            value={product.discount}
                            onChange={(val) => handleChange(index, "discount", val)}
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
                                <img src={ICON_URLS.delete} alt="Delete" style={{ width: 16, height: 16 }} />
                              }
                              tone="critical"
                              onClick={() => removeProduct(index)}
                            >
                              Remove
                            </Button>
                          </InlineStack>
                        </BlockStack>
                      </Box>
                    ))}

                    {products.length < maxProducts && (
                      <Button onClick={addProduct} variant="primary">
                        Add Another Product
                      </Button>
                    )}
                  </BlockStack>
                </Box>
              </Card>
            )}
          </BlockStack>
          <BlockStack gap="400">
            {/* Free Gift */}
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
                      selected={[]}
                      textField={
                        <TextField
                          placeholder="Search"
                          value={giftSearch}
                          onChange={updateGiftOptions}
                          autoComplete="off"
                        />
                      }
                      onSelect={(selected) => {
                        setGiftSearch(selected[0]);
                      }}
                      loading={loadingGiftOptions}
                    />
                  )}
                </BlockStack>
              </Box>
            </Card>

            {/* Free Shipping */}
            <Card>
              <Box paddingBlockEnd="400" paddingInline="0" width="300px">
                <InlineStack align="space-between">
                  <Checkbox
                    label="Free shipping"
                    checked={freeShippingEnabled}
                    onChange={setFreeShippingEnabled}
                  />
                  <span style={{ position: "absolute", right: "0", margin: "0 30px" }} display="right">
                    <Tooltip content="Applies free shipping to the shopper’s entire order (not just this bundle).">
                    <span style={{ cursor: "pointer" }} display="right">
                      <img
                        src={ICON_URLS.info}
                        alt="Info"
                        style={{ width: "16px", height: "16px", objectFit: "contain" }}
                      />
                    </span>
                    </Tooltip>
                  </span>
                </InlineStack>
              </Box>
            </Card>

            {/* Subscribe */}
            <Card>
              <Box paddingBlockEnd="400" paddingInline="0" width="300px">
                <BlockStack gap="300">
                  <Text>Subscribe</Text>
                  <RadioButton
                    label="Disable"
                    checked={subscribeEnabled === "disable"}
                    onChange={() => setSubscribeEnabled("disable")}
                    name="subscribe"
                  />
                  <RadioButton
                    label="Enable"
                    checked={subscribeEnabled === "enable"}
                    onChange={() => setSubscribeEnabled("enable")}
                    name="subscribe"
                  />
                  
                  <InlineStack align="space-between">
                    <TextField
                      label="Percent savings"
                      value={percentSavings}
                      onChange={setPercentSavings}
                      type="number"
                      error={subscribeEnabled === "enable" && !percentSavings ? 'You must include a “Percent savings” for the subscription.' : undefined}
                    />
                    <span style={{ position: "absolute", right: "0", margin: "0 30px" }} display="right">
                      <Tooltip content="Additional percentage to reduce entire bundle by if enabled.">
                        <span style={{ cursor: "pointer" }} display="right">
                          <img
                            src={ICON_URLS.info}
                            alt="Info"
                            style={{ width: "16px", height: "16px", objectFit: "contain" }}
                          />
                        </span>
                      </Tooltip>
                    </span>
                  </InlineStack>
                </BlockStack>
              </Box>
            </Card>

            {/* Label Selection */}
            <Card>
              <Box paddingBlockEnd="400" paddingInline="0" width="300px">
                <BlockStack gap="300">
                  <Text>Include label</Text>
                  <RadioButton
                    label="None"
                    checked={labelOption === "none"}
                    onChange={() => setLabelOption("none")}
                    name="label"
                  />
                  <RadioButton
                    label="Most popular"
                    checked={labelOption === "most"}
                    onChange={() => setLabelOption("most")}
                    name="label"
                  />
                  <RadioButton
                    label="Best value"
                    checked={labelOption === "best"}
                    onChange={() => setLabelOption("best")}
                    name="label"
                  />
                  <RadioButton
                    label="Custom"
                    checked={labelOption === "custom"}
                    onChange={() => setLabelOption("custom")}
                    name="label"
                  />
                  {labelOption === "custom" && (
                    <TextField
                      placeholder="Enter custom label"
                      value={customLabel}
                      onChange={setCustomLabel}
                    />
                  )}
                </BlockStack>
              </Box>
            </Card>
          </BlockStack>
        </Layout.Section>
        <Layout.Section variant="oneThird">
          <Card title="Bundle preview" padding="400">
            <Text>Preview of selected products and price breakdown goes here.</Text>
          </Card>
                  
          <BundleColorSection />
          <Box paddingBlockStart="400" display="flex" justifyContent="end" paddingInline="0" width="300px">
            <Button variant="primary" size="medium" onClick={handleUpdate}>
              Update
            </Button>
            
          </Box>

        </Layout.Section>

      </Layout>

    </Page>
  );
}