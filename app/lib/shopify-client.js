import createApp from "@shopify/app-bridge";
import { getSessionToken } from "@shopify/app-bridge-utils";

export function createShopifyApp() {
  const host = new URLSearchParams(window.location.search).get("host");

  return createApp({
    apiKey: import.meta.env.VITE_SHOPIFY_API_KEY,
    host,
  });
}

export async function authenticatedFetch(url, options = {}) {
  const app = createShopifyApp();
  const token = await getSessionToken(app);

  return fetch(url, {
    ...options,
    headers: {
      ...(options.headers || {}),
      Authorization: `Bearer ${token}`, // 🔐 Send session token
    },
    credentials: "include",
  });
}
