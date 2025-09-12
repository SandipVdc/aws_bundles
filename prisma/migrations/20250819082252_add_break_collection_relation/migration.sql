-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_BreakCollectionBreak" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "breakId" INTEGER NOT NULL,
    "breakCollectionId" INTEGER NOT NULL,
    "order" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "BreakCollectionBreak_breakId_fkey" FOREIGN KEY ("breakId") REFERENCES "Break" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "BreakCollectionBreak_breakCollectionId_fkey" FOREIGN KEY ("breakCollectionId") REFERENCES "BreakCollection" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_BreakCollectionBreak" ("breakCollectionId", "breakId", "createdAt", "id", "order", "updatedAt") SELECT "breakCollectionId", "breakId", "createdAt", "id", "order", "updatedAt" FROM "BreakCollectionBreak";
DROP TABLE "BreakCollectionBreak";
ALTER TABLE "new_BreakCollectionBreak" RENAME TO "BreakCollectionBreak";
CREATE UNIQUE INDEX "BreakCollectionBreak_breakId_breakCollectionId_key" ON "BreakCollectionBreak"("breakId", "breakCollectionId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
