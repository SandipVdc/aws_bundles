/*
  Warnings:

  - A unique constraint covering the columns `[breakId,breakCollectionId]` on the table `BreakCollectionBreak` will be added. If there are existing duplicate values, this will fail.

*/
-- DropIndex
DROP INDEX "BreakCollectionBreak_breakCollectionId_key";

-- CreateIndex
CREATE UNIQUE INDEX "BreakCollectionBreak_breakId_breakCollectionId_key" ON "BreakCollectionBreak"("breakId", "breakCollectionId");
