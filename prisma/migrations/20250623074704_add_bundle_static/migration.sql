-- CreateTable
CREATE TABLE "bundle_static" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "title" TEXT NOT NULL,
    "subtitle" TEXT,
    "status" TEXT,
    "startDate" DATETIME,
    "endDate" DATETIME,
    "bundleType" TEXT NOT NULL,
    "labelOption" TEXT,
    "customLabel" TEXT,
    "freeShipping" BOOLEAN NOT NULL DEFAULT false,
    "freeGiftEnabled" BOOLEAN NOT NULL DEFAULT false,
    "freeGiftId" TEXT,
    "subscribeEnabled" BOOLEAN NOT NULL DEFAULT true,
    "percentSavings" REAL,
    "cardBg" TEXT,
    "cardBorder" TEXT,
    "titleColor" TEXT,
    "subtitleColor" TEXT,
    "productTextColor" TEXT,
    "labelColor" TEXT,
    "salepriceColor" TEXT,
    "freegiftColor" TEXT,
    "savingbubbleColor" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "bundle_products_static" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "bundleId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "discount" REAL NOT NULL,
    "discountType" TEXT NOT NULL DEFAULT 'percent',
    CONSTRAINT "bundle_products_static_bundleId_fkey" FOREIGN KEY ("bundleId") REFERENCES "bundle_static" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
