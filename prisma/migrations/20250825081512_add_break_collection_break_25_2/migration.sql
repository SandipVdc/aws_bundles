/*
  Warnings:

  - You are about to drop the column `breakId` on the `BreakCollection` table. All the data in the column will be lost.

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
    CONSTRAINT "Break_breakCollectionId_fkey" FOREIGN KEY ("breakCollectionId") REFERENCES "BreakCollection" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_Break" ("colorSettings", "createdAt", "customLabel", "endDate", "freeShipping", "id", "labelOption", "percentSavings", "shop", "startDate", "status", "subscribeEnabled", "title", "updatedAt") SELECT "colorSettings", "createdAt", "customLabel", "endDate", "freeShipping", "id", "labelOption", "percentSavings", "shop", "startDate", "status", "subscribeEnabled", "title", "updatedAt" FROM "Break";
DROP TABLE "Break";
ALTER TABLE "new_Break" RENAME TO "Break";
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
