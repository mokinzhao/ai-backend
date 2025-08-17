#!/bin/bash

# 部署环境设置脚本
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo "🔧 MGChat 后端部署环境设置"
echo "================================"

# 服务器信息（请根据实际情况修改）
read -p "请输入服务器IP地址: " SERVER_IP
read -p "请输入服务器用户名 (默认: root): " SERVER_USER
SERVER_USER=${SERVER_USER:-root}
KEY_NAME="mgchat-deploy"
CONTEXT_NAME="mgchat-server"

echo "📋 配置信息:"
echo "服务器IP: $SERVER_IP"
echo "用户名: $SERVER_USER"
echo "SSH密钥: ~/.ssh/$KEY_NAME"
echo "Docker Context: $CONTEXT_NAME"
echo ""
read -p "确认使用此配置? (y/N): " CONFIRM

if [[ ! $CONFIRM =~ ^[Yy]$ ]]; then
    echo "❌ 取消配置"
    exit 1
fi

# 生成SSH密钥
echo "🔑 生成SSH密钥..."
if [ ! -f ~/.ssh/$KEY_NAME ]; then
    ssh-keygen -t rsa -b 4096 -f ~/.ssh/$KEY_NAME -N ""
    echo "✅ SSH密钥已生成"
else
    echo "SSH密钥已存在，跳过生成"
fi

# 配置SSH
echo "📝 配置SSH..."
SSH_CONFIG="Host $CONTEXT_NAME
    HostName $SERVER_IP
    User $SERVER_USER
    IdentityFile ~/.ssh/$KEY_NAME
    IdentitiesOnly yes
    ServerAliveInterval 60
    ServerAliveCountMax 3"

# 检查SSH配置是否已存在
if ! grep -q "Host $CONTEXT_NAME" ~/.ssh/config 2>/dev/null; then
    echo "$SSH_CONFIG" >> ~/.ssh/config
    echo "✅ SSH配置已添加"
else
    echo "⚠️  SSH配置已存在，请手动检查"
fi

# 复制公钥到服务器
echo "📤 复制公钥到服务器..."
echo "请输入服务器密码:"
ssh-copy-id -i ~/.ssh/$KEY_NAME.pub $SERVER_USER@$SERVER_IP

if [ $? -ne 0 ]; then
    echo "❌ 公钥复制失败，请检查服务器连接"
    exit 1
fi

# 测试SSH连接
echo "🔍 测试SSH连接..."
if ssh -o ConnectTimeout=10 $SERVER_USER@$SERVER_IP "echo 'SSH连接成功'" 2>/dev/null; then
    echo "✅ SSH连接测试成功"
else
    echo "❌ SSH连接测试失败，请检查配置"
    exit 1
fi

# 检查服务器Docker环境
echo "🐳 检查服务器Docker环境..."
if ssh $SERVER_USER@$SERVER_IP "docker --version && docker compose version" 2>/dev/null; then
    echo "✅ 服务器Docker环境正常"
else
    echo "⚠️  服务器Docker环境可能有问题，请确保已安装Docker和Docker Compose"
fi

# 配置Docker Context
echo "🐳 配置Docker Context..."
if docker context inspect $CONTEXT_NAME >/dev/null 2>&1; then
    echo "Docker Context已存在，删除旧配置..."
    docker context rm $CONTEXT_NAME
fi

echo "创建Docker Context: $CONTEXT_NAME"
echo "SSH连接: ssh://$SERVER_USER@$SERVER_IP"
docker context create $CONTEXT_NAME --docker "host=ssh://$SERVER_USER@$SERVER_IP"

if [ $? -ne 0 ]; then
    echo "❌ Docker Context创建失败"
    echo "请检查:"
    echo "  1. SSH密钥是否正确配置"
    echo "  2. 服务器是否允许SSH连接"
    echo "  3. Docker是否在服务器上正确安装"
    exit 1
fi

# 测试Docker Context
echo "🔍 测试Docker Context..."
if docker --context $CONTEXT_NAME version >/dev/null 2>&1; then
    echo "✅ Docker Context配置成功"
else
    echo "❌ Docker Context测试失败"
    echo "尝试手动测试: docker --context $CONTEXT_NAME version"
    echo "如果失败，请检查服务器Docker服务是否正常运行"
    exit 1
fi

# 创建配置文件
echo "📄 创建配置文件..."
cat > "$SCRIPT_DIR/deploy.config" << EOF
# 自动生成的部署配置文件
DEPLOY_SERVER_HOST=$CONTEXT_NAME
DEPLOY_REMOTE_PATH=/opt/mgchat-backend
DEPLOY_DOCKER_CONTEXT=$CONTEXT_NAME
SERVER_IP=$SERVER_IP
SERVER_USER=$SERVER_USER
EOF

echo ""
echo "🎉 部署环境配置完成！"
echo "现在你可以运行 './scripts/deploy.sh' 来部署MGChat后端服务"
echo ""
echo "📁 生成的文件:"
echo "  - ~/.ssh/$KEY_NAME (私钥)"
echo "  - ~/.ssh/$KEY_NAME.pub (公钥)"
echo "  - ~/.ssh/config (SSH配置)"
echo "  - ./scripts/deploy.config (部署配置)"
echo ""
echo "⚠️  注意事项:"
echo "  1. 确保服务器已安装 Docker 和 Docker Compose"
echo "  2. 确保服务器开放了 4000 端口"
echo "  3. 请将 .prod.env 文件上传到服务器的项目目录中"
echo "  4. 后端服务将在 http://$SERVER_IP:4000 上运行"