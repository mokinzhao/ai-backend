# COS URL 优化配置说明

## 概述

本项目已实现腾讯云COS的URL优化功能，支持使用自定义映射地址来替换默认的COS域名，提升访问速度和用户体验。

## 配置说明

### 环境变量配置

在 `.env` 文件中配置以下变量：

```bash
# 腾讯云COS配置
JMZYCOSURL=http://cos.jmzyai.com          # COS映射地址（可选）
TENCENTCLOUDSECRETID=your_secret_id       # 腾讯云SecretId
TENCENTCLOUDSECRETKEY=your_secret_key     # 腾讯云SecretKey
BUCKET=your_bucket_name                   # COS存储桶名称
REGION=ap-shanghai                        # COS存储桶地域
```

### 配置说明

- **JMZYCOSURL**: 可选配置，如果配置了此项，系统将使用映射地址替换默认的COS域名
- 如果未配置 `JMZYCOSURL`，系统将使用默认的 `https://` + COS原始域名

## 功能特性

### 1. 自动URL优化

- 上传文件到COS后，自动将返回的URL转换为映射地址
- 支持从URL和base64两种方式上传的图片
- 保持文件路径结构不变

### 2. 向后兼容

- 如果未配置映射地址，系统自动使用默认的HTTPS URL
- 不影响现有功能的正常使用

### 3. 工具类支持

提供了 `CosUrlOptimizer` 工具类，其他模块也可以使用：

```typescript
import { CosUrlOptimizer } from '../../common/utils/cos-url-optimizer';

// 在服务中注入
constructor(private cosUrlOptimizer: CosUrlOptimizer) {}

// 使用方法
const optimizedUrl = this.cosUrlOptimizer.generateOptimizedUrl(cosLocation);

// 检查是否配置了映射地址
const hasMapped = this.cosUrlOptimizer.hasMappedUrl();

// 获取映射地址
const mappedUrl = this.cosUrlOptimizer.getMappedUrl();
```

## 使用示例

### 原始COS URL
```
https://ai-work-1305525198.cos.ap-shanghai.myqcloud.com/ai-images/alibaba/test-user-123/1755225500100.png
```

### 优化后的URL
```
http://cos.jmzyai.com/ai-images/alibaba/test-user-123/1755225500100.png
```

## 测试验证

可以通过以下API测试COS URL优化功能：

```bash
curl -X POST http://localhost:4000/api/images/generate \
  -H "Content-Type: application/json" \
  -H "user-id: test-user-123" \
  -d '{
    "prompt": "测试COS URL优化",
    "provider": "alibaba",
    "size": "1024x1024",
    "style": "vivid"
  }'
```

返回的 `imageUrl` 字段将使用优化后的映射地址。

## 注意事项

1. 确保映射地址能够正常访问COS存储桶
2. 映射地址配置不需要以 `/` 结尾
3. 文件路径结构保持不变，只替换域名部分
4. 支持HTTP和HTTPS协议的映射地址

## 相关文件

- `src/common/utils/cos-url-optimizer.ts` - COS URL优化工具类
- `src/modules/images/images.service.ts` - 图片服务，使用COS URL优化
- `src/modules/images/images.module.ts` - 图片模块配置
- `.env` - 环境变量配置文件