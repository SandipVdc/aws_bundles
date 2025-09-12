/*
  Warnings:

  - You are about to drop the column `endDate` on the `BreakCollection` table. All the data in the column will be lost.
  - You are about to drop the column `startDate` on the `BreakCollection` table. All the data in the column will be lost.
  - You are about to drop the column `status` on the `BreakCollection` table. All the data in the column will be lost.

*/
-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_BreakCollection" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "shop" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "name" TEXT,
    "headerText" TEXT,
    "placement" TEXT NOT NULL DEFAULT 'selectedProducts',
    "selectedItems" JSONB,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_BreakCollection" ("createdAt", "headerText", "id", "name", "placement", "selectedItems", "shop", "title", "updatedAt") SELECT "createdAt", "headerText", "id", "name", "placement", "selectedItems", "shop", "title", "updatedAt" FROM "BreakCollection";
DROP TABLE "BreakCollection";
ALTER TABLE "new_BreakCollection" RENAME TO "BreakCollection";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
