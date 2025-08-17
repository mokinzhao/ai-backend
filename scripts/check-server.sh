#!/bin/bash

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# 加载配置文件
if [ -f "$SCRIPT_DIR/deploy.config" ]; then
    source "$SCRIPT_DIR/deploy.config"
    SERVER_IP=${SERVER_IP}
    SERVER_USER=${SERVER_USER}
else
    echo "❌ 配置文件不存在: $SCRIPT_DIR/deploy.config"
    echo "请先运行 ./scripts/setup-deploy.sh 初始化部署环境"
    exit 1
fi

echo "🔍 检查MGChat后端服务器环境: $SERVER_IP"
echo "================================"

# 检查SSH连接
echo "1. 检查SSH连接..."
if ssh -o ConnectTimeout=10 $SERVER_USER@$SERVER_IP "echo 'SSH连接正常'" 2>/dev/null; then
    echo "✅ SSH连接正常"
else
    echo "❌ SSH连接失败"
    exit 1
fi

# 检查Docker
echo "2. 检查Docker..."
DOCKER_VERSION=$(ssh $SERVER_USER@$SERVER_IP "docker --version" 2>/dev/null)
if [ $? -eq 0 ]; then
    echo "✅ Docker已安装: $DOCKER_VERSION"
else
    echo "❌ Docker未安装或无法访问"
    echo "请在服务器上安装Docker:"
    echo "curl -fsSL https://get.docker.com | sh"
fi

# 检查Docker Compose
echo "3. 检查Docker Compose..."
COMPOSE_VERSION=$(ssh $SERVER_USER@$SERVER_IP "docker compose version" 2>/dev/null)
if [ $? -eq 0 ]; then
    echo "✅ Docker Compose已安装: $COMPOSE_VERSION"
else
    echo "❌ Docker Compose未安装"
fi

# 检查端口
echo "4. 检查端口占用..."
ssh $SERVER_USER@$SERVER_IP "netstat -tlnp | grep ':4000 '" 2>/dev/null
if [ $? -eq 0 ]; then
    echo "⚠️  端口4000已被占用"
else
    echo "✅ 端口4000可用"
fi

# 检查磁盘空间
echo "5. 检查磁盘空间..."
DISK_USAGE=$(ssh $SERVER_USER@$SERVER_IP "df -h / | tail -1 | awk '{print \$5}'" 2>/dev/null)
echo "📊 根目录使用率: $DISK_USAGE"

echo ""
echo "🎯 环境检查完成！"