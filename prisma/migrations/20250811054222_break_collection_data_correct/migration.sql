/*
  Warnings:

  - You are about to drop the `BreakCollectionBreak` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropTable
PRAGMA foreign_keys=off;
DROP TABLE "BreakCollectionBreak";
PRAGMA foreign_keys=on;

-- CreateTable
CREATE TABLE "_BreakToBreakCollection" (
    "A" INTEGER NOT NULL,
    "B" INTEGER NOT NULL,
    CONSTRAINT "_BreakToBreakCollection_A_fkey" FOREIGN KEY ("A") REFERENCES "Break" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "_BreakToBreakCollection_B_fkey" FOREIGN KEY ("B") REFERENCES "BreakCollection" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "_BreakToBreakCollection_AB_unique" ON "_BreakToBreakCollection"("A", "B");

-- CreateIndex
CREATE INDEX "_BreakToBreakCollection_B_index" ON "_BreakToBreakCollection"("B");
