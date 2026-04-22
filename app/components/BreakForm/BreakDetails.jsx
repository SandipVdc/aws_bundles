import React from 'react';
import {
  Card,
  BlockStack,
  Text,
  TextField,
  FormLayout
} from '@shopify/polaris';

export function BreakDetails({ title, setTitle, error }) {
  return (
    <Card>
      <BlockStack gap="400">
        <Text variant="headingMd" as="h3">
          Break Details
        </Text>
        
        <FormLayout>
          <TextField
            label="Break Title"
            value={title}
            onChange={setTitle}
            placeholder="Enter break title"
            helpText="This will be displayed as the main heading for your break"
            requiredIndicator
            error={error}
          />
        </FormLayout>
      </BlockStack>
    </Card>
  );
}