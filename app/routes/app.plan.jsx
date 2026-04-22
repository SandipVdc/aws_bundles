// import { useLoaderData, useSubmit, useNavigation } from "@remix-run/react";
// import { json, redirect } from "@remix-run/node";
// import {
//   Page,
//   Layout,
//   Text,
//   Card,
//   BlockStack,
//   Box,
//   InlineStack,
//   Badge,
//   Button,
//   Banner,
//   Divider,
//   List,
//   Modal,
// } from "@shopify/polaris";
// import { useState } from "react";
// import shopify from "../shopify.server";
// import prisma from "../db.server.js";
// import { Icon } from "@shopify/polaris";
// import { CheckIcon } from "@shopify/polaris-icons";

// const defaultShopPlan = {
//   plan: "free",
//   trialEndsAt: null,
//   inTrial: false,
//   canUseAi: false,
// };

// export async function loader({ request }) {
//   try {
//     const { session } = await shopify.authenticate.admin(request);
//     if (!session?.shop) {
//       return json({ shopPlan: defaultShopPlan }, { status: 401 });
//     }
//     const shop = session.shop;

//     if (!prisma) {
//       console.warn("app.plan: prisma client not available");
//       return json({ shopPlan: defaultShopPlan });
//     }
//     const delegate = prisma.shopPlan ?? prisma.ShopPlan;
//     if (!delegate) {
//       console.warn("app.plan: Prisma ShopPlan delegate missing. Run: npx prisma generate and restart the dev server.");
//       return json({ shopPlan: defaultShopPlan });
//     }

//     let row = await delegate.findUnique({ where: { shop } });
//     if (!row) {
//       row = await delegate.create({ data: { shop, plan: "free" } });
//     }

//     const now = new Date();
//     const trialEndsAt = row.trialEndsAt ? new Date(row.trialEndsAt) : null;
//     const inTrial = trialEndsAt && trialEndsAt > now;
    
//     // Check charge status if chargeId exists
//     let chargeActive = false;
//     if (row.chargeId && session?.accessToken) {
//       try {
//         const chargeResponse = await fetch(
//           `https://${shop}/admin/api/2024-01/recurring_application_charges/${row.chargeId}.json`,
//           {
//             method: "GET",
//             headers: {
//               "Content-Type": "application/json",
//               "X-Shopify-Access-Token": session.accessToken,
//             },
//           }
//         );

//         const chargeData = await chargeResponse.json();
//         const charge = chargeData?.recurring_application_charge;
        
//         if (charge && charge.status === "active") {
//           chargeActive = true;
//           // Ensure plan is pro if charge is active
//           if (row.plan !== "pro") {
//             await delegate.update({
//               where: { shop },
//               data: { plan: "pro" },
//             });
//             row.plan = "pro";
//           }
//         } else {
//           // Charge is not active, clear it
//           await delegate.update({
//             where: { shop },
//             data: { chargeId: null, plan: "free" },
//           });
//           row.plan = "free";
//           row.chargeId = null;
//         }
//       } catch (error) {
//         console.error("Error checking charge status in loader:", error);
//       }
//     }
    
//     const canUseAi = row.plan === "pro" || inTrial || chargeActive;

//     return json({
//       shopPlan: {
//         plan: row.plan,
//         trialEndsAt: row.trialEndsAt,
//         inTrial,
//         canUseAi,
//         chargeId: row.chargeId,
//       },
//     });
//   } catch (e) {
//     console.error("app.plan loader:", e);
//     return json({ shopPlan: defaultShopPlan }, { status: 500 });
//   }
// }

// export async function action({ request }) {
//   if (request.method !== "POST") {
//     return json({ error: "Method not allowed" }, { status: 405 });
//   }
//   try {
//     const { session } = await shopify.authenticate.admin(request);
//     if (!session?.shop) {
//       return json({ error: "Unauthorized" }, { status: 401 });
//     }
//     const shop = session.shop;
//     const formData = await request.formData();
//     const intent = formData.get("intent");

//     if (intent === "startTrial" || intent === "subscribePro") {
//       // Redirect to billing page to create/activate charge
//       return redirect("/app/billing");
//     }

