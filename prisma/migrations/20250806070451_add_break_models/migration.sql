-- CreateTable
CREATE TABLE "Break" (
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
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "BreakProduct" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "breakId" INTEGER NOT NULL,
    "shopifyId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    CONSTRAINT "BreakProduct_breakId_fkey" FOREIGN KEY ("breakId") REFERENCES "Break" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "BundleProductQuantity" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "bundleProductId" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL,
    "discount" REAL NOT NULL,
    "discountType" TEXT NOT NULL,
    CONSTRAINT "BundleProductQuantity_bundleProductId_fkey" FOREIGN KEY ("bundleProductId") REFERENCES "BundleProduct" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "BreakProductQuantity" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "breakProductId" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL,
    "discount" REAL NOT NULL,
    "discountType" TEXT NOT NULL,
    CONSTRAINT "BreakProductQuantity_breakProductId_fkey" FOREIGN KEY ("breakProductId") REFERENCES "BreakProduct" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
