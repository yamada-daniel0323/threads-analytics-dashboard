import NextAuth, { NextAuthOptions } from 'next-auth'
import GoogleProvider from 'next-auth/providers/google'
import CredentialsProvider from 'next-auth/providers/credentials'
import { prisma } from '@/lib/prisma'
import bcrypt from 'bcryptjs'

export const authOptions: NextAuthOptions = { // JWT戦略使用時はアダプターを無効化
  secret: process.env.NEXTAUTH_SECRET,
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    }),
    CredentialsProvider({
      name: 'credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' }
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          console.log('NextAuth - 認証失敗: 認証情報が不足');
          return null
        }

        const user = await prisma.user.findUnique({
          where: { email: credentials.email },
          select: { id: true, email: true, name: true, password: true, role: true }
        })

        if (!user) {
          console.log('NextAuth - 認証失敗: ユーザーが見つかりません:', credentials.email);
          return null
        }

        if (!user.password) {
          console.log('NextAuth - 認証失敗: パスワードが設定されていません:', credentials.email);
          return null
        }

        console.log('NextAuth - データベースから取得したユーザー:', {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role
        });

        const isPasswordValid = await bcrypt.compare(
          credentials.password,
          user.password
        )

        if (!isPasswordValid) {
          console.log('NextAuth - 認証失敗: パスワードが無効');
          return null
        }

        const returnUser = {
          id: user.id,
          email: user.email,
          name: user.name || undefined,
          role: user.role,
        };

        console.log('NextAuth - 認証成功、返すユーザー情報:', returnUser);
        return returnUser;
      }
    })
  ],
  session: {
    strategy: 'jwt',
    maxAge: 30 * 24 * 60 * 60, // 30 days
  },
  debug: true,
  pages: {
    signIn: '/auth/login',
    signOut: '/auth/login',
  },
  callbacks: {
    async jwt({ token, user, account }) {
      console.log('NextAuth JWT - 入力:', { 
        hasUser: !!user, 
        hasAccount: !!account,
        tokenBefore: { id: token.id, role: token.role },
        userInfo: user ? { id: user.id, email: user.email, role: user.role } : null
      });

      if (user) {
        // OAuth(Google)で新規の場合、user.idが存在しないことがあるためフォールバック
        const fallbackId = (user as any).id || (user as any).email || undefined
        if (fallbackId) {
          token.id = fallbackId as string
        }
        if ((user as any).role) {
          token.role = (user as any).role
        }
        console.log('NextAuth JWT - ユーザー情報からトークンを更新:', { id: token.id, role: token.role });
      }
      
      // JWTトークンにロール情報がない場合、データベースから取得（idがなければemailでフォールバック）
      if (!token.role) {
        console.log('NextAuth JWT - ロール情報がないため、データベースから取得');
        let dbUser = null as any
        if (token.id) {
          dbUser = await prisma.user.findUnique({
            where: { id: token.id as string },
            select: { id: true, role: true }
          }).catch(() => null)
        }
        if (!dbUser && (token as any).email) {
          dbUser = await prisma.user.findUnique({
            where: { email: (token as any).email as string },
            select: { id: true, role: true }
          }).catch(() => null)
        }
        if (dbUser) {
          token.role = dbUser.role || 'USER'
          token.id = (token.id as string) || dbUser.id
          console.log('NextAuth JWT - データベースからロールを取得:', token.role);
        }
      }
      
      console.log('NextAuth JWT - 最終トークン:', { id: token.id, role: token.role });
      return token
    },
    async session({ session, token }) {
      console.log('NextAuth Session - 入力:', {
        hasToken: !!token,
        tokenInfo: token ? { id: token.id, role: token.role } : null,
        sessionUserBefore: session.user
      });

      if (token) {
        session.user.id = (token.id as string) || ((token as any).email as string) || session.user.id
        session.user.role = (token.role as string) || 'USER'
        console.log('NextAuth Session - セッション更新後:', {
          id: session.user.id,
          role: session.user.role,
          roleType: typeof session.user.role
        });
      }

      console.log('NextAuth Session - 最終セッション:', JSON.stringify(session, null, 2));
      return session
    },
    async signIn({ user, account, profile }) {
      // Googleログインの場合、データベースからユーザー情報を取得
      if (account?.provider === 'google' && user.email) {
        try {
          const existingUser = await prisma.user.findUnique({
            where: { email: user.email },
            select: { id: true, role: true }
          })
          
          if (existingUser) {
            // 既存ユーザーの場合、データベースからロールを取得
            user.role = existingUser.role
            ;(user as any).id = existingUser.id
          } else {
            // 新規Googleユーザーの場合、デフォルトロールを設定
            user.role = 'USER'
            // idが欠落する場合にメールをフォールバックIDとして使用
            ;(user as any).id = user.email as string
          }
        } catch (error) {
          console.error('データベースアクセスエラー:', error)
          user.role = 'USER'
          ;(user as any).id = user.email as string
        }
      }
      return true
    },
  },
}

export default NextAuth(authOptions)