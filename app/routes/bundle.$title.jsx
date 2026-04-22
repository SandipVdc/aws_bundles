// File: app/routes/bundle.$title.jsx
import { useEffect, useState } from "react";
import { json, redirect } from "@remix-run/node";
import { useNavigate, useParams, useLoaderData, useActionData, useSubmit, useNavigation } from "@remix-run/react";
import shopify from "../shopify.server";
import { BundleColorSection } from "../components/BundleColorSection";
import createApp from '@shopify/app-bridge';
import { ResourcePicker } from '@shopify/app-bridge/actions';
import prisma from "../db.server";
import { getAllProductData } from "../utils/auth.server";
import {
  Page,
  Layout,
  Text,
  Card,
  BlockStack,
  Box,
  Banner,
  InlineStack,
} from "@shopify/polaris";

// Import all our new components
import { BundleTypeSelector } from "../components/BundleForm/BundleTypeSelector";
import { BundleDetails } from "../components/BundleForm/BundleDetails";
import { BundleStatus } from "../components/BundleForm/BundleStatus";
import { AIBundleConfig } from "../components/BundleForm/AIBundleConfig";
import { StaticBundleConfig } from "../components/BundleForm/StaticBundleConfig";
import { FreeGiftConfig } from "../components/BundleForm/FreeGiftConfig";
import { FreeShippingConfig } from "../components/BundleForm/FreeShippingConfig";
import { SubscriptionConfig } from "../components/BundleForm/SubscriptionConfig";
import { LabelConfig } from "../components/BundleForm/LabelConfig";
import { DeleteConfirmationModal } from "../components/BundleForm/DeleteConfirmationModal";
import { BundlePreview } from "../components/BundleForm/BundlePreview";
import { MultiImagePickerCard } from "../components/MultiImagePickerCard";

// Import custom hooks and utilities
import { useBundleForm } from "../hooks/useBundleForm";
import { fetchProductSuggestions, createFormData } from "../utils/bundleFormHelpers";
import {
  createBundleDiscount,
  deleteBundleDiscount,
  deleteShopifyAutomaticDiscountsForBundle,
  deleteShopifyProduct,
  deleteBundleSubscriptionSellingPlan,
} from "../utils/discountUtils";

// ─── Helpers ────────────────────────────────────────────────────────────────

const formatPrice = (amount, currency = "USD") => {
  if (isNaN(amount)) return "";
  return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(amount);
};

// ShimmerBox for skeleton loading state
const ShimmerBox = ({ width, height, borderRadius }) => (
  <div
    style={{
      width,
      height,
      borderRadius,
      background: "linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%)",
      backgroundSize: "200% 100%",
      animation: "shimmer 1.5s infinite",
    }}
  />
);

// ─── Loader ─────────────────────────────────────────────────────────────────

export const loader = async ({ request, params }) => {
  const { admin, session } = await shopify.authenticate.admin(request);
  const { title } = params;
  const url = new URL(request.url);
  const search = url.searchParams.get("q") || "";
  const getProduct = await getAllProductData(request);

  // Shop plan for AI feature gating (Pro only)
  let shopPlan = { plan: "free", canUseAi: false, trialEndsAt: null, inTrial: false };
  if (session?.shop) {
    try {
      let row = await prisma.shopPlan.findUnique({ where: { shop: session.shop } });
      if (!row) {
        row = await prisma.shopPlan.create({ data: { shop: session.shop, plan: "free" } });
      }
      const now = new Date();
      const trialEndsAt = row.trialEndsAt ? new Date(row.trialEndsAt) : null;
      const inTrial = trialEndsAt && trialEndsAt > now;
      const canUseAi = row.plan === "pro" || inTrial;
      shopPlan = { plan: row.plan, canUseAi, trialEndsAt: row.trialEndsAt, inTrial };
    } catch (e) {
      console.error("Shop plan lookup:", e);
    }
  }

  try {
    const response = await admin.graphql(`
      {
        products(first: 100, query: "${search}") {
          nodes {
            id
            title
            variants(first: 1) {
              nodes {
                availableForSale
              }
            }
          }
        }
      }
    `);

    const parsed = await response.json();
    const products = parsed.data.products.nodes.map((p) => ({
      id: p.id,
      title: p.title,
      available: p.variants.nodes[0]?.availableForSale || false,
    }));

    let existingBundle = null;
    if (title && title !== 'new') {
      try {
        const decodedTitleParam = decodeURIComponent(title);
        const parsedId = Number.parseInt(decodedTitleParam, 10);
        if (Number.isInteger(parsedId) && parsedId > 0) {
          existingBundle = await prisma.bundle.findFirst({
            where: { id: parsedId, shop: session?.shop },
            include: { products: true },
          });
        }
        if (!existingBundle) {
          existingBundle = await prisma.bundle.findFirst({
            where: { title: decodedTitleParam, shop: session?.shop },
            include: { products: true },
          });
        }
      } catch (dbError) {
        console.error('Database error:', dbError);
      }
    }

    let shopCurrency = 'USD';
    try {
      const shopResp = await admin.graphql(`query { shop { currencyCode } }`);
      const shopData = await shopResp.json();
      shopCurrency = shopData?.data?.shop?.currencyCode || 'USD';
    } catch (e) {
      console.warn('Could not fetch shop currency:', e);
    }

    return json({ products, existingBundle, getProduct, shopPlan, shopCurrency, shop: session?.shop });
  } catch (error) {
    console.error('Loader error:', error);
    if (error.message?.includes('session') || error.message?.includes('authenticate')) {
      throw error;
    }
    throw new Response("Error loading data", { status: 500 });
  }
};

// ─── Action ──────────────────────────────────────────────────────────────────

