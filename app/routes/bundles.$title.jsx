// // app/routes/bundles.$title.jsx
// import { useEffect, useState } from "react";
// import { json, redirect } from "@remix-run/node";
// import { useNavigate, useParams, useLoaderData, useActionData, useSubmit, Form } from "@remix-run/react";
// import shopify from "../shopify.server";
// import { BundleColorSection } from "../components/BundleColorSection";
// import { BundlePreview } from "../components/BundleForm/BundlePreview";
// import createApp from '@shopify/app-bridge';
// import { ResourcePicker } from '@shopify/app-bridge/actions';
// import prisma from "../db.server";
// import {
//   Page,
//   Layout,
//   Text,
//   Card,
//   Button,
//   BlockStack,
//   Box,
//   InlineStack,
//   TextField,
//   Divider,
//   RadioButton,
//   Checkbox,
//   Autocomplete,
//   Tooltip,
//   Modal,
//   Banner,
//   InlineError,
// } from "@shopify/polaris";

// const ICON_URLS = {
//   plus: "/icons/plus.png",
//   search: "/icons/search.png",
//   edit: "/icons/edit.png",
//   analytics: "/icons/analytics.png",
//   delete: "/icons/delete.png",
//   info: "/icons/info.png",
//   bundleIcon: "/icons/bundle.png",
//   break: "/icons/break.png",
// };

// const AI_STRATEGIES = [
//   { label: 'Related (Cross sell within collection)', value: 'related' },
//   { label: 'Recently viewed (personalized bundles)', value: 'recently_viewed' },
//   { label: 'Frequently bought together', value: 'fbt' },
//   { label: 'Trending products', value: 'trending' },
// ];


// export async function loader({ request, params }) {
//   const { admin, session } = await shopify.authenticate.admin(request);
//   const shop = session?.shop;
//   if (!shop) {
//     throw new Response("Shop not found", { status: 401 });
//   }
//   const { title } = params;
//   const url = new URL(request.url);
//   const search = url.searchParams.get("q") || "";
//   // console.log("Available Prisma models:", prisma);
//   // If editing, fetch existing bundle data
//   let existingBundle = null;
//   console.log('title--->', title);
//   if (title && title !== "new") {
//     const decodedTitle = decodeURIComponent(title);
//     existingBundle = await prisma.bundle.findFirst({
//       where: { title: decodedTitle, shop },include: {
//         products: true,
//       },
//     });
//   }

//   console.log('titlexistingBundlee--->', existingBundle);

//   // Fetch products for search
//   const response = await admin.graphql(`
//     {
//       products(first: 100, query: "${search}") {
//         nodes {
//           id
//           title
//           variants(first: 1) {
//             nodes {
//               availableForSale
//             }
//           }
//         }
//       }
//     }
//   `);

//   const parsed = await response.json();
//   const products = parsed.data.products.nodes.map((p) => ({
//     id: p.id,
//     title: p.title,
//     available: p.variants.nodes[0]?.availableForSale || false,
//   }));

//   // Fetch shop currency for preview
//   let shopCurrency = 'USD';
//   try {
//     const shopResp = await admin.graphql(`query { shop { currencyCode } }`);
//     const shopData = await shopResp.json();
//     shopCurrency = shopData?.data?.shop?.currencyCode || 'USD';
//   } catch (e) {
//     console.warn('Could not fetch shop currency:', e);
//   }

//   return json({
//     products,
//     existingBundle,
//     isEdit: title && title !== "new",
//     shopCurrency,
//     shop,
//   });
// }

// export async function action({ request, params }) {
//   const { admin, session } = await shopify.authenticate.admin(request);
//   const shop = session?.shop;
//   if (!shop) {
//     return json({ error: "Shop not found" }, { status: 401 });
//   }
//   const formData = await request.formData();
//   const { title: urlTitle } = params;

//   // Extract form data
//   const title = formData.get("title");
//   const subtitle = formData.get("subtitle");
//   const status = formData.get("status") || "Active";
//   const startDate = formData.get("startDate") || null;
//   const endDate = formData.get("endDate") || null;
//   const bundleType = formData.get("bundleType");
//   const labelOption = formData.get("labelOption") || null;
//   const customLabel = formData.get("customLabel") || null;
//   const freeShipping = formData.get("freeShipping") === "on";
//   const freeGiftEnabled = formData.get("freeGiftEnabled") === "on";
//   const freeGiftId = formData.get("freeGiftId") || null;
//   const subscribeEnabled = formData.get("subscribeEnabled") === "enable";
//   const percentSavings = parseFloat(formData.get("percentSavings") || "0");
//   const placement = formData.get("placement") || null;
//   const maxBundles = parseInt(formData.get("maxBundles") || "0", 10);
//   const discount2 = parseFloat(formData.get("discount2") || "0");
//   const discount3 = parseFloat(formData.get("discount3") || "0");
//   const discount4 = parseFloat(formData.get("discount4") || "0");
//   const aiStrategies =  formData.getAll("strategies");

//   // Extract color data
//   const colorSettings = {
//     cardBg: formData.get("cardBg") || "#ffffff",
//     cardBorder: formData.get("cardBorder") || "#e1e3e5",
//     titleColor: formData.get("titleColor") || "#202223",
//     subtitleColor: formData.get("subtitleColor") || "#6d7175",
//     productCardBg: formData.get("productCardBg") || "#ffffff",
//     productCardBorder: formData.get("productCardBorder") || "#e1e3e5",
//     productLabelColor: formData.get("productLabelColor") || "#202223",
//     productPriceColor: formData.get("productPriceColor") || "#202223",
//     productDiscountColor: formData.get("productDiscountColor") || "#bf0711",
//     productDiscountBg: formData.get("productDiscountBg") || "#ff6b35",
//     productDiscountPriceColor: formData.get("productDiscountPriceColor") || "#bf0711",
//     freeGiftLabelColor: formData.get("freeGiftLabelColor") || "#008060",
//     freeGiftCardBg: formData.get("freeGiftCardBg") || "#008060",
//     freeGiftCardBorder: formData.get("freeGiftCardBorder") || "#e1e3e5",
//     buttonLabelColor: formData.get("buttonLabelColor") || "#ffffff",
//     buttonBgLabelColor: formData.get("buttonBgLabelColor") || "#bf0711",
//     bundleLabelBg: formData.get("bundleLabelBg") || "#ff6b35",
//     bundleLabelColor: formData.get("bundleLabelColor") || "#ffffff",
//   };

//   const products = JSON.parse(formData.get("products") || "[]");
//   const selectedItems = JSON.parse(formData.get("selectedItems") || "[]");

//   // Validation
//   const errors = {};

//   if (!title?.trim()) {
//     errors.title = "Title is required";
//   }

