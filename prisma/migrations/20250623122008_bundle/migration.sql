/*
  Warnings:

  - You are about to drop the `bundle_product_static` table. If the table is not empty, all the data it contains will be lost.
  - The primary key for the `bundle_static` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - You are about to drop the column `cardBg` on the `bundle_static` table. All the data in the column will be lost.
  - You are about to drop the column `cardBorder` on the `bundle_static` table. All the data in the column will be lost.
  - You are about to drop the column `customLabel` on the `bundle_static` table. All the data in the column will be lost.
  - You are about to drop the column `freeGiftEnabled` on the `bundle_static` table. All the data in the column will be lost.
  - You are about to drop the column `freeGiftId` on the `bundle_static` table. All the data in the column will be lost.
  - You are about to drop the column `freeShipping` on the `bundle_static` table. All the data in the column will be lost.
  - You are about to drop the column `freegiftColor` on the `bundle_static` table. All the data in the column will be lost.
  - You are about to drop the column `labelColor` on the `bundle_static` table. All the data in the column will be lost.
  - You are about to drop the column `labelOption` on the `bundle_static` table. All the data in the column will be lost.
  - You are about to drop the column `productTextColor` on the `bundle_static` table. All the data in the column will be lost.
  - You are about to drop the column `salepriceColor` on the `bundle_static` table. All the data in the column will be lost.
  - You are about to drop the column `savingbubbleColor` on the `bundle_static` table. All the data in the column will be lost.
  - You are about to drop the column `subscribeEnabled` on the `bundle_static` table. All the data in the column will be lost.
  - You are about to drop the column `subtitleColor` on the `bundle_static` table. All the data in the column will be lost.
  - You are about to drop the column `titleColor` on the `bundle_static` table. All the data in the column will be lost.
  - You are about to alter the column `id` on the `bundle_static` table. The data in that column could be lost. The data in that column will be cast from `String` to `Int`.

*/
-- DropTable
PRAGMA foreign_keys=off;
DROP TABLE "bundle_product_static";
PRAGMA foreign_keys=on;

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_bundle_static" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "title" TEXT NOT NULL,
    "subtitle" TEXT,
    "status" TEXT NOT NULL DEFAULT 'Active',
    "bundleType" TEXT NOT NULL DEFAULT 'static',
    "startDate" DATETIME,
    "endDate" DATETIME,
    "percentSavings" REAL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_bundle_static" ("bundleType", "createdAt", "endDate", "id", "percentSavings", "startDate", "status", "subtitle", "title", "updatedAt") SELECT "bundleType", "createdAt", "endDate", "id", "percentSavings", "startDate", "status", "subtitle", "title", "updatedAt" FROM "bundle_static";
DROP TABLE "bundle_static";
ALTER TABLE "new_bundle_static" RENAME TO "bundle_static";
CREATE UNIQUE INDEX "bundle_static_title_key" ON "bundle_static"("title");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
