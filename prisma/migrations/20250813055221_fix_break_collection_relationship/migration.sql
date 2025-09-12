/*
  Warnings:

  - You are about to drop the `_BreakToBreakCollection` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropTable
PRAGMA foreign_keys=off;
DROP TABLE "_BreakToBreakCollection";
PRAGMA foreign_keys=on;

-- CreateTable
CREATE TABLE "BreakCollectionBreak" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "breakId" INTEGER NOT NULL,
    "breakCollectionId" INTEGER NOT NULL,
    "order" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "BreakCollectionBreak_breakId_fkey" FOREIGN KEY ("breakId") REFERENCES "Break" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "BreakCollectionBreak_breakCollectionId_fkey" FOREIGN KEY ("breakCollectionId") REFERENCES "BreakCollection" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "BreakCollectionBreak_breakId_breakCollectionId_key" ON "BreakCollectionBreak"("breakId", "breakCollectionId");
