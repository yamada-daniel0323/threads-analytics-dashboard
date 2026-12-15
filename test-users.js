const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function testUsers() {
  try {
    const users = await prisma.user.findMany();
    console.log('Users in database:', users);
    
    // テスト用ユーザーを作成
    if (users.length === 0) {
      const testUser = await prisma.user.create({
        data: {
          id: 'temp-user-id',
          email: 'test@example.com',
          name: 'Test User',
          role: 'USER'
        }
      });
      console.log('Created test user:', testUser);
    }
  } catch (error) {
    console.error('Error:', error);
  } finally {
    await prisma.$disconnect();
  }
}

testUsers();