//   if (bundleType === "ai") {
//     if (!placement) {
//       errors.placement = "You must select a source for AI bundles";
//     }
//     if (aiStrategies.length === 0) {
//       errors.strategies = "You must select at least one AI strategy";
//     }
//     if (!maxBundles || maxBundles < 1 || maxBundles > 25) {
//       errors.maxBundles = "Maximum bundles must be between 1 and 25";
//     }
//     // if (!discount2 || discount2 <= 0) {
//     //   errors.discount2 = "Discount for 2-item bundles is required and must be greater than 0";
//     // }
//     // if (!discount3 || discount3 <= 0) {
//     //   errors.discount3 = "Discount for 3-item bundles is required and must be greater than 0";
//     // }
//     // if (!discount4 || discount4 <= 0) {
//     //   errors.discount4 = "Discount for 4-item bundles is required and must be greater than 0";
//     // }
//     if (placement !== "products" && selectedItems.length === 0) {
//       errors.selectedItems = "You must select items for the chosen placement option";
//     }
//   }

//   if (bundleType === "static") {
//     // Validate individual products
//     products.forEach((product, index) => {
//       if (product.name && !product.productId) {
//         errors[`product_${index}_id`] = "Please select a valid product";
//       }
//       if (product.productId && (!product.discount || isNaN(product.discount))) {
//         errors[`product_${index}_discount`] = "Discount is required and must be a number";
//       }
//     });
//   }

//   if (subscribeEnabled === "enable" && (!percentSavings || percentSavings <= 0)) {
//     errors.percentSavings = "Percent savings is required when subscription is enabled";
//   }

//   if (labelOption === "custom" && !customLabel?.trim()) {
//     errors.customLabel = "Custom label text is required when custom option is selected";
//   }

//   if (startDate && endDate && new Date(startDate) >= new Date(endDate)) {
//     errors.dateRange = "End date must be after start date";
//   }

//   // Static bundle update: if free gift or discount changed, title must also be changed
//   const isEdit = urlTitle && urlTitle !== "new";
//   if (bundleType === "static" && isEdit) {
//     const existing = await prisma.bundle.findFirst({
//       where: { title: decodeURIComponent(urlTitle || ""), shop },
//       include: { products: true },
//     });
//     if (existing) {
//       const freeGiftChanged =
//         existing.freeGiftEnabled !== freeGiftEnabled ||
//         String(existing.freeGiftId || "") !== String(freeGiftId || "");

//       const discountChanged =
//         (existing.discount2 ?? 0) !== discount2 ||
//         (existing.discount3 ?? 0) !== discount3 ||
//         (existing.discount4 ?? 0) !== discount4;

//       const existingProducts = existing.products || [];
//       let productDiscountChanged = false;
//       if (existingProducts.length === products.length) {
//         productDiscountChanged = existingProducts.some((p, i) => {
//           const np = products[i];
//           if (!np) return false;
//           const oldDisc = parseFloat(p.discount);
//           const newDisc = parseFloat(np.discount || 0);
//           return oldDisc !== newDisc || (p.discountType || "percent") !== (np.discountType || "percent");
//         });
//       } else {
//         productDiscountChanged = true;
//       }

//       const titleChanged = (existing.title || "").trim() !== (title || "").trim();
//       if ((freeGiftChanged || discountChanged || productDiscountChanged) && !titleChanged) {
//         errors.title = "When changing free gift or discount, you must also change the bundle title";
//       }
//     }
//   }

//   if (Object.keys(errors).length > 0) {
//     return json({ errors, success: false }, { status: 400 });
//   }

//   try {
//     const { admin, session } = await shopify.authenticate.admin(request);
  
//     if (!session?.shop) {
//       throw new Error("Shop not found in session");
//     }
  
//     // use admin or session.shop here
//   } catch (error) {
//     console.error("Authentication error:", error);
//     return redirect(`/auth?shop=${new URL(request.url).searchParams.get("shop")}`);
//   }
//   console.log('asdasd');
//   try {
//     const bundleData = {
//       shop,
//       title,
//       subtitle,
//       status,
//       startDate: startDate ? new Date(startDate) : null,
//       endDate: endDate ? new Date(endDate) : null,
//       bundleType,
//       labelOption,
//       customLabel,
//       freeShipping,
//       freeGiftEnabled,
//       freeGiftId,
//       subscribeEnabled,
//       percentSavings,
//       placement,
//       maxBundles,
//       discount2,
//       discount3,
//       discount4,
//       aiStrategies : JSON.stringify(aiStrategies),
//       selectedItems: selectedItems.map(item => item.id),
//       colorSettings,
//     };
    
//     const isEdit = urlTitle && urlTitle !== "new";
//     console.log("isEdit:", isEdit);
//     if (isEdit) {
//       const existing = await prisma.bundle.findFirst({ 
//         where: { title: decodeURIComponent(urlTitle || ""), shop } 
//       });
    
//       if (!existing || !existing.id) {
//         return json({ errors: { general: "Bundle not found or invalid" }, success: false }, { status: 404 });
//       }
//       console.log('abcxyz');
//       await prisma.bundle.update({
//         where: { id: existing.id },
//         data: {
//           ...bundleData,
//           products: {
//             deleteMany: {},
//             create: products
//               .filter(p => p.productId && p.name)
//               .map((p) => ({
//                 shopifyId: p.productId,
//                 name: p.name,
//                 discount: parseFloat(p.discount),
//                 discountType: p.discountType,
//               })),
//           },
//         },
//       }
//     );
//     } else {
//       // Create new bundle
//       const existingTitle = await prisma.bundle.findFirst({ 
//         where: { title } 
//       });
      
//       if (existingTitle) {
//         return json({ 
//           errors: { title: "A bundle with this title already exists" }, 
//           success: false 
//         }, { status: 400 });
//       }
//       // console.log('bundleData');
//       // console.log(bundleData);
      
//       try {
//         const createdBundle = await prisma.bundle.create({
//           data: {
//             ...bundleData,
//             products: {
//               create: products
//                 .filter(p => p.productId && p.name)
//                 .map(p => ({
//                   shopifyId: p.productId,
//                   name: p.name,
//                   discount: parseFloat(p.discount),
//                   discountType: p.discountType,
//                 })),
//             },
//           },
//         });
      
//         console.log("✅ Bundle successfully created:", createdBundle.id);
        
//         return json(
//           {
//             success: true,
//             message: "Bundle created successfully",
//             bundletitle: createdBundle.title,
//           },
//           { status: 200 }
//         );
       
