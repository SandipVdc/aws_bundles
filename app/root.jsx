import {
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
} from "@remix-run/react";
import { useEffect } from "react";
import { AppProvider } from "@shopify/polaris";
import polarisStyles from "@shopify/polaris/build/esm/styles.css?url";
import enTranslations from "@shopify/polaris/locales/en.json"; // 👈 Required i18n!

export function links() {
  return [{ rel: "stylesheet", href: polarisStyles }];
}

export default function App() {
  useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search);
    const hostFromURL = searchParams.get("host");

    if (hostFromURL) {
      // Save host for later use in sessionStorage
      sessionStorage.setItem("shopify-host", hostFromURL);

      // Optional: make it globally accessible too
      window.__SHOPIFY_HOST__ = hostFromURL;
    } else {
      // Load from session if not in URL
      const hostFromSession = sessionStorage.getItem("shopify-host");
      if (hostFromSession) {
        window.__SHOPIFY_HOST__ = hostFromSession;
      }
    }
  }, []);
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
        <script src="https://cdn.shopify.com/shopifycloud/app-bridge.js"></script>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              window.fwSettings = {
                widget_id: 159000000122
              };
              !function(){
                if (typeof window.FreshworksWidget !== "function") {
                  var n = function() { n.q.push(arguments) };
                  n.q = [];
                  window.FreshworksWidget = n;
                }
              }();
            `,
          }}
        ></script>
        <script type="text/javascript" src="https://widget.freshworks.com/widgets/159000000122.js" async defer></script>
      </head>
      <body>
        <AppProvider i18n={enTranslations}> {/* ✅ Polaris context */}
          <Outlet />
        </AppProvider>
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}