export const action = async ({ request }) => {
  console.log('Action triggered');

  const { admin, session } = await shopify.authenticate.admin(request);
  const formData = await request.formData();
  const method = request.method;

  console.log('Request Method:', method);

  if (method === "DELETE") {
    const bundleId = formData.get("bundleId");
    console.log('Deleting bundle with ID:', bundleId);
    try {
      const bundleToDelete = await prisma.bundle.findUnique({
        where: { id: parseInt(bundleId) },
        select: {
          bundleCollectionID: true,
          shopifyBundleProductId: true,
          bundleType: true,
          bundleAiProduct: true,
          subscribeEnabled: true,
        },
      });

      const collectionId = bundleToDelete?.bundleCollectionID;
      const shopifyProductId = bundleToDelete?.shopifyBundleProductId;
      const bid = parseInt(bundleId, 10);

      await deleteShopifyAutomaticDiscountsForBundle(admin, bid, null, "Bundle");
      await deleteShopifyAutomaticDiscountsForBundle(admin, bid, null, "BundleAI");
      await deleteBundleSubscriptionSellingPlan(admin, bid, bundleToDelete);
      if (shopifyProductId) {
        await deleteShopifyProduct(admin, shopifyProductId);
      }
      await deleteBundleDiscount(parseInt(bundleId));

      await prisma.bundle.delete({ where: { id: parseInt(bundleId) } });
      console.log('Bundle deleted successfully');

      if (collectionId) {
        const remainingBundles = await prisma.bundle.count({
          where: { bundleCollectionID: collectionId }
        });
        if (remainingBundles === 0) {
          await prisma.bundleCollection.delete({ where: { id: collectionId } });
          console.log(`Collection ${collectionId} deleted as it had no remaining bundles`);
        }
      }

      return json({
        success: true,
        message: "Bundle delete successfully!",
        redirectUrl: `/bundle/new`,
      });
    } catch (error) {
      console.error('Delete error:', error);
      return json({ error: "Failed to delete bundle" }, { status: 500 });
    }
  }

  if (method === "POST" || method === "PUT") {
    try {
      const bundleTypeFromForm = formData.get("bundleType");
      if (bundleTypeFromForm === "ai" && session?.shop) {
        const row = await prisma.shopPlan.findUnique({ where: { shop: session.shop } });
        const trialEndsAt = row?.trialEndsAt ? new Date(row.trialEndsAt) : null;
        const inTrial = trialEndsAt && trialEndsAt > new Date();
        const canUseAi = row?.plan === "pro" || inTrial;
        if (!canUseAi) {
          return json(
            { errors: { plan: "AI bundles require a Pro plan or active trial. Upgrade in Plan." }, success: false },
            { status: 403 }
          );
        }
      }

      const selectedItemsString = formData.get("selectedItems");
      const selectedItems = selectedItemsString ? JSON.parse(selectedItemsString) : [];
      const products = JSON.parse(formData.get("products") || "[]");

      const title = formData.get("title");
      const bundleType = formData.get("bundleType");
      const placement = formData.get("placement");
      const maxBundles = formData.get("maxBundles") ? parseInt(formData.get("maxBundles")) : null;
      const discount2 = formData.get("discount2") ? parseFloat(formData.get("discount2")) : null;
      const discount3 = formData.get("discount3") ? parseFloat(formData.get("discount3")) : null;
      const discount4 = formData.get("discount4") ? parseFloat(formData.get("discount4")) : null;
      const aiStrategies = formData.getAll("strategies") || [];
      const labelOption = formData.get("labelOption");
      const customLabel = formData.get("customLabel");
      const subscribeEnabled = formData.get("subscribeEnabled");
      const percentSavings = formData.get("percentSavings") ? parseFloat(formData.get("percentSavings")) : null;
      const startDate = formData.get("startDate");
      const endDate = formData.get("endDate");

      const errors = {};
      if (!title?.trim()) errors.title = "Title is required";
      if (bundleType === "ai") {
        if (!placement) errors.placement = "You must select a source for AI bundles";
        if (!aiStrategies?.length) errors.strategies = "You must select at least one AI strategy";
        if (!maxBundles || maxBundles < 1 || maxBundles > 25) errors.maxBundles = "Maximum bundles must be between 1 and 25";
        const needsSelection =
          placement === "selectedProducts" ||
          placement === "selectedCollections" ||
          placement === "allButSelected";
        if (needsSelection && (!selectedItems || selectedItems.length === 0)) {
          errors.selectedItems = `Please select at least one ${placement === "selectedCollections" ? "collection" : "product"} for this placement option`;
        }
      }
      if (bundleType === "static") {
        products.forEach((product, index) => {
          if (product.name && !product.productId) errors[`product_${index}_id`] = "Please select a valid product";
          if (product.productId && (!product.discount || isNaN(product.discount))) errors[`product_${index}_discount`] = "Discount is required and must be a number";
        });
      }
      if (subscribeEnabled === "enable" && (!percentSavings || percentSavings <= 0)) {
        errors.percentSavings = "Percent savings is required when subscription is enabled";
      }
      if (labelOption === "custom" && !customLabel?.trim()) {
        errors.customLabel = "Custom label text is required when custom option is selected";
      }
      const status = formData.get("status") || "";
      const needsDates = status.toLowerCase() === "active" || status.toLowerCase() === "scheduled";
      if (needsDates) {
        if (!startDate?.trim()) errors.startDate = "Start date is required";
        if (!endDate?.trim()) errors.endDate = "End date is required";
      }
      if (startDate && endDate && new Date(startDate) >= new Date(endDate)) {
        errors.dateRange = "End date must be after start date";
      }
      if (formData.get("freeGiftEnabled") === "on" && !formData.get("freeGiftId")) {
        errors.freeGiftId = "Please select a free gift product when free gift is enabled";
      }

      const editBundleId = formData.get("id");
      const isEditStatic = bundleType === "static" && editBundleId && editBundleId !== "1";
      if (isEditStatic) {
        const existing = await prisma.bundle.findUnique({
          where: { id: parseInt(editBundleId, 10) },
          include: { products: true },
        });
        if (existing) {
          const freeGiftEnabledNew = formData.get("freeGiftEnabled") === "on";
          const freeGiftIdNew = formData.get("freeGiftId") || null;
          const freeGiftChanged =
            existing.freeGiftEnabled !== freeGiftEnabledNew ||
            String(existing.freeGiftId || "") !== String(freeGiftIdNew || "");

          const discount2New = formData.get("discount2") ? parseFloat(formData.get("discount2")) : null;
          const discount3New = formData.get("discount3") ? parseFloat(formData.get("discount3")) : null;
          const discount4New = formData.get("discount4") ? parseFloat(formData.get("discount4")) : null;
          const discountChanged =
            existing.discount2 !== discount2New ||
            existing.discount3 !== discount3New ||
            existing.discount4 !== discount4New;

          const existingProducts = existing.products || [];
          const productsNew = products || [];
          let productDiscountChanged = false;
          if (existingProducts.length === productsNew.length) {
            productDiscountChanged = existingProducts.some((p, i) => {
              const np = productsNew[i];
              if (!np) return false;
              const oldDisc = parseFloat(p.discount);
              const newDisc = parseFloat(np.discount);
              return oldDisc !== newDisc || (p.discountType || "percent") !== (np.discountType || "percent");
            });
          } else {
            productDiscountChanged = true;
          }

          const titleChanged = (existing.title || "").trim() !== (title || "").trim();
          if ((freeGiftChanged || discountChanged || productDiscountChanged) && !titleChanged) {
            errors.title = "When changing free gift or discount, you must also change the bundle title";
          }
        }
      }

      if (Object.keys(errors).length > 0) {
        return json({ errors, success: false }, { status: 400 });
      }

      if (!session?.shop) {
        return json({ error: "Shop not found" }, { status: 401 });
      }

      const bundleData = {
        shop: session.shop,
        title: formData.get("title"),
        subtitle: formData.get("subtitle"),
        status: formData.get("status"),
        startDate: formData.get("startDate") ? new Date(formData.get("startDate")) : null,
        endDate: formData.get("endDate") ? new Date(formData.get("endDate")) : null,
        bundleType: formData.get("bundleType"),
        labelOption: formData.get("labelOption"),
        customLabel: formData.get("customLabel"),
        freeShipping: formData.get("freeShipping") === "on",
        freeGiftEnabled: formData.get("freeGiftEnabled") === "on",
        freeGiftId: formData.get("freeGiftId") || null,
        subscribeEnabled: formData.get("subscribeEnabled") === "enable",
        percentSavings: formData.get("percentSavings") ? parseFloat(formData.get("percentSavings")) : null,
        placement: formData.get("placement"),
        maxBundles: formData.get("maxBundles") ? parseInt(formData.get("maxBundles")) : null,
        discount2: formData.get("discount2") ? parseFloat(formData.get("discount2")) : null,
        discount3: formData.get("discount3") ? parseFloat(formData.get("discount3")) : null,
        discount4: formData.get("discount4") ? parseFloat(formData.get("discount4")) : null,
        selectedItems: selectedItems,
        aiStrategies: JSON.stringify(formData.getAll("strategies")),
        colorSettings: {
          cardBg: formData.get("cardBg") || "#ffffff",
          cardBorder: formData.get("cardBorder") || "#e1e3e5",
          titleColor: formData.get("titleColor") || "#202223",
          subtitleColor: formData.get("subtitleColor") || "#6d7175",
          productCardBg: formData.get("productCardBg") || "#ffffff",
          productCardBorder: formData.get("productCardBorder") || "#e1e3e5",
          productLabelColor: formData.get("productLabelColor") || "#202223",
          productPriceColor: formData.get("productPriceColor") || "#202223",
          productDiscountColor: formData.get("productDiscountColor") || "#bf0711",
          productDiscountBg: formData.get("productDiscountBg") || "#ff6b35",
          productDiscountPriceColor: formData.get("productDiscountPriceColor") || "#bf0711",
          freeShippingCardBg: formData.get("freeShippingCardBg") || "#f0f8ff",
          freeShippingLabelColor: formData.get("freeShippingLabelColor") || "#0066cc",
          freeGiftLabelColor: formData.get("freeGiftLabelColor") || "#008060",
          freeGiftCardBg: formData.get("freeGiftCardBg") || "#008060",
          freeGiftCardBorder: formData.get("freeGiftCardBorder") || "#e1e3e5",
          buttonLabelColor: formData.get("buttonLabelColor") || "#ffffff",
          buttonBgLabelColor: formData.get("buttonBgLabelColor") || "#bf0711",
          bundleLabelBg: formData.get("bundleLabelBg") || "#ff6b35",
          bundleLabelColor: formData.get("bundleLabelColor") || "#ffffff",
        },
      };

      const selectedBundleOptionKeysParsed = (() => {
        const raw = formData.get("selectedBundleOptionKeys");
        if (!raw) return null;
        try {
          const arr = JSON.parse(raw);
          return Array.isArray(arr) && arr.length > 0 ? arr : null;
        } catch (_) { return null; }
      })();

      const bundleImageUrlsParsed = (() => {
        const raw = formData.get("bundleImageUrls");
        if (!raw) return [];
        try {
          const arr = JSON.parse(raw);
          return Array.isArray(arr) ? arr : [];
        } catch (_) { return []; }
      })();

      const bundleDataForDb = {
        ...bundleData,
        ...(selectedBundleOptionKeysParsed != null && { selectedBundleOptionKeys: selectedBundleOptionKeysParsed }),
        bundleImageUrls: bundleImageUrlsParsed,
      };

      let bundle;
      const bundleId = formData.get("id");

      const isUnknownOptionKeysError = (e) =>
        e?.name === "PrismaClientValidationError" &&
        typeof e?.message === "string" &&
        e.message.includes("selectedBundleOptionKeys");

      if (bundleId && bundleId !== "1") {
        const bid = parseInt(bundleId);
        try {
          bundle = await prisma.$transaction(async (tx) => {
            const updated = await tx.bundle.update({
              where: { id: bid },
              data: { ...bundleDataForDb, updatedAt: new Date() },
            });
            if (bundleData.bundleType === "static") {
              await tx.bundleProduct.deleteMany({ where: { bundleId: bid } });
              const validProducts = products.filter(p => p.name && p.productId);
              if (validProducts.length > 0) {
                await tx.bundleProduct.createMany({
                  data: validProducts.map((p) => ({
                    bundleId: bid,
                    name: p.name,
                    shopifyId: p.productId,
                    discount: parseFloat(p.discount) || 0,
                    discountType: p.discountType || "percent",
                    selectedOptionNames: Array.isArray(p.selectedOptionNames) && p.selectedOptionNames.length > 0 ? p.selectedOptionNames : null,
                  })),
                });
              }
            }
            return updated;
          });
        } catch (prismaErr) {
          if (isUnknownOptionKeysError(prismaErr)) {
            console.warn("Prisma client missing selectedBundleOptionKeys; run: npx prisma generate");
            bundle = await prisma.$transaction(async (tx) => {
              const { selectedBundleOptionKeys: _skip, ...dataWithout } = bundleDataForDb;
              const updated = await tx.bundle.update({
                where: { id: bid },
                data: { ...dataWithout, updatedAt: new Date() },
              });
              if (bundleData.bundleType === "static") {
                await tx.bundleProduct.deleteMany({ where: { bundleId: bid } });
                const validProducts = products.filter(p => p.name && p.productId);
                if (validProducts.length > 0) {
                  await tx.bundleProduct.createMany({
                    data: validProducts.map((p) => ({
                      bundleId: bid,
                      name: p.name,
                      shopifyId: p.productId,
                      discount: parseFloat(p.discount) || 0,
                      discountType: p.discountType || "percent",
                      selectedOptionNames: Array.isArray(p.selectedOptionNames) && p.selectedOptionNames.length > 0 ? p.selectedOptionNames : null,
                    })),
                  });
                }
              }
              return updated;
            });
          } else throw prismaErr;
        }

        try {
          await deleteBundleDiscount(bundle.id);
        } catch (discountErr) {
          console.warn('deleteBundleDiscount skipped or failed:', discountErr?.message);
        }

        const bundleWithProducts = await prisma.bundle.findUnique({
          where: { id: bundle.id },
          include: { products: true },
        });
        await createBundleDiscount(admin, bundleWithProducts);

        return json({
          success: true,
          message: "Bundle update successfully!",
          redirectUrl: `/bundle/${bundle.id}`,
        });
      } else {
        console.log('Creating new bundle...');
        const bundleTypeToCreate = bundleData?.bundleType;
        const requestedMaxBundles =
          bundleTypeToCreate === "ai"
            ? (bundleData?.maxBundles ? parseInt(bundleData.maxBundles, 10) : 1)
            : 1;

        const countToCreate =
          bundleTypeToCreate === "ai"
            ? Math.min(Math.max(1, requestedMaxBundles || 1), 25)
            : 1;

        const validStaticProducts = products
          .filter((p) => p.productId && p.name)
          .map((p) => ({
            shopifyId: p.productId,
            name: p.name,
            discount: parseFloat(p.discount),
            discountType: p.discountType,
            selectedOptionNames:
              Array.isArray(p.selectedOptionNames) && p.selectedOptionNames.length > 0
                ? p.selectedOptionNames
                : null,
          }));

        const makeCreateData = (overrides) => {
          const base = { ...bundleDataForDb, ...overrides };
          if (base.bundleType === "ai") base.maxBundles = 1;
          return { ...base, products: { create: validStaticProducts } };
        };

        const createdBundles = [];
        const baseTitleTrim = `${(bundleData?.title || "").trim()}`;

        for (let i = 0; i < countToCreate; i++) {
          const titleWithSuffix =
            countToCreate > 1 ? `${baseTitleTrim} (${i + 1}/${countToCreate})` : baseTitleTrim;

          let createdBundle;
          try {
            createdBundle = await prisma.bundle.create({
              data: makeCreateData({ title: titleWithSuffix }),
            });
          } catch (prismaErr) {
            if (isUnknownOptionKeysError(prismaErr)) {
              console.warn("Prisma client missing selectedBundleOptionKeys; run: npx prisma generate");
              const { selectedBundleOptionKeys: _skip, ...dataWithout } = bundleDataForDb;
              createdBundle = await prisma.bundle.create({
                data: { ...makeCreateData({ title: titleWithSuffix }), ...dataWithout },
              });
            } else throw prismaErr;
          }

          createdBundles.push(createdBundle);
        }

        const first = createdBundles[0];

        // Static: full Shopify setup for the single bundle, then open bundle editor.
        if (bundleTypeToCreate === "static") {
          const createdBundleWithProducts = await prisma.bundle.findUnique({
            where: { id: first.id },
            include: { products: true },
          });
          await createBundleDiscount(admin, createdBundleWithProducts);
          return redirect(`/bundle/${first.id}`);
        }

        // AI: finish only the first bundle in this request (avoids gateway timeout). Remaining rows
        // are completed via POST /api/bundle/process-ai-pending from bundle-collection/new.
        if (bundleTypeToCreate === "ai") {
          const firstWithProducts = await prisma.bundle.findUnique({
            where: { id: first.id },
            include: { products: true },
          });
          await createBundleDiscount(admin, firstWithProducts);

          const host =
            (typeof formData.get === "function" && formData.get("host")) ||
            new URL(request.url).searchParams.get("host") ||
            "";
          const hostSuffix = host ? `?host=${encodeURIComponent(host)}` : "";

          return json({
            success: true,
            message: "Bundle created",
            redirectUrl: `/bundle-collection/new${hostSuffix}`,
            aiBundleBatch: {
              firstTitle: firstWithProducts.title,
              remainingIds: countToCreate > 1 ? createdBundles.slice(1).map((b) => b.id) : [],
            },
          });
        }

        // Fallback for any other bundle type
        const fallbackWithProducts = await prisma.bundle.findUnique({
          where: { id: first.id },
          include: { products: true },
        });
        await createBundleDiscount(admin, fallbackWithProducts);
        return redirect(`/bundle/${first.id}`);
      }
    } catch (error) {
      console.error('Action error:', error);
      return json({ error: "Failed to save bundle" }, { status: 500 });
    }
  }

  console.warn('Invalid method:', method);
  return json({ error: "Invalid method" }, { status: 405 });
};

