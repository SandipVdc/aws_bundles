import React from 'react';
import {
  Card,
  BlockStack,
  Text,
  TextField,
  FormLayout
} from '@shopify/polaris';

export function BundleDetails({ title, setTitle, subtitle, setSubtitle }) {
  return (
    <Card>
      <BlockStack gap="400">
        <Text variant="headingMd" as="h3">
          Bundle Details
        </Text>
        
        <FormLayout>
          <TextField
            label="Bundle Title"
            value={title}
            onChange={setTitle}
            placeholder="Enter bundle title"
            helpText="This will be displayed as the main heading for your bundle"
            requiredIndicator
          />
          
          <TextField
            label="Bundle Subtitle"
            value={subtitle}
            onChange={setSubtitle}
            placeholder="Enter bundle subtitle (optional)"
            helpText="Additional description or promotional text for your bundle"
          />
        </FormLayout>
      </BlockStack>
    </Card>
  );
}