//       } catch (error) {
//         console.error("❌ Error creating bundle:", error);
//         return json(
//           {
//             success: false,
//             errors: { message: "Failed to create bundle", details: error.message },
//           },
//           { status: 500 }
//         );
//       }
      
      
//     }
//     console.log("Updated Data");
//     return redirect("/bundle");
//   } catch (error) {
//     console.error("Error saving bundle:", error);
//     return json({ 
//       errors: { general: "Failed to save bundle. Please try again." }, 
//       success: false 
//     }, { status: 500 });
//   }
// }

// export default function BundleForm() {
//   const { title: urlTitle } = useParams();
//   const { existingBundle, isEdit, shopCurrency = 'USD', shop } = useLoaderData();
//   const actionData = useActionData();
//   const submit = useSubmit();
//   const navigate = useNavigate();
//   // const products = existingBundle.products;

//   const [useinitialSelectionIds, setinitialSelectionIds] = useState();

//   // Form state
//   const [formTitle, setFormTitle] = useState("");
//   const [subtitle, setSubtitle] = useState("");
//   const [status, setStatus] = useState("Active");
//   const [startDate, setStartDate] = useState("");
//   const [endDate, setEndDate] = useState("");
//   const [bundleType, setBundleType] = useState("static");
//   const [freeShippingEnabled, setFreeShippingEnabled] = useState(false);
//   const [subscribeEnabled, setSubscribeEnabled] = useState("enable");
//   const [percentSavings, setPercentSavings] = useState("");
//   const [labelOption, setLabelOption] = useState("most");
//   const [customLabel, setCustomLabel] = useState("");
//   const [placement, setPlacement] = useState("selectedProducts");
//   const [selectedItems, setSelectedItems] = useState([]);
//   const [strategies, setStrategies] = useState([]);
//   const [maxBundles, setMaxBundles] = useState("");
//   const [discount2, setDiscount2] = useState("");
//   const [discount3, setDiscount3] = useState("");
//   const [discount4, setDiscount4] = useState("");
//   const [freeGiftEnabled, setFreeGiftEnabled] = useState(false);
//   const [giftSearch, setGiftSearch] = useState("");
//   const [giftOptions, setGiftOptions] = useState([]);
//   const [loadingGiftOptions, setLoadingGiftOptions] = useState(false);
//   const [selectedGiftId, setSelectedGiftId] = useState([]);
//   const [freeGift, setFreeGift] = useState(null);

//   const [products, setProducts] = useState([
//     {
//       id: 1,
//       name: "",
//       productId: "",
//       discount: "",
//       discountType: "percent",
//       suggestions: [],
//       loading: false,
//     },
//     {
//       id: 2,
//       name: "",
//       productId: "",
//       discount: "",
//       discountType: "percent",
//       suggestions: [],
//       loading: false,
//     },
//   ]);

//   // UI state
//   const [modalOpen, setModalOpen] = useState(false);
//   const [deleteIndex, setDeleteIndex] = useState(null);
//   const [isSubmitting, setIsSubmitting] = useState(false);
//   const maxProducts = 4;

//   // Color state (you might want to integrate this with BundleColorSection)
//   const [colors, setColors] = useState({
//     cardBg: "#ffffff",
//     cardBorder: "#e1e3e5",
//     titleColor: "#202223",
//     subtitleColor: "#6d7175",
//     productCardBg: "#ffffff",
//     productCardBorder: "#e1e3e5",
//     productLabelColor: "#202223",
//     productPriceColor: "#202223",
//     productDiscountColor: "#bf0711",
//     productDiscountBg: "#ff6b35",
//     productDiscountPriceColor: "#bf0711",
//     freeShippingCardBg: "#f0f8ff",
//     freeShippingLabelColor: "#0066cc",
//     freeGiftLabelColor: "#008060",
//     freeGiftCardBg: "#008060",
//     freeGiftCardBorder: "#e1e3e5",
//     buttonLabelColor: "#ffffff",
//     buttonBgLabelColor: "#bf0711",
//     bundleLabelBg: "#ff6b35",
//     bundleLabelColor: "#ffffff",
//   });
//   // useEffect(() => {
//   //   if (actionData?.success && actionData?.bundletitle) {
//   //     navigate(`/bundle/${actionData.bundletitle}`);
//   //   }
//   // }, [actionData]);
//   // Load existing bundle data
//   useEffect(() => {
//     if (actionData?.success && actionData?.bundletitle) {
//           navigate(`/bundle/${actionData.bundletitle}`);
//         }
//     if (existingBundle) {
//       setFormTitle(existingBundle.title);
//       setSubtitle(existingBundle.subtitle || "");
//       setStatus(existingBundle.status);
//       setStartDate(existingBundle.startDate ? existingBundle.startDate.split('T')[0] : "");
//       setEndDate(existingBundle.endDate ? existingBundle.endDate.split('T')[0] : "");
//       setBundleType(existingBundle.bundleType);
//       setLabelOption(existingBundle.labelOption || "most");
//       setCustomLabel(existingBundle.customLabel || "");
//       setFreeShippingEnabled(existingBundle.freeShipping);
//       setFreeGiftEnabled(existingBundle.freeGiftEnabled);
//       setSubscribeEnabled(existingBundle.subscribeEnabled ? "enable" : "disable");
//       setPercentSavings(existingBundle.percentSavings?.toString() || "");
//       setPlacement(existingBundle.placement || "selectedProducts");
//       setMaxBundles(existingBundle.maxBundles?.toString() || "");
//       setDiscount2(existingBundle.discount2?.toString() || "");
//       setDiscount3(existingBundle.discount3?.toString() || "");
//       setDiscount4(existingBundle.discount4?.toString() || "");
//       // aiStrategies is stored as JSON string e.g. '["fbt","trending"]'
//       const parsed = typeof existingBundle.aiStrategies === 'string'
//         ? (() => { try { return JSON.parse(existingBundle.aiStrategies || '[]'); } catch { return []; } })()
//         : (existingBundle.aiStrategies || []);
//       setStrategies(Array.isArray(parsed) ? parsed : []);
      
//       if (existingBundle.selectedItems) {
//         try {
//           setSelectedItems(existingBundle.selectedItems);
//         } catch (e) {
//           console.error("Error parsing selectedItems:", e);
//         }
//       }

