import React from 'react';
import {
  Card,
  BlockStack,
  Text,
  Checkbox
} from '@shopify/polaris';

export function FreeShippingConfig({ enabled, setEnabled }) {
  return (
    <Card>
      <BlockStack gap="400">
        <Text variant="headingMd" as="h3">
          Free Shipping
        </Text>
        
        <Checkbox
          label="Enable free shipping for this bundle"
          checked={enabled}
          onChange={setEnabled}
          helpText="Customers will receive free shipping when they purchase this bundle"
        />
      </BlockStack>
    </Card>
  );
}