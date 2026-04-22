import React, { useEffect } from 'react';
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
  Icon,
  Checkbox,
  Banner
} from '@shopify/polaris';
import { DeleteIcon, PlusIcon } from '@shopify/polaris-icons';

export function StaticBundleConfig({
  products,
  setProducts,
  onProductSearch,
  allProducts,
  fullProductData = [],
  selectedBundleOptionKeys = [],
  setSelectedBundleOptionKeys = () => {},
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
      selectedOptionNames: []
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
            loading: false,
            selectedOptionNames: product.selectedOptionNames ?? []
          } 
        : product
    ));
  };

  const toggleOptionForProduct = (productIndex, optionName) => {
    const fullProduct = (fullProductData || []).find(p => p.id === products[productIndex]?.productId);
    const options = fullProduct?.options || [];
    if (options.length <= 3) return; // no selection when <= 3
    setProducts(products.map((p, i) => {
      if (i !== productIndex) return p;
      const current = p.selectedOptionNames || [];
      const has = current.includes(optionName);
      let next;
      if (has) next = current.filter(n => n !== optionName);
      else if (current.length >= 3) return p; // max 3
      else next = [...current, optionName];
      return { ...p, selectedOptionNames: next };
    }));
  };

  const setAllOptionsForProduct = (productIndex, optionNames) => {
    setProducts(products.map((p, i) => 
      i === productIndex ? { ...p, selectedOptionNames: optionNames || [] } : p
    ));
  };

  // When a product has ≤3 options, auto-set selectedOptionNames to all (so they're saved)
  useEffect(() => {
    const productIds = (products || []).map(p => p.productId).filter(Boolean).join(',');
    if (!productIds || !fullProductData?.length) return;
    let updated = false;
    const next = products.map((product, index) => {
      if (!product.productId) return product;
      const fullProduct = (fullProductData || []).find(p => p.id === product.productId);
      const options = fullProduct?.options || [];
      if (options.length > 0 && options.length <= 3 && (!product.selectedOptionNames || product.selectedOptionNames.length === 0)) {
        updated = true;
        return { ...product, selectedOptionNames: options.map(o => o.name) };
      }
      return product;
    });
    if (updated) setProducts(next);
  }, [products.map(p => p.productId).filter(Boolean).join(','), fullProductData?.length]);

  // Bundle-level: all option keys (ProductName - OptionName), respecting per-product selectedOptionNames
  const allBundleOptionKeys = React.useMemo(() => {
    const keys = [];
    (products || []).forEach((product) => {
      if (!product.productId) return;
      const fullProduct = (fullProductData || []).find(p => p.id === product.productId);
      const options = fullProduct?.options || [];
      const name = product.name || fullProduct?.title || "Product";
      const useNames = (product.selectedOptionNames?.length > 0) ? product.selectedOptionNames : options.map(o => o.name);
      useNames.forEach((optName) => {
        const opt = options.find(o => o.name === optName);
        if (opt) keys.push(`${name} - ${opt.name}`);
      });
    });
    return keys;
  }, [products, fullProductData]);

  const bundleOptionsOverLimit = allBundleOptionKeys.length > 3;

  const toggleBundleOptionKey = (key) => {
    const current = selectedBundleOptionKeys || [];
    if (current.includes(key)) {
      setSelectedBundleOptionKeys(current.filter(k => k !== key));
    } else if (current.length < 3) {
      setSelectedBundleOptionKeys([...current, key]);
    }
  };

  useEffect(() => {
    if (allBundleOptionKeys.length > 0 && allBundleOptionKeys.length <= 3 && (!selectedBundleOptionKeys || selectedBundleOptionKeys.length === 0)) {
      setSelectedBundleOptionKeys([...allBundleOptionKeys]);
    }
  }, [allBundleOptionKeys.length, allBundleOptionKeys.join(',')]);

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
                 {/*{console.log("suggestion[0]:", product.suggestions?.[0])}*/}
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
                    required/>
                    
                    <Select
                      label="Discount Type"
                      options={discountTypeOptions}
                      value={product.discountType}
                      onChange={(value) => updateProduct(index, 'discountType', value)}
                    />
                  </InlineGrid>

                  {/* Product-wise variant options — choose 3 when >3, else use all */}
                  {/* {product.productId && (() => {
                    const fullProduct = (fullProductData || []).find(p => p.id === product.productId);
                    const options = fullProduct?.options || [];
                    if (options.length === 0) return null;
                    const selected = product.selectedOptionNames || [];
                    const needsSelection = options.length > 3;
                    const invalid = needsSelection && selected.length !== 3;
                    return (
                      <Box paddingBlockStart="300">
                        <Text variant="bodyMd" fontWeight="semibold" tone="subdued">
                          Variant options for “{product.name || fullProduct?.title}”
                        </Text>
                        {options.length <= 3 ? (
                          <BlockStack gap="200">
                            <Text variant="bodySm" tone="subdued">
                              These {options.length} option(s) will be used for bundle variants.
                            </Text>
                            {options.map((opt) => (
                              <Text key={opt.name} variant="bodySm" as="p">
                                <strong>{opt.name}:</strong> {(opt.values || []).join(', ')}
                              </Text>
                            ))}
                          </BlockStack>
                        ) : (
                          <BlockStack gap="200">
                            <Text variant="bodySm" tone="subdued">
                              This product has more than 3 options. Choose exactly 3 for bundle variants:
                            </Text>
                            {invalid && (
                              <Banner tone="warning">
                                Please choose exactly 3 options for this product.
                              </Banner>
                            )}
                            <BlockStack gap="100">
                              {options.map((opt) => (
                                <Checkbox
                                  key={opt.name}
                                  label={`${opt.name} (${(opt.values || []).join(', ')})`}
                                  checked={selected.includes(opt.name)}
                                  onChange={() => toggleOptionForProduct(index, opt.name)}
                                />
                              ))}
                            </BlockStack>
                            <Text variant="bodySm" as="p" tone="subdued">
                              Selected: {selected.length}/3 {selected.length ? `— ${selected.join(', ')}` : ''}
                            </Text>
                          </BlockStack>
                        )}
                      </Box>
                    );
                  })()} */}
                </FormLayout>
              </BlockStack>
            </Card>
          ))}
        </BlockStack>

        {bundleOptionsOverLimit && allBundleOptionKeys.length > 0 && (
          <Card background="bg-surface-secondary">
            <BlockStack gap="300">
              <Text variant="headingMd" as="h3">
                Bundle variant options (max 3)
              </Text>
              <Text variant="bodyMd" tone="subdued">
                You have {allBundleOptionKeys.length} variant options across products. Shopify allows max 3. Choose exactly 3 to use in the bundle product:
              </Text>
              {(selectedBundleOptionKeys?.length !== 3) && (
                <Banner tone="warning">
                  Select exactly 3 options ({selectedBundleOptionKeys?.length || 0}/3 selected).
                </Banner>
              )}
              <BlockStack gap="100">
                {allBundleOptionKeys.map((key) => (
                  <Checkbox
                    key={key}
                    label={key}
                    checked={(selectedBundleOptionKeys || []).includes(key)}
                    onChange={() => toggleBundleOptionKey(key)}
                  />
                ))}
              </BlockStack>
              <Text variant="bodySm" tone="subdued">
                Selected: {selectedBundleOptionKeys?.length || 0}/3
                {(selectedBundleOptionKeys?.length) ? ` — ${selectedBundleOptionKeys.join(', ')}` : ''}
              </Text>
            </BlockStack>
          </Card>
        )}
       
      </BlockStack>
    </Card>
  );
}