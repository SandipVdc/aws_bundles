/*
  Warnings:

  - You are about to drop the `BreakCollectionBreak` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropIndex
DROP INDEX "BreakCollectionBreak_breakId_breakCollectionId_key";

-- DropTable
PRAGMA foreign_keys=off;
DROP TABLE "BreakCollectionBreak";
PRAGMA foreign_keys=on;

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
    "breakId" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "BreakCollection_breakId_fkey" FOREIGN KEY ("breakId") REFERENCES "Break" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_BreakCollection" ("createdAt", "headerText", "id", "name", "placement", "selectedItems", "shop", "title", "updatedAt") SELECT "createdAt", "headerText", "id", "name", "placement", "selectedItems", "shop", "title", "updatedAt" FROM "BreakCollection";
DROP TABLE "BreakCollection";
ALTER TABLE "new_BreakCollection" RENAME TO "BreakCollection";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
