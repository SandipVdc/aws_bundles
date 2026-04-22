import React from 'react';
import { Link } from '@remix-run/react';
import {
  Card,
  BlockStack,
  Text,
  RadioButton,
  Box,
  InlineStack,
  Button,
} from '@shopify/polaris';

export function BundleTypeSelector({ bundleType, setBundleType, shopPlan = {}, isEdit = false, existingBundle = null }) {
  const { canUseAi = false, inTrial = false } = shopPlan;
  // When updating a Static bundle, AI option is disabled (cannot switch Static → AI on update)
  const isStaticBundleUpdate = isEdit && existingBundle?.bundleType === 'static';
  // When updating an AI bundle, Static option is disabled (cannot switch AI → Static on update)
  const isAiBundleUpdate = isEdit && existingBundle?.bundleType === 'ai';
  const aiDisabled = !canUseAi || isStaticBundleUpdate;
  const staticDisabled = isAiBundleUpdate;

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
                onChange={() => canUseAi && !isStaticBundleUpdate && setBundleType('ai')}
                disabled={aiDisabled}
              />
              {!canUseAi && (
                <Box paddingInlineStart="200">
              <Text variant="bodySm" as="span" tone="subdued">
                Pro only
              </Text>
                </Box>
              )}
              {inTrial && canUseAi && (
                <Box paddingInlineStart="200">
                  <Text variant="bodySm" as="span" tone="success">
                    (Pro trial)
                  </Text>
                </Box>
              )}
            </InlineStack>
            <Box paddingInlineStart="600" paddingBlockStart="100">
              <Text variant="bodyMd" color="subdued">
                Automatically create bundles using AI recommendations based on customer behavior and product relationships.
              </Text>
              {!canUseAi && !isStaticBundleUpdate && (
                <Box paddingBlockStart="200">
                  <Link to="/app/plan">
                    <Button variant="plain" size="slim">
                      Upgrade to Pro to unlock
                    </Button>
                  </Link>
                </Box>
              )}
            </Box>
          </Box>

          <Box>
            <InlineStack align="start">
              <RadioButton
                label="Static Bundle"
                checked={bundleType === 'static'}
                id="static-bundle"
                name="bundleType"
                onChange={() => !staticDisabled && setBundleType('static')}
                disabled={staticDisabled}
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