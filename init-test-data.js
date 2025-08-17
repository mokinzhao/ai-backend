const { PrismaClient } = require('./generated/prisma');
const prisma = new PrismaClient();

async function initTestData() {
  try {
    console.log('初始化测试数据...');
    
    // 直接创建测试用户，使用upsert避免重复
    const user = await prisma.users.upsert({
      where: { id: 'user-demo' },
      update: {
        name: '测试用户',
        email: 'demo@example.com'
      },
      create: {
        id: 'user-demo',
        name: '测试用户',
        email: 'demo@example.com',
        updatedAt: new Date()
      }
    });
    console.log('用户数据:', user);
    
    console.log('测试数据初始化完成!');
  } catch (error) {
    console.error('初始化失败:', error);
  } finally {
    await prisma.$disconnect();
  }
}

initTestData();