//       // Load colors from colorSettings JSON or fallback to individual fields
//       if (existingBundle.colorSettings) {
//         const colorSettings = existingBundle.colorSettings;
//         setColors({
//           cardBg: colorSettings.cardBg || "#ffffff",
//           cardBorder: colorSettings.cardBorder || "#e1e3e5",
//           titleColor: colorSettings.titleColor || "#202223",
//           subtitleColor: colorSettings.subtitleColor || "#6d7175",
//           productCardBg: colorSettings.productCardBg || "#ffffff",
//           productCardBorder: colorSettings.productCardBorder || "#e1e3e5",
//           productLabelColor: colorSettings.productLabelColor || "#202223",
//           productPriceColor: colorSettings.productPriceColor || "#202223",
//           productDiscountColor: colorSettings.productDiscountColor || "#bf0711",
//           productDiscountBg: colorSettings.productDiscountBg || "#ff6b35",
//           productDiscountPriceColor: colorSettings.productDiscountPriceColor || "#bf0711",
//           freeShippingCardBg: colorSettings.freeShippingCardBg || "#f0f8ff",
//           freeShippingLabelColor: colorSettings.freeShippingLabelColor || "#0066cc",
//           freeGiftLabelColor: colorSettings.freeGiftLabelColor || "#008060",
//           freeGiftCardBg: colorSettings.freeGiftCardBg || "#008060",
//           freeGiftCardBorder: colorSettings.freeGiftCardBorder || "#e1e3e5",
//           buttonLabelColor: colorSettings.buttonLabelColor || "#ffffff",
//           buttonBgLabelColor: colorSettings.buttonBgLabelColor || "#bf0711",
//           bundleLabelBg: colorSettings.bundleLabelBg || "#ff6b35",
//           bundleLabelColor: colorSettings.bundleLabelColor || "#ffffff",
//         });
//       } else {
//         // Fallback to old individual color fields
//         setColors({
//           cardBg: existingBundle.cardBg || "#ffffff",
//           cardBorder: existingBundle.cardBorder || "#e1e3e5",
//           titleColor: existingBundle.titleColor || "#202223",
//           subtitleColor: existingBundle.subtitleColor || "#6d7175",
//           productCardBg: "#ffffff",
//           productCardBorder: existingBundle.cardBorder || "#e1e3e5",
//           productLabelColor: existingBundle.labelColor || "#202223",
//           productPriceColor: existingBundle.productTextColor || "#202223",
//           productDiscountColor: existingBundle.salepriceColor || "#bf0711",
//           productDiscountBg: existingBundle.savingbubbleColor || "#ff6b35",
//           productDiscountPriceColor: existingBundle.salepriceColor || "#bf0711",
//           freeShippingCardBg: existingBundle.freeShippingCardBg || "#f0f8ff",
//           freeShippingLabelColor: existingBundle.freeShippingLabelColor || "#0066cc",
//           freeGiftLabelColor: existingBundle.labelColor || "#008060",
//           freeGiftCardBg: existingBundle.freegiftColor || "#008060",
//           freeGiftCardBorder: existingBundle.cardBorder || "#e1e3e5",
//           buttonLabelColor: "#ffffff",
//           buttonBgLabelColor: existingBundle.labelColor || "#bf0711",
//           bundleLabelBg: existingBundle.savingbubbleColor || "#ff6b35",
//           bundleLabelColor: existingBundle.labelColor || "#ffffff",
//         });
//       }

//       // Load products for static bundles
//       console.log('products',products);
//       if (existingBundle.bundleType === "static" && existingBundle.products?.length > 0) {
//         const loadedProducts = existingBundle.products.map((p, index) => ({
//           id: index + 1,
//           name: p.name,
//           productId: p.shopifyId,
//           discount: p.discount?.toString() || "",
//           discountType: p.discountType || "percent",
//           suggestions: [],
//           loading: false,
//         }));
        
//         // Ensure minimum 2 products
//         while (loadedProducts.length < 2) {
//           loadedProducts.push({
//             id: loadedProducts.length + 1,
//             name: "",
//             productId: "",
//             discount: "",
//             discountType: "percent",
//             suggestions: [],
//             loading: false,
//           });
//         }
        
//         setProducts(loadedProducts);
//       }

//       // Load free gift
//       if (existingBundle.freeGiftId) {
//         const gift = products.find(p => p.id === existingBundle.freeGiftId);
//         if (gift) {
//           setFreeGift(gift);
//           setGiftSearch(gift.title);
//           setSelectedGiftId([gift.id]);
//         }
//       }
//     }
//   }, [existingBundle, products, actionData]);

//   // Product search and management
//   const fetchProductSuggestions = async (query) => {
//     if (!query || query.length < 3) return [];
    
//     try {
//       return products
//         .filter((p) => p.title.toLowerCase().includes(query.toLowerCase()))
//         .slice(0, 10)
//         .map((p) => ({ id: p.id, title: p.title }));
//     } catch (error) {
//       console.error("Failed to fetch products:", error);
//       return [];
//     }
//   };

//   const handleProductChange = async (index, field, value) => {
//     const updated = [...products];
//     updated[index][field] = value;

//     if (field === "name") {
//       if (value.length >= 3) {
//         updated[index].loading = true;
//         setProducts([...updated]);

//         const suggestions = await fetchProductSuggestions(value);
//         updated[index].suggestions = suggestions;
//         updated[index].loading = false;
//       } else {
//         updated[index].suggestions = [];
//         updated[index].productId = "";
//       }
//     }

//     setProducts(updated);
//   };

//   const selectSuggestion = (index, selectedValue) => {
//     const selected = products[index].suggestions.find((s) => s.id === selectedValue);
//     if (!selected) return;

//     const updated = [...products];
//     updated[index].name = selected.title;
//     updated[index].productId = selected.id;
//     updated[index].suggestions = [];
//     setProducts(updated);
//   };

//   const addProduct = () => {
//     if (products.length < maxProducts) {
//       setProducts([
//         ...products,
//         {
//           id: Date.now(),
//           name: "",
//           productId: "",
//           discount: "",
//           discountType: "percent",
//           suggestions: [],
//           loading: false,
//         },
//       ]);
//     }
//   };

//   const openDeleteModal = (index) => {
//     setDeleteIndex(index);
//     setModalOpen(true);
//   };

//   const confirmDelete = () => {
//     if (deleteIndex !== null && products.length > 2) {
//       const updated = [...products];
//       updated.splice(deleteIndex, 1);
//       setProducts(updated);
//     }
//     setModalOpen(false);
//     setDeleteIndex(null);
//   };

//   // Gift management
//   const updateGiftOptions = (val) => {
//     setGiftSearch(val);

//     if (val.length < 3) {
//       setGiftOptions([]);
//       return;
//     }

//     setLoadingGiftOptions(true);

//     const matches = products.filter((p) =>
//       p.title.toLowerCase().includes(val.toLowerCase())
//     );

//     setGiftOptions(matches.slice(0, 10).map((p) => ({ value: p.id, label: p.title })));
//     setLoadingGiftOptions(false);
//   };

//  // AI Strategy management
//  const handleStrategyChange = (value) => {
//   setStrategies((prev) => {
//     // Ensure prev is an array
//     const safePrev = Array.isArray(prev) ? prev : [];

