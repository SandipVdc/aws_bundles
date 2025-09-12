import React from 'react';
import {
  Card,
  BlockStack,
  Text,
  TextField,
  Button,
  Select,
  FormLayout,
  InlineGrid,
  Box,
  InlineStack,
  Autocomplete,
  Icon
} from '@shopify/polaris';
import { DeleteIcon, PlusIcon } from '@shopify/polaris-icons';

export function StaticBundleConfig({
  products,
  setProducts,
  onProductSearch,
  allProducts
}) {
  const discountTypeOptions = [
    { label: 'Percentage', value: 'percent' },
    { label: 'Fixed Amount', value: 'fixed' }
  ];

  const addProduct = () => {
    setProducts([...products, {
      name: '',
      productId: '',
      discount: '',
      discountType: 'percent',
      suggestions: [],
      loading: false
    }]);
  };

  const removeProduct = (index) => {
    setProducts(products.filter((_, i) => i !== index));
  };

  const updateProduct = (index, field, value) => {
    setProducts(products.map((product, i) => 
      i === index ? { ...product, [field]: value } : product
    ));
  };

  const selectProduct = (index, suggestion) => {
    setProducts(products.map((product, i) => 
      i === index 
        ? { 
            ...product, 
            name: suggestion.title,
            productId: suggestion.id,
            suggestions: [],
            loading: false
          } 
        : product
    ));
  };

  return (
    <Card>
      <BlockStack gap="400">
        <InlineStack align="space-between">
          <Text variant="headingMd" as="h3">
            Static Bundle Products
          </Text>
          <Button 
            onClick={addProduct}
            icon={PlusIcon}
            variant="primary"
          >
            Add Product
          </Button>
        </InlineStack>

        {products.length === 0 && (
          <Box padding="400" background="bg-surface-secondary">
            <Text variant="bodyMd" color="subdued" alignment="center">
              No products added yet. Click "Add Product" to start building your bundle.
            </Text>
          </Box>
        )}
        
        <BlockStack gap="400">
          {products.map((product, index) => (
            <Card key={index} background="bg-surface-secondary">
              <BlockStack gap="300">
                <InlineStack align="space-between">
                  <Text variant="bodyMd" fontWeight="medium">
                    Product {index + 1}
                  </Text>
                  {products.length > 1 && (
                    <Button
                      onClick={() => removeProduct(index)}
                      icon={DeleteIcon}
                      variant="tertiary"
                      tone="critical"
                    />
                  )}
                </InlineStack>

                <FormLayout>
                  <Autocomplete
                    options={product.suggestions?.map(p => ({
                      value: p.id,
                      label: p.title
                    })) || []}
                    selected={[]}
                    onSelect={(selected) => {
                      const suggestion = product.suggestions?.find(s => s.id === selected[0]);
                      if (suggestion) {
                        selectProduct(index, suggestion);
                      }
                    }}
                    loading={product.loading}
                    textField={
                      <Autocomplete.TextField
                        label="Product Name"
                        value={product.name}
                        onChange={(value) => {
                          updateProduct(index, 'name', value);
                          onProductSearch(value, index);
                        }}
                        placeholder="Search for a product..."
                        autoComplete="off"
                      />
                    }
                  />
                  {product.productId && (
                          <Text variant="bodySm" tone="subdued">
                            Product ID: {product.productId}
                          </Text>
                        )}

                  <InlineGrid columns={2} gap="400">
                    <TextField
                      label="Discount"
                      type="number"
                      value={product.discount}
                      onChange={(value) => updateProduct(index, 'discount', value)}
                      placeholder="10"
                      suffix={product.discountType === 'percent' ? '%' : '$'}
                      min="0"
                      max={product.discountType === 'percent' ? "100" : undefined}
                    />
                    
                    <Select
                      label="Discount Type"
                      options={discountTypeOptions}
                      value={product.discountType}
                      onChange={(value) => updateProduct(index, 'discountType', value)}
                    />
                  </InlineGrid>
                </FormLayout>
              </BlockStack>
            </Card>
          ))}
        </BlockStack>
      </BlockStack>
    </Card>
  );
}