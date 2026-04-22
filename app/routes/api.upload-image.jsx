import { json } from "@remix-run/node";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { randomUUID } from "crypto";
import shopify from "../shopify.server";

// Temp upload dir (no auth required for Shopify to fetch)
const TEMP_UPLOAD_DIR = path.join(process.cwd(), "temp-uploads");
const EXT_MAP = { "image/jpeg": ".jpg", "image/png": ".png", "image/gif": ".gif", "image/webp": ".webp" };

async function saveTempAndGetUrl(file, baseUrl) {
  await mkdir(TEMP_UPLOAD_DIR, { recursive: true });
  const ext = EXT_MAP[file.type] || ".jpg";
  const id = randomUUID();
  const filename = `${id}${ext}`;
  const filepath = path.join(TEMP_UPLOAD_DIR, filename);
  const buffer = Buffer.from(await file.arrayBuffer());
  await writeFile(filepath, buffer);
  return `${baseUrl.replace(/\/$/, "")}/api/temp-image/${filename}`;
}

export async function action({ request }) {
  if (request.method !== "POST") {
    return json({ success: false, error: "Method not allowed" }, { status: 405 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!file || !(file instanceof File)) {
      return json({ success: false, error: "No file provided" }, { status: 400 });
    }

    const baseUrl = process.env.SHOPIFY_APP_URL || new URL(request.url).origin;
    const filename = file.name || "bundle-image.jpg";
    const mimeType = file.type || "image/jpeg";

    // Try Shopify stagedUploadsCreate first (requires read_files, write_files)
    try {
      const { admin } = await shopify.authenticate.admin(request);

      const stagedMutation = `
        mutation stagedUploadsCreate($input: [StagedUploadInput!]!) {
          stagedUploadsCreate(input: $input) {
            stagedTargets { url resourceUrl parameters { name value } }
            userErrors { field message }
          }
        }
      `;

      const stagedResp = await admin.graphql(stagedMutation, {
        variables: {
          input: [{ filename, mimeType, httpMethod: "POST", resource: "SHOP_IMAGE" }],
        },
      });

      const stagedData = await stagedResp.json();

      // GraphQL can return top-level errors for Access denied
      const gqlErrors = stagedData?.errors || [];
      const accessDenied = gqlErrors.some(
        (e) => e?.message?.includes("Access denied") || e?.message?.includes("stagedUploadsCreate")
      );
      if (accessDenied) throw new Error("Access denied for stagedUploadsCreate");

      const stagedTargets = stagedData?.data?.stagedUploadsCreate?.stagedTargets;
      const stagedErrors = stagedData?.data?.stagedUploadsCreate?.userErrors;

      if (stagedErrors?.length > 0) {
        throw new Error(stagedErrors[0]?.message || "Staged upload failed");
      }
      if (!stagedTargets?.length) {
        throw new Error("No staged target returned");
      }

      const target = stagedTargets[0];
      const uploadFormData = new FormData();
      (target.parameters || []).forEach((p) => uploadFormData.append(p.name, p.value));
      uploadFormData.append("file", file);

      const uploadResp = await fetch(target.url, { method: "POST", body: uploadFormData });
      if (!uploadResp.ok) {
        throw new Error("File upload to Shopify failed");
      }

      const fileCreateMutation = `
        mutation fileCreate($files: [FileCreateInput!]!) {
          fileCreate(files: $files) {
            files { id ... on MediaImage { image { url } } }
            userErrors { field message }
          }
        }
      `;

      const createResp = await admin.graphql(fileCreateMutation, {
        variables: {
          files: [{ contentType: "IMAGE", originalSource: target.resourceUrl }],
        },
      });

      const createData = await createResp.json();
      const createdFiles = createData?.data?.fileCreate?.files;
      const createErrors = createData?.data?.fileCreate?.userErrors;

      if (createErrors?.length > 0) {
        throw new Error(createErrors[0]?.message || "File create failed");
      }

      const imageUrl = createdFiles?.[0]?.image?.url;
      if (!imageUrl) {
        throw new Error("No image URL in response");
      }

      return json({ success: true, url: imageUrl, fileId: createdFiles?.[0]?.id });
    } catch (shopifyErr) {
      const msg = shopifyErr?.message || "";
      // Fallback: save to temp and return our public URL (no stagedUploadsCreate needed)
      if (
        msg.includes("Access denied") ||
        msg.includes("stagedUploadsCreate") ||
        msg.includes("Staged upload failed") ||
        msg.includes("File upload to Shopify failed") ||
        msg.includes("File create failed")
      ) {
        const url = await saveTempAndGetUrl(file, baseUrl);
        return json({ success: true, url });
      }
      throw shopifyErr;
    }
  } catch (error) {
    console.error("api.upload-image error:", error);
    return json({ success: false, error: error?.message || "Upload failed" }, { status: 500 });
  }
}
