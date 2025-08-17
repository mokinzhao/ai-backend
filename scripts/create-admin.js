const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

// 简单的ID生成函数
function generateId() {
  return BigInt(Date.now() * 1000 + Math.floor(Math.random() * 1000));
}

async function createDefaultAdmin() {
  try {
    // 检查是否已存在管理员
    const existingAdmin = await prisma.admins.findUnique({
      where: { username: 'admin' }
    });

    if (existingAdmin) {
      console.log('默认管理员已存在');
      return;
    }

    // 创建默认管理员
    const adminId = generateId();
    const hashedPassword = '$2b$10$zqq1P88sKFDpqwQVs27aLuBGFESxSuRK6ZTbiA8Xk/EhDtnI9.IIe'; // admin123

    const admin = await prisma.admins.create({
      data: {
        id: adminId,
        username: 'admin',
        password: hashedPassword,
        email: 'admin@example.com',
        role: 'SUPER_ADMIN',
        isActive: true
      }
    });

    console.log('默认管理员创建成功:');
    console.log('用户名: admin');
    console.log('密码: admin123');
    console.log('角色: SUPER_ADMIN');
    console.log('ID:', admin.id.toString());

  } catch (error) {
    console.error('创建管理员失败:', error);
  } finally {
    await prisma.$disconnect();
  }
}

createDefaultAdmin();