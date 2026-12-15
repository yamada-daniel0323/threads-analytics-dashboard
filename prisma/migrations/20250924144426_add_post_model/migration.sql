-- CreateTable
CREATE TABLE "public"."posts" (
    "id" TEXT NOT NULL,
    "keywordId" INTEGER NOT NULL,
    "url" TEXT NOT NULL,
    "title" TEXT,
    "content" TEXT NOT NULL,
    "author" TEXT NOT NULL,
    "publishedAt" TIMESTAMP(3) NOT NULL,
    "platform" TEXT NOT NULL DEFAULT 'threads',
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "posts_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "public"."posts" ADD CONSTRAINT "posts_keywordId_fkey" FOREIGN KEY ("keywordId") REFERENCES "public"."keywords"("id") ON DELETE CASCADE ON UPDATE CASCADE;
