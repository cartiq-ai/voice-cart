/*
  Warnings:

  - Added the required column `userId` to the `ApiKey` table without a default value. This is not possible if the table is not empty.
  - Added the required column `userId` to the `ProcessingRecord` table without a default value. This is not possible if the table is not empty.
  - Added the required column `userId` to the `Store` table without a default value. This is not possible if the table is not empty.
  - Added the required column `userId` to the `StoreItem` table without a default value. This is not possible if the table is not empty.

*/
-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- Insert default user
INSERT INTO "User" (id, email, name, "updatedAt") 
VALUES (
    'default-user-id',
    'admin@example.com',
    'Support User',
    CURRENT_TIMESTAMP
);

-- AlterTable
ALTER TABLE "ApiKey" ADD COLUMN "userId" TEXT NOT NULL DEFAULT 'default-user-id';

-- AlterTable
ALTER TABLE "ProcessingRecord" ADD COLUMN "userId" TEXT NOT NULL DEFAULT 'default-user-id';

-- AlterTable
ALTER TABLE "Store" ADD COLUMN "userId" TEXT NOT NULL DEFAULT 'default-user-id';

-- AlterTable
ALTER TABLE "StoreItem" ADD COLUMN "userId" TEXT NOT NULL DEFAULT 'default-user-id';

-- CreateIndex
CREATE INDEX "ApiKey_userId_idx" ON "ApiKey"("userId");

-- CreateIndex
CREATE INDEX "Store_userId_idx" ON "Store"("userId");

-- CreateIndex
CREATE INDEX "StoreItem_userId_idx" ON "StoreItem"("userId");

-- AddForeignKey
ALTER TABLE "ProcessingRecord" ADD CONSTRAINT "ProcessingRecord_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Store" ADD CONSTRAINT "Store_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StoreItem" ADD CONSTRAINT "StoreItem_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ApiKey" ADD CONSTRAINT "ApiKey_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Remove the defaults after foreign keys are established
ALTER TABLE "ApiKey" ALTER COLUMN "userId" DROP DEFAULT;
ALTER TABLE "ProcessingRecord" ALTER COLUMN "userId" DROP DEFAULT;
ALTER TABLE "Store" ALTER COLUMN "userId" DROP DEFAULT;
ALTER TABLE "StoreItem" ALTER COLUMN "userId" DROP DEFAULT;
