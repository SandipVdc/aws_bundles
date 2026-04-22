import React from 'react';
import {
  Card,
  BlockStack,
  Text,
  Select,
  TextField,
  FormLayout
} from '@shopify/polaris';

export function SubscriptionConfig({ 
  enabled, 
  setEnabled, 
  percentSavings, 
  setPercentSavings 
}) {
  const subscriptionOptions = [
    { label: 'Disabled', value: 'disable' },
    { label: 'Enable', value: 'enable' }
  ];

  return (
    <Card>
      <BlockStack gap="400">
        <Text variant="headingMd" as="h3">
          Subscription Configuration
        </Text>
        
        <FormLayout>
          <Select
            label="Subscription Option"
            options={subscriptionOptions}
            value={enabled}
            onChange={setEnabled}
            helpText="Allow customers to subscribe to this bundle for recurring delivery"
          />

          {enabled !== 'disable' && (
            <TextField
              label="Subscription Discount (%)"
              type="number"
              value={percentSavings?.toString() || ''}
              onChange={(value) => setPercentSavings(value ? parseFloat(value) : '0')}
              placeholder="10"
              suffix="%"
              min="0"
              max="50"
              helpText="Discount applied to the bundle product when customers subscribe (via Selling Plan and Subscription Contract API)"
            />
          )}
        </FormLayout>
      </BlockStack>
    </Card>
  );
}