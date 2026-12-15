import type { NextApiRequest, NextApiResponse } from 'next'
import { getServerSession } from 'next-auth/next'
import { authOptions } from './[...nextauth]'
import { prisma } from '@/lib/prisma'
import bcrypt from 'bcryptjs'

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ message: 'Method not allowed' })
  }

  try {
    const session = await getServerSession(req, res, authOptions)

    if (!session || !session.user?.id) {
      return res.status(401).json({ message: '認証が必要です' })
    }

    const { currentPassword, newPassword, confirmNewPassword } = req.body || {}

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ message: '現在のパスワードと新しいパスワードは必須です' })
    }

    if (typeof newPassword !== 'string' || newPassword.length < 8) {
      return res.status(400).json({ message: '新しいパスワードは8文字以上にしてください' })
    }

    if (confirmNewPassword !== undefined && newPassword !== confirmNewPassword) {
      return res.status(400).json({ message: '新しいパスワードと確認用パスワードが一致しません' })
    }

    const user = await prisma.user.findUnique({
      where: { id: session.user.id as string },
      select: { id: true, password: true }
    })

    if (!user) {
      return res.status(404).json({ message: 'ユーザーが見つかりません' })
    }

    if (!user.password) {
      return res.status(400).json({ message: 'このアカウントはパスワード未設定です（OAuthログイン）。サポートへお問い合わせください。' })
    }

    const isValid = await bcrypt.compare(currentPassword, user.password)
    if (!isValid) {
      return res.status(400).json({ message: '現在のパスワードが正しくありません' })
    }

    const hashed = await bcrypt.hash(newPassword, 12)
    await prisma.user.update({
      where: { id: user.id },
      data: { password: hashed }
    })

    return res.status(200).json({ message: 'パスワードを更新しました' })
  } catch (error) {
    console.error('Change password error:', error)
    return res.status(500).json({ message: 'パスワード更新に失敗しました' })
  }
}