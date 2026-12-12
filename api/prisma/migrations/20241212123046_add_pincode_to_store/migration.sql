/*
  Warnings:

  - Added the required column `pincode` to the `Store` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "Store" ADD COLUMN "pincode" INTEGER NOT NULL DEFAULT 0;
