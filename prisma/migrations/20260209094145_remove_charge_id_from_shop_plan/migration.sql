/*
  Warnings:

  - You are about to drop the column `chargeId` on the `ShopPlan` table. All the data in the column will be lost.

*/
-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_ShopPlan" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "shop" TEXT NOT NULL,
    "plan" TEXT NOT NULL DEFAULT 'free',
    "trialEndsAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_ShopPlan" ("createdAt", "id", "plan", "shop", "trialEndsAt", "updatedAt") SELECT "createdAt", "id", "plan", "shop", "trialEndsAt", "updatedAt" FROM "ShopPlan";
DROP TABLE "ShopPlan";
ALTER TABLE "new_ShopPlan" RENAME TO "ShopPlan";
CREATE UNIQUE INDEX "ShopPlan_shop_key" ON "ShopPlan"("shop");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
