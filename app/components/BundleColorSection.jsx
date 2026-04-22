import {
  Card,
  TextField,
  ColorPicker,
  InlineStack,
  BlockStack,
  Box,
  Text,
} from "@shopify/polaris";
import { useState } from "react";

const colorFields = [
  { key: "cardBg", label: "Bundle Background Color" },
  { key: "titleColor", label: "Heading Color" },
  { key: "subtitleColor", label: "Subheading Color" },
  { key: "bundleLabelBg", label: "Bundle Label Background Color" },
  { key: "bundleLabelColor", label: "Bundle Label Color" },
  { key: "productCardBg", label: "Product Bundle Background Color" },
  { key: "productCardBorder", label: "Product Bundle Border Color" },
  { key: "productLabelColor", label: "Product Label Color" },
  { key: "productPriceColor", label: "Product Price Color" },
  { key: "productDiscountColor", label: "Product Discount Color" },
  { key: "productDiscountBg", label: "Product Discount Background Color" },
  { key: "productDiscountPriceColor", label: "Product Discount Price Color" },
  { key: "freeShippingLabelColor", label: "Free Shipping Label Color" },
  { key: "freeShippingCardBg", label: "Free Shipping Card Background Color" },
  { key: "freeGiftLabelColor", label: "Free Gift Label Color" },
  { key: "freeGiftCardBg", label: "Free Gift Card Background Color" },
  { key: "freeGiftCardBorder", label: "Free Gift Card Border Color" },
  { key: "buttonLabelColor", label: "Button Label Color" },
  { key: "buttonBgLabelColor", label: "Button Background Label Color" },
];

