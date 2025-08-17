# 阿里通义万相2.2文生图Plus集成说明

## 功能概述

本项目已成功集成阿里通义万相2.2文生图Plus功能，支持通过API调用生成高质量的AI图片。通义万相是阿里云推出的先进图像生成模型，具有以下特点：

- **万相2.2专业版 (wan2.2-t2i-plus)**：当前最新模型，在创意性、稳定性、写实质感上全面升级，生成细节丰富
- **万相2.2极速版 (wan2.2-t2i-flash)**：生成速度快，性价比高
- **支持多种分辨率**：从512x512到1440x1024，最高可达200万像素
- **异步处理**：支持长时间图片生成任务
- **反向提示词**：可指定不希望出现的内容

## API使用说明

### 基本请求格式

```bash
curl -X POST http://localhost:4000/api/images/generate \
  -H "Content-Type: application/json" \
  -d '{
    "prompt": "一只可爱的小猫在花园里玩耍，阳光明媚，色彩鲜艳",
    "provider": "alibaba",
    "size": "1024x1024",
    "style": "realistic"
  }'
```

### 请求参数

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| prompt | string | 是 | 图片描述提示词，支持中英文，最长800字符 |
| provider | string | 是 | 设置为 "alibaba" 使用阿里通义万相 |
| size | string | 否 | 图片尺寸，默认 "1024x1024" |
| style | string | 否 | 图片风格（目前阿里API不支持风格参数） |

### 支持的图片尺寸

- `512x512` - 标准正方形
- `768x768` - 中等正方形
- `1024x1024` - 大正方形（默认）
- `1280x720` - 横向16:9
- `720x1280` - 竖向9:16
- `1440x1024` - 超宽横向
- `1024x1440` - 超高竖向

## 环境配置

### 1. 获取API密钥

1. 访问 [阿里云百炼平台](https://bailian.console.aliyun.com/)
2. 注册并登录账号
3. 开通通义万相服务
4. 获取 DashScope API Key

### 2. 配置环境变量

在 `.env` 文件中添加：

```env
# 阿里通义万相 API 配置
ALIBABA_DASHSCOPE_API_KEY=sk-your-dashscope-api-key-here
```

### 3. 代理配置（可选）

如果需要使用代理访问阿里云API：

```env
HTTP_PROXY=http://127.0.0.1:7890
HTTPS_PROXY=http://127.0.0.1:7890
```

## 测试示例

### 1. 基础图片生成

```bash
curl -X POST http://localhost:4000/api/images/generate \
  -H "Content-Type: application/json" \
  -d '{
    "prompt": "一间有着精致窗户的花店，漂亮的木质门，摆放着花朵",
    "provider": "alibaba",
    "size": "1024x1024"
  }'
```

### 2. 高分辨率图片生成

```bash
curl -X POST http://localhost:4000/api/images/generate \
  -H "Content-Type: application/json" \
  -d '{
    "prompt": "雪地，白色小教堂，极光，冬日场景，柔和的光线",
    "provider": "alibaba",
    "size": "1440x1024"
  }'
```

### 3. 竖向图片生成

```bash
curl -X POST http://localhost:4000/api/images/generate \
  -H "Content-Type: application/json" \
  -d '{
    "prompt": "现代都市夜景，霓虹灯闪烁，高楼大厦",
    "provider": "alibaba",
    "size": "720x1280"
  }'
```

## 响应格式

### 成功响应

```json
{
  "id": "clxxxxx",
  "imageUrl": "https://dashscope-result-bj.oss-cn-beijing.aliyuncs.com/xxx.png",
  "prompt": "一只可爱的小猫在花园里玩耍，阳光明媚，色彩鲜艳",
  "revisedPrompt": "一只可爱的小猫在花园里玩耍，阳光明媚，色彩鲜艳",
  "size": "1024x1024",
  "style": "realistic",
  "provider": "alibaba",
  "createdAt": "2025-08-15T01:15:32.000Z"
}
```

### 错误响应

```json
{
  "statusCode": 500,
  "message": "阿里通义万相图片生成失败: 任务执行失败",
  "error": "Internal Server Error"
}
```

## 技术实现

### 核心服务类

- **AlibabaWanxiangService**: 阿里通义万相API集成服务
  - 异步任务创建和查询
  - 自动轮询任务状态
  - 代理支持
  - 错误处理和重试机制

### 主要方法

1. `createImageTask()`: 创建图片生成任务
2. `getTaskResult()`: 查询任务状态和结果
3. `generateImage()`: 完整的图片生成流程（创建+等待+获取结果）

### 异步处理流程

1. 发送创建任务请求到阿里云API
2. 获取任务ID (task_id)
3. 每5秒轮询一次任务状态
4. 任务完成后返回图片URL
5. 最大等待时间5分钟

## 支持的模型

| 模型名称 | 版本 | 特点 |
|----------|------|------|
| wan2.2-t2i-plus | 2.2专业版 | 最新模型，细节丰富（默认使用） |
| wan2.2-t2i-flash | 2.2极速版 | 生成速度快，性价比高 |
| wanx2.1-t2i-plus | 2.1专业版 | 细节丰富，速度稍慢 |
| wanx2.1-t2i-turbo | 2.1极速版 | 速度快，效果均衡 |
| wanx2.0-t2i-turbo | 2.0极速版 | 擅长质感人像与创意设计 |

## 注意事项

1. **API密钥安全**: 请妥善保管您的DashScope API Key，不要在代码中硬编码
2. **计费说明**: 阿里通义万相按调用次数计费，请参考官方计费文档
3. **图片有效期**: 生成的图片URL有效期为24小时
4. **并发限制**: 请注意API的并发调用限制
5. **提示词优化**: 详细的提示词能获得更好的生成效果
6. **异步处理**: 图片生成需要1-2分钟，请耐心等待

## 故障排除

### 常见错误

1. **API密钥错误**: 检查 `ALIBABA_DASHSCOPE_API_KEY` 是否正确配置
2. **网络连接问题**: 检查代理设置或网络连接
3. **任务超时**: 增加 `maxWaitTime` 参数或稍后重试
4. **图片尺寸不支持**: 使用支持的尺寸规格

### 调试方法

1. 查看后端日志获取详细错误信息
2. 使用测试页面进行功能验证
3. 检查环境变量配置
4. 验证API密钥有效性

## 更新日志

- **2025-08-15**: 初始版本，支持阿里通义万相2.2文生图Plus集成
- 支持异步任务处理
- 支持多种图片尺寸
- 集成到统一的图片生成API
- 提供完整的测试界面