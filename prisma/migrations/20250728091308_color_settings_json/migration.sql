/*
  Warnings:

  - You are about to drop the column `cardBg` on the `Bundle` table. All the data in the column will be lost.
  - You are about to drop the column `cardBorder` on the `Bundle` table. All the data in the column will be lost.
  - You are about to drop the column `freegiftColor` on the `Bundle` table. All the data in the column will be lost.
  - You are about to drop the column `labelColor` on the `Bundle` table. All the data in the column will be lost.
  - You are about to drop the column `productTextColor` on the `Bundle` table. All the data in the column will be lost.
  - You are about to drop the column `salepriceColor` on the `Bundle` table. All the data in the column will be lost.
  - You are about to drop the column `savingbubbleColor` on the `Bundle` table. All the data in the column will be lost.
  - You are about to drop the column `subtitleColor` on the `Bundle` table. All the data in the column will be lost.
  - You are about to drop the column `titleColor` on the `Bundle` table. All the data in the column will be lost.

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
    "colorSettings" JSONB,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_Bundle" ("aiStrategies", "bundleType", "createdAt", "customLabel", "discount2", "discount3", "discount4", "endDate", "freeGiftEnabled", "freeGiftId", "freeShipping", "id", "labelOption", "maxBundles", "percentSavings", "placement", "selectedItems", "shop", "startDate", "status", "subscribeEnabled", "subtitle", "title", "updatedAt") SELECT "aiStrategies", "bundleType", "createdAt", "customLabel", "discount2", "discount3", "discount4", "endDate", "freeGiftEnabled", "freeGiftId", "freeShipping", "id", "labelOption", "maxBundles", "percentSavings", "placement", "selectedItems", "shop", "startDate", "status", "subscribeEnabled", "subtitle", "title", "updatedAt" FROM "Bundle";
DROP TABLE "Bundle";
ALTER TABLE "new_Bundle" RENAME TO "Bundle";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