// ─── Price Summary Section ────────────────────────────────────────────────────
// Shown below BundlePreview: computes totals from selected bundle products and
// renders the Add to Cart / Subscribe buttons with correct prices.

function BundlePriceSummary({
  bundleType,
  products: bundleProducts = [],
  productDataa = [],
  savedAiProducts,          // existingBundle?.bundleAiProduct for AI bundles
  currency = "USD",
  discount2,
  discount3,
  discount4,
  subscribeEnabled,
  percentSavings,
  productPriceColor,
  productDiscountColor,
  productDiscountBg,
  buttonLabelColor,
  buttonBgLabelColor,
}) {
  // ── Compute totals ──────────────────────────────────────────────────────────
  const { totalOriginalPrice, totalDiscountedPrice } = (() => {

    // ── STATIC bundle: use bundleProducts + productDataa ────────────────────
    if (bundleType === "static") {
      const selected = (bundleProducts || []).filter((p) => p.productId);
      if (!selected.length) return { totalOriginalPrice: 0, totalDiscountedPrice: 0 };

      let originalSum = 0;
      let discountedSum = 0;

      for (const bp of selected) {
        const prodData = productDataa.find((d) => d.id === bp.productId);
        const basePrice = parseFloat(
          prodData?.variants?.[0]?.price ?? prodData?.price ?? 0
        );
        originalSum += basePrice;

        const disc = parseFloat(bp.discount) || 0;
        const discType = bp.discountType || "percent";

        let discountedPrice = basePrice;
        if (discType === "percent") {
          discountedPrice = basePrice * (1 - disc / 100);
        } else if (discType === "fixed") {
          discountedPrice = Math.max(0, basePrice - disc);
        }
        discountedSum += discountedPrice;
      }

      return { totalOriginalPrice: originalSum, totalDiscountedPrice: discountedSum };
    }

    // ── AI bundle: use savedAiProducts (products already saved in DB) ────────
    if (bundleType === "ai") {
      // savedAiProducts is an array of AI-generated product objects stored on the bundle.
      // Each item can have a `price` field or we match it from productDataa by shopifyId/id.
      const aiItems = Array.isArray(savedAiProducts) ? savedAiProducts : [];

      if (!aiItems.length) {
        // Fallback: try to derive from bundleProducts that have productId
        const selected = (bundleProducts || []).filter((p) => p.productId);
        if (!selected.length) return { totalOriginalPrice: 0, totalDiscountedPrice: 0 };

        let originalSum = 0;
        for (const bp of selected) {
          const prodData = productDataa.find((d) => d.id === bp.productId);
          originalSum += parseFloat(prodData?.variants?.[0]?.price ?? prodData?.price ?? 0);
        }

        const count = selected.length;
        let tierDiscount = 0;
        if (count >= 4 && discount4) tierDiscount = parseFloat(discount4);
        else if (count >= 3 && discount3) tierDiscount = parseFloat(discount3);
        else if (count >= 2 && discount2) tierDiscount = parseFloat(discount2);

        const discountedSum = tierDiscount > 0
          ? originalSum * (1 - tierDiscount / 100)
          : originalSum;

        return { totalOriginalPrice: originalSum, totalDiscountedPrice: discountedSum };
      }

      // Use savedAiProducts prices
      let originalSum = 0;
      for (const item of aiItems) {
        // item.price can be a number or string; also try matching productDataa
        const directPrice = parseFloat(item.price ?? 0);
        if (directPrice > 0) {
          originalSum += directPrice;
        } else {
          // Try to match from productDataa using shopifyId or id
          const matchId = item.shopifyId || item.id;
          const prodData = productDataa.find(
            (d) => d.id === matchId || d.id === item.productId
          );
          originalSum += parseFloat(prodData?.variants?.[0]?.price ?? prodData?.price ?? 0);
        }
      }

      const count = aiItems.length;
      let tierDiscount = 0;
      if (count >= 4 && discount4) tierDiscount = parseFloat(discount4);
      else if (count >= 3 && discount3) tierDiscount = parseFloat(discount3);
      else if (count >= 2 && discount2) tierDiscount = parseFloat(discount2);

      const discountedSum = tierDiscount > 0
        ? originalSum * (1 - tierDiscount / 100)
        : originalSum;

      return { totalOriginalPrice: originalSum, totalDiscountedPrice: discountedSum };
    }

    return { totalOriginalPrice: 0, totalDiscountedPrice: 0 };
  })();

  const hasDiscount = totalOriginalPrice > 0 && totalOriginalPrice > totalDiscountedPrice;
  const discountPercent = hasDiscount
    ? (((totalOriginalPrice - totalDiscountedPrice) / totalOriginalPrice) * 100).toFixed(0)
    : 0;

  const subscribePrice =
    totalDiscountedPrice > 0 && parseFloat(percentSavings) > 0
      ? totalDiscountedPrice - (totalDiscountedPrice * parseFloat(percentSavings)) / 100
      : null;

  const btnStyle = {
    backgroundColor: buttonBgLabelColor || "#bf0711",
    color: buttonLabelColor || "#ffffff",
    padding: "8px 16px",
    borderRadius: "6px",
    border: "none",
    fontSize: "14px",
    fontWeight: "500",
    cursor: "pointer",
    whiteSpace: "nowrap",
  };

  const badgeStyle = {
    backgroundColor: productDiscountBg || "#ff6b35",
    color: productDiscountColor || "#bf0711",
    padding: "2px 6px",
    borderRadius: "4px",
    fontSize: "12px",
    display: "inline-block",
    whiteSpace: "nowrap",
  };

  // ── Static: show only when products are selected ──────────────────────────
  if (bundleType === "static") {
    const hasSelected = (bundleProducts || []).filter((p) => p.productId).length > 0;
    if (!hasSelected) return null;

    if (totalDiscountedPrice <= 0) {
      return (
        <InlineStack gap="200" align="start">
          <ShimmerBox width="80px" height="24px" borderRadius="6px" />
          <ShimmerBox width="120px" height="36px" borderRadius="6px" />
        </InlineStack>
      );
    }

    return (
      <BlockStack gap="300">
        {/* Add to Cart row */}
        <InlineStack wrap={false} align="space-between" blockAlign="center">
          <Text variant="bodyLg" fontWeight="bold">
            <span style={{ color: productPriceColor }}>
              {formatPrice(totalDiscountedPrice, currency)}
            </span>
          </Text>
          {hasDiscount && <span style={badgeStyle}>{discountPercent}% Off</span>}
          <button style={btnStyle}>Add to cart</button>
        </InlineStack>

        {/* Subscribe row */}
        {subscribeEnabled !== "disable" && subscribePrice !== null && (
          <InlineStack wrap={false} gap="200" align="space-between" blockAlign="center">
            <Text variant="bodyLg" fontWeight="bold">
              <span style={{ color: productPriceColor }}>
                {formatPrice(subscribePrice, currency)}
              </span>
            </Text>
            <span style={badgeStyle}>{percentSavings}% Off</span>
            <button style={btnStyle}>Subscribe</button>
          </InlineStack>
        )}
      </BlockStack>
    );
  }

  // ── AI: show only when totalDiscountedPrice > 0 ───────────────────────────
  if (bundleType === "ai") {
    if (totalDiscountedPrice <= 0) return null;

    return (
      <BlockStack gap="300">
        {/* Add to Cart row */}
        <InlineStack wrap={false} gap="200" align="space-between" blockAlign="center">
          <Text variant="bodyLg" fontWeight="bold">
            <span style={{ color: productPriceColor }}>
              {formatPrice(totalDiscountedPrice, currency)}
            </span>
          </Text>
          {hasDiscount && <span style={badgeStyle}>{discountPercent}% Off</span>}
          <button style={btnStyle}>Add to cart</button>
        </InlineStack>

        {/* Subscribe row */}
        {subscribeEnabled !== "disable" && subscribePrice !== null && (
          <InlineStack wrap={false} gap="200" align="space-between" blockAlign="center">
            <Text variant="bodyLg" fontWeight="bold">
              <span style={{ color: productPriceColor }}>
                {formatPrice(subscribePrice, currency)}
              </span>
            </Text>
            <span style={badgeStyle}>{percentSavings}% Off</span>
            <button style={btnStyle}>Subscribe</button>
          </InlineStack>
        )}
      </BlockStack>
    );
  }

  return null;
}


