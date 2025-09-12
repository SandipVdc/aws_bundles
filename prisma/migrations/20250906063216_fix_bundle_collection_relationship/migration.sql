/*
  Warnings:

  - You are about to drop the `BundleCollectionBundle` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropIndex
DROP INDEX "BundleCollectionBundle_bundleCollectionId_bundleId_key";

-- DropTable
PRAGMA foreign_keys=off;
DROP TABLE "BundleCollectionBundle";
PRAGMA foreign_keys=on;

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
    "updatedAt" DATETIME NOT NULL,
    "bundleCollectionID" INTEGER,
    CONSTRAINT "Bundle_bundleCollectionID_fkey" FOREIGN KEY ("bundleCollectionID") REFERENCES "BundleCollection" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_Bundle" ("aiStrategies", "bundleType", "colorSettings", "createdAt", "customLabel", "discount2", "discount3", "discount4", "endDate", "freeGiftEnabled", "freeGiftId", "freeShipping", "id", "labelOption", "maxBundles", "percentSavings", "placement", "selectedItems", "shop", "startDate", "status", "subscribeEnabled", "subtitle", "title", "updatedAt") SELECT "aiStrategies", "bundleType", "colorSettings", "createdAt", "customLabel", "discount2", "discount3", "discount4", "endDate", "freeGiftEnabled", "freeGiftId", "freeShipping", "id", "labelOption", "maxBundles", "percentSavings", "placement", "selectedItems", "shop", "startDate", "status", "subscribeEnabled", "subtitle", "title", "updatedAt" FROM "Bundle";
DROP TABLE "Bundle";
ALTER TABLE "new_Bundle" RENAME TO "Bundle";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
