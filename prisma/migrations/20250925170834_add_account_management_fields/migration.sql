-- CreateEnum
CREATE TYPE "public"."ProfileStatus" AS ENUM ('PUBLISHED', 'HIDDEN', 'DRAFT');

-- AlterTable
ALTER TABLE "public"."threads_profiles" ADD COLUMN     "avatar" TEXT,
ADD COLUMN     "bio" TEXT,
ADD COLUMN     "displayName" TEXT,
ADD COLUMN     "engagementRate" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "following" BIGINT NOT NULL DEFAULT 0,
ADD COLUMN     "lastPostDate" TIMESTAMP(3),
ADD COLUMN     "priority" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "status" "public"."ProfileStatus" NOT NULL DEFAULT 'PUBLISHED';
