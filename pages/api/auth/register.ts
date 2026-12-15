import { NextApiRequest, NextApiResponse } from 'next'
import bcrypt from 'bcryptjs'
import { prisma } from '@/lib/prisma'

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== 'POST') {
    return res.status(405).json({ message: 'Method not allowed' })
  }

  const { name, email, password } = req.body

  if (!name || !email || !password) {
    return res.status(400).json({ message: 'Missing required fields' })
  }

  try {
    // Check if user already exists
    const existingUser = await prisma.user.findUnique({
      where: { email },
      select: { id: true }
    })

    if (existingUser) {
      return res.status(400).json({ message: 'User already exists' })
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 12)

    // Create user
    const user = await prisma.user.create({
      data: {
        name,
        email,
        password: hashedPassword,
      },
      select: { id: true, name: true, email: true, role: true, createdAt: true, updatedAt: true }
    })

    // Remove password from response
    const userWithoutPassword = user

    res.status(201).json({
      message: 'User created successfully',
      user: userWithoutPassword
    })
  } catch (error: any) {
    console.error('Registration error:', error)
    // Prisma unique constraint violation
    if (error?.code === 'P2002') {
      return res.status(409).json({ message: 'User already exists' })
    }
    // Validation or other known errors
    if (error instanceof Error) {
      return res.status(500).json({ message: `Internal server error: ${error.message}` })
    }
    return res.status(500).json({ message: 'Internal server error' })
  }
}