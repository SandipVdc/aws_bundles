// // root.jsx
// import {
//   Links,
//   Meta,
//   Outlet,
//   Scripts,
//   ScrollRestoration,
// } from "@remix-run/react";
// import { useEffect } from "react";
// import { AppProvider as PolarisAppProvider } from "@shopify/polaris";
// import enTranslations from "@shopify/polaris/locales/en.json";
// import polarisStyles from "@shopify/polaris/build/esm/styles.css?url";

// export function links() {
//   return [{ rel: "stylesheet", href: polarisStyles }];
// }

// export default function App() {
//   useEffect(() => {
//     const params = new URLSearchParams(window.location.search);
//     const hostFromURL = params.get("host");

//     if (hostFromURL) {
//       sessionStorage.setItem("shopify-host", hostFromURL);
//       window.__SHOPIFY_HOST__ = hostFromURL;
//     } else {
//       const hostFromSession = sessionStorage.getItem("shopify-host");
//       if (hostFromSession) {
//         window.__SHOPIFY_HOST__ = hostFromSession;
//       }
//     }

//     // Lazy-load Freshworks widget to avoid racing App Bridge
//     const loadFreshworks = () => {
//       try {
//         window.fwSettings = { widget_id: 159000000122 };

//         if (typeof window.FreshworksWidget !== "function") {
//           const fw = function () {
//             fw.q.push(arguments);
//           };
//           fw.q = [];
//           window.FreshworksWidget = fw;
//         }

//         const script = document.createElement("script");
//         script.src = "https://widget.freshworks.com/widgets/159000000122.js";
//         script.async = true;
//         script.defer = true;
//         document.head.appendChild(script);
//       } catch (err) {
//         console.warn("Freshworks load error", err);
//       }
//     };

//     setTimeout(loadFreshworks, 400);
//   }, []);

//   return (
//     <html>
//       <head>
//         <meta charSet="utf-8" />
//         <meta name="viewport" content="width=device-width,initial-scale=1" />
//         <link rel="preconnect" href="https://cdn.shopify.com/" />
//         <link
//           rel="stylesheet"
//           href="https://cdn.shopify.com/static/fonts/inter/v4/styles.css"
//         />

//         <Meta />
//         <Links />



//       </head>

//       <body>
//         <PolarisAppProvider i18n={enTranslations}>
//           <Outlet />
//         </PolarisAppProvider>

//         <ScrollRestoration />
//         <Scripts />
//       </body>
//     </html>
//   );
// }
import {
  Links,
  Meta,
  Outlet,
  Scripts,    
  ScrollRestoration,
  useLoaderData,
} from "@remix-run/react";
import { useEffect } from "react";
import { AiBundleBatchBannerProcessor } from "./components/AiBundleBatchBannerProcessor";
import { AppProvider as PolarisAppProvider } from "@shopify/polaris";
import enTranslations from "@shopify/polaris/locales/en.json";
import polarisStyles from "@shopify/polaris/build/esm/styles.css?url";

export function links() {
  return [{ rel: "stylesheet", href: polarisStyles }];
}

// Add loader to pass API key
export async function loader() {
  return {
    apiKey: process.env.SHOPIFY_API_KEY || "",
    host: process.env.SHOPIFY_APP_URL || "",
  };
}

export default function App() {
  const { apiKey } = useLoaderData();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const hostFromURL = params.get("host");

    if (hostFromURL) {
      sessionStorage.setItem("shopify-host", hostFromURL);
      window.__SHOPIFY_HOST__ = hostFromURL;
    } else {
      const hostFromSession = sessionStorage.getItem("shopify-host");
      if (hostFromSession) {
        window.__SHOPIFY_HOST__ = hostFromSession;
      }
    }

    // Initialize Shopify App Bridge
    if (window.__SHOPIFY_HOST__ && apiKey) {
      // Set shopify object for App Bridge
      window.shopify = {
        environment: {
          embedded: true,
        },
        config: {
          apiKey: apiKey,
          host: window.__SHOPIFY_HOST__,
        },
      };
    }

    // Lazy-load Freshworks widget to avoid racing App Bridge
    const loadFreshworks = () => {
      try {
        window.fwSettings = { widget_id: 159000000122 };

        if (typeof window.FreshworksWidget !== "function") {
          const fw = function () {
            fw.q.push(arguments);
          };
          fw.q = [];
          window.FreshworksWidget = fw;
        }

        const script = document.createElement("script");
        script.src = "https://widget.freshworks.com/widgets/159000000122.js";
        script.async = true;
        script.defer = true;
        document.head.appendChild(script);
      } catch (err) {
        console.warn("Freshworks load error", err);
      }
    };

    setTimeout(loadFreshworks, 400);
  }, [apiKey]);

  return (
    <html>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width,initial-scale=1" />
        <link rel="preconnect" href="https://cdn.shopify.com/" />
        <link
          rel="stylesheet"
          href="https://cdn.shopify.com/static/fonts/inter/v4/styles.css"
        />
        <Meta />
        <Links />

        {/* Add Shopify App Bridge Script */}
        <script
          src="https://cdn.shopify.com/shopifycloud/app-bridge.js"
          data-api-key={apiKey}
        />
      </head>

      <body>
        <PolarisAppProvider i18n={enTranslations}>
          <Outlet />
          <AiBundleBatchBannerProcessor />
        </PolarisAppProvider>

        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}