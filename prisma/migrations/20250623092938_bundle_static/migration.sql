/*
  Warnings:

  - You are about to drop the `bundle_products_static` table. If the table is not empty, all the data it contains will be lost.
  - The primary key for the `bundle_static` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - Made the column `status` on table `bundle_static` required. This step will fail if there are existing NULL values in that column.

*/
-- DropTable
PRAGMA foreign_keys=off;
DROP TABLE "bundle_products_static";
PRAGMA foreign_keys=on;

-- CreateTable
CREATE TABLE "bundle_product_static" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "bundleId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "discount" REAL NOT NULL DEFAULT 0,
    "discountType" TEXT NOT NULL DEFAULT 'percent',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "bundle_product_static_bundleId_fkey" FOREIGN KEY ("bundleId") REFERENCES "bundle_static" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_bundle_static" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "subtitle" TEXT,
    "status" TEXT NOT NULL,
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
    "cardBg" TEXT,
    "cardBorder" TEXT,
    "titleColor" TEXT,
    "subtitleColor" TEXT,
    "productTextColor" TEXT,
    "labelColor" TEXT,
    "salepriceColor" TEXT,
    "freegiftColor" TEXT,
    "savingbubbleColor" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_bundle_static" ("bundleType", "cardBg", "cardBorder", "createdAt", "customLabel", "endDate", "freeGiftEnabled", "freeGiftId", "freeShipping", "freegiftColor", "id", "labelColor", "labelOption", "percentSavings", "productTextColor", "salepriceColor", "savingbubbleColor", "startDate", "status", "subscribeEnabled", "subtitle", "subtitleColor", "title", "titleColor", "updatedAt") SELECT "bundleType", "cardBg", "cardBorder", "createdAt", "customLabel", "endDate", "freeGiftEnabled", "freeGiftId", "freeShipping", "freegiftColor", "id", "labelColor", "labelOption", "percentSavings", "productTextColor", "salepriceColor", "savingbubbleColor", "startDate", "status", "subscribeEnabled", "subtitle", "subtitleColor", "title", "titleColor", "updatedAt" FROM "bundle_static";
DROP TABLE "bundle_static";
ALTER TABLE "new_bundle_static" RENAME TO "bundle_static";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
