/**
 * Order → bundle/break revenue attribution for Analytics.
 * Bundle storefront lines use line item properties (_bundle_base_id, _bundle_type).
 * Revenue uses discounted line totals when available.
 */

const ORDERS_PAGE_QUERY = `
  query OrdersPage($first: Int!, $after: String) {
    orders(first: $first, after: $after, reverse: true, sortKey: CREATED_AT) {
      pageInfo {
        hasNextPage
        endCursor
      }
      edges {
        node {
          id
          createdAt
          lineItems(first: 250) {
            edges {
              node {
                quantity
                product {
                  id
                }
                variant {
                  product {
                    id
                  }
                }
                customAttributes {
                  key
                  value
                }
                discountedTotalSet(withCodeDiscounts: true) {
                  shopMoney {
                    amount
                    currencyCode
                  }
                }
                originalUnitPriceSet {
                  shopMoney {
                    amount
                    currencyCode
                  }
                }
              }
            }
          }
        }
      }
    }
  }
`;

export function toProductGid(id) {
  if (!id) return null;
  const s = String(id).trim();
  if (s.startsWith("gid://shopify/Product/")) return s;
  const num = s.replace(/\D/g, "");
  return num ? `gid://shopify/Product/${num}` : null;
}

export function lineItemProductGid(node) {
  const direct = node?.product?.id;
  if (direct) return toProductGid(direct);
  const viaVariant = node?.variant?.product?.id;
  return toProductGid(viaVariant);
}

export function lineItemRevenue(node) {
  const qty = parseInt(node?.quantity ?? 1, 10) || 1;
  const discounted = parseFloat(node?.discountedTotalSet?.shopMoney?.amount);
  if (Number.isFinite(discounted) && discounted >= 0) {
    return discounted;
  }
  const unit = parseFloat(node?.originalUnitPriceSet?.shopMoney?.amount ?? 0);
  return (Number.isFinite(unit) ? unit : 0) * qty;
}

function collectGidsFromBundleAiProduct(raw) {
  const out = new Set();
  if (!raw) return out;
  let arr = raw;
  if (typeof raw === "string") {
    try {
      arr = JSON.parse(raw);
    } catch {
      return out;
    }
  }
  if (!Array.isArray(arr)) {
    arr = arr && typeof arr === "object" ? [arr] : [];
  }
  for (const item of arr) {
    if (!item || typeof item !== "object") continue;
    const id = item.id ?? item.shopifyId ?? item.productId;
    const gid = toProductGid(id);
    if (gid) out.add(gid);
  }
  return out;
}

/**
 * Build product id sets + known Prisma bundle ids for attribution.
 */
export function buildAttributionContext(bundleCollections, breakCollections) {
  const bundleProductGids = new Set();
  const breakProductGids = new Set();
  const knownBundleIds = new Set();

  for (const collection of bundleCollections || []) {
    for (const bundle of collection.bundles || []) {
      if (bundle.id != null) knownBundleIds.add(Number(bundle.id));

      const main = toProductGid(bundle.shopifyBundleProductId);
      if (main) bundleProductGids.add(main);

      for (const bp of bundle.products || []) {
        const gid = toProductGid(bp.shopifyId);
        if (gid) bundleProductGids.add(gid);
      }
      for (const gid of collectGidsFromBundleAiProduct(bundle.bundleAiProduct)) {
        bundleProductGids.add(gid);
      }
    }
  }

  for (const collection of breakCollections || []) {
    for (const br of collection.breaks || []) {
      const main = toProductGid(br.shopifyBreakProductId);
      if (main) breakProductGids.add(main);
      for (const bp of br.products || []) {
        const gid = toProductGid(bp.shopifyId);
        if (gid) breakProductGids.add(gid);
      }
    }
  }

  return { bundleProductGids, breakProductGids, knownBundleIds };
}

function attrsToMap(customAttributes) {
  const map = {};
  for (const a of customAttributes || []) {
    if (a?.key) map[a.key] = a.value;
  }
  return map;
}