//     if (intent === "cancelPlan") {
//       if (!prisma) {
//         return json({ error: "Plan service unavailable" }, { status: 503 });
//       }
//       const delegate = prisma.shopPlan ?? prisma.ShopPlan;
//       if (!delegate) {
//         return json({ error: "Plan service unavailable." }, { status: 503 });
//       }
      
//       // Cancel the charge via Shopify REST API
//       const shopPlan = await delegate.findUnique({ where: { shop } });
      
//       if (shopPlan?.chargeId && session?.accessToken) {
//         try {
//           const cancelResponse = await fetch(
//             `https://${shop}/admin/api/2024-01/recurring_application_charges/${shopPlan.chargeId}.json`,
//             {
//               method: "DELETE",
//               headers: {
//                 "Content-Type": "application/json",
//                 "X-Shopify-Access-Token": session.accessToken,
//               },
//             }
//           );

//           const cancelData = await cancelResponse.json();
          
//           if (cancelData.errors) {
//             console.error("Charge cancellation errors:", cancelData.errors);
//           }
//         } catch (error) {
//           console.error("Error cancelling charge:", error);
//         }
//       }
      
//       // Update plan to free and clear charge ID
//       await delegate.update({
//         where: { shop },
//         data: { plan: "free", trialEndsAt: null, chargeId: null },
//       });
//       return json({ success: true, cancelled: true });
//     }

//     return json({ error: "Unknown intent" }, { status: 400 });
//   } catch (e) {
//     console.error("app.plan action:", e);
//     return json({ error: "Failed to update plan" }, { status: 500 });
//   }
// }

// export default function PlanPage() {
//   const { shopPlan } = useLoaderData();
//   const submit = useSubmit();
//   const navigation = useNavigation();
//   const [cancelModalOpen, setCancelModalOpen] = useState(false);
//   const loading = navigation.state === "submitting";

//   const handleStartTrial = () => {
//     submit({ intent: "startTrial" }, { method: "POST" });
//   };

//   const handleCancelPlan = () => {
//     setCancelModalOpen(false);
//     submit({ intent: "cancelPlan" }, { method: "POST" });
//   };

//   const isPro = shopPlan?.canUseAi ?? false;
//   const inTrial = shopPlan?.inTrial ?? false;
//   const trialEndsAt = shopPlan?.trialEndsAt
//     ? new Date(shopPlan.trialEndsAt).toLocaleDateString(undefined, {
//         month: "short",
//         day: "numeric",
//         year: "numeric",
//       })
//     : null;

//   return (
//     <Page title="Plan" backAction={{ content: "Home", url: "/app" }}>
//       <BlockStack gap="400">
//         {inTrial && (
//           <Banner tone="success" title="You're on a Pro trial">
//             Your 14-day free trial ends on {trialEndsAt}. You have full access to
//             AI bundles until then.
//           </Banner>
//         )}

