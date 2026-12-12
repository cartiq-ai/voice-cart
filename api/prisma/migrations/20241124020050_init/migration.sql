-- CreateTable
CREATE TABLE "ProcessingRecord" (
    "id" TEXT NOT NULL,
    "originalAudio" TEXT NOT NULL,
    "rawTranscription" TEXT NOT NULL,
    "structuredOutput" TEXT NOT NULL,
    "processingTime" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProcessingRecord_pkey" PRIMARY KEY ("id")
);