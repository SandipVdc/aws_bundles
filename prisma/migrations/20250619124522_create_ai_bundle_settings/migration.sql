-- CreateTable
CREATE TABLE "AIBundleSettings" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "shop" TEXT NOT NULL,
    "strategies" TEXT NOT NULL,
    "maxBundles" INTEGER,
    "discount2" INTEGER NOT NULL,
    "discount3" INTEGER NOT NULL,
    "discount4" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "AIBundleSettings_shop_key" ON "AIBundleSettings"("shop");
