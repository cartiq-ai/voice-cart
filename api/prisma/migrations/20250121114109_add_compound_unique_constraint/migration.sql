/*
  Warnings:

  - A unique constraint covering the columns `[externalId,storeId]` on the table `StoreItem` will be added. If there are existing duplicate values, this will fail.

*/
-- DropIndex
DROP INDEX "StoreItem_externalId_key";

-- CreateIndex
CREATE UNIQUE INDEX "StoreItem_externalId_storeId_key" ON "StoreItem"("externalId", "storeId");
