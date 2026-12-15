import { NextRequest, NextResponse } from 'next/server'
import { PrismaClient } from '@prisma/client'

export const dynamic = 'force-dynamic'

const prisma = new PrismaClient()

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '10')
    const skip = (page - 1) * limit

    const rawProfiles = await prisma.threadsProfile.findMany({
      skip,
      take: limit,
      orderBy: {
        createdAt: 'desc'
      },
      select: {
        id: true,
        username: true,
        displayName: true,
        url: true,
        avatar: true,
        bio: true,
        followers: true,
        following: true,
        recentPosts: true,
        avgLikes: true,
        engagementRate: true,
        hasQuoteTweets: true,
        hasReplies: true,
        category: true,
        status: true,
        priority: true,
        lastPostDate: true,
        createdAt: true,
        updatedAt: true
      }
    })

    // BigInt型フィールドを文字列に変換
    const profiles = rawProfiles.map(profile => ({
      ...profile,
      followers: profile.followers ? profile.followers.toString() : null,
      following: profile.following ? profile.following.toString() : null,
      recentPosts: profile.recentPosts ? profile.recentPosts.toString() : null,
      avgLikes: profile.avgLikes ? profile.avgLikes.toString() : null
    }))

    const total = await prisma.threadsProfile.count()

    return NextResponse.json({
      success: true,
      data: {
        profiles,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit)
        }
      }
    })
  } catch (error) {
    console.error('プロファイル取得エラー:', error)
    return NextResponse.json(
      { success: false, error: 'プロファイルの取得に失敗しました' },
      { status: 500 }
    )
  }
}