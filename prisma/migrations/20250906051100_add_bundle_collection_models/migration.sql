-- CreateTable
CREATE TABLE "BundleCollection" (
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

-- CreateTable
CREATE TABLE "BundleCollectionBundle" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "bundleCollectionId" INTEGER NOT NULL,
    "bundleId" INTEGER NOT NULL,
    "order" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "BundleCollectionBundle_bundleCollectionId_fkey" FOREIGN KEY ("bundleCollectionId") REFERENCES "BundleCollection" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "BundleCollectionBundle_bundleId_fkey" FOREIGN KEY ("bundleId") REFERENCES "Bundle" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "BundleCollectionBundle_bundleCollectionId_bundleId_key" ON "BundleCollectionBundle"("bundleCollectionId", "bundleId");
