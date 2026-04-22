// app.jsx
import { Link, Outlet, useLoaderData, useRouteError } from "@remix-run/react";
import { boundary } from "@shopify/shopify-app-remix/server";
import { AppProvider } from "@shopify/shopify-app-remix/react";
import { NavMenu } from "@shopify/app-bridge-react";
import polarisStyles from "@shopify/polaris/build/esm/styles.css?url";
import { authenticate } from "../shopify.server";

export const links = () => [{ rel: "stylesheet", href: polarisStyles }];

export const loader = async ({ request }) => {
  await authenticate.admin(request);

  const url = new URL(request.url);
  const host = url.searchParams.get("host") || "";

  return {
    apiKey: process.env.SHOPIFY_API_KEY,
    host,
  };
};

export default function App() {
  let { apiKey, host } = useLoaderData();

  // CLIENT-SIDE FALLBACK for refresh
  if (typeof window !== "undefined") {
    const fallback =
      window.__SHOPIFY_HOST__ || sessionStorage.getItem("shopify-host");
    if (!host && fallback) host = fallback;
  }

  return (
    <AppProvider isEmbeddedApp apiKey={apiKey} host={host}>
      <NavMenu>
        <Link to="/app" rel="home">
          Home
        </Link>
        <Link to="/app/plan">Plan</Link>
        <Link to="/app/analytics">Analytics</Link> 
      </NavMenu>

      <Outlet />
    </AppProvider>
  );
}

export function ErrorBoundary() {
  return boundary.error(useRouteError());
}

export const headers = (headersArgs) => boundary.headers(headersArgs);