//     console.log("value", value);
//     console.log("prev", safePrev);

//     const updated = safePrev.includes(value)
//       ? safePrev.filter((v) => v !== value)
//       : [...safePrev, value];

//     console.log("updated", updated);
//     return updated;
//   });
// };



//   // Resource picker for AI bundles
//   const handlePick = async () => {
//     console.log(placement, 'placement');
  
//     if (placement === "products") {
//       setSelectedItems([{ id: "all", title: "All Products" }]);
//       return;
//     }
  
//     try {
//       const host =
//         new URLSearchParams(window.location.search).get("host") ||
//         sessionStorage.getItem("shopify-host") ||
//         window.__SHOPIFY_HOST__;
  
//       const app = createApp({
//         apiKey: import.meta.env.VITE_SHOPIFY_API_KEY,
//         host,
//         forceRedirect: true,
//       });
  
//       let resourceType = ResourcePicker.ResourceType.Product;
//       if (placement === "selectedCollections") {
//         resourceType = ResourcePicker.ResourceType.Collection;
//       }
  
//       // Fix: ensure selectedItems formatted properly
//       let initialSelectionIds = selectedItems
//         .map((item) => {
//           if (typeof item === "string") return { id: item };
//           if (item && item.id) return { id: item.id };
//           return null;
//         })
//         .filter(Boolean);
//       console.log("initialSelectionIds", initialSelectionIds);
//       console.log("resourceType", resourceType);
//       console.log("existingBundle.placement", existingBundle.placement);
  
//       let picker;
//       // ahiya initialSelectionIds ane resourceType ane placement traney same hoy tyare initialSelectionIds javu joy   
//       // console.log("useinitialSelectionIds", useinitialSelectionIds);
//       const baseOptions = {
//         showVariants: false,
//       };
      
//       if (existingBundle.placement === placement) {
//         picker = ResourcePicker.create(app, {
//           resourceType,
//           options: {
//             ...baseOptions,
//             initialSelectionIds,
//           },
//         });
//       } else if ( (useinitialSelectionIds != undefined && useinitialSelectionIds.length !== 0 ) || existingBundle.placement === placement ) {
//         const mappedIds = useinitialSelectionIds
//           .map(item => {
//             if (typeof item === "string") return { id: item };
//             if (item && item.id) return { id: item.id };
//             return null;
//           })
//           .filter(Boolean); // remove nulls
      
//         picker = ResourcePicker.create(app, {
//           resourceType,
//           options: {
//             ...baseOptions,
//             initialSelectionIds: mappedIds,
//           },
//         });
//       } else {
//         picker = ResourcePicker.create(app, {
//           resourceType,
//           options: baseOptions,
//         });
//       }
      

//       console.log(initialSelectionIds);
      
  
//       picker.subscribe(ResourcePicker.Action.SELECT, ({ selection }) => {
//         const formatted = selection.map((item) => {
//           console.log(item.id);
         
//           return {
//             id: item.id,
//             title: item.title,
//           };
//         });
//         setinitialSelectionIds(formatted);
//         console.log("formatted", formatted);
//         setSelectedItems(formatted);
//       });
  
//       picker.dispatch(ResourcePicker.Action.OPEN);
//     } catch (error) {
//       console.error("Error opening resource picker:", error);
//     }
//   };
  

//   const getButtonLabel = () => {
    
//     console.log(placement , 'placementplacement');
    
//     switch (placement) {
//       case "products":
//         return "All products selected";
    
//       case "selectedCollections":
//         return existingBundle.placement === placement
//           ? `Choose collections (${existingBundle.selectedItems.length})`
//           : "Choose collections";
    
//       case "allButSelected":
//         return existingBundle.placement === placement
//           ? `Choose products (${existingBundle.selectedItems.length})`
//           : "Choose products";

//       case "selectedProducts":
//         return existingBundle.placement === placement
//           ? `Choose products (${existingBundle.selectedItems.length})`
//           : "Choose products";
    
//       default:
        
//         return "Choose products";
//     }
    
    
//   };

//   // Form submission
//   const handleSubmit = () => {
//     setIsSubmitting(true);
    
//     const formData = new FormData();
    
//     // Basic fields
//     formData.append("id", 1);
//     formData.append("shop", shop || "");
//     formData.append("title", formTitle);
//     formData.append("subtitle", subtitle);
//     formData.append("status", status);
//     formData.append("startDate", startDate);
//     formData.append("endDate", endDate);
//     formData.append("bundleType", bundleType);
//     formData.append("labelOption", labelOption);
//     formData.append("customLabel", customLabel);
//     formData.append("freeShipping", freeShippingEnabled ? "on" : "off");
//     formData.append("freeGiftEnabled", freeGiftEnabled ? "on" : "off");
//     formData.append("freeGiftId", selectedGiftId[0] || "");
//     formData.append("subscribeEnabled", subscribeEnabled);
//     formData.append("percentSavings", percentSavings);
//     formData.append("placement", placement);
//     formData.append("maxBundles", maxBundles);
//     formData.append("discount2", discount2);
//     formData.append("discount3", discount3);
//     formData.append("discount4", discount4);
//     formData.append("createdAt", startDate);
//     formData.append("updatedAt", endDate);
//     console.log('strategy', strategies);
//     if (Array.isArray(strategies)) {
//       strategies.forEach(strategy => {
//         formData.append("strategies", strategy);
//       });
//     } else {
//       console.warn("strategies is not an array:", strategies);
//     }
    
    
//     // Colors
//     Object.entries(colors).forEach(([key, value]) => {
//       formData.append(key, value);
//     });
    
//     // Products and selected items
//     formData.append("products", JSON.stringify(products));
//     formData.append("selectedItems", JSON.stringify(selectedItems));
//     console.log('------------formData---------');
//     for (let [key, value] of formData.entries()) {
//       console.log(`${key}:`, value);
//     }
    
//     submit(formData, { method: "post" });
//   };

//   // Reset submitting state when action completes
//   useEffect(() => {
//     if (actionData) {
//       setIsSubmitting(false);
//     }
//   }, [actionData]);

