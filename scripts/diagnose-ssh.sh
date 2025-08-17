#!/bin/bash

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# SSH连接诊断脚本
echo "🔍 MGChat SSH连接诊断工具"
echo "=================="

# 加载配置文件
if [ -f "$SCRIPT_DIR/deploy.config" ]; then
    source "$SCRIPT_DIR/deploy.config"
    SERVER_IP=${SERVER_IP}
    SERVER_USER=${SERVER_USER}
    KEY_NAME="mgchat-deploy"
    CONTEXT_NAME="mgchat-server"
else
    echo "❌ 配置文件不存在: $SCRIPT_DIR/deploy.config"
    echo "请先运行 ./scripts/setup-deploy.sh 初始化部署环境"
    exit 1
fi

echo "📋 检查配置信息:"
echo "服务器IP: $SERVER_IP"
echo "用户名: $SERVER_USER"
echo "SSH密钥: ~/.ssh/$KEY_NAME"
echo "SSH配置别名: $CONTEXT_NAME"
echo ""

# 检查SSH密钥文件
echo "🔑 检查SSH密钥文件..."
if [ -f ~/.ssh/$KEY_NAME ]; then
    echo "✅ 私钥文件存在: ~/.ssh/$KEY_NAME"
    ls -la ~/.ssh/$KEY_NAME
else
    echo "❌ 私钥文件不存在: ~/.ssh/$KEY_NAME"
fi

if [ -f ~/.ssh/$KEY_NAME.pub ]; then
    echo "✅ 公钥文件存在: ~/.ssh/$KEY_NAME.pub"
    ls -la ~/.ssh/$KEY_NAME.pub
else
    echo "❌ 公钥文件不存在: ~/.ssh/$KEY_NAME.pub"
fi

echo ""

# 检查SSH配置
echo "📝 检查SSH配置..."
if [ -f ~/.ssh/config ]; then
    echo "✅ SSH配置文件存在"
    echo "🔍 查找相关配置:"
    grep -A 10 "Host $CONTEXT_NAME" ~/.ssh/config || echo "❌ 未找到 $CONTEXT_NAME 配置"
else
    echo "❌ SSH配置文件不存在"
fi

echo ""

# 测试网络连通性
echo "🌐 测试网络连通性..."
echo "测试 ping 连接..."
if ping -c 3 $SERVER_IP >/dev/null 2>&1; then
    echo "✅ 网络连通性正常"
else
    echo "❌ 网络连通性异常，请检查服务器IP或网络连接"
fi

echo ""

# 测试SSH端口
echo "🔌 测试SSH端口 (22)..."
if timeout 10 bash -c "echo >/dev/tcp/$SERVER_IP/22" 2>/dev/null; then
    echo "✅ SSH端口 22 可达"
else
    echo "❌ SSH端口 22 不可达，请检查服务器防火墙设置"
fi

echo ""

# 测试SSH连接（详细模式）
echo "🔍 测试SSH连接（详细模式）..."
echo "使用直接IP连接测试:"
ssh -o ConnectTimeout=10 -o StrictHostKeyChecking=no -i ~/.ssh/$KEY_NAME $SERVER_USER@$SERVER_IP "echo 'SSH连接成功'" 2>&1

echo ""
echo "使用SSH配置别名连接测试:"
ssh -o ConnectTimeout=10 -v $CONTEXT_NAME "echo 'SSH连接成功'" 2>&1

echo ""

# 检查SSH密钥权限
echo "🔒 检查SSH密钥权限..."
PRIVATE_KEY_PERM=$(stat -f %A ~/.ssh/$KEY_NAME 2>/dev/null || stat -c %a ~/.ssh/$KEY_NAME 2>/dev/null)
PUBLIC_KEY_PERM=$(stat -f %A ~/.ssh/$KEY_NAME.pub 2>/dev/null || stat -c %a ~/.ssh/$KEY_NAME.pub 2>/dev/null)

echo "私钥权限: $PRIVATE_KEY_PERM (应该是 600)"
echo "公钥权限: $PUBLIC_KEY_PERM (应该是 644)"

if [ "$PRIVATE_KEY_PERM" != "600" ]; then
    echo "⚠️  私钥权限不正确，正在修正..."
    chmod 600 ~/.ssh/$KEY_NAME
    echo "✅ 私钥权限已修正为 600"
fi

if [ "$PUBLIC_KEY_PERM" != "644" ]; then
    echo "⚠️  公钥权限不正确，正在修正..."
    chmod 644 ~/.ssh/$KEY_NAME.pub
    echo "✅ 公钥权限已修正为 644"
fi

echo ""

# 提供解决建议
echo "🔧 可能的解决方案:"
echo "1. 检查服务器防火墙是否阻止了SSH连接"
echo "2. 确认服务器SSH服务正在运行"
echo "3. 检查SSH密钥是否正确安装在服务器上"
echo "4. 尝试手动SSH连接: ssh -i ~/.ssh/$KEY_NAME $SERVER_USER@$SERVER_IP"
echo "5. 检查服务器是否禁用了密钥认证"
echo ""
echo "如果问题仍然存在，请提供上述测试的输出结果以便进一步诊断。"