import { redirect } from "@remix-run/node";

export async function loader({ request }) {
  const url = new URL(request.url);
  const host = url.searchParams.get("host");
  const storedHost = url.searchParams.get("shopify-host");

  if (!host && storedHost) {
    url.searchParams.set("host", storedHost);
    return redirect(url.toString());
  }

  // Final fallback → re-authenticate if host missing
  if (!host) {
    const shop = url.searchParams.get("shop");
    if (shop) return redirect(`/auth?shop=${shop}`);
  }

  return null;
}

export default function CatchAll() {
  return null;
}
