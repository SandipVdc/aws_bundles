import React from 'react';
import {
  Card,
  BlockStack,
  Text,
  RadioButton,
  Box,
  InlineStack
} from '@shopify/polaris';

export function BundleTypeSelector({ bundleType, setBundleType }) {
  return (
    <Card>
      <BlockStack gap="400">
        <Text variant="headingMd" as="h3">
          Bundle Type
        </Text>
        
        <BlockStack gap="300">
          <Box>
            <InlineStack align="start">
              <RadioButton
                label="AI Bundle"
                checked={bundleType === 'ai'}
                id="ai-bundle"
                name="bundleType"
                onChange={() => setBundleType('ai')}
              />
            </InlineStack>
            <Box paddingInlineStart="600" paddingBlockStart="100">
              <Text variant="bodyMd" color="subdued">
                Automatically create bundles using AI recommendations based on customer behavior and product relationships.
              </Text>
            </Box>
          </Box>

          <Box>
            <InlineStack align="start">
              <RadioButton
                label="Static Bundle"
                checked={bundleType === 'static'}
                id="static-bundle"
                name="bundleType"
                onChange={() => setBundleType('static')}
              />
            </InlineStack>
            <Box paddingInlineStart="600" paddingBlockStart="100">
              <Text variant="bodyMd" color="subdued">
                Manually select specific products to create a fixed bundle with custom discounts.
              </Text>
            </Box>
          </Box>
        </BlockStack>
      </BlockStack>
    </Card>
  );
}