//   return (
//     <Page
//       fullWidth
//       backAction={{
//         content: "Bundles",
//         onAction: () => navigate("/bundles"),
//       }}
//       title={isEdit ? `Edit Bundle: ${formTitle}` : "Create New Bundle"}
//       primaryAction={{
//         content: isEdit ? "Update Bundle" : "Create Bundle",
//         onAction: handleSubmit,
//         loading: isSubmitting,
//       }}
//     >
//       {actionData?.errors?.general && (
//         <Box paddingBlockEnd="400">
//           <Banner status="critical">
//             <p>{actionData.errors.general}</p>
//           </Banner>
//         </Box>
//       )}
//       {actionData?.success && actionData?.message && (
//           <Box paddingBlockEnd="400">
//             <Banner stone="success">
//               <p>{actionData.message}</p>
//             </Banner>
//           </Box>
//         )}
//       <Layout>
//         <Layout.Section>
//           <BlockStack gap="400">
//             {/* Bundle Type */}
//             <Card title="Bundle Type" padding="400">
//               <BlockStack gap="300">
//                 <RadioButton
//                   label="AI (Related, trending, recently viewed, & frequently bought together)"
//                   name="bundleType"
//                   checked={bundleType === "ai"}
//                   onChange={() => setBundleType("ai")}
//                 />
//                 <RadioButton
//                   label="Static (you select products for the bundle)"
//                   name="bundleType"
//                   checked={bundleType === "static"}
//                   onChange={() => setBundleType("static")}
//                 />
//               </BlockStack>
//             </Card>

//             {/* Details */}
//             <Card title="Details" padding="400">
//               <BlockStack gap="400">
//                 <TextField 
//                   label="Title" 
//                   value={formTitle} 
//                   onChange={setFormTitle}
//                   error={actionData?.errors?.title}
//                   requiredIndicator
//                 />
//                 <TextField 
//                   label="Subtitle" 
//                   value={subtitle} 
//                   onChange={setSubtitle} 
//                 />
//               </BlockStack>
//             </Card>

//             {/* Status */}
//             <Card title="Status" padding="400">
//               <BlockStack gap="400">
//                 <BlockStack gap="300">
//                   <RadioButton 
//                     label="Active" 
//                     checked={status === "Active"} 
//                     onChange={() => setStatus("Active")} 
//                     name="status" 
//                   />
//                   <RadioButton 
//                     label="Inactive" 
//                     checked={status === "Inactive"} 
//                     onChange={() => setStatus("Inactive")} 
//                     name="status" 
//                   />
//                 </BlockStack>
//                 <TextField 
//                   label="Start date (optional)" 
//                   value={startDate} 
//                   onChange={setStartDate} 
//                   type="date" 
//                 />
//                 <TextField 
//                   label="End date (optional)" 
//                   value={endDate} 
//                   onChange={setEndDate} 
//                   type="date"
//                   error={actionData?.errors?.dateRange}
//                 />
//               </BlockStack>
//             </Card>

//             {/* AI Bundle Configuration */}
//             {bundleType === "ai" && (
//               <Card title="AI Bundle Configuration" padding="400">
//                 <BlockStack gap="400">
//                   <Text variant="bodyMd" fontWeight="medium">
//                     Allow AI to bundle & discount products from
//                   </Text>
                  
//                   <BlockStack gap="300">
//                     <RadioButton
//                       label="Selected products"
//                       checked={placement === "selectedProducts"}
//                       onChange={() => setPlacement("selectedProducts")}
//                       name="placement"
//                     />
//                     <RadioButton
//                       label="Selected collections"
//                       checked={placement === "selectedCollections"}
//                       onChange={() => setPlacement("selectedCollections")}
//                       name="placement"
//                     />
//                     <RadioButton
//                       label="All products but selected"
//                       checked={placement === "allButSelected"}
//                       onChange={() => setPlacement("allButSelected")}
//                       name="placement"
//                     />
//                     <RadioButton
//                       label="All products"
//                       checked={placement === "products"}
//                       onChange={() => setPlacement("products")}
//                       name="placement"
//                     />
//                   </BlockStack>

//                   {actionData?.errors?.placement && (
//                     <InlineError message={actionData.errors.placement} />
//                   )}

//                   {placement !== "products" && (
//                     <Button variant="primary" onClick={handlePick}>
//                       {getButtonLabel()}
//                     </Button>
//                   )}

//                   {actionData?.errors?.selectedItems && (
//                     <InlineError message={actionData.errors.selectedItems} />
//                   )}

//                   <Divider />

//                   <Text variant="bodyMd" fontWeight="medium">
//                     Enabled AI strategies
//                   </Text>
                  
//                   <BlockStack gap="200">
//                     {AI_STRATEGIES.map((strategy) => (
//                       <Checkbox
//                         key={strategy.value}
//                         label={strategy.label}
//                         checked={strategies.includes(strategy.value)}
//                         onChange={() => handleStrategyChange(strategy.value)}
//                       />
//                     ))}
//                   </BlockStack>

//                   {actionData?.errors?.strategies && (
//                     <InlineError message={actionData.errors.strategies} />
//                   )}

//                   <TextField
//                     label="Maximum bundles allowed (1–25)"
//                     type="number"
//                     value={maxBundles}
//                     onChange={setMaxBundles}
//                     error={actionData?.errors?.maxBundles}
//                     min="1"
//                     max="25"
//                   />

//                   <TextField
//                     label="Percent discount for 2-item bundles"
//                     type="number"
//                     value={discount2}
//                     onChange={setDiscount2}
//                     error={actionData?.errors?.discount2}
//                     suffix="%"
//                   />

//                   <TextField
//                     label="Percent discount for 3-item bundles"
//                     type="number"
//                     value={discount3}
//                     onChange={setDiscount3}
//                     error={actionData?.errors?.discount3}
//                     suffix="%"
//                   />

//                   <TextField
//                     label="Percent discount for 4-item bundles"
//                     type="number"
//                     value={discount4}
//                     onChange={setDiscount4}
//                     error={actionData?.errors?.discount4}
//                     suffix="%"
//                   />
//                 </BlockStack>
//               </Card>
//             )}
          
//             {bundleType === "static" && (
//               <Card title="Select Products" padding="400">
//                 <BlockStack gap="400">
//                   {actionData?.errors?.products && (
//                     <InlineError message={actionData.errors.products} />
//                   )}
//                   {products.map((product, index) => (
//                     <Box key={product.id} padding="300" background="surface-subdued" borderRadius="200">
//                       <BlockStack gap="300">
//                         <Text variant="headingSm">
//                           {product.name || `Product ${index + 1}`}
//                         </Text>

//                         <Autocomplete
//                           options={product.suggestions.map((s) => ({
//                             value: s.id,
//                             label: s.title,
//                           }))}
//                           selected={product.productId ? [product.productId] : []}
//                           onSelect={(selected) => selectSuggestion(index, selected[0])}
//                           loading={product.loading}
//                           textField={
//                             <Autocomplete.TextField
//                               placeholder="Search products"
//                               value={product.name}
//                               onChange={(val) => handleProductChange(index, "name", val)}
//                               autoComplete="off"
//                               error={actionData?.errors?.[`product_${index}_id`]}
//                             />
//                           }
//                         />

//                         {product.productId && (
//                           <Text variant="bodySm" tone="subdued">
//                             Product ID: {product.productId}
//                           </Text>
//                         )}

