import React from 'react';
import {
  Card,
  BlockStack,
  Text,
  Select,
  Button,
  TextField,
  FormLayout,
  InlineGrid,
  Box,
  RadioButton,
  Tag,
  InlineStack,
  Checkbox
} from '@shopify/polaris';

export function AIBundleConfig({
  placement,
  setPlacement,
  selectedItems,
  openResourcePicker,
  strategies,
  setStrategies,
  maxBundles,
  setMaxBundles,
  discount2,
  setDiscount2,
  discount3,
  setDiscount3,
  discount4,
  setDiscount4
}) {
  const placementOptions = [
    { label: 'Selected products', value: 'selectedProducts' },
    { label: 'Selected collections', value: 'selectedCollections' },
    { label: 'All products but selected', value: 'allButSelected' },
    { label: 'All products', value: 'products' }
  ];

  const strategyOptions = [
    { label: 'Related (Cross sell within collection)', value: 'related' },
    { label: 'Recently viewed (personalized bundles)', value: 'recently_viewed' },
    { label: 'Frequently bought together', value: 'fbt' },
    { label: 'Trending products', value: 'trending' },
  ];

  const handleStrategyChange = (value) => {
    setStrategies((prev) => {
      // Ensure prev is an array
      const safePrev = Array.isArray(prev) ? prev : [];
      const updated = safePrev.includes(value)
        ? safePrev.filter((v) => v !== value)
        : [...safePrev, value];
      return updated;
    });
  };

  return (
    <Card>
      <BlockStack gap="400">
        <Text variant="headingMd" as="h3">
          AI Bundle Configuration
        </Text>
        
        <FormLayout>
          {/* <Select
            label="Bundle Placement"
            options={placementOptions}
            value={placement}
            onChange={setPlacement}
            helpText="Where the AI bundle recommendations will appear"
          /> */}

          <Box>
            <Text variant="bodyMd" fontWeight="medium">
              Source Products
            </Text>
            <Box paddingBlockStart="200">
              <Button onClick={openResourcePicker}>
                {selectedItems?.length > 0 ? 'Update Products' : 'Select Products'}
              </Button>
              {Array.isArray(selectedItems) && selectedItems.length > 0 && (
                <Box paddingBlockStart="300">
                  <InlineStack gap="200">
                    {selectedItems.map((item, index) => (
                      <Tag key={index}>{item}</Tag>
                    ))}
                  </InlineStack>
                  <Box paddingBlockStart="200">
                    <Text variant="bodyMd" color="subdued">
                      {selectedItems.length} product(s) selected for AI analysis
                    </Text>
                  </Box>
                </Box>
              )}

            </Box>
          </Box>

          <Box>
            <Text variant="bodyMd" fontWeight="medium">
              AI Strategies
            </Text>
            <Box paddingBlockStart="200">
              <BlockStack gap="200">
                {strategyOptions.map((option) => (
                  <RadioButton
                    name="aiStrategies"
                    key={option.value}
                    label={option.label}
                    checked={strategies.includes(option.value)}
                    onChange={(checked) => handleStrategyChange(option.value, checked)}
                  />
                ))}
              </BlockStack>
            </Box>
          </Box>

          <TextField
            label="Maximum Bundles to Generate (1-25)"
            type="number"
            value={maxBundles?.toString() || ''}
            onChange={(value) => setMaxBundles(value ? parseInt(value) : null)}
            // placeholder="4"
            // helpText="Limit the number of bundle suggestions (leave empty for unlimited)"
            min="1"
            max="25"
          />  

          {/* <Text variant="headingMd" as="h4">
            Quantity-Based Discounts
          </Text> */}
          <Text variant="headingMd" as="h4">
          Discounts Based On Bundle Size
          </Text>

          
            <TextField
              label="Percent discount for 2-item bundles"
              type="number"
              value={discount2?.toString() || ''}
              onChange={(value) => setDiscount2(value ? parseFloat(value) : null)}
              // placeholder="5"
              suffix="%"
              min="0"
              max="100"
            />
            
            <TextField
              label="Percent discount for 3-item bundles"
              type="number"
              value={discount3?.toString() || ''}
              onChange={(value) => setDiscount3(value ? parseFloat(value) : null)}
              // placeholder="10"
              suffix="%"
              min="0"
              max="100"
            />
            
            <TextField
              label="Percent discount for 4-item bundles"
              type="number"
              value={discount4?.toString() || ''}
              onChange={(value) => setDiscount4(value ? parseFloat(value) : null)}
              // placeholder="15"
              suffix="%"
              min="0"
              max="100"
            />

        </FormLayout>
      </BlockStack>
    </Card>
  );
}