const presets = [
  {
    name: "Green",
    color: "#268E05",
    values: {
      cardBg: "#F9FFFA",                
      titleColor: "#00601e",            
      subtitleColor: "#00601e",
      bundleLabelBg: "#E2F7DB",
      bundleLabelColor: "#1E7B00",      
      productCardBg: "#F0F9ED",
      productCardBorder: "#A8D5A2",     
      productLabelColor: "#2A9A10",     
      productPriceColor: "#00601e",
      productDiscountColor: "#1C7510",  
      productDiscountBg: "#E2F7DB",
      productDiscountPriceColor: "#1C7510", 
      freeShippingCardBg: "#E2F7DB",
      freeShippingLabelColor: "#1E7B00",
      freeGiftLabelColor: "#2A9A10",    
      freeGiftCardBg: "#F0F9ED",
      freeGiftCardBorder: "#A8D5A2",    
      buttonLabelColor: "#FFFFFF",
      buttonBgLabelColor: "#268E05",    
    }
  },
  {
    name: "Red",
    color: "#E20000",
    values: {
      cardBg: "#FFF9F9",
      titleColor: "#8B0000",
      subtitleColor: "#8B0000",
      bundleLabelBg: "#EBD4D3",
      bundleLabelColor: "#B91C1C",
      productCardBg: "#F5E8E7",
      productCardBorder: "#D4A5A5",
      productLabelColor: "#DC2626",
      productPriceColor: "#8B0000",
      productDiscountColor: "#B91C1C",
      productDiscountBg: "#EBD4D3",
      productDiscountPriceColor: "#B91C1C",
      freeShippingCardBg: "#EBD4D3",
      freeShippingLabelColor: "#B91C1C",
      freeGiftLabelColor: "#DC2626",
      freeGiftCardBg: "#F5E8E7",
      freeGiftCardBorder: "#D4A5A5",
      buttonLabelColor: "#FFFFFF",
      buttonBgLabelColor: "#E20000",
    },
  },
  {
    name: "Purple",
    color: "#DD0BDD",
    values: {
      cardBg: "#FDF9FF",
      titleColor: "#7B1FA2",
      subtitleColor: "#7B1FA2",
      bundleLabelBg: "#FFE2FF",
      bundleLabelColor: "#BA68C8",
      productCardBg: "#FFF0FF",
      productCardBorder: "#E1BEE7",
      productLabelColor: "#CE93D8",
      productPriceColor: "#7B1FA2",
      productDiscountColor: "#BA68C8",
      productDiscountBg: "#FFE2FF",
      productDiscountPriceColor: "#BA68C8",
      freeShippingCardBg: "#FFE2FF",
      freeShippingLabelColor: "#BA68C8",
      freeGiftLabelColor: "#CE93D8",
      freeGiftCardBg: "#FFF0FF",
      freeGiftCardBorder: "#E1BEE7",
      buttonLabelColor: "#FFFFFF",
      buttonBgLabelColor: "#DD0BDD",
    },
  },
  {
    name: "Grey",
    color: "#919191",
    values: {
      cardBg: "#F9F9F9",
      titleColor: "#424242",
      subtitleColor: "#424242",
      bundleLabelBg: "#EBEBEB",
      bundleLabelColor: "#757575",
      productCardBg: "#F5F5F5",
      productCardBorder: "#BDBDBD",
      productLabelColor: "#9E9E9E",
      productPriceColor: "#424242",
      productDiscountColor: "#757575",
      productDiscountBg: "#EBEBEB",
      productDiscountPriceColor: "#757575",
      freeShippingCardBg: "#EBEBEB",
      freeShippingLabelColor: "#757575",
      freeGiftLabelColor: "#9E9E9E",
      freeGiftCardBg: "#F5F5F5",
      freeGiftCardBorder: "#BDBDBD",
      buttonLabelColor: "#FFFFFF",
      buttonBgLabelColor: "#919191",
    },
  },
  {
    name: "Blue",
    color: "#0094D6",
    values: {
      cardBg: "#F9FCFF",
      titleColor: "#1565C0",
      subtitleColor: "#1565C0",
      bundleLabelBg: "#E3F2FD",
      bundleLabelColor: "#1976D2",
      productCardBg: "#F0F9FF",
      productCardBorder: "#BBDEFB",
      productLabelColor: "#2196F3",
      productPriceColor: "#1565C0",
      productDiscountColor: "#1976D2",
      productDiscountBg: "#E3F2FD",
      productDiscountPriceColor: "#1976D2",
      freeShippingCardBg: "#E3F2FD",
      freeShippingLabelColor: "#1976D2",
      freeGiftLabelColor: "#2196F3",
      freeGiftCardBg: "#F0F9FF",
      freeGiftCardBorder: "#BBDEFB",
      buttonLabelColor: "#FFFFFF",
      buttonBgLabelColor: "#0094D6",
    },
  },
  {
    name: "Magenta",
    color: "#A200F8",
    values: {
      cardBg: "#FDF9FF",
      titleColor: "#7B1FA2",
      subtitleColor: "#7B1FA2",
      bundleLabelBg: "#F3E5F5",
      bundleLabelColor: "#9C27B0",
      productCardBg: "#FEF0F8",
      productCardBorder: "#E1BEE7",
      productLabelColor: "#BA68C8",
      productPriceColor: "#7B1FA2",
      productDiscountColor: "#9C27B0",
      productDiscountBg: "#F3E5F5",
      productDiscountPriceColor: "#9C27B0",
      freeShippingCardBg: "#F3E5F5",
      freeShippingLabelColor: "#9C27B0",
      freeGiftLabelColor: "#BA68C8",
      freeGiftCardBg: "#FEF0F8",
      freeGiftCardBorder: "#E1BEE7",
      buttonLabelColor: "#FFFFFF",
      buttonBgLabelColor: "#A200F8",
    },
  },
  {
    name: "Orange",
    color: "#E27900",
    values: {
      cardBg: "#FFF9F0",
      titleColor: "#BF360C",
      subtitleColor: "#BF360C",
      bundleLabelBg: "#FFE6C9",
      bundleLabelColor: "#F57C00",
      productCardBg: "#FFF4E6",
      productCardBorder: "#FFCC80",
      productLabelColor: "#FF9800",
      productPriceColor: "#BF360C",
      productDiscountColor: "#F57C00",
      productDiscountBg: "#FFE6C9",
      productDiscountPriceColor: "#F57C00",
      freeShippingCardBg: "#FFE6C9",
      freeShippingLabelColor: "#F57C00",
      freeGiftLabelColor: "#FF9800",
      freeGiftCardBg: "#FFF4E6",
      freeGiftCardBorder: "#FFCC80",
      buttonLabelColor: "#FFFFFF",
      buttonBgLabelColor: "#E27900",
    },
  },
];

function hexToHsv(hex) {
  const bigint = parseInt(hex.replace("#", ""), 16);
  const r = ((bigint >> 16) & 255) / 255;
  const g = ((bigint >> 8) & 255) / 255;
  const b = (bigint & 255) / 255;

  const max = Math.max(r, g, b),
    min = Math.min(r, g, b);
  let h = 0,
    s,
    v = max;

  const d = max - min;
  s = max === 0 ? 0 : d / max;

  if (d !== 0) {
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      case b:
        h = (r - g) / d + 4;
        break;
    }
    h /= 6;
  }

  return {
    hue: h * 360,
    saturation: s,
    brightness: v,
  };
}

// ✅ FIX: Alag component banao - hooks map ke bahar rahenge
function ColorFieldItem({ label, value, setter }) {
  const [hsvColor, setHsvColor] = useState(hexToHsv(value || "#FFFFFF"));

  return (
    <BlockStack gap="200">
      <Text>{label}</Text>
      <ColorPicker
        onChange={(hsv) => {
          setHsvColor(hsv);
          const hex = HSVtoHex(hsv);
          setter(hex);
        }}
        color={hsvColor}
      />
      <Box paddingBlockEnd="400" paddingInline="0" width="90px">
        <TextField
          value={value}
          onChange={(hex) => {
            setter(hex);
            if (/^#[0-9A-Fa-f]{6}$/.test(hex)) {
              setHsvColor(hexToHsv(hex));
            }
          }}
          autoComplete="off"
        />
      </Box>
    </BlockStack>
  );
}

