const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function listAdmins() {
  try {
    const admins = await prisma.admin.findMany();
    console.log('现有管理员:');
    admins.forEach(admin => {
      console.log(`用户名: ${admin.username}`);
      console.log(`角色: ${admin.role}`);
      console.log(`激活状态: ${admin.isActive}`);
      console.log(`邮箱: ${admin.email || '未设置'}`);
      console.log('---');
    });
    
    if (admins.length === 0) {
      console.log('没有找到管理员账户');
    }
  } catch (error) {
    console.error('查询管理员失败:', error);
  } finally {
    await prisma.$disconnect();
  }
}

listAdmins();