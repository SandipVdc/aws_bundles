/*
  Warnings:

  - You are about to drop the column `imageUrl` on the `Break` table. All the data in the column will be lost.
  - You are about to drop the column `bundleImageUrl` on the `Bundle` table. All the data in the column will be lost.

*/
-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Break" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "shop" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'Active',
    "startDate" DATETIME,
    "endDate" DATETIME,
    "labelOption" TEXT,
    "customLabel" TEXT,
    "freeShipping" BOOLEAN NOT NULL DEFAULT false,
    "subscribeEnabled" BOOLEAN NOT NULL DEFAULT false,
    "percentSavings" REAL,
    "colorSettings" JSONB,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "breakCollectionId" INTEGER,
    "shopifyBreakProductId" TEXT,
    "shopifyBundleProductVariant" TEXT,
    "shopifyBundleProductVariantIds" JSONB,
    "selectedVariantOptions" JSONB,
    "imageUrls" JSONB,
    CONSTRAINT "Break_breakCollectionId_fkey" FOREIGN KEY ("breakCollectionId") REFERENCES "BreakCollection" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_Break" ("breakCollectionId", "colorSettings", "createdAt", "customLabel", "endDate", "freeShipping", "id", "labelOption", "percentSavings", "selectedVariantOptions", "shop", "shopifyBreakProductId", "shopifyBundleProductVariant", "shopifyBundleProductVariantIds", "startDate", "status", "subscribeEnabled", "title", "updatedAt") SELECT "breakCollectionId", "colorSettings", "createdAt", "customLabel", "endDate", "freeShipping", "id", "labelOption", "percentSavings", "selectedVariantOptions", "shop", "shopifyBreakProductId", "shopifyBundleProductVariant", "shopifyBundleProductVariantIds", "startDate", "status", "subscribeEnabled", "title", "updatedAt" FROM "Break";
DROP TABLE "Break";
ALTER TABLE "new_Break" RENAME TO "Break";
CREATE UNIQUE INDEX "Break_shopifyBreakProductId_key" ON "Break"("shopifyBreakProductId");
CREATE TABLE "new_Bundle" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "shop" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "subtitle" TEXT,
    "status" TEXT NOT NULL DEFAULT 'Active',
    "startDate" DATETIME,
    "endDate" DATETIME,
    "bundleType" TEXT NOT NULL,
    "labelOption" TEXT,
    "customLabel" TEXT,
    "freeShipping" BOOLEAN NOT NULL DEFAULT false,
    "freeGiftEnabled" BOOLEAN NOT NULL DEFAULT false,
    "freeGiftId" TEXT,
    "subscribeEnabled" BOOLEAN NOT NULL DEFAULT false,
    "percentSavings" REAL,
    "placement" TEXT,
    "selectedItems" JSONB,
    "maxBundles" INTEGER,
    "discount2" REAL,
    "discount3" REAL,
    "discount4" REAL,
    "aiStrategies" TEXT,
    "bundleAiProduct" JSONB,
    "colorSettings" JSONB,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "bundleCollectionID" INTEGER,
    "shopifyBundleProductId" TEXT,
    "shopifyBundleProductVariantIds" JSONB,
    "selectedBundleOptionKeys" JSONB,
    "bundleImageUrls" JSONB,
    CONSTRAINT "Bundle_bundleCollectionID_fkey" FOREIGN KEY ("bundleCollectionID") REFERENCES "BundleCollection" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_Bundle" ("aiStrategies", "bundleAiProduct", "bundleCollectionID", "bundleType", "colorSettings", "createdAt", "customLabel", "discount2", "discount3", "discount4", "endDate", "freeGiftEnabled", "freeGiftId", "freeShipping", "id", "labelOption", "maxBundles", "percentSavings", "placement", "selectedBundleOptionKeys", "selectedItems", "shop", "shopifyBundleProductId", "shopifyBundleProductVariantIds", "startDate", "status", "subscribeEnabled", "subtitle", "title", "updatedAt") SELECT "aiStrategies", "bundleAiProduct", "bundleCollectionID", "bundleType", "colorSettings", "createdAt", "customLabel", "discount2", "discount3", "discount4", "endDate", "freeGiftEnabled", "freeGiftId", "freeShipping", "id", "labelOption", "maxBundles", "percentSavings", "placement", "selectedBundleOptionKeys", "selectedItems", "shop", "shopifyBundleProductId", "shopifyBundleProductVariantIds", "startDate", "status", "subscribeEnabled", "subtitle", "title", "updatedAt" FROM "Bundle";
DROP TABLE "Bundle";
ALTER TABLE "new_Bundle" RENAME TO "Bundle";
CREATE UNIQUE INDEX "Bundle_shopifyBundleProductId_key" ON "Bundle"("shopifyBundleProductId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
