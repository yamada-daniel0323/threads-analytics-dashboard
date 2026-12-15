/*
  Warnings:

  - The primary key for the `keywords` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - The `id` column on the `keywords` table would be dropped and recreated. This will lead to data loss if there is data in the column.

*/
-- AlterTable
ALTER TABLE "public"."keywords" DROP CONSTRAINT "keywords_pkey",
ADD COLUMN     "lastExecution" TIMESTAMP(3),
ADD COLUMN     "priority" TEXT NOT NULL DEFAULT 'normal',
ADD COLUMN     "recentCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "schedule" TEXT NOT NULL DEFAULT 'manual',
ADD COLUMN     "status" TEXT NOT NULL DEFAULT 'waiting',
ADD COLUMN     "totalCount" INTEGER NOT NULL DEFAULT 0,
DROP COLUMN "id",
ADD COLUMN     "id" SERIAL NOT NULL,
ADD CONSTRAINT "keywords_pkey" PRIMARY KEY ("id");
