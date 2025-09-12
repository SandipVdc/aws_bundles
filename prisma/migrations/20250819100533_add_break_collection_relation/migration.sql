/*
  Warnings:

  - A unique constraint covering the columns `[breakCollectionId]` on the table `BreakCollectionBreak` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateIndex
CREATE UNIQUE INDEX "BreakCollectionBreak_breakCollectionId_key" ON "BreakCollectionBreak"("breakCollectionId");
