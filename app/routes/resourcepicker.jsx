import { useEffect, useState } from "react";
import createApp from "@shopify/app-bridge";
import { ResourcePicker } from "@shopify/app-bridge/actions";
import {
  Page,
  Box,
  Card,
  BlockStack,
  Text,
  RadioButton,
  Button,
} from "@shopify/polaris";

export default function Resourcepicker() {
  const [placement, setPlacement] = useState("selectedProducts");
  const [selectedItems, setSelectedItems] = useState([]);
  const [totalProductCount, setTotalProductCount] = useState(null);

  // Fetch total product count when "All products" selected
  useEffect(() => {
    if (placement === "allProducts") {
      setTotalProductCount("all");
    }
  }, [placement]);

  const handlePick = async () => {
    if (placement === "allProducts") {
      setSelectedItems(["allproducts"]);
      return;
    }

     // Get host from URL or sessionStorage
    const searchParams = new URLSearchParams(window.location.search);
    const hostFromURL = searchParams.get("host");

    if (hostFromURL) {
      sessionStorage.setItem("shopify-host", hostFromURL);
    }

    const host = hostFromURL || sessionStorage.getItem("shopify-host");

    if (!host) {
      console.error("Shopify host is missing. Cannot initialize App Bridge.");
      alert("Shopify host is missing. Please refresh the page.");
      return;
    }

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
    if (placement === "allProducts") {
      return `Choose products (${totalProductCount ?? "..."})`;
    } else if (placement === "selectedCollections") {
      return `Choose collections (${selectedItems.length})`;
    } else {
      return `Choose products (${selectedItems.length})`;
    }
  };

  return (
    <Page fullWidth>
      <Box paddingBlockEnd="200" paddingInline="0" width="300px">
        <Card title="Details" padding="400">
          <BlockStack gap="400">
            <Text variant="bodyMd" fontWeight="medium">Placement</Text>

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
    </Page>
  );
}