//                         <InlineStack gap="300">
//                           <Box minWidth="150px">
//                             <TextField
//                               label="Discount"
//                               value={product.discount}
//                               onChange={(val) => handleProductChange(index, "discount", val)}
//                               type="number"
//                               min="0.01"
//                               step="0.01"
//                               error={actionData?.errors?.[`product_${index}_discount`]}
//                             />
//                           </Box>
//                           <BlockStack gap="200">
//                             <Text variant="bodySm">Discount Type</Text>
//                             <RadioButton
//                               label="Percent"
//                               checked={product.discountType === "percent"}
//                               name={`discountType${product.id}`}
//                               onChange={() => handleProductChange(index, "discountType", "percent")}
//                             />
//                             <RadioButton
//                               label="Fixed amount"
//                               checked={product.discountType === "fixed"}
//                               name={`discountType${product.id}`}
//                               onChange={() => handleProductChange(index, "discountType", "fixed")}
//                             />
//                           </BlockStack>
//                         </InlineStack>

//                         {products.length > 2 && (
//                           <InlineStack align="start">
//                             <Button
//                               icon={
//                                 <img
//                                   src={ICON_URLS.delete}
//                                   alt="Delete"
//                                   style={{ width: 16, height: 16 }}
//                                 />
//                               }
//                               tone="critical"
//                               onClick={() => openDeleteModal(index)}
//                             >
//                               Remove
//                             </Button>
//                           </InlineStack>
//                         )}
//                       </BlockStack>
//                     </Box>
//                   ))}

//                   {products.length < maxProducts && (
//                     <Button onClick={addProduct} variant="primary">
//                       Add Another Product
//                     </Button>
//                   )}
//                 </BlockStack>
//               </Card>
//             )}
//           </BlockStack>
//           <BlockStack gap="400">
//           {/* Free Gift */}
//           {bundleType === "static" && (
//             <Card>
//               <Box paddingBlockEnd="400" paddingInline="0" width="300px">
//                 <BlockStack gap="300">
//                   <Checkbox
//                     label="Free gift"
//                     checked={freeGiftEnabled}
//                     onChange={setFreeGiftEnabled}
//                   />
//                   {freeGiftEnabled && (
//                     <Autocomplete
//                       options={giftOptions}
//                       selected={selectedGiftId}
//                       textField={
//                         <Autocomplete.TextField
//                           placeholder="Search"
//                           value={giftSearch}
//                           onChange={updateGiftOptions}
//                           autoComplete="off"
//                         />
//                       }
//                       onSelect={(selected) => {
//                         const selectedId = selected[0];
//                         const selectedProduct = products.find(
//                           (p) => p.id === selectedId
//                         );
//                         if (selectedProduct) {
//                           setSelectedGiftId([selectedId]);
//                           setGiftSearch(selectedProduct.title);
//                           setFreeGift(selectedProduct);
//                         }
//                       }}
//                       loading={loadingGiftOptions}
//                     />
//                   )}
//                   {freeGift && (
//                     <Text variant="bodySm" tone="subdued">
//                       Free gift availability:{" "}
//                       {freeGift.available ? "In stock" : "Out of stock"}
//                     </Text>
//                   )}
//                 </BlockStack>
//               </Box>
//             </Card>
//           )}

//           {/* Free Shipping */}
//           {bundleType === "static" && (
//             <Card>
//               <Box paddingBlockEnd="400" paddingInline="0" width="300px">
//                 <InlineStack align="space-between">
//                   <Checkbox
//                     label="Free shipping"
//                     checked={freeShippingEnabled}
//                     onChange={setFreeShippingEnabled}
//                   />
//                   <span style={{ position: "absolute", right: "0", margin: "0 30px" }}>
//                     <Tooltip content="Applies free shipping to the shopper’s entire order (not just this bundle).">
//                       <span style={{ cursor: "pointer" }}>
//                         <img
//                           src={ICON_URLS.info}
//                           alt="Info"
//                           style={{ width: "16px", height: "16px", objectFit: "contain" }}
//                         />
//                       </span>
//                     </Tooltip>
//                   </span>
//                 </InlineStack>
//               </Box>
//             </Card>
//           )}

//           {/* Subscribe */}
//           <Card>
//             <Box paddingBlockEnd="400" paddingInline="0" width="300px">
//               <BlockStack gap="300">
//                 <Text>Subscribe</Text>
//                 <RadioButton
//                   label="Disable"
//                   checked={subscribeEnabled === "disable"}
//                   onChange={() => setSubscribeEnabled("disable")}
//                   name="subscribe"
//                 />
//                 <RadioButton
//                   label="Enable"
//                   checked={subscribeEnabled === "enable"}
//                   onChange={() => setSubscribeEnabled("enable")}
//                   name="subscribe"
//                 />
//                 <InlineStack align="space-between">
//                   <TextField
//                     label="Percent savings"
//                     value={percentSavings}
//                     onChange={setPercentSavings}
//                     type="number"
//                     error={
//                       subscribeEnabled === "enable" && !percentSavings
//                         ? 'You must include a “Percent savings” for the subscription.'
//                         : undefined
//                     }
//                   />
//                   <span style={{ position: "absolute", right: "0", margin: "0 30px" }}>
//                     <Tooltip content="Additional percentage to reduce entire bundle by if enabled.">
//                       <span style={{ cursor: "pointer" }}>
//                         <img
//                           src={ICON_URLS.info}
//                           alt="Info"
//                           style={{ width: "16px", height: "16px", objectFit: "contain" }}
//                         />
//                       </span>
//                     </Tooltip>
//                   </span>
//                 </InlineStack>
//               </BlockStack>
//             </Box>
//           </Card>