//         {/* <Layout>
//           <Layout.Section>
//             <BlockStack gap="400">
//               <Card>
//                 <BlockStack gap="400">
//                   <Text variant="headingMd" as="h2">
//                   30 Day Money Back Guarantee
//                   </Text>
//                   <Text variant="bodyMd" tone="subdued">
//                   We’re sure you’ll love using Bundles Curator AI and see a significant increase in your AOV.  However, if for any reason you aren’t completely satisfied, we provide a no-hassle 30 day money-back guarantee.
//                   </Text>
//                   <Divider />
//                   <InlineStack blockAlign="start" gap="400">
//                     <Box minWidth="200px">
//                       <BlockStack gap="200">
//                         <InlineStack align="space-between" blockAlign="center">
//                           <Text variant="headingSm" as="h3">
//                           Starter
//                           </Text>
//                           {shopPlan?.plan === "free" && !inTrial && (
//                             <Badge tone="info">Current</Badge>
//                           )}
//                         </InlineStack>
//                         <Text variant="bodyMd" tone="subdued">
//                           Static bundles only. Manually select products and set
//                           discounts.
//                         </Text>
//                         <List type="bullet">
//                           <List.Item>Unlimited static bundles</List.Item>
//                           <List.Item>Custom discounts</List.Item>
//                           <List.Item>Collections & placement</List.Item>
//                         </List>
//                       </BlockStack>
//                     </Box>
//                     <Box minWidth="200px">
//                       <BlockStack gap="200">
//                         <InlineStack align="space-between" blockAlign="center">
//                           <Text variant="headingSm" as="h3">
//                             Pro 
//                           </Text>
//                           {(isPro || inTrial) && (
//                             <Badge tone="success">
//                               {inTrial ? "Trial" : "Current"}
//                             </Badge>
//                           )}
//                         </InlineStack>
//                         <Text variant="bodyMd" tone="subdued">
//                           Everything in Free, plus AI-powered bundle
//                           recommendations.
//                         </Text>
//                           <List type="bullet">
//                             <List.Item>AI Bundle option</List.Item>
//                             <List.Item>AI-driven product suggestions</List.Item>
//                             <List.Item>Dynamic bundles & strategies</List.Item>
//                           </List>
//                         {!isPro && (
//                           <Box paddingBlockStart="200">
//                             <Button
//                               variant="primary"
//                               onClick={handleStartTrial}
//                               loading={loading}
//                             >
//                               Subscribe to Pro Plan
//                             </Button>
//                             <Text variant="bodySm" tone="subdued" paddingBlockStart="200">
//                               14-day free trial, then $9/month
//                             </Text>
//                           </Box>
//                         )}
//                         {inTrial && (
//                           <Text variant="bodySm" tone="subdued">
//                             Trial ends {trialEndsAt}
//                           </Text>
//                         )}
//                         {(isPro || inTrial) && (
//                           <Box paddingBlockStart="300">
//                             <Button
//                               variant="plain"
//                               tone="critical"
//                               onClick={() => setCancelModalOpen(true)}
//                               loading={loading}
//                             >
//                               Cancel plan
//                             </Button>
//                           </Box>
//                         )}
//                       </BlockStack>
//                     </Box>
//                   </InlineStack>
//                 </BlockStack>
//               </Card>

//               <Modal
//                 open={cancelModalOpen}
//                 onClose={() => setCancelModalOpen(false)}
//                 title="Cancel Pro plan?"
//                 primaryAction={{
//                   content: "Yes, cancel plan",
//                   destructive: true,
//                   onAction: handleCancelPlan,
//                   loading,
//                 }}
//                 secondaryActions={[
//                   {
//                     content: "Keep plan",
//                     onAction: () => setCancelModalOpen(false),
//                   },
//                 ]}
//               >
//                 <Modal.Section>
//                   <BlockStack gap="200">
//                     <Text as="p" variant="bodyMd">
//                       You will be downgraded to the Free plan. AI Bundle option will be disabled. Your existing static bundles will not be affected.
//                     </Text>
//                     {inTrial && (
//                       <Text as="p" variant="bodyMd" tone="subdued">
//                         Your trial will end now. You can start a new trial later if you change your mind.
//                       </Text>
//                     )}
//                   </BlockStack>
//                 </Modal.Section>
//               </Modal>

