# 百度文心一格图片生成集成说明

## 功能概述

本项目已成功集成百度文心一格的文字生成图片功能，支持多AI提供商的图片生成服务。

## 已实现的功能

### 1. 多AI提供商支持
- **OpenAI DALL·E 3**: 原有的图片生成服务
- **百度文心一格**: 新增的中文图片生成服务

### 2. 统一的API接口
- 通过 `provider` 参数选择AI提供商
- 支持不同的图片尺寸和风格
- 统一的响应格式

### 3. 数据库支持
- 新增 `provider` 字段记录使用的AI提供商
- 支持图片生成历史查询和管理

## API 使用说明

### 生成图片接口

**请求地址**: `POST /api/images/generate`

**请求头**:
```
Content-Type: application/json
user-id: {用户ID}
```

**请求参数**:
```json
{
  "prompt": "图片描述文字",
  "provider": "baidu",  // 可选: "openai" 或 "baidu"
  "size": "1024x1024",   // 图片尺寸
  "style": "写实风格"     // 图片风格
}
```

### 支持的参数

#### provider (AI提供商)
- `openai`: 使用 OpenAI DALL·E 3
- `baidu`: 使用百度文心一格

#### size (图片尺寸)
- `1024x1024`: 正方形
- `1024x1792`: 竖版
- `1792x1024`: 横版

#### style (图片风格)
**OpenAI 支持**:
- `vivid`: 生动
- `natural`: 自然

**百度文心一格支持**:
- `写实风格`
- `卡通风格`
- `水彩风格`
- `素描风格`
- `油画风格`

## 环境配置

### 1. 百度API密钥配置

在 `.env` 文件中添加以下配置:

```env
# Baidu Yige API (百度文心一格)
BAIDU_API_KEY="your_baidu_api_key_here"
BAIDU_SECRET_KEY="your_baidu_secret_key_here"
```

### 2. 获取百度API密钥

1. 访问 [百度智能云控制台](https://console.bce.baidu.com/)
2. 创建应用并获取 API Key 和 Secret Key
3. 开通文心一格服务
4. 将密钥配置到环境变量中

### 3. 代理配置 (可选)

如果需要使用代理访问API，可以配置:

```env
# Proxy Settings (代理设置)
HTTP_PROXY=http://127.0.0.1:7890
HTTPS_PROXY=http://127.0.0.1:7890
```

## 测试示例

### 使用百度文心一格生成图片

```bash
curl -X POST http://localhost:4000/api/images/generate \
  -H "Content-Type: application/json" \
  -H "user-id: test-user" \
  -d '{
    "prompt": "一只可爱的小猫咪在花园里玩耍",
    "provider": "baidu",
    "size": "1024x1024",
    "style": "写实风格"
  }'
```

### 使用OpenAI生成图片

```bash
curl -X POST http://localhost:4000/api/images/generate \
  -H "Content-Type: application/json" \
  -H "user-id: test-user" \
  -d '{
    "prompt": "a cute cat playing in a garden",
    "provider": "openai",
    "size": "1024x1024",
    "style": "vivid"
  }'
```

## 响应格式

```json
{
  "id": "生成记录ID",
  "provider": "使用的AI提供商",
  "prompt": "原始提示词",
  "imageUrl": "图片URL",
  "revisedPrompt": "修改后的提示词(可选)",
  "size": "图片尺寸",
  "quality": "图片质量",
  "style": "图片风格",
  "createdAt": "创建时间"
}
```

## 技术实现

### 1. 服务架构
- `BaiduYigeService`: 百度文心一格API封装
- `ImagesService`: 统一的图片生成服务
- `ImagesController`: API控制器

### 2. 数据库模型
```sql
model image_generations {
  id            String   @id @default(cuid())
  userId        String
  provider      String   @default("openai")  -- 新增字段
  prompt        String   @db.Text
  imageUrl      String   @db.Text
  revisedPrompt String?  @db.Text
  size          String   @default("1024x1024")
  quality       String   @default("standard")
  style         String   @default("vivid")
  createdAt     DateTime @default(now())
  users         users    @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId], map: "image_generations_userId_fkey")
  @@index([createdAt], map: "image_generations_createdAt_idx")
  @@index([provider], map: "image_generations_provider_idx")  -- 新增索引
}
```

### 3. 依赖包
- `axios`: HTTP客户端
- `https-proxy-agent`: 代理支持

## 注意事项

1. **API密钥安全**: 请妥善保管API密钥，不要提交到版本控制系统
2. **网络访问**: 百度API需要网络访问，如有防火墙请配置相应规则
3. **图片存储**: 当前百度生成的图片以base64格式返回，实际项目中建议上传到云存储
4. **错误处理**: 已实现完整的错误处理和日志记录
5. **代理配置**: 支持HTTP/HTTPS代理，便于在受限网络环境中使用

## 后续优化建议

1. **图片存储**: 集成云存储服务(如阿里云OSS、腾讯云COS)
2. **缓存机制**: 添加图片生成结果缓存
3. **批量生成**: 支持批量图片生成
4. **图片编辑**: 集成图片编辑和优化功能
5. **用量统计**: 添加API调用用量统计和限制