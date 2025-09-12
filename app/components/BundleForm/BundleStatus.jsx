import React from 'react';
import {
  Card,
  BlockStack,
  Text,
  Select,
  TextField,
  FormLayout,
  InlineGrid
} from '@shopify/polaris';

export function BundleStatus({ 
  status, 
  setStatus, 
  startDate, 
  setStartDate, 
  endDate, 
  setEndDate 
}) {
  const statusOptions = [
    { label: 'Active', value: 'active' },
    { label: 'Draft', value: 'draft' },
    { label: 'Scheduled', value: 'scheduled' },
    { label: 'Inactive', value: 'inactive' }
  ];

  return (
    <Card>
      <BlockStack gap="400">
        <Text variant="headingMd" as="h3">
          Bundle Status & Schedule
        </Text>
        
        <FormLayout>
          <Select
            label="Status"
            options={statusOptions}
            value={status}
            onChange={setStatus}
            helpText="Control when this bundle is visible to customers"
          />
          {(status?.toLowerCase()  === 'scheduled' || status?.toLowerCase()  === 'active') && (
            <InlineGrid columns={2} gap="400">
              <TextField
                label="Start Date"
                type="date"
                value={startDate}
                onChange={setStartDate}
                helpText="When the bundle becomes active"
              />
              
              <TextField
                label="End Date"
                type="date"
                value={endDate}
                onChange={setEndDate}
                helpText="When the bundle expires (optional)"
              />
            </InlineGrid>
          )}
        </FormLayout>
      </BlockStack>
    </Card>
  );
}