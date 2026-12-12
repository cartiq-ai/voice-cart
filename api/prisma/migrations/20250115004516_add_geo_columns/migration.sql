-- AlterTable
ALTER TABLE "Store" ADD COLUMN     "geohash" VARCHAR(12),
ADD COLUMN     "latitude" DOUBLE PRECISION,
ADD COLUMN     "longitude" DOUBLE PRECISION;

-- CreateIndex
CREATE INDEX "Store_geohash_idx" ON "Store"("geohash");
