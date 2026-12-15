/*
  Warnings:

  - You are about to drop the column `completedAt` on the `collection_history` table. All the data in the column will be lost.
  - You are about to drop the column `profilesAdded` on the `collection_history` table. All the data in the column will be lost.
  - You are about to drop the column `profilesFound` on the `collection_history` table. All the data in the column will be lost.
  - You are about to drop the column `startedAt` on the `collection_history` table. All the data in the column will be lost.
  - Added the required column `updatedAt` to the `collection_history` table without a default value. This is not possible if the table is not empty.

*/
-- AlterEnum
ALTER TYPE "public"."CollectionStatus" ADD VALUE 'STOPPED';

-- AlterTable
ALTER TABLE "public"."collection_history" DROP COLUMN "completedAt",
DROP COLUMN "profilesAdded",
DROP COLUMN "profilesFound",
DROP COLUMN "startedAt",
ADD COLUMN     "accountsCollected" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "duration" INTEGER,
ADD COLUMN     "endTime" TIMESTAMP(3),
ADD COLUMN     "executionType" TEXT NOT NULL DEFAULT 'manual',
ADD COLUMN     "jobId" TEXT,
ADD COLUMN     "keywordId" INTEGER,
ADD COLUMN     "priority" TEXT NOT NULL DEFAULT 'normal',
ADD COLUMN     "startTime" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL;

-- AddForeignKey
ALTER TABLE "public"."collection_history" ADD CONSTRAINT "collection_history_keywordId_fkey" FOREIGN KEY ("keywordId") REFERENCES "public"."keywords"("id") ON DELETE SET NULL ON UPDATE CASCADE;
