/**
 * Bundle AI-only discount logic.
 * This file is intentionally isolated from Break/Static discount logic.
 */

/**
 * Apply tiered AI bundle discounts:
 * - 2 products -> discount2
 * - 3 products -> discount3
 * - 4+ products -> discount4
 * @param {Array} aiBundleLines
 * @returns {Array}
 */
export function getBundleAiDiscountCandidates(aiBundleLines) {
  const candidates = [];
  if (!aiBundleLines || aiBundleLines.length === 0) return candidates;

  const groups = {};
  aiBundleLines.forEach((line) => {
    const baseId =
      (line.bundleBaseId && line.bundleBaseId.value) ||
      (line.bundleId && line.bundleId.value) ||
      '';
    if (!groups[baseId]) groups[baseId] = [];
    groups[baseId].push(line);
  });

  Object.values(groups).forEach((group) => {
    const totalQuantity = group.reduce((sum, line) => sum + (line.quantity || 0), 0);
    const first = group[0];
    const discount2 = parseFloat(first.bundleDiscount2?.value) || 0;
    const discount3 = parseFloat(first.bundleDiscount3?.value) || 0;
    const discount4 = parseFloat(first.bundleDiscount4?.value) || 0;

    const pct =
      totalQuantity >= 4
        ? discount4
        : totalQuantity === 3
          ? discount3
          : totalQuantity === 2
            ? discount2
            : 0;

    if (pct > 0) {
      group.forEach((line) => {
        candidates.push({
          message: `${pct}% OFF BUNDLE`,
          targets: [{ cartLine: { id: line.id } }],
          value: { percentage: { value: pct } },
        });
      });
    }
  });

  return candidates;
}
