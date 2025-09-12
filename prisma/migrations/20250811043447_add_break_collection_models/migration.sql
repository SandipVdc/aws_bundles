-- CreateTable
CREATE TABLE "BreakCollection" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "shop" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "name" TEXT,
    "headerText" TEXT,
    "status" TEXT NOT NULL DEFAULT 'Active',
    "startDate" DATETIME,
    "endDate" DATETIME,
    "placement" TEXT NOT NULL DEFAULT 'selectedProducts',
    "selectedItems" JSONB,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "BreakCollectionBreak" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "breakCollectionId" INTEGER NOT NULL,
    "breakId" INTEGER NOT NULL,
    "order" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "BreakCollectionBreak_breakCollectionId_fkey" FOREIGN KEY ("breakCollectionId") REFERENCES "BreakCollection" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "BreakCollectionBreak_breakId_fkey" FOREIGN KEY ("breakId") REFERENCES "Break" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "BreakCollectionBreak_breakCollectionId_breakId_key" ON "BreakCollectionBreak"("breakCollectionId", "breakId");
