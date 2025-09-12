import { json } from "@remix-run/node";
import { useLoaderData } from '@remix-run/react';
import shopify from "../shopify.server";

export async function loader({ request }) {
  const { admin } = await shopify.authenticate.admin(request);
  const response = await admin.graphql(`
    {
      products(first: 10) {
        nodes {
          id
          title
          handle
          description
          images(first: 1) {
            nodes {
              altText
              url
            }
          }
          variants(first: 1) {
            nodes {
              id
              price
              compareAtPrice
              inventoryQuantity
              availableForSale
            }
          }
          status
          createdAt
        }
      }
    }
  `);

  const parsedResponse = await response.json();

  return json({
    products: parsedResponse.data.products.nodes,
  });
}

export default function Productpage() {
  const { products } = useLoaderData();

  return (
    <div>
      <h1>Shopify Products</h1>
      <ul>
        {products.map((product) => {
          const variant = product?.variants?.nodes[0];
          const quantity = variant?.inventoryQuantity;

          return (
            <li key={product.id}>
              <h2>{product.title}</h2>
              <h3>Price: {variant?.price}</h3>
              <p>Qty Available: {quantity}</p>
              <p>{product.description}</p>
              <p>
                <img
                  src={product?.images?.nodes[0]?.url}
                  alt={product?.images?.nodes[0]?.altText}
                />
              </p>
              <p>Handle: {product.handle}</p>
              <p>Status: {product.status}</p>
              <p>Created At: {product.createdAt}</p>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