/**
 * Classify a line item as bundle revenue, break revenue, or ignore.
 */
export function classifyLineItem(node, ctx) {
  const revenue = lineItemRevenue(node);
  if (revenue <= 0) return null;

  const map = attrsToMap(node.customAttributes);
  const baseRaw = map._bundle_base_id;
  if (baseRaw != null && String(baseRaw).trim() !== "") {
    const baseId = parseInt(String(baseRaw).trim(), 10);
    if (Number.isFinite(baseId) && ctx.knownBundleIds.has(baseId)) {
      return { kind: "bundle", revenue };
    }
  }

  if (String(map._bundle_type || "").toLowerCase() === "break") {
    return { kind: "break", revenue };
  }

  const productGid = lineItemProductGid(node);
  if (productGid && ctx.bundleProductGids.has(productGid)) {
    return { kind: "bundle", revenue };
  }
  if (productGid && ctx.breakProductGids.has(productGid)) {
    return { kind: "break", revenue };
  }

  return null;
}

function buildProductOwnershipMaps(bundleCollections, breakCollections) {
  const bundleProductGidToBundleId = new Map();
  const breakProductGidToBreakId = new Map();

  for (const collection of bundleCollections || []) {
    for (const bundle of collection.bundles || []) {
      const bid = bundle.id;
      const assignBundle = (gid) => {
        if (!gid) return;
        if (!bundleProductGidToBundleId.has(gid)) {
          bundleProductGidToBundleId.set(gid, bid);
        }
      };
      assignBundle(toProductGid(bundle.shopifyBundleProductId));
      for (const bp of bundle.products || []) {
        assignBundle(toProductGid(bp.shopifyId));
      }
      for (const gid of collectGidsFromBundleAiProduct(bundle.bundleAiProduct)) {
        assignBundle(gid);
      }
    }
  }

  for (const collection of breakCollections || []) {
    for (const br of collection.breaks || []) {
      const rid = br.id;
      const assignBreak = (gid) => {
        if (!gid) return;
        if (!breakProductGidToBreakId.has(gid)) {
          breakProductGidToBreakId.set(gid, rid);
        }
      };
      assignBreak(toProductGid(br.shopifyBreakProductId));
      for (const bp of br.products || []) {
        assignBreak(toProductGid(bp.shopifyId));
      }
    }
  }

  return { bundleProductGidToBundleId, breakProductGidToBreakId };
}

/**
 * Like classifyLineItem but resolves which Prisma bundle/break row gets the revenue.
 */
function classifyLineItemToOwner(node, ctx, ownership) {
  const revenue = lineItemRevenue(node);
  if (revenue <= 0) return null;

  const map = attrsToMap(node.customAttributes);
  const baseRaw = map._bundle_base_id;
  if (baseRaw != null && String(baseRaw).trim() !== "") {
    const baseId = parseInt(String(baseRaw).trim(), 10);
    if (Number.isFinite(baseId) && ctx.knownBundleIds.has(baseId)) {
      return { kind: "bundle", revenue, bundleId: baseId };
    }
  }

  if (String(map._bundle_type || "").toLowerCase() === "break") {
    const pg = lineItemProductGid(node);
    const breakId = pg ? ownership.breakProductGidToBreakId.get(pg) : undefined;
    if (breakId != null) {
      return { kind: "break", revenue, breakId };
    }
    return null;
  }

  const productGid = lineItemProductGid(node);
  if (productGid && ctx.bundleProductGids.has(productGid)) {
    const bundleId = ownership.bundleProductGidToBundleId.get(productGid);
    if (bundleId != null) {
      return { kind: "bundle", revenue, bundleId };
    }
    return null;
  }
  if (productGid && ctx.breakProductGids.has(productGid)) {
    const breakId = ownership.breakProductGidToBreakId.get(productGid);
    if (breakId != null) {
      return { kind: "break", revenue, breakId };
    }
    return null;
  }

  return null;
}

function mapOfSetsToCountRecord(map) {
  const out = {};
  for (const [k, v] of map.entries()) {
    out[k] = v.size;
  }
  return out;
}