//               <Card>
//                 <BlockStack gap="300">
//                   <Text variant="headingMd" as="h2">
//                     Trust & guarantees
//                   </Text>
//                   <Banner tone="info">
//                     <BlockStack gap="200">
//                       <Text variant="bodyMd" as="p" fontWeight="semibold">
//                         14-day free trial
//                       </Text>
//                       <Text variant="bodyMd" as="p" tone="subdued">
//                         Try Pro at no cost for 14 days. After trial, $9/month. You
//                         can cancel anytime.
//                       </Text>
//                       <Text variant="bodyMd" as="p" fontWeight="semibold">
//                         Money-back guarantee
//                       </Text>
//                       <Text variant="bodyMd" as="p" tone="subdued">
//                         If you're not satisfied, we offer a money-back guarantee.
//                         Contact support within the guarantee period.
//                       </Text>
//                     </BlockStack>
//                   </Banner>
//                 </BlockStack>
//               </Card>
//             </BlockStack>
//           </Layout.Section>
//         </Layout> */}
//         <Layout>
//           <Layout.Section>
//             <BlockStack gap="400">
//               <Card>
//                 <BlockStack gap="400">
//                   <Text variant="headingMd" as="h2">
//                     30 Day Money Back Guarantee
//                   </Text>
//                   <Text variant="bodyMd" tone="subdued">
//                     We're sure you'll love using Bundles Curator AI and see a significant increase in your AOV. However, if for any reason you aren't completely satisfied, we provide a no-hassle 30 day money-back guarantee.
//                   </Text>
//                   <Divider />
//                   <InlineStack blockAlign="start" gap="400">
//                     <Box minWidth="200px">
//                       <BlockStack gap="200">
//                         <InlineStack align="space-between" blockAlign="center">
//                           <Text variant="headingSm" as="h3">
//                             Starter
//                           </Text>
//                           {shopPlan?.plan === "free" && !inTrial && (
//                             <Badge tone="info">Current</Badge>
//                           )}
//                         </InlineStack>
//                         <Text variant="bodyMd" tone="subdued">
//                           Static bundles only. Manually select products and set
//                           discounts.
//                         </Text>
//                         <BlockStack gap="150">
//                           <InlineStack gap="150" blockAlign="center" align="start">
//                             <Box>
//                               <Icon source={CheckIcon} />
//                             </Box>
//                             <Text variant="bodyMd">Unlimited static bundles</Text>
//                           </InlineStack>
//                           <InlineStack gap="150" blockAlign="center" align="start">
//                             <Box>
//                               <Icon source={CheckIcon}  />
//                             </Box>
//                             <Text variant="bodyMd">Custom discounts</Text>
//                           </InlineStack>
//                           <InlineStack gap="150" blockAlign="center" align="start">
//                             <Box>
//                               <Icon source={CheckIcon}  />
//                             </Box>
//                             <Text variant="bodyMd">Collections & placement</Text>
//                           </InlineStack>
//                         </BlockStack>
//                       </BlockStack>
//                     </Box>
//                     <Box minWidth="200px">
//                       <BlockStack gap="200">
//                         <InlineStack align="space-between" blockAlign="center">
//                           <Text variant="headingSm" as="h3">
//                             Pro
//                           </Text>
//                           {(isPro || inTrial) && (
//                             <Badge tone="success">
//                               {inTrial ? "Trial" : "Current"}
//                             </Badge>
//                           )}
//                         </InlineStack>
//                         <Text variant="bodyMd" tone="subdued">
//                           Everything in Free, plus AI-powered bundle
//                           recommendations.
//                         </Text>
//                         <BlockStack gap="150">
//                           <InlineStack gap="150" blockAlign="center" align="start">
//                             <Box>
//                               <Icon source={CheckIcon}  />
//                             </Box>
//                             <Text variant="bodyMd">AI Bundle option</Text>
//                           </InlineStack>
//                           <InlineStack gap="150" blockAlign="center" align="start">
//                             <Box>
//                               <Icon source={CheckIcon} />
//                             </Box>
//                             <Text variant="bodyMd">AI-driven product suggestions</Text>
//                           </InlineStack>
//                           <InlineStack gap="150" blockAlign="center" align="start">
//                             <Box>
//                               <Icon source={CheckIcon}  />
//                             </Box>
//                             <Text variant="bodyMd">Dynamic bundles & strategies</Text>
//                           </InlineStack>
//                         </BlockStack>
//                         {!isPro && (
//                           <Box paddingBlockStart="200">
//                             <Button
//                               variant="primary"
//                               onClick={handleStartTrial}
//                               loading={loading}
//                             >
//                               Subscribe to Pro Plan
//                             </Button>
//                             <Text variant="bodySm" tone="subdued" paddingBlockStart="200">
//                               14-day free trial, then $9/month
//                             </Text>
//                           </Box>
//                         )}
//                         {inTrial && (
//                           <Text variant="bodySm" tone="subdued">
//                             Trial ends {trialEndsAt}
//                           </Text>
//                         )}
//                         {(isPro || inTrial) && (
//                           <Box paddingBlockStart="300">
//                             <Button
//                               variant="plain"
//                               tone="critical"
//                               onClick={() => setCancelModalOpen(true)}
//                               loading={loading}
//                             >
//                               Cancel plan
//                             </Button>
//                           </Box>
//                         )}
//                       </BlockStack>
//                     </Box>
//                   </InlineStack>
//                 </BlockStack>
//               </Card>