//           {/* Label Selection */}
//           {bundleType === "static" && (
//             <Card>
//               <Box paddingBlockEnd="400" paddingInline="0" width="300px">
//                 <BlockStack gap="300">
//                   <Text>Include label</Text>
//                   <RadioButton
//                     label="None"
//                     checked={labelOption === "none"}
//                     onChange={() => setLabelOption("none")}
//                     name="label"
//                   />
//                   <RadioButton
//                     label="Most popular"
//                     checked={labelOption === "most"}
//                     onChange={() => setLabelOption("most")}
//                     name="label"
//                   />
//                   <RadioButton
//                     label="Best value"
//                     checked={labelOption === "best"}
//                     onChange={() => setLabelOption("best")}
//                     name="label"
//                   />
//                   <RadioButton
//                     label="Custom"
//                     checked={labelOption === "custom"}
//                     onChange={() => setLabelOption("custom")}
//                     name="label"
//                   />
//                   {labelOption === "custom" && (
//                     <TextField
//                       placeholder="Enter custom label"
//                       value={customLabel}
//                       onChange={setCustomLabel}
//                     />
//                   )}
//                 </BlockStack>
//               </Box>
//             </Card>
//           )}
//         </BlockStack>
//         </Layout.Section>
//         <Layout.Section variant="oneThird">
//           <BundlePreview
//             currency={shopCurrency}
//             title={formTitle}
//             subtitle={subtitle}
//             bundleType={bundleType}
//             placement={placement}
//             selectedItems={selectedItems}
//             strategies={strategies}
//             maxBundles={maxBundles}
//             discount2={discount2}
//             discount3={discount3}
//             discount4={discount4}
//             freeGiftEnabled={freeGiftEnabled}
//             selectedGift={freeGift}
//             freeShippingEnabled={freeShippingEnabled}
//             freeShippingCardBg={colors.freeShippingCardBg}
//             freeShippingLabelColor={colors.freeShippingLabelColor}
//             subscribeEnabled={subscribeEnabled}
//             percentSavings={percentSavings}
//             customLabel={customLabel}
//             labelOption={labelOption}
//             cardBg={colors.cardBg}
//             cardBorder={colors.cardBorder}
//             titleColor={colors.titleColor}
//             subtitleColor={colors.subtitleColor}
//             bundleLabelBg={colors.bundleLabelBg}
//             bundleLabelColor={colors.bundleLabelColor}
//             productCardBg={colors.productCardBg}
//             productCardBorder={colors.productCardBorder}
//             productLabelColor={colors.productLabelColor}
//             productPriceColor={colors.productPriceColor}
//             productDiscountColor={colors.productDiscountColor}
//             productDiscountBg={colors.productDiscountBg}
//             productDiscountPriceColor={colors.productDiscountPriceColor}
//             freeGiftLabelColor={colors.freeGiftLabelColor}
//             freeGiftCardBg={colors.freeGiftCardBg}
//             freeGiftCardBorder={colors.freeGiftCardBorder}
//             buttonLabelColor={colors.buttonLabelColor}
//             buttonBgLabelColor={colors.buttonBgLabelColor}
//             products={products}
//             savedAiProducts={existingBundle?.bundleType === 'ai' ? existingBundle.bundleAiProduct : undefined}
//             getProductById={async (id) => {
//               if (id === 'random') {
//                 return {
//                   id: 'random',
//                   title: 'Sample Product',
//                   price: '29.99',
//                   primaryImage: 'https://via.placeholder.com/100',
//                   options: []
//                 };
//               }
//               const product = products.find(p => p.id === id);
//               return product ? {
//                 id: product.id,
//                 title: product.title,
//                 price: '29.99',
//                 primaryImage: product.featuredImage?.url || 'https://via.placeholder.com/100',
//                 options: []
//               } : null;
//             }}
//           />
                  
//           <BundleColorSection 
//             bundleType={bundleType}
//             cardBg={colors.cardBg} setCardBg={(value) => setColors(prev => ({ ...prev, cardBg: value }))}
//             cardBorder={colors.cardBorder} setCardBorder={(value) => setColors(prev => ({ ...prev, cardBorder: value }))}
//             titleColor={colors.titleColor} setTitleColor={(value) => setColors(prev => ({ ...prev, titleColor: value }))}
//             subtitleColor={colors.subtitleColor} setSubtitleColor={(value) => setColors(prev => ({ ...prev, subtitleColor: value }))}
//             bundleLabelBg={colors.bundleLabelBg} setBundleLabelBg={(value) => setColors(prev => ({ ...prev, bundleLabelBg: value }))}
//             bundleLabelColor={colors.bundleLabelColor} setBundleLabelColor={(value) => setColors(prev => ({ ...prev, bundleLabelColor: value }))}
//             productCardBg={colors.productCardBg} setProductCardBg={(value) => setColors(prev => ({ ...prev, productCardBg: value }))}
//             productCardBorder={colors.productCardBorder} setProductCardBorder={(value) => setColors(prev => ({ ...prev, productCardBorder: value }))}
//             productLabelColor={colors.productLabelColor} setProductLabelColor={(value) => setColors(prev => ({ ...prev, productLabelColor: value }))}
//             productPriceColor={colors.productPriceColor} setProductPriceColor={(value) => setColors(prev => ({ ...prev, productPriceColor: value }))}
//             productDiscountColor={colors.productDiscountColor} setProductDiscountColor={(value) => setColors(prev => ({ ...prev, productDiscountColor: value }))}
//             productDiscountBg={colors.productDiscountBg} setProductDiscountBg={(value) => setColors(prev => ({ ...prev, productDiscountBg: value }))}
//             productDiscountPriceColor={colors.productDiscountPriceColor} setProductDiscountPriceColor={(value) => setColors(prev => ({ ...prev, productDiscountPriceColor: value }))}
//             freeShippingCardBg={colors.freeShippingCardBg} setFreeShippingCardBg={(value) => setColors(prev => ({ ...prev, freeShippingCardBg: value }))}
//             freeShippingLabelColor={colors.freeShippingLabelColor} setFreeShippingLabelColor={(value) => setColors(prev => ({ ...prev, freeShippingLabelColor: value }))}
//             freeGiftLabelColor={colors.freeGiftLabelColor} setFreeGiftLabelColor={(value) => setColors(prev => ({ ...prev, freeGiftLabelColor: value }))}
//             freeGiftCardBg={colors.freeGiftCardBg} setFreeGiftCardBg={(value) => setColors(prev => ({ ...prev, freeGiftCardBg: value }))}
//             freeGiftCardBorder={colors.freeGiftCardBorder} setFreeGiftCardBorder={(value) => setColors(prev => ({ ...prev, freeGiftCardBorder: value }))}
//             buttonLabelColor={colors.buttonLabelColor} setButtonLabelColor={(value) => setColors(prev => ({ ...prev, buttonLabelColor: value }))}
//             buttonBgLabelColor={colors.buttonBgLabelColor} setButtonBgLabelColor={(value) => setColors(prev => ({ ...prev, buttonBgLabelColor: value }))}
//           />
          
//         </Layout.Section>
//       </Layout>
//       {/* Delete confirmation modal */}
//       <Modal
//         open={modalOpen}
//         onClose={() => setModalOpen(false)}
//         title="Confirm Delete"
//         primaryAction={{
//           content: "Yes",
//           destructive: true,
//           onAction: confirmDelete,
//         }}
//         secondaryActions={[
//           {
//             content: "Cancel",
//             onAction: () => setModalOpen(false),
//           },
//         ]}
//       >
//         <Modal.Section>
//           <Text>Are you sure you want to delete this product from the bundle?</Text>
//         </Modal.Section>
//       </Modal>
//     </Page>
//   );
// }