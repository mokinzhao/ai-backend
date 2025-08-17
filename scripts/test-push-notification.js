#!/usr/bin/env node

/**
 * 推送通知测试脚本
 * 用于测试 Firebase Cloud Messaging 推送功能
 * 
 * 使用方法:
 * node scripts/test-push-notification.js <FCM_TOKEN> [message]
 */

const admin = require('firebase-admin');
const path = require('path');
require('dotenv').config();

// 获取命令行参数
const args = process.argv.slice(2);
if (args.length < 1) {
  console.error('❌ 使用方法: node test-push-notification.js <FCM_TOKEN> [message]');
  console.error('   例如: node test-push-notification.js "dXXXX..." "测试消息"');
  process.exit(1);
}

const fcmToken = args[0];
const testMessage = args[1] || '这是一条测试推送消息';

async function initializeFirebase() {
  try {
    if (admin.apps.length === 0) {
      const serviceAccountPath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH;
      const projectId = process.env.FIREBASE_PROJECT_ID;

      if (serviceAccountPath) {
        // 使用服务账号文件
        const serviceAccount = require(path.resolve(serviceAccountPath));
        admin.initializeApp({
          credential: admin.credential.cert(serviceAccount),
          projectId: projectId,
        });
        console.log('✅ Firebase 初始化成功 (使用服务账号文件)');
      } else {
        // 使用环境变量
        const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n');
        const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
        
        if (!privateKey || !clientEmail || !projectId) {
          throw new Error('Firebase 配置缺失。请提供 FIREBASE_SERVICE_ACCOUNT_PATH 或 FIREBASE_PRIVATE_KEY, FIREBASE_CLIENT_EMAIL, FIREBASE_PROJECT_ID');
        }

        admin.initializeApp({
          credential: admin.credential.cert({
            projectId: projectId,
            privateKey: privateKey,
            clientEmail: clientEmail,
          }),
          projectId: projectId,
        });
        console.log('✅ Firebase 初始化成功 (使用环境变量)');
      }
    }
  } catch (error) {
    console.error('❌ Firebase 初始化失败:', error.message);
    process.exit(1);
  }
}

async function validateToken(token) {
  try {
    console.log('🔍 验证 FCM Token...');
    await admin.messaging().send({
      token,
      data: { test: 'true' },
    }, true); // dry run
    console.log('✅ FCM Token 有效');
    return true;
  } catch (error) {
    console.error('❌ FCM Token 无效:', error.message);
    return false;
  }
}

async function sendTestNotification(token, message) {
  try {
    console.log('📤 发送测试推送通知...');
    
    const payload = {
      token,
      notification: {
        title: '🧪 推送测试',
        body: message,
      },
      data: {
        type: 'test',
        timestamp: Date.now().toString(),
        source: 'test-script',
      },
      android: {
        notification: {
          channelId: 'default_notifications',
          priority: 'high',
          defaultSound: true,
        },
        priority: 'high',
      },
      apns: {
        payload: {
          aps: {
            alert: {
              title: '🧪 推送测试',
              body: message,
            },
            sound: 'default',
            badge: 1,
          },
        },
      },
    };

    const response = await admin.messaging().send(payload);
    console.log('✅ 推送通知发送成功!');
    console.log('📋 消息ID:', response);
    return response;
  } catch (error) {
    console.error('❌ 推送通知发送失败:', error.message);
    throw error;
  }
}

async function sendChatNotification(token) {
  try {
    console.log('💬 发送聊天推送通知测试...');
    
    const payload = {
      token,
      notification: {
        title: '张三',
        body: '你好，这是一条测试聊天消息！',
      },
      data: {
        type: 'chat',
        chatId: 'test_chat_123',
        senderId: 'test_user_456',
        timestamp: Date.now().toString(),
      },
      android: {
        notification: {
          channelId: 'chat_notifications',
          priority: 'high',
          defaultSound: true,
        },
        priority: 'high',
      },
      apns: {
        payload: {
          aps: {
            alert: {
              title: '张三',
              body: '你好，这是一条测试聊天消息！',
            },
            sound: 'default',
            badge: 1,
          },
        },
      },
    };

    const response = await admin.messaging().send(payload);
    console.log('✅ 聊天推送通知发送成功!');
    console.log('📋 消息ID:', response);
    return response;
  } catch (error) {
    console.error('❌ 聊天推送通知发送失败:', error.message);
    throw error;
  }
}

async function sendCallNotification(token) {
  try {
    console.log('📞 发送通话推送通知测试...');
    
    const payload = {
      token,
      notification: {
        title: '来电',
        body: '李四正在呼叫您',
      },
      data: {
        type: 'call',
        callId: 'test_call_789',
        callerId: 'test_user_101',
        timestamp: Date.now().toString(),
      },
      android: {
        notification: {
          channelId: 'call_notifications',
          priority: 'high',
          defaultSound: true,
        },
        priority: 'high',
      },
      apns: {
        payload: {
          aps: {
            alert: {
              title: '来电',
              body: '李四正在呼叫您',
            },
            sound: 'default',
            badge: 1,
          },
        },
      },
    };

    const response = await admin.messaging().send(payload);
    console.log('✅ 通话推送通知发送成功!');
    console.log('📋 消息ID:', response);
    return response;
  } catch (error) {
    console.error('❌ 通话推送通知发送失败:', error.message);
    throw error;
  }
}

async function main() {
  console.log('🚀 开始推送通知测试...');
  console.log('📱 FCM Token:', fcmToken.substring(0, 20) + '...');
  console.log('💬 测试消息:', testMessage);
  console.log('---');

  try {
    // 初始化 Firebase
    await initializeFirebase();

    // 验证 Token
    const isValidToken = await validateToken(fcmToken);
    if (!isValidToken) {
      console.error('❌ 测试终止：FCM Token 无效');
      process.exit(1);
    }

    console.log('---');

    // 发送各种类型的测试通知
    await sendTestNotification(fcmToken, testMessage);
    
    console.log('---');
    
    await sendChatNotification(fcmToken);
    
    console.log('---');
    
    await sendCallNotification(fcmToken);

    console.log('---');
    console.log('🎉 所有测试完成！请检查您的设备是否收到推送通知。');
    console.log('💡 提示：');
    console.log('   - 确保应用在后台或已关闭');
    console.log('   - 确保设备有网络连接');
    console.log('   - 确保应用有通知权限');
    
  } catch (error) {
    console.error('❌ 测试失败:', error.message);
    process.exit(1);
  }
}

// 运行测试
main().catch(console.error);