import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { URLSearchParams } from "node:url";

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 5000;

const SHOP = process.env.SHOPIFY_SHOP || "xqhiqc-ty";
const CLIENT_ID = process.env.SHOPIFY_CLIENT_ID;
const CLIENT_SECRET = process.env.SHOPIFY_CLIENT_SECRET;
const STORE_URL = process.env.SHOPIFY_STORE_URL || "https://2friends.site";

let token = null;
let tokenExpiresAt = 0;

const FALLBACK_PRODUCTS = [
  {
    id: "1",
    name: "Luxury Stainless Steel Men’s Watch",
    handle: "luxury-stainless-steel-men-s-watch-waterproof-quartz-analog-wrist-watch",
    category: "Watches",
    price: 2999,
    description: "Premium stainless steel waterproof quartz watch.",
    image:
      "https://cdn.shopify.com/s/files/1/0992/5142/1462/files/4_854e7699-4bc6-4002-bd42-f8248db46809.avif?v=1778251329",
    legacyVariantId: "51298620801302",
    shopifyUrl:
      "https://2friends.site/products/luxury-stainless-steel-men-s-watch-waterproof-quartz-analog-wrist-watch",
  },
  {
    id: "2",
    name: "Wireless Bluetooth Noise Cancelling Headphones",
    handle: "wireless-bluetooth-noise-cancelling-headphones-deep-bass-over-ear-headset",
    category: "Headphones",
    price: 1500,
    description: "Deep bass wireless Bluetooth headphones.",
    image:
      "https://cdn.shopify.com/s/files/1/0992/5142/1462/files/8_90f4ab57-92ca-48f3-b264-6878a163dca0.webp?v=1778251633",
    legacyVariantId: "51298630828310",
    shopifyUrl:
      "https://2friends.site/products/wireless-bluetooth-noise-cancelling-headphones-deep-bass-over-ear-headset",
  },
  {
    id: "3",
    name: "Wireless Bluetooth AirPods Pro",
    handle: "wireless-bluetooth-airpods-pro-noise-cancelling-earbuds-with-charging-case",
    category: "AirPods",
    price: 2000,
    description: "Noise cancelling earbuds with charging case.",
    image:
      "https://cdn.shopify.com/s/files/1/0992/5142/1462/files/12.avif?v=1778252040",
    legacyVariantId: "51298634989846",
    shopifyUrl:
      "https://2friends.site/products/wireless-bluetooth-airpods-pro-noise-cancelling-earbuds-with-charging-case",
  },
  {
    id: "4",
    name: "Professional USB Condenser Microphone",
    handle: "professional-usb-condenser-microphone-studio-recording-gaming-mic",
    category: "Microphone",
    price: 3199,
    description: "Studio recording and gaming microphone.",
    image:
      "https://cdn.shopify.com/s/files/1/0992/5142/1462/files/16_09bc217c-e681-4efd-94c1-94acb77427f4.webp?v=1778252372",
    legacyVariantId: "51298640789782",
    shopifyUrl:
      "https://2friends.site/products/professional-usb-condenser-microphone-studio-recording-gaming-mic",
  },
];

async function readResponse(response) {
  const text = await response.text();

  if (text.startsWith("<!DOCTYPE") || text.startsWith("<html")) {
    throw new Error("Shopify returned HTML page.");
  }

  return JSON.parse(text);
}

async function getToken() {
  if (token && Date.now() < tokenExpiresAt - 60_000) {
    return token;
  }

  if (!CLIENT_ID || !CLIENT_SECRET) {
    throw new Error("Missing Shopify client credentials.");
  }

  const response = await fetch(
    `https://${SHOP}.myshopify.com/admin/oauth/access_token`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        grant_type: "client_credentials",
        client_id: CLIENT_ID,
        client_secret: CLIENT_SECRET,
      }),
    }
  );

  const data = await readResponse(response);

  if (!response.ok) {
    throw new Error(JSON.stringify(data));
  }

  token = data.access_token;
  tokenExpiresAt = Date.now() + (data.expires_in || 86400) * 1000;

  console.log("SHOPIFY TOKEN SCOPES:", data.scope);

  return token;
}

async function shopifyGraphql(query, variables = {}) {
  const response = await fetch(
    `https://${SHOP}.myshopify.com/admin/api/2025-01/graphql.json`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Shopify-Access-Token": await getToken(),
      },
      body: JSON.stringify({ query, variables }),
    }
  );

  const result = await readResponse(response);

  if (!response.ok || result.errors) {
    throw new Error(JSON.stringify(result.errors || result));
  }

  return result.data;
}

app.get("/", (req, res) => {
  res.send("2Friends Backend Running 🚀");
});

app.get("/health", (req, res) => {
  res.json({
    status: "ok",
    app: "2Friends Backend",
  });
});

app.get("/api/products", async (req, res) => {
  try {
    const query = `
      query Products {
        products(first: 50) {
          edges {
            node {
              id
              title
              handle
              productType
              description
              featuredMedia {
                preview {
                  image {
                    url
                  }
                }
              }
              variants(first: 1) {
                edges {
                  node {
                    id
                    legacyResourceId
                    price
                  }
                }
              }
            }
          }
        }
      }
    `;

    const data = await shopifyGraphql(query);

    const products = data.products.edges.map(({ node }) => {
      const variant = node.variants.edges[0]?.node;

      return {
        id: node.id,
        name: node.title,
        handle: node.handle,
        category: node.productType || "Gadgets",
        description: node.description || "Premium 2Friends product.",
        image: node.featuredMedia?.preview?.image?.url || null,
        price: Number(variant?.price || 0),
        variantId: variant?.id || null,
        legacyVariantId: variant?.legacyResourceId || null,
        shopifyUrl: `${STORE_URL}/products/${node.handle}`,
      };
    });

    res.json(products);
  } catch (error) {
    console.log("Shopify products failed, using fallback:", error.message);
    res.json(FALLBACK_PRODUCTS);
  }
});

app.post("/api/checkout", async (req, res) => {
  try {
    const { items } = req.body;

    if (!items || items.length === 0) {
      return res.status(400).json({ error: "Cart is empty" });
    }

    const cartParts = items
      .filter((item) => item.legacyVariantId)
      .map((item) => `${item.legacyVariantId}:${item.quantity || 1}`);

    if (cartParts.length === 0) {
      return res.status(400).json({ error: "No valid Shopify variants found" });
    }

    const checkoutUrl = `${STORE_URL}/cart/${cartParts.join(",")}`;

    res.json({ checkoutUrl });
  } catch (error) {
    res.status(500).json({
      error: "Checkout URL failed",
      details: error.message,
    });
  }
});

app.get("/api/orders", async (req, res) => {
  res.json([]);
});

app.listen(PORT, () => {
  console.log(`2Friends backend running on port ${PORT}`);
});