//               <Modal
//                 open={cancelModalOpen}
//                 onClose={() => setCancelModalOpen(false)}
//                 title="Cancel Pro plan?"
//                 primaryAction={{
//                   content: "Yes, cancel plan",
//                   destructive: true,
//                   onAction: handleCancelPlan,
//                   loading,
//                 }}
//                 secondaryActions={[
//                   {
//                     content: "Keep plan",
//                     onAction: () => setCancelModalOpen(false),
//                   },
//                 ]}
//               >
//                 <Modal.Section>
//                   <BlockStack gap="200">
//                     <Text as="p" variant="bodyMd">
//                       You will be downgraded to the Free plan. AI Bundle option will be disabled. Your existing static bundles will not be affected.
//                     </Text>
//                     {inTrial && (
//                       <Text as="p" variant="bodyMd" tone="subdued">
//                         Your trial will end now. You can start a new trial later if you change your mind.
//                       </Text>
//                     )}
//                   </BlockStack>
//                 </Modal.Section>
//               </Modal>

//               <Card>
//                 <BlockStack gap="300">
//                   <Text variant="headingMd" as="h2">
//                     Trust & guarantees
//                   </Text>
//                   <Banner tone="info">
//                     <BlockStack gap="200">
//                       <Text variant="bodyMd" as="p" fontWeight="semibold">
//                         14-day free trial
//                       </Text>
//                       <Text variant="bodyMd" as="p" tone="subdued">
//                         Try Pro at no cost for 14 days. After trial, $9/month. You
//                         can cancel anytime.
//                       </Text>
//                       <Text variant="bodyMd" as="p" fontWeight="semibold">
//                         Money-back guarantee
//                       </Text>
//                       <Text variant="bodyMd" as="p" tone="subdued">
//                         If you're not satisfied, we offer a money-back guarantee.
//                         Contact support within the guarantee period.
//                       </Text>
//                     </BlockStack>
//                   </Banner>
//                 </BlockStack>
//               </Card>
//             </BlockStack>
//           </Layout.Section>
//         </Layout>
//       </BlockStack>
//     </Page>
//   );
// }
import { useLoaderData, useSubmit, useNavigation } from "@remix-run/react";
import { json, redirect } from "@remix-run/node";
import {
  Page,
  Layout,
  Text,
  Card,
  BlockStack,
  Box,
  InlineStack,
  Badge,
  Button,
  Banner,
  Divider,
  List,
  Modal,
} from "@shopify/polaris";
import { useState } from "react";
import shopify from "../shopify.server";
import prisma from "../db.server.js";
import { Icon } from "@shopify/polaris";
import { CheckIcon } from "@shopify/polaris-icons";

const defaultShopPlan = {
  plan: "free",
  trialEndsAt: null,
  inTrial: false,
  canUseAi: false,
};

