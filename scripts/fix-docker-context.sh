#!/bin/bash

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo "🔧 Docker Context 问题修复工具"
echo "=============================="

# 加载配置文件
if [ -f "$SCRIPT_DIR/deploy.config" ]; then
    source "$SCRIPT_DIR/deploy.config"
    SERVER_IP=${SERVER_IP}
    SERVER_USER=${SERVER_USER}
    KEY_NAME="mgchat-deploy"
    CONTEXT_NAME="mgchat-server"
else
    echo "❌ 配置文件不存在，请先运行 setup-deploy.sh"
    exit 1
fi

echo "📋 当前配置:"
echo "服务器IP: $SERVER_IP"
echo "用户名: $SERVER_USER"
echo "Context名称: $CONTEXT_NAME"
echo ""

# 检查SSH连接
echo "1. 🔍 检查SSH连接..."
if ssh -o ConnectTimeout=10 -o BatchMode=yes $SERVER_USER@$SERVER_IP "echo 'SSH连接正常'" 2>/dev/null; then
    echo "✅ SSH连接正常"
else
    echo "❌ SSH连接失败"
    echo "请检查:"
    echo "  - SSH密钥是否正确: ~/.ssh/$KEY_NAME"
    echo "  - 服务器IP是否正确: $SERVER_IP"
    echo "  - 服务器SSH服务是否运行"
    exit 1
fi

# 检查服务器Docker
echo "2. 🐳 检查服务器Docker..."
DOCKER_STATUS=$(ssh $SERVER_USER@$SERVER_IP "systemctl is-active docker" 2>/dev/null)
if [ "$DOCKER_STATUS" = "active" ]; then
    echo "✅ Docker服务正常运行"
else
    echo "⚠️  Docker服务状态: $DOCKER_STATUS"
    echo "尝试启动Docker服务..."
    ssh $SERVER_USER@$SERVER_IP "sudo systemctl start docker"
fi

# 检查Docker版本
echo "3. 📋 检查Docker版本..."
ssh $SERVER_USER@$SERVER_IP "docker --version" 2>/dev/null
if [ $? -eq 0 ]; then
    echo "✅ Docker命令可用"
else
    echo "❌ Docker命令不可用"
    echo "请在服务器上安装Docker"
    exit 1
fi

# 删除旧的Docker Context
echo "4. 🗑️  清理旧的Docker Context..."
if docker context inspect $CONTEXT_NAME >/dev/null 2>&1; then
    echo "删除旧的Context: $CONTEXT_NAME"
    docker context rm $CONTEXT_NAME
fi

# 重新创建Docker Context
echo "5. 🔧 重新创建Docker Context..."
echo "命令: docker context create $CONTEXT_NAME --docker host=ssh://$SERVER_USER@$SERVER_IP"
docker context create $CONTEXT_NAME --docker "host=ssh://$SERVER_USER@$SERVER_IP"

if [ $? -eq 0 ]; then
    echo "✅ Docker Context创建成功"
else
    echo "❌ Docker Context创建失败"
    echo "请手动执行以下命令进行调试:"
    echo "docker context create $CONTEXT_NAME --docker host=ssh://$SERVER_USER@$SERVER_IP"
    exit 1
fi

# 测试Docker Context
echo "6. 🧪 测试Docker Context..."
echo "执行: docker --context $CONTEXT_NAME version"
docker --context $CONTEXT_NAME version

if [ $? -eq 0 ]; then
    echo ""
    echo "🎉 Docker Context配置成功！"
    echo "现在可以运行 ./scripts/deploy.sh 进行部署"
else
    echo ""
    echo "❌ Docker Context测试失败"
    echo "可能的原因:"
    echo "  1. 服务器Docker daemon未运行"
    echo "  2. SSH用户权限不足（需要加入docker组）"
    echo "  3. 防火墙阻止连接"
    echo ""
    echo "建议在服务器上执行:"
    echo "  sudo systemctl start docker"
    echo "  sudo usermod -aG docker $SERVER_USER"
fi