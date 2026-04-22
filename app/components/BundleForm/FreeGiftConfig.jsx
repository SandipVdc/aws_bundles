import React from 'react';
import {
  Card,
  BlockStack,
  Text,
  Checkbox,
  TextField,
  Autocomplete,
  Box,
  Tag,
  FormLayout
} from '@shopify/polaris';

export function FreeGiftConfig({
  enabled,
  setEnabled,
  giftSearch,
  onGiftSearch,
  giftOptions,
  loadingOptions,
  selectedGift,
  onGiftSelect
}) {
  return (
    <Card>
      <BlockStack gap="400">
        <Text variant="headingMd" as="h3">
          Free Gift Configuration
        </Text>
        
        <Checkbox
          label="Enable free gift with bundle"
          checked={enabled}
          onChange={setEnabled}
          helpText="Offer a free product when customers purchase this bundle"
        />

        {enabled && (
          <FormLayout>
            <Autocomplete
              options={giftOptions?.map(gift => ({
                value: gift.id,
                label: gift.title
              })) || []}
              selected={[]}
              onSelect={(selected) => {
                const gift = giftOptions?.find(g => g.id === selected[0]);
                if (gift) {
                  onGiftSelect(gift);
                }
              }}
              loading={loadingOptions}
              textField={
                <Autocomplete.TextField
                  label="Free Gift Product"
                  value={giftSearch}
                  onChange={onGiftSearch}
                  placeholder="Search for a gift product..."
                  autoComplete="off"
                  helpText="Select a product to offer as a free gift"
                />
              }
            />

            {selectedGift && (
              <Box>
                <Text variant="bodyMd" fontWeight="medium">
                  Selected Gift:
                </Text>
                <Box paddingBlockStart="200">
                  <Tag>{selectedGift.title}</Tag>
                </Box>
              </Box>
              
            )}
          </FormLayout>
        )}

      </BlockStack>

    </Card>
  );
}