export async function loader({ request }) {
  try {
    const { session } = await shopify.authenticate.admin(request);
    if (!session?.shop) {
      return json({ shopPlan: defaultShopPlan }, { status: 401 });
    }
    const shop = session.shop;

    if (!prisma) {
      console.warn("app.plan: prisma client not available");
      return json({ shopPlan: defaultShopPlan });
    }
    const delegate = prisma.shopPlan ?? prisma.ShopPlan;
    if (!delegate) {
      console.warn("app.plan: Prisma ShopPlan delegate missing. Run: npx prisma generate and restart the dev server.");
      return json({ shopPlan: defaultShopPlan });
    }

    let row = await delegate.findUnique({ where: { shop } });
    if (!row) {
      row = await delegate.create({ data: { shop, plan: "free" } });
    }

    const now = new Date();
    const trialEndsAt = row.trialEndsAt ? new Date(row.trialEndsAt) : null;
    const inTrial = trialEndsAt && trialEndsAt > now;
    
    // Check charge status if chargeId exists
    let chargeActive = false;
    if (row.chargeId && session?.accessToken) {
      try {
        const chargeResponse = await fetch(
          `https://${shop}/admin/api/2024-01/recurring_application_charges/${row.chargeId}.json`,
          {
            method: "GET",
            headers: {
              "Content-Type": "application/json",
              "X-Shopify-Access-Token": session.accessToken,
            },
          }
        );

        const chargeData = await chargeResponse.json();
        const charge = chargeData?.recurring_application_charge;
        
        if (charge && charge.status === "active") {
          chargeActive = true;
          // Charge is active: keep stored plan ("starter" or "pro").
          // If missing/invalid, default to pro.
          if (!row.plan || row.plan === "free") {
            await delegate.update({ where: { shop }, data: { plan: "pro" } });
            row.plan = "pro";
          }
        } else {
          // Charge is not active, clear it
          await delegate.update({
            where: { shop },
            data: { chargeId: null, plan: "free" },
          });
          row.plan = "free";
          row.chargeId = null;
        }
      } catch (error) {
        console.error("Error checking charge status in loader:", error);
      }
    }
    
    // Only Pro (or an active trial) can use AI features.
    // Starter is paid but does NOT unlock AI.
    const canUseAi = row.plan === "pro" || inTrial;

    return json({
      shopPlan: {
        plan: row.plan,
        trialEndsAt: row.trialEndsAt,
        inTrial,
        canUseAi,
        chargeId: row.chargeId,
      },
    });
  } catch (e) {
    console.error("app.plan loader:", e);
    return json({ shopPlan: defaultShopPlan }, { status: 500 });
  }
}

export async function action({ request }) {
  if (request.method !== "POST") {
    return json({ error: "Method not allowed" }, { status: 405 });
  }
  try {
    const { session } = await shopify.authenticate.admin(request);
    if (!session?.shop) {
      return json({ error: "Unauthorized" }, { status: 401 });
    }
    const shop = session.shop;
    const delegate = prisma.shopPlan ?? prisma.ShopPlan;
    if (!delegate) {
      return json({ error: "Plan service unavailable." }, { status: 503 });
    }
    const formData = await request.formData();
    const intent = formData.get("intent");

    if (intent === "subscribeStarter") {
      // Persist the user's selection before billing redirect.
      // This avoids embedded redirects dropping the `?plan=starter` query.
      await delegate.upsert({
        where: { shop },
        create: { shop, plan: "starter" },
        update: { plan: "starter" },
      });
      return redirect("/app/billing?plan=starter");
    }
    if (intent === "subscribePro" || intent === "startTrial") {
      await delegate.upsert({
        where: { shop },
        create: { shop, plan: "pro" },
        update: { plan: "pro" },
      });
      return redirect("/app/billing?plan=pro");
    }

    if (intent === "cancelPlan") {
      if (!prisma) {
        return json({ error: "Plan service unavailable" }, { status: 503 });
      }
      
      // Cancel the charge via Shopify REST API
      const shopPlan = await delegate.findUnique({ where: { shop } });
      
      if (shopPlan?.chargeId && session?.accessToken) {
        try {
          const cancelResponse = await fetch(
            `https://${shop}/admin/api/2024-01/recurring_application_charges/${shopPlan.chargeId}.json`,
            {
              method: "DELETE",
              headers: {
                "Content-Type": "application/json",
                "X-Shopify-Access-Token": session.accessToken,
              },
            }
          );

          const cancelData = await cancelResponse.json();
          
          if (cancelData.errors) {
            console.error("Charge cancellation errors:", cancelData.errors);
          }
        } catch (error) {
          console.error("Error cancelling charge:", error);
        }
      }
      
      // Update plan to free and clear charge ID
      await delegate.update({
        where: { shop },
        data: { plan: "free", trialEndsAt: null, chargeId: null },
      });
      return json({ success: true, cancelled: true });
    }

    return json({ error: "Unknown intent" }, { status: 400 });
  } catch (e) {
    console.error("app.plan action:", e);
    return json({ error: "Failed to update plan" }, { status: 500 });
  }
}

