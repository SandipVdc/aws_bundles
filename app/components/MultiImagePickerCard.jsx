import React, { useRef, useState } from "react";
import {
  Card,
  BlockStack,
  Text,
  Button,
  Thumbnail,
  InlineStack,
  Modal,
  Box,
  Banner,
} from "@shopify/polaris";

export function MultiImagePickerCard({ label = "Bundle Images", value = [], onChange, helpText, maxImages = 10 }) {
  const [modalOpen, setModalOpen] = useState(false);
  const [libraryFiles, setLibraryFiles] = useState([]);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState(null);
  const fileInputRef = useRef(null);

  const images = Array.isArray(value) ? value : [];

  const handleUploadClick = () => fileInputRef.current?.click();

  const handleFileChange = async (e) => {
    const files = e.target.files ? [...e.target.files] : [];
    if (files.length === 0) return;
    e.target.value = "";

    const toAdd = Math.min(files.length, maxImages - images.length);
    if (toAdd <= 0) return;

    setUploading(true);
    setError(null);
    const newUrls = [];

    for (let i = 0; i < toAdd; i++) {
      const file = files[i];
      if (!file.type?.startsWith("image/")) continue;

      try {
        const formData = new FormData();
        formData.append("file", file);

        const res = await fetch("/api/upload-image", { method: "POST", body: formData });
        const data = await res.json();

        if (data.success && data.url) {
          newUrls.push(data.url);
        } else {
          const msg = data?.error || "Upload failed";
          setError(msg);
          break;
        }
      } catch (err) {
        setError(err?.message || "Upload failed");
        break;
      }
    }

    if (newUrls.length > 0) {
      onChange([...images, ...newUrls].slice(0, maxImages));
    }
    setUploading(false);
  };

  const openLibrary = async () => {
    setModalOpen(true);
    setLoadingFiles(true);
    try {
      const res = await fetch("/api/shopify-files");
      const data = await res.json();
      if (data.success && Array.isArray(data.files)) {
        setLibraryFiles(data.files);
      } else {
        setLibraryFiles([]);
      }
    } catch {
      setLibraryFiles([]);
    } finally {
      setLoadingFiles(false);
    }
  };

  const selectFromLibrary = (url) => {
    if (images.length >= maxImages) return;
    if (images.includes(url)) return;
    onChange([...images, url].slice(0, maxImages));
    setModalOpen(false);
  };

  const removeImage = (index) => {
    onChange(images.filter((_, i) => i !== index));
  };

  return (
    <Card>
      <BlockStack gap="300">
        <Text variant="headingMd" as="h3">{label}</Text>
        {helpText && <Text variant="bodyMd" color="subdued">{helpText}</Text>}

        {error && (
          <Banner tone="critical" onDismiss={() => setError(null)}>{error}</Banner>
        )}

        {images.length > 0 && (
          <Box paddingBlockEnd="200">
            <InlineStack gap="200" wrap>
              {images.map((url, idx) => (
                <Box key={idx}>
                  <BlockStack gap="100">
                    <Thumbnail source={url} alt={`Image ${idx + 1}`} size="medium" />
                    <Button size="slim" tone="critical" onClick={() => removeImage(idx)} accessibilityLabel="Remove image">
                      Remove
                    </Button>
                  </BlockStack>
                </Box>
              ))}
            </InlineStack>
          </Box>
        )}

        {images.length < maxImages && (
          <InlineStack gap="200">
            <Button onClick={handleUploadClick} disabled={uploading} loading={uploading}>
              Upload images
            </Button>
            <Button onClick={openLibrary} variant="secondary" disabled={loadingFiles}>
              Select from library
            </Button>
          </InlineStack>
        )}

        <Text variant="bodySm" color="subdued">
          {images.length}/{maxImages} images • Shown on Shopify bundle product
        </Text>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/gif,image/webp"
          multiple
          style={{ display: "none" }}
          onChange={handleFileChange}
        />
      </BlockStack>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Select from library" size="large">
        <Modal.Section>
          {loadingFiles ? (
            <Box padding="800">
              <InlineStack gap="200" blockAlign="center">
                <Text variant="bodyMd">Loading images…</Text>
              </InlineStack>
            </Box>
          ) : libraryFiles.length === 0 ? (
            <Text variant="bodyMd" color="subdued">No images in your library. Upload images using the Upload button.</Text>
          ) : (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(100px, 1fr))", gap: 12 }}>
              {libraryFiles.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => selectFromLibrary(f.url)}
                  style={{ padding: 0, border: "2px solid transparent", borderRadius: 8, cursor: "pointer", overflow: "hidden", background: "none" }}
                >
                  <Thumbnail source={f.url} alt={f.alt || ""} size="medium" />
                </button>
              ))}
            </div>
          )}
        </Modal.Section>
      </Modal>
    </Card>
  );
}
