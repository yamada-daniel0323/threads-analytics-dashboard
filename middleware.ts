import { withAuth } from "next-auth/middleware"
import { NextResponse } from "next/server"

export default withAuth(
  function middleware(req) {
    const token = req.nextauth.token
    const { pathname } = req.nextUrl

    // 認証が必要なパスの定義
    const protectedPaths = ['/admin', '/user', '/api/admin', '/api/settings']
    const adminOnlyPaths = ['/admin', '/api/admin']

    // 認証済みユーザーが認証ページにアクセスした場合は先に処理
    if (pathname.startsWith('/auth/')) {
      if (token) {
        const redirectUrl = token.role === 'ADMIN' ? '/admin' : '/user'
        return NextResponse.redirect(new URL(redirectUrl, req.url))
      }
      // 未認証は認証ページをそのまま通す
      return NextResponse.next()
    }

    // 保護されたパスかどうかチェック
    const isProtectedPath = protectedPaths.some(path => pathname.startsWith(path))
    const isAdminOnlyPath = adminOnlyPaths.some(path => pathname.startsWith(path))

    // 保護されたパスでない場合は通す
    if (!isProtectedPath) {
      return NextResponse.next()
    }

    // トークンがない場合はログインページにリダイレクト
    if (!token) {
      const loginUrl = new URL('/auth/login', req.url)
      loginUrl.searchParams.set('callbackUrl', pathname)
      return NextResponse.redirect(loginUrl)
    }

    // 管理者専用パスで管理者でない場合
    if (isAdminOnlyPath && token.role !== 'ADMIN') {
      // 一般ユーザーはユーザーページにリダイレクト
      return NextResponse.redirect(new URL('/user', req.url))
    }

    return NextResponse.next()
  },
  {
    callbacks: {
      authorized: ({ token, req }) => {
        const { pathname } = req.nextUrl
        
        // 認証が必要なパスの定義
        const protectedPaths = ['/admin', '/user', '/api/admin', '/api/settings']
        const isProtectedPath = protectedPaths.some(path => pathname.startsWith(path))

        // 保護されたパスでない場合は認証不要
        if (!isProtectedPath) {
          return true
        }

        // 保護されたパスの場合はトークンが必要
        return !!token
      },
    },
  }
)

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - api/auth (NextAuth API routes)
     * - api/admin/keywords (temporary test exclusion)
     * - api/admin/profiles (temporary test exclusion)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public folder
     */
    '/((?!api/auth|api/admin/keywords|api/admin/profiles|_next/static|_next/image|favicon.ico|public).*)',
  ],
}