export default function PlanPage() {
  const { shopPlan } = useLoaderData();
  const submit = useSubmit();
  const navigation = useNavigation();
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const loading = navigation.state === "submitting";

  const handleSubscribeStarter = () => {
    submit({ intent: "subscribeStarter" }, { method: "POST" });
  };
  const handleSubscribePro = () => {
    submit({ intent: "subscribePro" }, { method: "POST" });
  };

  const handleCancelPlan = () => {
    setCancelModalOpen(false);
    submit({ intent: "cancelPlan" }, { method: "POST" });
  };

  const isPro = shopPlan?.canUseAi ?? false;
  const inTrial = shopPlan?.inTrial ?? false;
  const isStarter = shopPlan?.plan === "starter";
  const isProPlan = shopPlan?.plan === "pro";
  const trialEndsAt = shopPlan?.trialEndsAt
    ? new Date(shopPlan.trialEndsAt).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : null;

  const starterFeatures = [
    "Quantity discounts",
    "Offering multiple products bundled at a discount",
    "BOGO",
    "Free Gifts",
    "Free shipping",
    "Manually curated bundles"
  ];

  const proFeatures = [
    "Quantity discounts",
    "Offering multiple products bundled at a discount",
    "BOGO",
    "Free Gifts",
    "Free shipping",
    "Manually curated bundles",
    "AI curated bundles",
    "Frequently bought together (AI)",
    "Personalized bundles (AI)",
    "Cross sell bundles (AI)",
    "Trending bundles (AI)"
  ];

  return (
    <Page title="Pricing" backAction={{ content: "Home", url: "/app" }}>
      
      <BlockStack gap="400">
      <Divider borderColor="border"/>
        {inTrial && (
          <Banner tone="success" title="You're on a Pro trial">
            Your trial ends on {trialEndsAt}. You have full access to AI bundles until then.
          </Banner>
        )}

        <Layout>
          <Layout.Section>
            <Card>
              <BlockStack gap="400">
                <Text variant="headingMd" as="h2">
                  30 Day Money Back Guarantee
                </Text>
                <Text variant="bodyMd" tone="subdued">
                  We're sure you'll love using Bundles Curator AI and see a significant increase in your AOV. However, if for any reason you aren't completely satisfied, we provide a no-hassle 30 day money-back guarantee.
                </Text>
              </BlockStack>
            </Card>
          </Layout.Section>
        </Layout>

        <Layout>
          <Layout.Section>
            <BlockStack gap="400">
             
                <BlockStack gap="400">
                  <InlineStack blockAlign="stretch" gap="400" wrap={false}>
                    {/* Starter Plan */}
                   
                  <Box 
                    borderColor="border" 
                    borderWidth="025" 
                    borderRadius="200" 
                    padding="400"
                    width="100%"
                    background="bg-surface"
                  >
                    <BlockStack gap="400">
                      <BlockStack gap="600">
                        <InlineStack align="space-between" blockAlign="center">
                          <Text variant="headingLg" as="h3" fontWeight="bold">
                            Starter
                          </Text>
                          {isStarter && !inTrial && (
                            <Badge tone="info">Current</Badge>
                          )}
                        </InlineStack>
                      </BlockStack>

                      <BlockStack gap="100" >
                        {starterFeatures.map((feature, index) => (
                          <InlineStack key={index} gap="200" blockAlign="center">
                            <Box width="20px">
                              <Icon source={CheckIcon} tone="base" />
                            </Box>
                            <Text variant="bodyMd">{feature}</Text>
                          </InlineStack>
                        ))}
                      </BlockStack>

                      <BlockStack gap="200" className="pricing" style={{ paddingTop: '128px' }}>
                        <Text variant="headingXl" as="p" fontWeight="bold">
                          $9.00 / month
                        </Text>
                        <Box>
                          <Button 
                            variant="primary" 
                            onClick={handleSubscribeStarter}
                            disabled={isStarter && !inTrial}
                          >
                            Get started with a 14-day FREE trial
                          </Button>
                        </Box>
                      </BlockStack>
                    </BlockStack>
                  </Box>
                    {/* Pro Plan */}
                    <Box 
                      borderColor="border" 
                      borderWidth="025" 
                      borderRadius="200" 
                      padding="400"
                      width="100%"
                      background="bg-surface"
                    >
                      <BlockStack gap="400">
                        <BlockStack gap="200">
                          <InlineStack align="space-between" blockAlign="center">
                            <Text variant="headingLg" as="h3" fontWeight="bold">
                              Pro
                            </Text>
                            {(isProPlan || inTrial) && (
                              <Badge tone="success">
                                {inTrial ? "Trial" : "Current"}
                              </Badge>
                            )}
                          </InlineStack>
                          {/* <Text variant="bodyMd" tone="subdued">
                            Everything in Free, plus AI-powered bundle recommendations.
                          </Text> */}
                        </BlockStack>

                        <BlockStack gap="100">
                          {/* Basic features */}
                          {starterFeatures.map((feature, index) => (
                            <InlineStack key={`basic-${index}`} gap="200" blockAlign="center">
                              <Box width="20px">
                                <Icon source={CheckIcon} tone="base" />
                              </Box>
                              <Text variant="bodyMd">{feature}</Text>
                            </InlineStack>
                          ))}
                          
                          {/* Divider */}
                          {/* <Box paddingBlock="200" paddingInline="0">
                            <Divider />
                          </Box> */}
                          
                          {/* AI features */}
                          {proFeatures.slice(6).map((feature, index) => (
                            <InlineStack key={`ai-${index}`} gap="200" blockAlign="center">
                              <Box width="20px">
                                <Icon source={CheckIcon} tone="base" />
                              </Box>
                              <Text variant="bodyMd" >{feature}</Text>
                            </InlineStack>
                          ))}
                        </BlockStack>

                        <BlockStack gap="200">
                          <Text variant="headingXl" as="p" fontWeight="bold">
                            $9.00 / month
                          </Text>
                          <Box>
                            {(!isProPlan || inTrial) && (
                              <Button 
                                variant="primary" 
                                onClick={handleSubscribePro}
                              >
                                Get started with a 14-day FREE trial
                              </Button>
                            )}
                            {isProPlan && !inTrial && (
                              <Button
                                variant="plain"
                                tone="critical"
                                onClick={() => setCancelModalOpen(true)}
                                loading={loading}
                              >
                                Cancel plan
                              </Button>
                            )}
                          </Box>
                        </BlockStack>
                      </BlockStack>
                    </Box>
                  </InlineStack>
                </BlockStack>
              

              <Modal
                open={cancelModalOpen}
                onClose={() => setCancelModalOpen(false)}
                title="Cancel Pro plan?"
                primaryAction={{
                  content: "Yes, cancel plan",
                  destructive: true,
                  onAction: handleCancelPlan,
                  loading,
                }}
                secondaryActions={[
                  {
                    content: "Keep plan",
                    onAction: () => setCancelModalOpen(false),
                  },
                ]}
              >
                <Modal.Section>
                  <BlockStack gap="200">
                    <Text as="p" variant="bodyMd">
                      You will be downgraded to the Free plan. AI Bundle option will be disabled. Your existing static bundles will not be affected.
                    </Text>
                    {inTrial && (
                      <Text as="p" variant="bodyMd" tone="subdued">
                        Your trial will end now. You can start a new trial later if you change your mind.
                      </Text>
                    )}
                  </BlockStack>
                </Modal.Section>
              </Modal>
{/* 
              <Card>
                <BlockStack gap="300">
                  <Text variant="headingMd" as="h2">
                    Trust & guarantees
                  </Text>
                  <Banner tone="info">
                    <BlockStack gap="200">
                      <Text variant="bodyMd" as="p" fontWeight="semibold">
                        14-day free trial
                      </Text>
                      <Text variant="bodyMd" as="p" tone="subdued">
                        Try Pro at no cost for 14 days. After trial, $9/month. You
                        can cancel anytime.
                      </Text>
                      <Text variant="bodyMd" as="p" fontWeight="semibold">
                        Money-back guarantee
                      </Text>
                      <Text variant="bodyMd" as="p" tone="subdued">
                        If you're not satisfied, we offer a money-back guarantee.
                        Contact support within the guarantee period.
                      </Text>
                    </BlockStack>
                  </Banner>
                </BlockStack>
              </Card> */}
            </BlockStack>
          </Layout.Section>
        </Layout>
      </BlockStack>
    </Page>
  );
  
}
