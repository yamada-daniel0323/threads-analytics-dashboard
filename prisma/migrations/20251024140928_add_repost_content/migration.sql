-- CreateEnum
CREATE TYPE "public"."SubscriptionStatus" AS ENUM ('TRIAL', 'ACTIVE', 'EXPIRED', 'CANCELLED');

-- AlterEnum
ALTER TYPE "public"."CollectionStatus" ADD VALUE 'CANCELLED';

-- AlterTable
ALTER TABLE "public"."posts" ADD COLUMN     "comments" INTEGER DEFAULT 0,
ADD COLUMN     "likes" INTEGER DEFAULT 0,
ADD COLUMN     "quotes" INTEGER DEFAULT 0,
ADD COLUMN     "replies" INTEGER DEFAULT 0,
ADD COLUMN     "repostContent" JSONB,
ADD COLUMN     "reposts" INTEGER DEFAULT 0;

-- AlterTable
ALTER TABLE "public"."users" ADD COLUMN     "subscriptionEndDate" TIMESTAMP(3),
ADD COLUMN     "subscriptionStartDate" TIMESTAMP(3),
ADD COLUMN     "subscriptionStatus" "public"."SubscriptionStatus" NOT NULL DEFAULT 'TRIAL',
ADD COLUMN     "trialEndDate" TIMESTAMP(3),
ADD COLUMN     "trialStartDate" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "public"."user_settings" (
    "userId" TEXT NOT NULL,
    "displayName" TEXT,
    "threadsUsername" TEXT,
    "selectedRange" TEXT,
    "customFollowers" INTEGER,
    "selectedCategories" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "user_settings_pkey" PRIMARY KEY ("userId")
);

-- AddForeignKey
ALTER TABLE "public"."user_settings" ADD CONSTRAINT "user_settings_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
