-- AlterTable
ALTER TABLE "public"."threads_profiles" ADD COLUMN     "tags" TEXT[] DEFAULT ARRAY[]::TEXT[];