/**
 * "Conv. this month" = distinct orders in the UTC month that include at least one
 * line attributed to that bundle/break (same rules as revenue).
 */
function mergeCollectionOrderCounts(
  bundleCollections,
  breakCollections,
  orderIdsByBundleId,
  orderIdsByBreakId,
) {
  const conversionsByBundleCollectionId = {};
  for (const bc of bundleCollections || []) {
    const orderSet = new Set();
    for (const b of bc.bundles || []) {
      const s = orderIdsByBundleId.get(b.id);
      if (s) s.forEach((oid) => orderSet.add(oid));
    }
    conversionsByBundleCollectionId[bc.id] = orderSet.size;
  }
  const conversionsByBreakCollectionId = {};
  for (const bc of breakCollections || []) {
    const orderSet = new Set();
    for (const br of bc.breaks || []) {
      const s = orderIdsByBreakId.get(br.id);
      if (s) s.forEach((oid) => orderSet.add(oid));
    }
    conversionsByBreakCollectionId[bc.id] = orderSet.size;
  }
  return { conversionsByBundleCollectionId, conversionsByBreakCollectionId };
}

/**
 * Revenue + conversions for the current UTC calendar month.
 * Conversions = count of distinct Shopify orders with ≥1 attributed line (purchase completed).
 * Used on app home, bundle/break collection tables ("Conv. / Add. rev. this month").
 */
export async function computeRevenueByBundleAndBreakIdsThisUtcMonth(
  admin,
  bundleCollections,
  breakCollections,
) {
  try {
    const now = new Date();
    const monthStart = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1, 0, 0, 0, 0),
    );
    const ctx = buildAttributionContext(bundleCollections, breakCollections);
    const ownership = buildProductOwnershipMaps(
      bundleCollections,
      breakCollections,
    );
    const orders = await fetchOrdersPaginatedSince(admin, monthStart);

    const revenueByBundleId = new Map();
    const revenueByBreakId = new Map();
    const orderIdsByBundleId = new Map();
    const orderIdsByBreakId = new Map();

    const addOrderForBundle = (bundleId, orderId) => {
      if (!orderIdsByBundleId.has(bundleId)) {
        orderIdsByBundleId.set(bundleId, new Set());
      }
      orderIdsByBundleId.get(bundleId).add(orderId);
    };
    const addOrderForBreak = (breakId, orderId) => {
      if (!orderIdsByBreakId.has(breakId)) {
        orderIdsByBreakId.set(breakId, new Set());
      }
      orderIdsByBreakId.get(breakId).add(orderId);
    };

    for (const orderEdge of orders) {
      const orderId = orderEdge.node?.id;
      if (!orderId) continue;
      for (const liEdge of orderEdge.node.lineItems?.edges || []) {
        const hit = classifyLineItemToOwner(liEdge.node, ctx, ownership);
        if (!hit) continue;
        if (hit.kind === "bundle" && hit.bundleId != null) {
          const id = hit.bundleId;
          revenueByBundleId.set(
            id,
            (revenueByBundleId.get(id) || 0) + hit.revenue,
          );
          addOrderForBundle(id, orderId);
        } else if (hit.kind === "break" && hit.breakId != null) {
          const id = hit.breakId;
          revenueByBreakId.set(
            id,
            (revenueByBreakId.get(id) || 0) + hit.revenue,
          );
          addOrderForBreak(id, orderId);
        }
      }
    }

    const { conversionsByBundleCollectionId, conversionsByBreakCollectionId } =
      mergeCollectionOrderCounts(
        bundleCollections,
        breakCollections,
        orderIdsByBundleId,
        orderIdsByBreakId,
      );

    return {
      revenueByBundleId: Object.fromEntries(revenueByBundleId),
      revenueByBreakId: Object.fromEntries(revenueByBreakId),
      conversionsByBundleId: mapOfSetsToCountRecord(orderIdsByBundleId),
      conversionsByBreakId: mapOfSetsToCountRecord(orderIdsByBreakId),
      conversionsByBundleCollectionId,
      conversionsByBreakCollectionId,
    };
  } catch (err) {
    console.error("computeRevenueByBundleAndBreakIdsThisUtcMonth:", err);
    return {
      revenueByBundleId: {},
      revenueByBreakId: {},
      conversionsByBundleId: {},
      conversionsByBreakId: {},
      conversionsByBundleCollectionId: {},
      conversionsByBreakCollectionId: {},
    };
  }
}

