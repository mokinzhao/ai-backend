#!/bin/bash

# Stream Chat 权限版本检查脚本
# 用于检查当前应用使用的是权限v1还是v2

echo "🔍 检查 Stream Chat 权限版本..."
echo ""

# 检查后端服务是否运行
if ! curl -s http://localhost:3008/health > /dev/null 2>&1; then
    echo "❌ 后端服务未运行，请先启动后端服务:"
    echo "   cd backend && npm run start:dev"
    exit 1
fi

# 调用权限版本检查API
response=$(curl -s -X POST http://localhost:3008/api/v1/stream-chat/check-permission-version -H "Content-Type: application/json")

# 检查API调用是否成功
if [ $? -ne 0 ]; then
    echo "❌ 无法连接到后端服务"
    exit 1
fi

# 解析响应
permission_version=$(echo $response | jq -r '.data.data.permissionVersion')
is_v2=$(echo $response | jq -r '.data.data.isV2')

echo "📊 权限版本检查结果:"
echo "   当前版本: $permission_version"
echo ""

if [ "$is_v2" = "true" ]; then
    echo "✅ 您的应用已启用权限v2系统"
    echo "   - 支持更细粒度的权限控制"
    echo "   - 支持角色级权限管理"
    echo "   - 支持频道冻结等高级功能"
else
    echo "⚠️  您的应用仍在使用权限v1系统"
    echo "   建议升级到v2以获得更好的权限控制:"
    echo "   curl -X POST http://localhost:3008/api/v1/stream-chat/configure-permissions"
fi

echo ""
echo "📚 更多信息:"
echo "   - Stream Chat 权限文档: https://getstream.io/chat/docs/javascript/permissions_reference/"
echo "   - v1 vs v2 对比: https://getstream.io/chat/docs/javascript/permissions_v2_migration/"