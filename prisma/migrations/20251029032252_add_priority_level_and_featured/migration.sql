-- CreateEnum
CREATE TYPE "public"."Priority" AS ENUM ('HIGH', 'MEDIUM', 'LOW', 'NORMAL');

-- AlterTable
ALTER TABLE "public"."threads_profiles" ADD COLUMN     "featured" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "priorityLevel" "public"."Priority" NOT NULL DEFAULT 'NORMAL';
