const fetch = require('node-fetch');

// 预定义的社区频道数据
const PREDEFINED_CHANNELS = [
  {
    id: 'community-1',
    name: '你好社区',
    description: '欢迎来到你好社区，这里是大家交流的地方',
    icon: '💀',
    bgColor: '#FF6B35',
    members: ['admin'],
  },
  {
    id: 'community-2',
    name: '和平社区',
    description: '和平友爱的交流社区',
    icon: '🕊️',
    bgColor: '#4A90E2',
    members: ['admin'],
  },
  {
    id: 'community-3',
    name: '百果园',
    description: '分享美食和生活的温馨社区',
    icon: '🍎',
    bgColor: '#7B68EE',
    members: ['admin'],
  },
];

async function createChannels() {
  const STREAM_CHAT_API_BASE_URL = 'http://localhost:3008/api/v1/stream-chat';
  
  console.log('开始创建预定义频道...');
  
  for (const channel of PREDEFINED_CHANNELS) {
    try {
      console.log(`正在创建频道: ${channel.name}`);
      
      const response = await fetch(`${STREAM_CHAT_API_BASE_URL}/create-channel`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          channelId: channel.id,
          channelData: {
            name: channel.name,
            description: channel.description,
            image: `https://api.dicebear.com/7.x/identicon/svg?seed=${channel.id}`,
          },
          members: channel.members,
          creatorId: 'admin',
        }),
      });
      
      if (!response.ok) {
        const error = await response.text();
        console.error(`创建频道 ${channel.name} 失败:`, error);
        continue;
      }
      
      const result = await response.json();
      console.log(`✅ 频道 "${channel.name}" 创建成功`);
      
      // 添加延迟避免请求过快
      await new Promise(resolve => setTimeout(resolve, 1000));
      
    } catch (error) {
      console.error(`创建频道 ${channel.name} 时发生错误:`, error.message);
    }
  }
  
  console.log('所有预定义频道创建完成！');
}

createChannels().catch(console.error);