/**
 * Loads all bundle + break collections for the shop (fields required for order attribution).
 */
export async function loadShopCollectionsForOrderMetrics(prisma, shop) {
  const [bundleCollections, breakCollections] = await Promise.all([
    prisma.bundleCollection.findMany({
      where: { shop },
      include: {
        bundles: {
          select: {
            id: true,
            shopifyBundleProductId: true,
            bundleAiProduct: true,
            bundleType: true,
            products: { select: { shopifyId: true } },
          },
        },
      },
    }),
    prisma.breakCollection.findMany({
      where: { shop },
      include: {
        breaks: {
          select: {
            id: true,
            shopifyBreakProductId: true,
            products: { select: { shopifyId: true } },
          },
        },
      },
    }),
  ]);
  return { bundleCollections, breakCollections };
}

/**
 * Fetch orders with createdAt >= cutoff. Newest first; stops when a page is entirely older than cutoff.
 */
export async function fetchOrdersPaginatedSince(admin, cutoffDate) {
  const cutoffMs = cutoffDate.getTime();
  const collected = [];
  let cursor = null;
  let hasNextPage = true;
  let page = 0;
  const maxPages = 40;

  while (hasNextPage && page < maxPages) {
    page++;
    const response = await admin.graphql(ORDERS_PAGE_QUERY, {
      variables: { first: 250, after: cursor },
    });
    const data = await response.json();
    if (data.errors?.length) {
      console.error("fetchOrdersPaginatedSince:", data.errors);
      break;
    }

    const edges = data?.data?.orders?.edges || [];
    if (edges.length === 0) break;

    for (const edge of edges) {
      const created = new Date(edge.node.createdAt).getTime();
      if (created >= cutoffMs) {
        collected.push(edge);
      }
    }

    const oldestInPage = new Date(
      edges[edges.length - 1].node.createdAt,
    ).getTime();
    const pageInfo = data?.data?.orders?.pageInfo;
    hasNextPage = !!pageInfo?.hasNextPage;
    cursor = pageInfo?.endCursor || null;

    if (oldestInPage < cutoffMs) {
      break;
    }
  }

  return collected;
}

function utcMonthKey(isoDate) {
  const d = new Date(isoDate);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

function emptyMonthlyRevenuePayload() {
  const now = new Date();
  const currentYear = now.getUTCFullYear();
  const monthNames = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];
  const years = [currentYear - 1, currentYear];
  const simpleChartData = monthNames.map((monthName) => ({
    month: monthName,
    bundle: 0,
    break: 0,
    total: 0,
  }));
  const chartData = monthNames.map((monthName, monthIndex) => {
    const monthData = { month: monthName, monthIndex };
    years.forEach((year) => {
      const yearLabel =
        year === currentYear - 1
          ? `${year}-${String(currentYear).slice(-2)}`
          : `${currentYear}-${String(currentYear + 1).slice(-2)}`;
      monthData[`year${year}`] = 0;
      monthData[`year${year}Label`] = yearLabel;
    });
    return monthData;
  });
  return {
    chartData,
    simpleChartData,
    years: years.map((year) => ({
      year,
      label:
        year === currentYear - 1
          ? `${year}-${String(currentYear).slice(-2)}`
          : `${currentYear}-${String(currentYear + 1).slice(-2)}`,
    })),
  };
}

/**
 * Same chart payload shape as previous calculateMonthlyRevenue in app.analytics.jsx
 */
export async function computeMonthlyRevenueChartData(
  admin,
  bundleCollections,
  breakCollections,
) {
  try {
    return await computeMonthlyRevenueChartDataInner(
      admin,
      bundleCollections,
      breakCollections,
    );
  } catch (err) {
    console.error("computeMonthlyRevenueChartData:", err);
    return emptyMonthlyRevenuePayload();
  }
}

