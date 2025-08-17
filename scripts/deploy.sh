#!/bin/bash

# 自动检测脚本所在目录
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_PATH="$(dirname "$SCRIPT_DIR")"

# 加载配置文件
if [ -f "$SCRIPT_DIR/deploy.config" ]; then
    source "$SCRIPT_DIR/deploy.config"
fi

# 配置变量（可通过环境变量覆盖）
SERVER_HOST="${DEPLOY_SERVER_HOST:-mgchat-server}"
REMOTE_PATH="${DEPLOY_REMOTE_PATH:-/opt/mgchat-backend}"
DOCKER_CONTEXT="${DEPLOY_DOCKER_CONTEXT:-mgchat-server}"

# 颜色输出
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${GREEN}🚀 开始部署 MGChat 后端服务...${NC}"

# 检查本地项目路径
if [ ! -d "$BACKEND_PATH" ]; then
    echo -e "${RED}❌ 错误：找不到后端项目目录 $BACKEND_PATH${NC}"
    echo -e "${YELLOW}请确保在项目根目录下运行此脚本${NC}"
    exit 1
fi

# 检查Docker Context
if ! docker context inspect "$DOCKER_CONTEXT" >/dev/null 2>&1; then
    echo -e "${RED}❌ 错误：Docker Context '$DOCKER_CONTEXT' 不存在${NC}"
    echo -e "${YELLOW}请先运行 './scripts/setup-deploy.sh' 配置部署环境${NC}"
    exit 1
fi

echo -e "${GREEN}📁 后端项目路径：$BACKEND_PATH${NC}"
echo -e "${GREEN}🖥️  目标服务器：$SERVER_HOST${NC}"
echo -e "${GREEN}📂 远程路径：$REMOTE_PATH${NC}"

# 同步代码到服务器
echo -e "${YELLOW}📤 同步后端代码到服务器...${NC}"
ssh "$SERVER_HOST" "mkdir -p $REMOTE_PATH"

# 同步后端代码
rsync -avz --delete \
    --exclude 'node_modules' \
    --exclude 'dist' \
    --exclude '.git' \
    --exclude 'logs' \
    --exclude '.env*' \
    "$BACKEND_PATH/" "$SERVER_HOST:$REMOTE_PATH/"

if [ $? -ne 0 ]; then
    echo -e "${RED}❌ 后端代码同步失败${NC}"
    exit 1
fi

# 部署服务
echo -e "${YELLOW}🐳 部署Docker服务...${NC}"
cd "$BACKEND_PATH"
docker --context "$DOCKER_CONTEXT" compose -f docker-compose.yml down
docker --context "$DOCKER_CONTEXT" compose -f docker-compose.yml up -d --build

if [ $? -eq 0 ]; then
    echo -e "${GREEN}✅ 部署成功！${NC}"
    echo -e "${GREEN}🌐 后端服务地址：http://YOUR_SERVER_IP:4000${NC}"
    echo -e "${GREEN}📊 查看服务状态：docker --context $DOCKER_CONTEXT ps${NC}"
    echo -e "${GREEN}📊 查看后端日志：docker --context $DOCKER_CONTEXT logs mgchat-backend${NC}"
else
    echo -e "${RED}❌ 部署失败${NC}"
    exit 1
fi