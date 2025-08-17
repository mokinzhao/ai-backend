# MGChat 后端部署脚本使用指南

本目录包含了 MGChat 后端服务的自动化部署脚本，支持通过 Docker Context 将后端应用部署到远程服务器。

## 📁 脚本文件说明

### 核心脚本

- **`setup-deploy.sh`** - 部署环境初始化脚本
- **`deploy.sh`** - 主要部署脚本
- **`check-server.sh`** - 服务器环境检查脚本（预留）

### 配置文件

- **`deploy.config`** - 部署配置文件（自动生成，包含敏感信息）
- **`.gitignore`** - 忽略敏感配置文件

## 🚀 快速开始

### 前置要求

#### 本地环境

- macOS 或 Linux 系统
- Docker 和 Docker Compose 已安装
- SSH 客户端
- rsync 工具

#### 服务器环境

- Ubuntu/CentOS 等 Linux 系统
- Docker 和 Docker Compose 已安装
- SSH 服务运行中
- 开放必要端口（如 3008）

### 第一次部署

#### 步骤 1：准备环境文件

确保你有 `.prod.env` 文件，包含生产环境的配置信息。

#### 步骤 2：初始化部署环境

```bash
# 进入后端目录
cd /Users/zhaowentao/Projects/Chat/mgchat/backend

# 运行环境设置脚本
./scripts/setup-deploy.sh
```

按照提示输入服务器信息，脚本会自动配置SSH密钥和Docker Context。

#### 步骤 3：部署后端服务

```bash
# 部署后端服务
./scripts/deploy.sh
```

### 后续部署

环境配置完成后，后续只需要运行部署脚本即可：

```bash
./scripts/deploy.sh
```

### 注意事项

1. **服务器要求**：
   - 已安装 Docker 和 Docker Compose
   - 开放 4000 端口（用于后端API访问）
   - SSH 服务正常运行

2. **环境配置**：
   - 确保 `.prod.env` 文件包含正确的配置
   - 数据库连接信息需要正确配置
   - 配置 `CORS_ORIGIN` 允许前端域名访问

3. **部署后检查**：
   ```bash
   # 查看服务状态
   docker --context mgchat-server ps
   
   # 查看日志
   docker --context mgchat-server logs mgchat-backend
   
   # 测试API访问
   curl http://43.161.223.194:4000/health
   ```

4. **跨域访问配置**：
   - 后端服务运行在 `http://43.161.223.194:4000`
   - 确保在 `.prod.env` 中正确配置 `CORS_ORIGIN`
   - 前端项目可以通过此地址访问后端API
