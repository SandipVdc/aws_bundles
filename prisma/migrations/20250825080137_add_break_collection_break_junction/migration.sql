-- CreateTable
CREATE TABLE "BreakCollectionBreak" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "breakCollectionId" INTEGER NOT NULL,
    "breakId" INTEGER NOT NULL,
    "order" INTEGER NOT NULL DEFAULT 1,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "BreakCollectionBreak_breakCollectionId_fkey" FOREIGN KEY ("breakCollectionId") REFERENCES "BreakCollection" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "BreakCollectionBreak_breakId_fkey" FOREIGN KEY ("breakId") REFERENCES "Break" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "BreakCollectionBreak_breakId_breakCollectionId_key" ON "BreakCollectionBreak"("breakId", "breakCollectionId");
