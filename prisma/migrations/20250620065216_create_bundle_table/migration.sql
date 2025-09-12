-- CreateTable
CREATE TABLE "Bundle" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "shop" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "subtitle" TEXT,
    "status" TEXT NOT NULL DEFAULT 'Active',
    "startDate" DATETIME,
    "endDate" DATETIME,
    "bundleType" TEXT NOT NULL,
    "labelOption" TEXT,
    "customLabel" TEXT,
    "freeShipping" BOOLEAN NOT NULL DEFAULT false,
    "freeGiftEnabled" BOOLEAN NOT NULL DEFAULT false,
    "freeGiftId" TEXT,
    "subscribeEnabled" BOOLEAN NOT NULL DEFAULT false,
    "percentSavings" REAL,
    "placement" TEXT,
    "maxBundles" INTEGER,
    "discount2" REAL,
    "discount3" REAL,
    "discount4" REAL,
    "aiStrategies" TEXT,
    "cardBg" TEXT DEFAULT '#FFFFFF',
    "cardBorder" TEXT DEFAULT '#707070',
    "titleColor" TEXT DEFAULT '#303030',
    "subtitleColor" TEXT DEFAULT '#303030',
    "productTextColor" TEXT DEFAULT '#000000',
    "labelColor" TEXT DEFAULT '#E20000',
    "salepriceColor" TEXT DEFAULT '#E20000',
    "freegiftColor" TEXT DEFAULT '#E2F7DB',
    "savingbubbleColor" TEXT DEFAULT '#D5E1E6',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "BundleProduct" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "bundleId" INTEGER NOT NULL,
    "shopifyId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "discount" REAL NOT NULL,
    "discountType" TEXT NOT NULL,
    CONSTRAINT "BundleProduct_bundleId_fkey" FOREIGN KEY ("bundleId") REFERENCES "Bundle" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
