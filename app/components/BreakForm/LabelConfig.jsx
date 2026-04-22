import React from 'react';
import {
  Card,
  BlockStack,
  Text,
  Select,
  TextField,
  FormLayout
} from '@shopify/polaris';

export function LabelConfig({ 
  labelOption, 
  setLabelOption, 
  customLabel, 
  setCustomLabel,
  error 
}) {
  const labelOptions = [
    { label: 'None', value: 'bundle' },
    { label: 'Most Popular', value: 'most' },
    { label: 'Best Value', value: 'best' },
    { label: 'Custom', value: 'custom' }
  ];

  return (
    <Card>
      <BlockStack gap="400">
        <Text variant="headingMd" as="h3">
          Bundle Label
        </Text>
        
        <FormLayout>
          <Select
            label="Label Type"
            options={labelOptions}
            value={labelOption}
            onChange={setLabelOption}
            helpText="Choose the label that will appear on your bundle"
          />

          {labelOption === 'custom' && (
            <TextField
              label="Custom Label"
              value={customLabel}
              onChange={setCustomLabel}
              placeholder="Enter custom label text"
              helpText="This custom text will be displayed as the bundle label"
              maxLength={20}
              error={error}
            />
          )}
        </FormLayout>
      </BlockStack>
    </Card>
  );
}