// Accept all color values and setters as props
export function BundleColorSection({
  cardBg, setCardBg,
  cardBorder, setCardBorder,
  titleColor, setTitleColor,
  subtitleColor, setSubtitleColor,
  bundleLabelBg, setBundleLabelBg,
  bundleLabelColor, setBundleLabelColor,
  productCardBg, setProductCardBg,
  productCardBorder, setProductCardBorder,
  productLabelColor, setProductLabelColor,
  productPriceColor, setProductPriceColor,
  productDiscountColor, setProductDiscountColor,
  productDiscountBg, setProductDiscountBg,
  productDiscountPriceColor, setProductDiscountPriceColor,
  freeShippingCardBg, setFreeShippingCardBg,
  freeShippingLabelColor, setFreeShippingLabelColor,
  freeGiftLabelColor, setFreeGiftLabelColor,
  freeGiftCardBg, setFreeGiftCardBg,
  freeGiftCardBorder, setFreeGiftCardBorder,
  buttonLabelColor, setButtonLabelColor,
  buttonBgLabelColor, setButtonBgLabelColor,
  bundleType = "static"
}) {
  const colorMap = {
    cardBg: [cardBg, setCardBg],
    cardBorder: [cardBorder, setCardBorder],
    titleColor: [titleColor, setTitleColor],
    subtitleColor: [subtitleColor, setSubtitleColor],
    bundleLabelBg: [bundleLabelBg, setBundleLabelBg],
    bundleLabelColor: [bundleLabelColor, setBundleLabelColor],
    productCardBg: [productCardBg, setProductCardBg],
    productCardBorder: [productCardBorder, setProductCardBorder],
    productLabelColor: [productLabelColor, setProductLabelColor],
    productPriceColor: [productPriceColor, setProductPriceColor],
    productDiscountColor: [productDiscountColor, setProductDiscountColor],
    productDiscountBg: [productDiscountBg, setProductDiscountBg],
    productDiscountPriceColor: [productDiscountPriceColor, setProductDiscountPriceColor],
    freeShippingCardBg: [freeShippingCardBg, setFreeShippingCardBg],
    freeShippingLabelColor: [freeShippingLabelColor, setFreeShippingLabelColor],
    freeGiftLabelColor: [freeGiftLabelColor, setFreeGiftLabelColor],
    freeGiftCardBg: [freeGiftCardBg, setFreeGiftCardBg],
    freeGiftCardBorder: [freeGiftCardBorder, setFreeGiftCardBorder],
    buttonLabelColor: [buttonLabelColor, setButtonLabelColor],
    buttonBgLabelColor: [buttonBgLabelColor, setButtonBgLabelColor],
  };

  const handlePresetClick = (preset) => {
    Object.entries(preset.values).forEach(([key, value]) => {
      if (colorMap[key]) {
        colorMap[key][1](value);
      }
    });
  };

  const filteredFields = colorFields.filter(({ key }) => {
    if (bundleType === "ai" && (key === "label" || key === "freegift" || key === "freeGiftLabelColor" || key === "freeGiftCardBg" || key === "freeGiftCardBorder")) {
      return false;
    }
    return true;
  });

  return (
    <Card title="Colors" padding="400">
      <InlineStack gap="400">
        {/*<Text>Presets</Text>
        <InlineStack gap="300">
          {presets.map((preset) => (
            <Box
              key={preset.name}
              onClick={() => handlePresetClick(preset)}
              padding="0"
              background={null}
              style={{
                  backgroundColor: preset.color,
                  width: "24px",
                  height: "24px",
                  cursor: "pointer",
                  border: "1px solid #ccc",
                  borderRadius: "50%",
              }}
            />
          ))}
        </InlineStack>*/}

        {/* ✅ FIX: Map mein sirf component render karo, hooks ColorFieldItem ke andar hain */}
        {filteredFields.map(({ key, label }) => {
          const [value, setter] = colorMap[key] || ["#FFFFFF", () => {}];
          return (
            <ColorFieldItem
              key={key}
              label={label}
              value={value}
              setter={setter}
            />
          );
        })}
      </InlineStack>
    </Card>
  );
}

// Helper: Convert HSV to hex
function HSVtoHex({ hue, saturation, brightness }) {
  const h = hue / 60;
  const s = saturation;
  const v = brightness;
  const i = Math.floor(h);
  const f = h - i;
  const p = v * (1 - s);
  const q = v * (1 - s * f);
  const t = v * (1 - s * (1 - f));

  let r = 0,
    g = 0,
    b = 0;

  switch (i % 6) {
    case 0: r = v; g = t; b = p; break;
    case 1: r = q; g = v; b = p; break;
    case 2: r = p; g = v; b = t; break;
    case 3: r = p; g = q; b = v; break;
    case 4: r = t; g = p; b = v; break;
    case 5: r = v; g = p; b = q; break;
  }

  const toHex = (x) => {
    const hex = Math.round(x * 255).toString(16);
    return hex.length === 1 ? "0" + hex : hex;
  };

  return "#" + toHex(r) + toHex(g) + toHex(b);
}