async function computeMonthlyRevenueChartDataInner(
  admin,
  bundleCollections,
  breakCollections,
) {
  const ctx = buildAttributionContext(bundleCollections, breakCollections);
  const now = new Date();
  const currentYear = now.getUTCFullYear();
  const currentMonth = now.getUTCMonth();
  const twelveMonthsAgo = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11, 1, 0, 0, 0, 0),
  );

  const orders = await fetchOrdersPaginatedSince(admin, twelveMonthsAgo);

  const revenueMap = new Map();

  for (let year = currentYear - 1; year <= currentYear; year++) {
    const endMonth = year === currentYear ? currentMonth : 11;
    for (let month = 0; month <= endMonth; month++) {
      const date = new Date(year, month, 1);
      const monthKey = `${year}-${String(month + 1).padStart(2, "0")}`;
      const monthName = date.toLocaleDateString("en-US", { month: "short" });
      revenueMap.set(monthKey, {
        name: monthName,
        fullName: date.toLocaleDateString("en-US", {
          month: "long",
          year: "numeric",
        }),
        month,
        monthIndex: month,
        year,
        yearLabel:
          year === currentYear - 1
            ? `${year}-${String(currentYear).slice(-2)}`
            : `${currentYear}-${String(currentYear + 1).slice(-2)}`,
        monthKey,
        bundleRevenue: 0,
        breakRevenue: 0,
        totalRevenue: 0,
      });
    }
  }

  for (const orderEdge of orders) {
    const order = orderEdge.node;
    const monthKey = utcMonthKey(order.createdAt);
    if (!revenueMap.has(monthKey)) continue;

    const monthData = revenueMap.get(monthKey);
    for (const liEdge of order.lineItems?.edges || []) {
      const node = liEdge.node;
      const classified = classifyLineItem(node, ctx);
      if (!classified) continue;
      if (classified.kind === "bundle") {
        monthData.bundleRevenue += classified.revenue;
        monthData.totalRevenue += classified.revenue;
      } else {
        monthData.breakRevenue += classified.revenue;
        monthData.totalRevenue += classified.revenue;
      }
    }
  }

  const revenueArray = Array.from(revenueMap.values());
  const monthNames = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];

  const simpleChartData = monthNames.map((monthName, monthIndex) => {
    const key = `${currentYear}-${String(monthIndex + 1).padStart(2, "0")}`;
    const revenueData = revenueMap.get(key);
    const bundle = revenueData ? revenueData.bundleRevenue : 0;
    const breakRev = revenueData ? revenueData.breakRevenue : 0;
    const total = revenueData ? revenueData.totalRevenue : 0;
    return {
      month: monthName,
      bundle,
      break: breakRev,
      total,
    };
  });

  const years = [...new Set(revenueArray.map((item) => item.year))].sort();
  const chartData = monthNames.map((monthName, monthIndex) => {
    const monthData = {
      month: monthName,
      monthIndex,
    };

    years.forEach((year) => {
      const yearLabel =
        year === currentYear - 1
          ? `${year}-${String(currentYear).slice(-2)}`
          : `${currentYear}-${String(currentYear + 1).slice(-2)}`;
      const mk = `${year}-${String(monthIndex + 1).padStart(2, "0")}`;
      const revenueData = revenueMap.get(mk);

      if (revenueData) {
        monthData[`year${year}`] = revenueData.totalRevenue;
        monthData[`year${year}Label`] = yearLabel;
      } else {
        monthData[`year${year}`] = 0;
        monthData[`year${year}Label`] = yearLabel;
      }
    });

    return monthData;
  });

  return {
    chartData,
    simpleChartData,
    years: years.map((year) => ({
      year,
      label:
        year === currentYear - 1
          ? `${year}-${String(currentYear).slice(-2)}`
          : `${currentYear}-${String(currentYear + 1).slice(-2)}`,
    })),
  };
}