// ─── Color Presets (standalone, shown below price summary in right column) ───

const PRESETS = [
  { name: "Green",   color: "#268E05", values: { cardBg: "#F9FFFA", cardBorder: "#A8D5A2", titleColor: "#00601e", subtitleColor: "#00601e", bundleLabelBg: "#E2F7DB", bundleLabelColor: "#1E7B00", productCardBg: "#F0F9ED", productCardBorder: "#A8D5A2", productLabelColor: "#2A9A10", productPriceColor: "#00601e", productDiscountColor: "#1C7510", productDiscountBg: "#E2F7DB", productDiscountPriceColor: "#1C7510", freeShippingCardBg: "#E2F7DB", freeShippingLabelColor: "#1E7B00", freeGiftLabelColor: "#2A9A10", freeGiftCardBg: "#F0F9ED", freeGiftCardBorder: "#A8D5A2", buttonLabelColor: "#FFFFFF", buttonBgLabelColor: "#268E05" } },
  { name: "Red",     color: "#E20000", values: { cardBg: "#FFF9F9", cardBorder: "#D4A5A5", titleColor: "#8B0000", subtitleColor: "#8B0000", bundleLabelBg: "#EBD4D3", bundleLabelColor: "#B91C1C", productCardBg: "#F5E8E7", productCardBorder: "#D4A5A5", productLabelColor: "#DC2626", productPriceColor: "#8B0000", productDiscountColor: "#B91C1C", productDiscountBg: "#EBD4D3", productDiscountPriceColor: "#B91C1C", freeShippingCardBg: "#EBD4D3", freeShippingLabelColor: "#B91C1C", freeGiftLabelColor: "#DC2626", freeGiftCardBg: "#F5E8E7", freeGiftCardBorder: "#D4A5A5", buttonLabelColor: "#FFFFFF", buttonBgLabelColor: "#E20000" } },
  { name: "Purple",  color: "#DD0BDD", values: { cardBg: "#FDF9FF", cardBorder: "#E1BEE7", titleColor: "#7B1FA2", subtitleColor: "#7B1FA2", bundleLabelBg: "#FFE2FF", bundleLabelColor: "#BA68C8", productCardBg: "#FFF0FF", productCardBorder: "#E1BEE7", productLabelColor: "#CE93D8", productPriceColor: "#7B1FA2", productDiscountColor: "#BA68C8", productDiscountBg: "#FFE2FF", productDiscountPriceColor: "#BA68C8", freeShippingCardBg: "#FFE2FF", freeShippingLabelColor: "#BA68C8", freeGiftLabelColor: "#CE93D8", freeGiftCardBg: "#FFF0FF", freeGiftCardBorder: "#E1BEE7", buttonLabelColor: "#FFFFFF", buttonBgLabelColor: "#DD0BDD" } },
  { name: "Grey",    color: "#919191", values: { cardBg: "#F9F9F9", cardBorder: "#BDBDBD", titleColor: "#424242", subtitleColor: "#424242", bundleLabelBg: "#EBEBEB", bundleLabelColor: "#757575", productCardBg: "#F5F5F5", productCardBorder: "#BDBDBD", productLabelColor: "#9E9E9E", productPriceColor: "#424242", productDiscountColor: "#757575", productDiscountBg: "#EBEBEB", productDiscountPriceColor: "#757575", freeShippingCardBg: "#EBEBEB", freeShippingLabelColor: "#757575", freeGiftLabelColor: "#9E9E9E", freeGiftCardBg: "#F5F5F5", freeGiftCardBorder: "#BDBDBD", buttonLabelColor: "#FFFFFF", buttonBgLabelColor: "#919191" } },
  { name: "Blue",    color: "#0094D6", values: { cardBg: "#F9FCFF", cardBorder: "#BBDEFB", titleColor: "#1565C0", subtitleColor: "#1565C0", bundleLabelBg: "#E3F2FD", bundleLabelColor: "#1976D2", productCardBg: "#F0F9FF", productCardBorder: "#BBDEFB", productLabelColor: "#2196F3", productPriceColor: "#1565C0", productDiscountColor: "#1976D2", productDiscountBg: "#E3F2FD", productDiscountPriceColor: "#1976D2", freeShippingCardBg: "#E3F2FD", freeShippingLabelColor: "#1976D2", freeGiftLabelColor: "#2196F3", freeGiftCardBg: "#F0F9FF", freeGiftCardBorder: "#BBDEFB", buttonLabelColor: "#FFFFFF", buttonBgLabelColor: "#0094D6" } },
  { name: "Magenta", color: "#A200F8", values: { cardBg: "#FDF9FF", cardBorder: "#E1BEE7", titleColor: "#7B1FA2", subtitleColor: "#7B1FA2", bundleLabelBg: "#F3E5F5", bundleLabelColor: "#9C27B0", productCardBg: "#FEF0F8", productCardBorder: "#E1BEE7", productLabelColor: "#BA68C8", productPriceColor: "#7B1FA2", productDiscountColor: "#9C27B0", productDiscountBg: "#F3E5F5", productDiscountPriceColor: "#9C27B0", freeShippingCardBg: "#F3E5F5", freeShippingLabelColor: "#9C27B0", freeGiftLabelColor: "#BA68C8", freeGiftCardBg: "#FEF0F8", freeGiftCardBorder: "#E1BEE7", buttonLabelColor: "#FFFFFF", buttonBgLabelColor: "#A200F8" } },
  { name: "Orange",  color: "#E27900", values: { cardBg: "#FFF9F0", cardBorder: "#FFCC80", titleColor: "#BF360C", subtitleColor: "#BF360C", bundleLabelBg: "#FFE6C9", bundleLabelColor: "#F57C00", productCardBg: "#FFF4E6", productCardBorder: "#FFCC80", productLabelColor: "#FF9800", productPriceColor: "#BF360C", productDiscountColor: "#F57C00", productDiscountBg: "#FFE6C9", productDiscountPriceColor: "#F57C00", freeShippingCardBg: "#FFE6C9", freeShippingLabelColor: "#F57C00", freeGiftLabelColor: "#FF9800", freeGiftCardBg: "#FFF4E6", freeGiftCardBorder: "#FFCC80", buttonLabelColor: "#FFFFFF", buttonBgLabelColor: "#E27900" } },
];

