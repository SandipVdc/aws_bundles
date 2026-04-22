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

export function StaticBreakConfig({
  products,
  setProducts,
  onProductSearch,
  allProducts,
  errors = {}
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
      loading: false,
      quantities: [{
        quantity: '',
        discount: '',
        discountType: 'percent'
      }]
    }]);
  };

  const addQty = (productIndex) => {
    setProducts(products.map((product, i) => {
      if (i === productIndex) {
        const newQuantities = [...(product.quantities || [{
          quantity: product.quantity || '',
          discount: product.discount || '',
          discountType: product.discountType || 'percent'
        }]), {
          quantity: '',
          discount: '',
          discountType: 'percent'
        }];
        
        return {
          ...product,
          quantities: newQuantities
        };
      }
      return product;
    }));
  };

  const removeQty = (productIndex, qtyIndex) => {
    setProducts(products.map((product, i) => {
      if (i === productIndex) {
        const newQuantities = (product.quantities || []).filter((_, qIndex) => qIndex !== qtyIndex);
        
        // If no quantities left, add a default one
        if (newQuantities.length === 0) {
          newQuantities.push({
            quantity: '',
            discount: '',
            discountType: 'percent'
          });
        }
        
        return {
          ...product,
          quantities: newQuantities
        };
      }
      return product;
    }));
  };

  const updateQty = (productIndex, qtyIndex, field, value) => {
    setProducts(products.map((product, i) => {
      if (i === productIndex) {
        const newQuantities = (product.quantities || []).map((qty, qIndex) => {
          if (qIndex === qtyIndex) {
            return { ...qty, [field]: value };
          }
          return qty;
        });
        
        return {
          ...product,
          quantities: newQuantities
        };
      }
      return product;
    }));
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
        <InlineStack align="space-between" blockAlign="start">
          <BlockStack gap="100">
            <Text variant="headingMd" as="h3">
              Break Products
            </Text>
            {errors.products && (
              <Text variant="bodySm" tone="critical" as="p">
                {errors.products}
              </Text>
            )}
          </BlockStack>
          {/* <Button 
            onClick={addProduct}
            icon={PlusIcon}
            variant="primary"
          >
            Add Product
          </Button> */}
        </InlineStack>

        {products.length === 0 && (
          <Box padding="400" background="bg-surface-secondary">
            <Text variant="bodyMd" color="subdued" alignment="center">
              No products added yet. Click "Add Product" to start building your break.
            </Text>
          </Box>
        )}
        
        <BlockStack gap="400">
          {products.map((product, index) => {
            const quantities = product.quantities || [{
              quantity: product.quantity || '',
              discount: product.discount || '',
              discountType: product.discountType || 'percent'
            }];
            
            return (
              <Card key={index} background="bg-surface-secondary">
                <BlockStack gap="300">
                  <InlineStack align="space-between">
                    <Text variant="bodyMd" fontWeight="medium">
                      Product 
                    </Text>
                    {/* <Button 
                      onClick={() => addQty(index)}
                      icon={PlusIcon}
                      variant="primary"
                    >
                      Add Qty
                    </Button>  */}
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
                          error={errors[`product_${index}_quantities`] || Object.entries(errors).find(([k]) => k.startsWith(`product_${index}_`))?.[1]}
                        />
                      }
                    />
                    {product.productId && (
                      <Text variant="bodySm" tone="subdued">
                        Product ID: {product.productId}
                      </Text>
                    )}

                    <BlockStack gap="400">
                      {quantities.map((qty, qtyIndex) => (
                        <Card key={qtyIndex} background="bg-surface-tertiary">
                          <BlockStack gap="300">
                            <InlineStack align="space-between">
                              <Text variant="bodyMd" fontWeight="medium">
                                Quantity
                              </Text>
                              {quantities.length > 1 && (
                                <Button
                                  onClick={() => removeQty(index, qtyIndex)}
                                  icon={DeleteIcon}
                                  variant="tertiary"
                                  tone="critical"
                                />
                              )}
                            </InlineStack>
                            
                            <InlineGrid columns={3} gap="400">
                              <TextField
                                label="Quantity"
                                type="number"
                                value={qty.quantity}
                                onChange={(value) => updateQty(index, qtyIndex, 'quantity', value)}
                                placeholder="2 - 8"
                                min="2"
                                max="8"
                              />

                              <TextField
                                label="Discount"
                                type="number"
                                value={qty.discount}
                                onChange={(value) => updateQty(index, qtyIndex, 'discount', value)}
                                placeholder="10"
                                suffix={qty.discountType === 'percent' ? '%' : '$'}
                                min="0"
                                max={qty.discountType === 'percent' ? "100" : undefined}
                              />
                              
                              <Select
                                label="Discount Type"
                                options={discountTypeOptions}
                                value={qty.discountType}
                                onChange={(value) => updateQty(index, qtyIndex, 'discountType', value)}
                              />
                            </InlineGrid>
                          </BlockStack>
                        </Card>
                      ))}
                    </BlockStack>
                  </FormLayout>
                </BlockStack>
              </Card>
            );
          })}
        </BlockStack>
      </BlockStack>
    </Card>
  );
}