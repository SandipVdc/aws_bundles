import {
  DiscountClass,
  OrderDiscountSelectionStrategy,
  ProductDiscountSelectionStrategy,
} from '../generated/api';
import { getBundleAiDiscountCandidates } from './bundle_ai_discounts';

/**
 * Discount function:
 * 1. Detect bundle items using line item properties (_bundle_id, etc.)
 * 2. Break bundle: separate function (no changes when editing AI)
 * 3. Bundle AI: separate function (isolated - changes here don't affect Break/Static)
 * 4. Static bundle: separate function (no changes when editing AI)
 */

/** @typedef {import("../generated/api").CartInput} RunInput */
/** @typedef {import("../generated/api").CartLinesDiscountsGenerateRunResult} CartLinesDiscountsGenerateRunResult */

/**
 * Apply Break bundle discounts only. Do NOT modify - changes affect Break bundles only.
 * Supports both fixed and percent discount types.
 * @param {Array} breakBundleLines - Cart lines with bundleType === 'break'
 * @returns {Array} Discount candidates for Break bundle lines
 */
function getBreakBundleDiscountCandidates(breakBundleLines) {
  const candidates = [];
  if (!breakBundleLines || breakBundleLines.length === 0) return candidates;

  const groupByBreakId = {};
  breakBundleLines.forEach((line) => {
    const bid = (line.bundleId && line.bundleId.value) || '';
    if (!groupByBreakId[bid]) groupByBreakId[bid] = [];
    groupByBreakId[bid].push(line);
  });
  Object.values(groupByBreakId).forEach((group) => {
    // Use total quantity across all cart lines for this break bundle
    const totalQuantity = group.reduce(
      (sum, line) => sum + (line.quantity || 0),
      0,
    );
    const first = group[0];
    const d2 = parseFloat(first.bundleDiscount2?.value) || 0;
    const d3 = parseFloat(first.bundleDiscount3?.value) || 0;
    const d4 = parseFloat(first.bundleDiscount4?.value) || 0;
    const t2 = (first.bundleDiscount2Type?.value || 'percent').toLowerCase();
    const t3 = (first.bundleDiscount3Type?.value || 'percent').toLowerCase();
    const t4 = (first.bundleDiscount4Type?.value || 'percent').toLowerCase();
    const type2 = t2 === 'fixed' || t2 === 'fixed_amount' || t2 === 'flat' ? 'fixed' : 'percent';
    const type3 = t3 === 'fixed' || t3 === 'fixed_amount' || t3 === 'flat' ? 'fixed' : 'percent';
    const type4 = t4 === 'fixed' || t4 === 'fixed_amount' || t4 === 'flat' ? 'fixed' : 'percent';
    let val = 0;
    let discountType = 'percent';
    if (totalQuantity >= 4) {
      val = d4;
      discountType = type4;
    } else if (totalQuantity >= 3) {
      val = d3;
      discountType = type3;
    } else if (totalQuantity >= 2) {
      val = d2;
      discountType = type2;
    }
    if (val > 0) {
      const isFixed = discountType === 'fixed';
      const amountStr = isFixed ? Number(val).toFixed(2) : String(val);
      group.forEach((line) => {
        candidates.push({
          message: isFixed
            ? `$${amountStr} OFF (Break)`
            : `${val}% OFF (Break)`,
          targets: [{ cartLine: { id: line.id } }],
          value: isFixed
            ? { fixedAmount: { amount: amountStr, appliesToEachItem: false } }
            : { percentage: { value: val } },
        });
      });
    }
  });
  return candidates;
}

/**
 * Apply Static bundle discounts only. Do NOT modify - changes affect Static bundles only.
 * @param {Array} staticBundleLines - Cart lines with bundle_id but NOT ai or break
 * @returns {Array} Discount candidates for Static bundle lines
 */
function getStaticBundleDiscountCandidates(staticBundleLines) {
  const candidates = [];
  if (!staticBundleLines || staticBundleLines.length === 0) return candidates;

  staticBundleLines.forEach((line) => {
    candidates.push({
      message: '20% OFF BUNDLE',
      targets: [{ cartLine: { id: line.id } }],
      value: { percentage: { value: 20 } },
    });
  });
  return candidates;
}

/**
 * @param {RunInput} input
 * @returns {CartLinesDiscountsGenerateRunResult}
 */
export function cartLinesDiscountsGenerateRun(input) {
  if (!input.cart.lines.length) {
    throw new Error('No cart lines found');
  }

  const hasOrderDiscountClass = input.discount.discountClasses.includes(
    DiscountClass.Order,
  );
  const hasProductDiscountClass = input.discount.discountClasses.includes(
    DiscountClass.Product,
  );

  if (!hasOrderDiscountClass && !hasProductDiscountClass) {
    return { operations: [] };
  }

  const operations = [];

  if (hasOrderDiscountClass) {
    operations.push({
      orderDiscountsAdd: {
        candidates: [
          {
            message: '10% OFF ORDER',
            targets: [{ orderSubtotal: { excludedCartLineIds: [] } }],
            value: { percentage: { value: 10 } },
          },
        ],
        selectionStrategy: OrderDiscountSelectionStrategy.First,
      },
    });
  }

  if (hasProductDiscountClass) {
    // Detect bundle items using line item properties
    const bundleLines = input.cart.lines.filter((line) => {
      const bundleId = line.bundleId?.value ?? line.attribute?.value;
      return Boolean(bundleId);
    });

    const mainBundleLines = bundleLines;
    const hasBundle = mainBundleLines.length > 0;

    // Separate by bundle type - each type has its own isolated function
    const breakBundleLines = mainBundleLines.filter(
      (line) => line.bundleType && line.bundleType.value === 'break',
    );
    const aiBundleLines = mainBundleLines.filter(
      (line) => line.bundleType && line.bundleType.value === 'ai',
    );
    const staticBundleLines = mainBundleLines.filter(
      (line) =>
        !(line.bundleType && (line.bundleType.value === 'ai' || line.bundleType.value === 'break')),
    );

    // Get candidates from each isolated function (no shared logic)
    const breakCandidates = getBreakBundleDiscountCandidates(breakBundleLines);
    const aiCandidates = getBundleAiDiscountCandidates(aiBundleLines);
    const staticCandidates = getStaticBundleDiscountCandidates(staticBundleLines);

    const bundleCandidates = [...breakCandidates, ...aiCandidates, ...staticCandidates];

    if (hasBundle && bundleCandidates.length > 0) {
      operations.push({
        productDiscountsAdd: {
          candidates: bundleCandidates,
          selectionStrategy: ProductDiscountSelectionStrategy.All,
        },
      });
    }
  }

  return { operations };
}