function ColorPresets({
  setCardBg, setCardBorder, setTitleColor, setSubtitleColor,
  setBundleLabelBg, setBundleLabelColor,
  setProductCardBg, setProductCardBorder, setProductLabelColor, setProductPriceColor,
  setProductDiscountColor, setProductDiscountBg, setProductDiscountPriceColor,
  setFreeShippingCardBg, setFreeShippingLabelColor,
  setFreeGiftLabelColor, setFreeGiftCardBg, setFreeGiftCardBorder,
  setButtonLabelColor, setButtonBgLabelColor,
}) {
  const setterMap = {
    cardBg: setCardBg, cardBorder: setCardBorder, titleColor: setTitleColor,
    subtitleColor: setSubtitleColor, bundleLabelBg: setBundleLabelBg,
    bundleLabelColor: setBundleLabelColor, productCardBg: setProductCardBg,
    productCardBorder: setProductCardBorder, productLabelColor: setProductLabelColor,
    productPriceColor: setProductPriceColor, productDiscountColor: setProductDiscountColor,
    productDiscountBg: setProductDiscountBg, productDiscountPriceColor: setProductDiscountPriceColor,
    freeShippingCardBg: setFreeShippingCardBg, freeShippingLabelColor: setFreeShippingLabelColor,
    freeGiftLabelColor: setFreeGiftLabelColor, freeGiftCardBg: setFreeGiftCardBg,
    freeGiftCardBorder: setFreeGiftCardBorder, buttonLabelColor: setButtonLabelColor,
    buttonBgLabelColor: setButtonBgLabelColor,
  };

  const applyPreset = (preset) => {
    Object.entries(preset.values).forEach(([key, val]) => {
      if (setterMap[key]) setterMap[key](val);
    });
  };

  return (
    <Box
      padding="400"
      background="bg-surface"
      borderRadius="300"
      borderWidth="025"
      borderColor="border"
    >
      <BlockStack gap="300">
        <Text variant="headingSm" as="h6">Color Presets</Text>
        <InlineStack gap="300" wrap={false}>
          {PRESETS.map((preset) => (
            <div
              key={preset.name}
              title={preset.name}
              onClick={() => applyPreset(preset)}
              style={{
                backgroundColor: preset.color,
                width: "28px",
                height: "28px",
                borderRadius: "50%",
                cursor: "pointer",
                border: "2px solid #e1e3e5",
                flexShrink: 0,
                transition: "transform 0.15s",
              }}
              onMouseEnter={e => e.currentTarget.style.transform = "scale(1.2)"}
              onMouseLeave={e => e.currentTarget.style.transform = "scale(1)"}
            />
          ))}
        </InlineStack>
      </BlockStack>
    </Box>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function BundleEditor() {
  const { products, existingBundle, shopPlan = { plan: "free", canUseAi: false }, getProduct, shopCurrency = 'USD', shop } = useLoaderData();
  const [productDataa, setProductDataa] = useState(getProduct);
  const actionData = useActionData();
  const [showBanner, setShowBanner] = useState(true);
  const [optionsValidationError, setOptionsValidationError] = useState(null);
  const navigate = useNavigate();
  const submit = useSubmit();
  const navigation = useNavigation();
  const params = useParams();
  const isSaving = navigation.state === "submitting";
  const [productCache, setProductCache] = useState(new Map());

  const {
    formTitle, setFormTitle,
    subtitle, setSubtitle,
    status, setStatus,
    startDate, setStartDate,
    endDate, setEndDate,
    bundleType, setBundleType,
    freeShippingEnabled, setFreeShippingEnabled,
    subscribeEnabled, setSubscribeEnabled,
    percentSavings, setPercentSavings,
    labelOption, setLabelOption,
    customLabel, setCustomLabel,
    placement, setPlacement,
    selectedItems, setSelectedItems,
    strategies, setStrategies,
    maxBundles, setMaxBundles,
    discount2, setDiscount2,
    discount3, setDiscount3,
    discount4, setDiscount4,
    freeGiftEnabled, setFreeGiftEnabled,
    giftSearch, setGiftSearch,
    giftOptions, setGiftOptions,
    loadingGiftOptions, setLoadingGiftOptions,
    selectedGiftId, setSelectedGiftId,
    freeGift, setFreeGift,
    products: bundleProducts, setProducts,
    selectedBundleOptionKeys, setSelectedBundleOptionKeys,
    bundleImageUrls, setBundleImageUrls,
    cardBg, setCardBg,
    cardBorder, setCardBorder,
    titleColor, setTitleColor,
    subtitleColor, setSubtitleColor,
    bundleLabelBg, setBundleLabelBg,
    bundleLabelColor, setBundleLabelColor,
    productCardBg, setProductCardBg,
    productCardBorder, setProductCardBorder,
    productLabelColor, setProductLabelColor,
    productPriceColor, setProductPriceColor,
    productDiscountColor, setProductDiscountColor,
    productDiscountBg, setProductDiscountBg,
    productDiscountPriceColor, setProductDiscountPriceColor,
    freeShippingCardBg, setFreeShippingCardBg,
    freeShippingLabelColor, setFreeShippingLabelColor,
    freeGiftLabelColor, setFreeGiftLabelColor,
    freeGiftCardBg, setFreeGiftCardBg,
    freeGiftCardBorder, setFreeGiftCardBorder,
    buttonLabelColor, setButtonLabelColor,
    buttonBgLabelColor, setButtonBgLabelColor,
    modalOpen, setModalOpen,
    deleteIndex, setDeleteIndex,
  } = useBundleForm(existingBundle, products);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const host =
        new URLSearchParams(window.location.search).get("host") ||
        sessionStorage.getItem("shopify-host") ||
        window.__SHOPIFY_HOST__;

      const app = createApp({
        apiKey: import.meta.env.VITE_SHOPIFY_API_KEY,
        host,
        forceRedirect: true
      });

      window.shopifyApp = app;
    }
  }, []);

  useEffect(() => {
    if (actionData) {
      if (actionData.success && actionData.redirectUrl) {
        setModalOpen(false);
        const batch = actionData.aiBundleBatch;
        if (batch && typeof batch === "object") {
          navigate(actionData.redirectUrl, {
            replace: false,
            state: {
              aiFirstBundleTitle: batch.firstTitle,
              aiBatchRemainingIds: Array.isArray(batch.remainingIds) ? batch.remainingIds : [],
            },
          });
        } else {
          navigate(actionData.redirectUrl);
        }
        return;
      }
      setShowBanner(true);
      const timeout = setTimeout(() => setShowBanner(false), 5000);
      return () => clearTimeout(timeout);
    }
  }, [actionData, navigate]);

  const getProductById = async (id) => {
    if (id === 'random') {
      const randomIndex = Math.floor(Math.random() * productDataa.length);
      return productDataa[randomIndex];
    }
    return productDataa.find(p => p.id === id);
  };

  const handleProductSearch = async (query, productIndex) => {
    if (!query || query.length < 2) {
      setProducts(prev => prev.map((p, i) =>
        i === productIndex ? { ...p, suggestions: [], loading: false } : p
      ));
      return;
    }

    setProducts(prev => prev.map((p, i) =>
      i === productIndex ? { ...p, loading: true } : p
    ));

    try {
      const suggestions = await fetchProductSuggestions(query, products);
      setProducts(prev => prev.map((p, i) =>
        i === productIndex ? { ...p, suggestions, loading: false } : p
      ));
    } catch (error) {
      console.error('Error fetching suggestions:', error);
      setProducts(prev => prev.map((p, i) =>
        i === productIndex ? { ...p, suggestions: [], loading: false } : p
      ));
    }
  };

  const handleGiftSearch = async (query) => {
    setGiftSearch(query);
    if (!query || query.length < 2) {
      setGiftOptions([]);
      return;
    }
    setLoadingGiftOptions(true);
    const suggestions = await fetchProductSuggestions(query, products);
    setGiftOptions(suggestions);
    setLoadingGiftOptions(false);
  };

  const handleSubmit = () => {
    setOptionsValidationError(null);
    if (bundleType === "static" && (bundleProducts || []).length > 0) {
      const allKeys = [];
      for (const p of bundleProducts) {
        if (!p.productId) continue;
        const prod = (productDataa || []).find((d) => d.id === p.productId);
        const name = p.name || prod?.title || "Product";
        (prod?.options || []).forEach((opt) => allKeys.push(`${name} - ${opt.name}`));
      }
      if (allKeys.length > 3) {
        const selected = selectedBundleOptionKeys || [];
        if (selected.length !== 3) {
          setOptionsValidationError(`You have ${allKeys.length} variant options. Shopify allows max 3. Choose exactly 3 in the section below. (${selected.length}/3 selected)`);
          return;
        }
      }
      for (const p of bundleProducts) {
        if (!p.productId) continue;
        const prod = (productDataa || []).find((d) => d.id === p.productId);
        const optCount = prod?.options?.length ?? 0;
        const selected = (p.selectedOptionNames || []);
        if (optCount > 3 && selected.length !== 3) {
          setOptionsValidationError(`Choose exactly 3 options for "${p.name || prod?.title}". Currently ${selected.length}/3 selected.`);
          return;
        }
      }
    }

    const formData = createFormData({
      formTitle,
      subtitle,
      status,
      startDate,
      endDate,
      bundleType,
      freeShippingEnabled,
      subscribeEnabled,
      percentSavings,
      labelOption,
      customLabel,
      placement,
      selectedItems,
      strategies,
      maxBundles,
      discount2,
      discount3,
      discount4,
      freeGiftEnabled,
      selectedGiftId,
      products: bundleProducts,
      selectedBundleOptionKeys: selectedBundleOptionKeys || [],
      bundleImageUrls: bundleImageUrls || [],
      cardBg,
      cardBorder,
      titleColor,
      subtitleColor,
      bundleLabelBg,
      bundleLabelColor,
      productCardBg,
      productCardBorder,
      productLabelColor,
      productPriceColor,
      productDiscountColor,
      productDiscountBg,
      productDiscountPriceColor,
      freeShippingCardBg,
      freeShippingLabelColor,
      freeGiftLabelColor,
      freeGiftCardBg,
      freeGiftCardBorder,
      buttonLabelColor,
      buttonBgLabelColor,
    }, shop);

    if (existingBundle) {
      formData.set("id", existingBundle.id.toString());
    }
    if (typeof window !== "undefined") {
      const host =
        new URLSearchParams(window.location.search).get("host") ||
        sessionStorage.getItem("shopify-host") ||
        window.__SHOPIFY_HOST__;
      if (host) formData.append("host", host);
    }
    submit(formData, { method: existingBundle ? "PUT" : "POST" });
  };

  const handleDelete = () => {
    if (existingBundle) {
      const formData = new FormData();
      formData.append("bundleId", existingBundle.id.toString());
      submit(formData, { method: "DELETE" });
    }
  };

  const openResourcePicker = () => {
    if (!window.shopifyApp) return;
    try {
      const host =
        new URLSearchParams(window.location.search).get("host") ||
        sessionStorage.getItem("shopify-host") ||
        window.__SHOPIFY_HOST__;

      const app = createApp({
        apiKey: import.meta.env.VITE_SHOPIFY_API_KEY,
        host,
        forceRedirect: true,
      });

      let resourceType = ResourcePicker.ResourceType.Product;
      if (placement === "selectedCollections") {
        resourceType = ResourcePicker.ResourceType.Collection;
      }

      const baseOptions = { showVariants: false };
      let parsedSelectedItems = selectedItems;
      if (typeof selectedItems === "string") {
        try {
          parsedSelectedItems = JSON.parse(selectedItems);
        } catch (error) {
          console.error("Failed to parse selectedItems:", error);
          parsedSelectedItems = [];
        }
      }

      const formattedSelectedItems = Array.isArray(parsedSelectedItems)
        ? parsedSelectedItems
            .map((item) => {
              if (typeof item === "string") return { id: item };
              if (item && item.id) return { id: item.id };
              return null;
            })
            .filter(Boolean)
        : [];

      let initialSelectionIds = [];
      if (existingBundle?.placement === placement && formattedSelectedItems.length > 0) {
        initialSelectionIds = formattedSelectedItems;
      }

      const pickerOptions = { ...baseOptions };
      if (initialSelectionIds.length > 0) pickerOptions.initialSelectionIds = initialSelectionIds;

      const picker = ResourcePicker.create(app, { resourceType, options: pickerOptions });

      picker.subscribe(ResourcePicker.Action.SELECT, ({ selection }) => {
        const formatted = selection.map((item) => item.id);
        setSelectedItems(formatted);
        initialSelectionIds = formatted;
      });

      picker.dispatch(ResourcePicker.Action.OPEN);
    } catch (error) {
      console.error("Error opening resource picker:", error);
    }
  };

  const isEditing = params.title && params.title !== 'new';
  const pageTitle = isEditing ? `Edit Bundle: ${formTitle}` : 'Create New Bundle';

  const selectedBundleProducts = (bundleProducts || []).filter((p) => p.productId);
  const selectedCount = selectedBundleProducts.length;
  const totalVariants = selectedBundleProducts.reduce((sum, p) => {
    const prod = (productDataa || []).find((d) => d.id === p.productId);
    return sum + (prod?.variants?.length ?? 0);
  }, 0);
  const maxOptions = selectedBundleProducts.length > 0
    ? Math.max(
        ...selectedBundleProducts.map((p) => {
          const prod = (productDataa || []).find((d) => d.id === p.productId);
          return prod?.options?.length ?? 0;
        })
      )
    : 0;
  const titleWithVariantCount =
    selectedCount > 0
      ? `${pageTitle} — ${selectedCount} product${selectedCount !== 1 ? "s" : ""}, ${totalVariants} variant${totalVariants !== 1 ? "s" : ""}, ${maxOptions} option${maxOptions !== 1 ? "s" : ""}`
      : pageTitle;

  return (
    <Page
      title={titleWithVariantCount}
      backAction={{ content: 'Bundles', onAction: () => navigate('/bundle-collection/new') }}
      primaryAction={{
        content: isEditing ? 'Update Bundle' : 'Create Bundle',
        onAction: handleSubmit,
        loading: isSaving,
        disabled: !formTitle.trim() || isSaving
      }}
      secondaryActions={isEditing ? [
        {
          content: 'Delete Bundle',
          destructive: true,
          onAction: () => setModalOpen(true)
        }
      ] : []}
    >
      <Layout>
        {optionsValidationError && (
          <Layout.Section>
            <Banner tone="warning" title="Options required">
              <p>{optionsValidationError}</p>
            </Banner>
          </Layout.Section>
        )}
        {actionData?.error && (
          <Layout.Section>
            <Banner status="critical" title="Error">
              <p>{actionData.error}</p>
            </Banner>
          </Layout.Section>
        )}
        {actionData?.errors?.plan && (
          <Layout.Section>
            <Banner tone="warning" title="Pro plan required">
              <p>{actionData.errors.plan}</p>
            </Banner>
          </Layout.Section>
        )}
        {actionData?.errors && Object.keys(actionData.errors).filter(k => k !== 'plan').length > 0 && (
          <Layout.Section>
            <Banner tone="critical" title="Please fix the following errors">
              <BlockStack gap="200">
                {Object.entries(actionData.errors)
                  .filter(([key]) => key !== 'plan')
                  .map(([key, msg]) => (
                    <p key={key}>{msg}</p>
                  ))}
              </BlockStack>
            </Banner>
          </Layout.Section>
        )}
        {actionData?.success && (
          <Layout.Section>
            <Banner hideIcon="true" tone="success">
              <p>{actionData.message}</p>
            </Banner>
          </Layout.Section>
        )}

        <Layout.Section oneHalf>
          <BlockStack gap="500">
            <BundleDetails
              title={formTitle}
              setTitle={setFormTitle}
              subtitle={subtitle}
              setSubtitle={setSubtitle}
            />

            <BundleStatus
              status={status}
              setStatus={setStatus}
              startDate={startDate}
              setStartDate={setStartDate}
              endDate={endDate}
              setEndDate={setEndDate}
              startDateError={actionData?.errors?.startDate}
              endDateError={actionData?.errors?.endDate}
            />
            <BundleTypeSelector
              bundleType={bundleType}
              setBundleType={setBundleType}
              shopPlan={shopPlan}
              isEdit={isEditing}
              existingBundle={existingBundle}
            />

            {bundleType === "ai" && (
              <>
                <AIBundleConfig
                  placement={placement}
                  setPlacement={setPlacement}
                  selectedItems={selectedItems}
                  openResourcePicker={openResourcePicker}
                  strategies={strategies}
                  setStrategies={setStrategies}
                  maxBundles={maxBundles}
                  setMaxBundles={setMaxBundles}
                  discount2={discount2}
                  setDiscount2={setDiscount2}
                  discount3={discount3}
                  setDiscount3={setDiscount3}
                  discount4={discount4}
                  setDiscount4={setDiscount4}
                />
                <MultiImagePickerCard
                  label="Bundle product images"
                  value={bundleImageUrls}
                  onChange={setBundleImageUrls}
                  helpText="Images shown on the bundle product in Shopify Admin."
                  maxImages={10}
                />
              </>
            )}

            {bundleType === "static" && (
              <>
                <StaticBundleConfig
                  products={bundleProducts}
                  setProducts={setProducts}
                  onProductSearch={handleProductSearch}
                  allProducts={products}
                  fullProductData={productDataa}
                  selectedBundleOptionKeys={selectedBundleOptionKeys}
                  setSelectedBundleOptionKeys={setSelectedBundleOptionKeys}
                />
                <MultiImagePickerCard
                  label="Bundle product images"
                  value={bundleImageUrls}
                  onChange={setBundleImageUrls}
                  helpText="Images shown on the bundle product in Shopify Admin. Upload, select from library, or add by URL."
                  maxImages={10}
                />
              </>
            )}

            {bundleType !== "ai" && (
              <FreeGiftConfig
                enabled={freeGiftEnabled}
                setEnabled={setFreeGiftEnabled}
                giftSearch={giftSearch}
                onGiftSearch={handleGiftSearch}
                giftOptions={giftOptions}
                loadingOptions={loadingGiftOptions}
                selectedGift={freeGift}
                onGiftSelect={(gift) => {
                  setFreeGift(gift);
                  setSelectedGiftId([gift.id]);
                  setGiftSearch(gift.title);
                  setGiftOptions([]);
                }}
              />
            )}

            <FreeShippingConfig
              enabled={freeShippingEnabled}
              setEnabled={setFreeShippingEnabled}
            />

            <SubscriptionConfig
              enabled={subscribeEnabled}
              setEnabled={setSubscribeEnabled}
              percentSavings={percentSavings}
              setPercentSavings={setPercentSavings}
            />

            <LabelConfig
              labelOption={labelOption}
              setLabelOption={setLabelOption}
              customLabel={customLabel}
              setCustomLabel={setCustomLabel}
            />
            <BundleColorSection
              cardBg={cardBg} setCardBg={setCardBg}
              cardBorder={cardBorder} setCardBorder={setCardBorder}
              titleColor={titleColor} setTitleColor={setTitleColor}
              subtitleColor={subtitleColor} setSubtitleColor={setSubtitleColor}
              bundleLabelBg={bundleLabelBg} setBundleLabelBg={setBundleLabelBg}
              bundleLabelColor={bundleLabelColor} setBundleLabelColor={setBundleLabelColor}
              productCardBg={productCardBg} setProductCardBg={setProductCardBg}
              productCardBorder={productCardBorder} setProductCardBorder={setProductCardBorder}
              productLabelColor={productLabelColor} setProductLabelColor={setProductLabelColor}
              productPriceColor={productPriceColor} setProductPriceColor={setProductPriceColor}
              productDiscountColor={productDiscountColor} setProductDiscountColor={setProductDiscountColor}
              productDiscountBg={productDiscountBg} setProductDiscountBg={setProductDiscountBg}
              productDiscountPriceColor={productDiscountPriceColor} setProductDiscountPriceColor={setProductDiscountPriceColor}
              freeShippingCardBg={freeShippingCardBg} setFreeShippingCardBg={setFreeShippingCardBg}
              freeShippingLabelColor={freeShippingLabelColor} setFreeShippingLabelColor={setFreeShippingLabelColor}
              freeGiftLabelColor={freeGiftLabelColor} setFreeGiftLabelColor={setFreeGiftLabelColor}
              freeGiftCardBg={freeGiftCardBg} setFreeGiftCardBg={setFreeGiftCardBg}
              freeGiftCardBorder={freeGiftCardBorder} setFreeGiftCardBorder={setFreeGiftCardBorder}
              buttonLabelColor={buttonLabelColor} setButtonLabelColor={setButtonLabelColor}
              buttonBgLabelColor={buttonBgLabelColor} setButtonBgLabelColor={setButtonBgLabelColor}
              bundleType={bundleType}
            />

          </BlockStack>
        </Layout.Section>

        {/* ── Right column: Preview only ── */}
        <Layout.Section variant="oneThird" style={{ position: "sticky", top: 0, maxWidth: "40%" }}>
          <BlockStack gap="500">
            <BundlePreview
              currency={shopCurrency}
              title={formTitle}
              subtitle={subtitle}
              bundleType={bundleType}
              placement={placement}
              selectedItems={selectedItems}
              strategies={strategies}
              maxBundles={maxBundles}
              discount2={discount2}
              discount3={discount3}
              discount4={discount4}
              freeGiftEnabled={freeGiftEnabled}
              selectedGift={freeGift}
              freeShippingEnabled={freeShippingEnabled}
              freeShippingCardBg={freeShippingCardBg}
              freeShippingLabelColor={freeShippingLabelColor}
              subscribeEnabled={subscribeEnabled}
              percentSavings={percentSavings}
              customLabel={customLabel}
              labelOption={labelOption}
              cardBg={cardBg}
              cardBorder={cardBorder}
              titleColor={titleColor}
              subtitleColor={subtitleColor}
              bundleLabelBg={bundleLabelBg}
              bundleLabelColor={bundleLabelColor}
              productCardBg={productCardBg}
              productCardBorder={productCardBorder}
              productLabelColor={productLabelColor}
              productPriceColor={productPriceColor}
              productDiscountColor={productDiscountColor}
              productDiscountBg={productDiscountBg}
              productDiscountPriceColor={productDiscountPriceColor}
              freeGiftLabelColor={freeGiftLabelColor}
              freeGiftCardBg={freeGiftCardBg}
              freeGiftCardBorder={freeGiftCardBorder}
              buttonLabelColor={buttonLabelColor}
              buttonBgLabelColor={buttonBgLabelColor}
              products={bundleProducts}
              getProductById={getProductById}
              savedAiProducts={existingBundle?.bundleType === 'ai' ? existingBundle?.bundleAiProduct : undefined}
              // Create-time: keep live AI preview + rotation ON (as before).
              // Edit/update-time: lock preview to saved AI-selected products (no auto changes).
              disableAiRotation={Boolean(existingBundle) && bundleType === 'ai'}
            />

            {/* ── Price Summary ── */}
            <BundlePriceSummary
              bundleType={bundleType}
              products={bundleProducts}
              productDataa={productDataa}
              savedAiProducts={existingBundle?.bundleType === 'ai' ? existingBundle?.bundleAiProduct : undefined}
              currency={shopCurrency}
              discount2={discount2}
              discount3={discount3}
              discount4={discount4}
              subscribeEnabled={subscribeEnabled}
              percentSavings={percentSavings}
              productPriceColor={productPriceColor}
              productDiscountColor={productDiscountColor}
              productDiscountBg={productDiscountBg}
              buttonLabelColor={buttonLabelColor}
              buttonBgLabelColor={buttonBgLabelColor}
            />

            {/* ── Color Presets (below price summary) ── */}
            <ColorPresets
              setCardBg={setCardBg}
              setCardBorder={setCardBorder}
              setTitleColor={setTitleColor}
              setSubtitleColor={setSubtitleColor}
              setBundleLabelBg={setBundleLabelBg}
              setBundleLabelColor={setBundleLabelColor}
              setProductCardBg={setProductCardBg}
              setProductCardBorder={setProductCardBorder}
              setProductLabelColor={setProductLabelColor}
              setProductPriceColor={setProductPriceColor}
              setProductDiscountColor={setProductDiscountColor}
              setProductDiscountBg={setProductDiscountBg}
              setProductDiscountPriceColor={setProductDiscountPriceColor}
              setFreeShippingCardBg={setFreeShippingCardBg}
              setFreeShippingLabelColor={setFreeShippingLabelColor}
              setFreeGiftLabelColor={setFreeGiftLabelColor}
              setFreeGiftCardBg={setFreeGiftCardBg}
              setFreeGiftCardBorder={setFreeGiftCardBorder}
              setButtonLabelColor={setButtonLabelColor}
              setButtonBgLabelColor={setButtonBgLabelColor}
            />
          </BlockStack>
        </Layout.Section>
      </Layout>

      <DeleteConfirmationModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onConfirm={handleDelete}
        bundleTitle={formTitle}
      />
    </Page>
  );
}