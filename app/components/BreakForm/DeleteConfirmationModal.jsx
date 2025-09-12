import React from 'react';
import {
  Modal,
  TextContainer,
  Text
} from '@shopify/polaris';

export function DeleteConfirmationModal({ 
  open, 
  onClose, 
  onConfirm, 
  bundleTitle 
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Delete Bundle"
      primaryAction={{
        content: 'Delete Bundle',
        onAction: onConfirm,
        destructive: true
      }}
      secondaryActions={[
        {
          content: 'Cancel',
          onAction: onClose
        }
      ]}
    >
      <Modal.Section>
        <TextContainer>
          <Text variant="bodyMd">
            Are you sure you want to delete the bundle "{bundleTitle}"? 
            This action cannot be undone.
          </Text>
          
          <Text variant="bodyMd" color="subdued">
            All bundle configuration, products, and settings will be permanently removed.
          </Text>
        </TextContainer>
      </Modal.Section>
    </Modal>
  );
}