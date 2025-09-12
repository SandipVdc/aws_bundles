/*
  Warnings:

  - You are about to drop the column `aiProduct` on the `Bundle` table. All the data in the column will be lost.

*/
-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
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
    "cardBg" TEXT DEFAULT '#FFFFFF',
    "cardBorder" TEXT DEFAULT '#707070',
    "titleColor" TEXT DEFAULT '#303030',
    "subtitleColor" TEXT DEFAULT '#303030',
    "productTextColor" TEXT DEFAULT '#000000',
    "labelColor" TEXT DEFAULT '#E20000',
    "salepriceColor" TEXT DEFAULT '#E20000',
    "freegiftColor" TEXT DEFAULT '#E2F7DB',
    "savingbubbleColor" TEXT DEFAULT '#D5E1E6',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_Bundle" ("aiStrategies", "bundleType", "cardBg", "cardBorder", "createdAt", "customLabel", "discount2", "discount3", "discount4", "endDate", "freeGiftEnabled", "freeGiftId", "freeShipping", "freegiftColor", "id", "labelColor", "labelOption", "maxBundles", "percentSavings", "placement", "productTextColor", "salepriceColor", "savingbubbleColor", "shop", "startDate", "status", "subscribeEnabled", "subtitle", "subtitleColor", "title", "titleColor", "updatedAt") SELECT "aiStrategies", "bundleType", "cardBg", "cardBorder", "createdAt", "customLabel", "discount2", "discount3", "discount4", "endDate", "freeGiftEnabled", "freeGiftId", "freeShipping", "freegiftColor", "id", "labelColor", "labelOption", "maxBundles", "percentSavings", "placement", "productTextColor", "salepriceColor", "savingbubbleColor", "shop", "startDate", "status", "subscribeEnabled", "subtitle", "subtitleColor", "title", "titleColor", "updatedAt" FROM "Bundle";
DROP TABLE "Bundle";
ALTER TABLE "new_Bundle" RENAME TO "Bundle";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
