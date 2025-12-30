# QualityGuard Pro 项目使用指南

## 📋 目录
- [项目概述](#项目概述)
- [环境配置](#环境配置)
- [快速开始](#快速开始)
- [开发环境](#开发环境)
- [生产环境](#生产环境)
- [常用命令](#常用命令)
- [端口映射](#端口映射)
- [数据库管理](#数据库管理)
- [故障排除](#故障排除)
- [部署指南](#部署指南)

## 🏗️ 项目概述

QualityGuard Pro 是一个全栈质量管理系统，包含：
- **前端**：React + TypeScript + Vite
- **后端**：Node.js + Express + MariaDB
- **部署**：Docker + Docker Compose + Nginx

项目提供两套独立的环境配置：
1. **开发环境**：支持代码热重载，快速开发
2. **生产环境**：优化性能和安全，准备上线

## ⚙️ 环境配置

### 系统要求
- Docker Desktop 20.10+
- Docker Compose 2.0+
- Node.js 18+（仅本地开发需要）
- Git

### 项目结构
```
copy-of-qualityguard-pro/
├── server/                    # 后端代码
│   ├── index.js              # 主入口文件
│   ├── database.js           # 数据库配置
│   ├── routes.js             # API路由
│   ├── middleware.js         # 中间件
│   ├── logger.js             # 日志系统
│   └── package.json          # 后端依赖
├── components/               # React组件
├── dist/                     # 前端构建输出
├── Dockerfile                # 生产环境多阶段构建
├── Dockerfile.backend.dev    # 后端开发环境
├── Dockerfile.web.dev        # 前端开发环境
├── docker-compose.yml        # 生产环境配置
├── docker-compose.dev.yml    # 开发环境配置
├── nginx.conf               # Nginx配置
├── .env                     # 生产环境变量
├── .env.dev                 # 开发环境变量
├── Makefile                 # 命令简化工具
├── USAGE.md                 # 本使用指南
└── DEVELOPMENT.md           # 开发详细文档
```

## 🚀 快速开始

### 首次运行
```bash
# 1. 克隆项目（如果尚未克隆）
git clone <repository-url>
cd copy-of-qualityguard-pro

# 2. 启动开发环境（推荐）
make dev-up

# 3. 访问应用
#    前端：http://localhost:8090
#    后端API：http://localhost:3001/api/health
```

### 环境切换
```bash
# 开发 → 生产
make dev-down
make prod-up

# 生产 → 开发
make prod-down
make dev-up
```

## 💻 开发环境

### 特性
- ✅ **代码热重载**：修改代码自动重启
- ✅ **实时同步**：本地代码实时同步到容器
- ✅ **调试友好**：支持控制台日志和错误追踪
- ✅ **数据库直连**：可通过端口 3307 直接访问数据库

### 启动开发环境
```bash
# 方法1：使用 Makefile（推荐）
make dev-up

# 方法2：直接使用 docker-compose
docker-compose -f docker-compose.dev.yml up -d
```

### 开发工作流
```bash
# 1. 启动开发环境
make dev-up

# 2. 查看实时日志
make dev-logs

# 3. 修改代码
#    - 后端：修改 server/ 目录下的文件
#    - 前端：修改 components/ 等目录下的文件

# 4. 自动生效
#    - 后端：nodemon 自动重启
#    - 前端：Vite 自动刷新浏览器

# 5. 测试 API
curl http://localhost:3001/api/health
```

### 开发环境配置
- **数据库端口**：3307（避免与本地 MySQL 冲突）
- **前端端口**：8090
- **后端端口**：3001
- **CORS 配置**：允许所有来源（*）
- **JWT 密钥**：开发专用弱密码

## 🚀 生产环境

### 特性
- ✅ **Nginx 反向代理**：高性能静态文件服务
- ✅ **多阶段构建**：优化镜像大小
- ✅ **安全加固**：生产环境安全检查
- ✅ **持久化存储**：数据库和上传文件持久化

### 启动生产环境
```bash
# 方法1：使用 Makefile
make prod-up

# 方法2：直接使用 docker-compose
docker-compose up -d
```

### 生产环境架构
```
用户请求 → Nginx (80) → 前端静态文件
                ↓
              后端API (3001) → MariaDB
```

### 生产环境配置
- **前端服务**：Nginx 提供静态文件
- **API 访问**：通过 `/api/` 路径代理
- **数据库**：容器内部网络访问
- **上传文件**：Nginx 直接服务，不经过 Node.js

## 🛠️ 常用命令

### 环境管理
```bash
# 启动开发环境
make dev-up

# 停止开发环境
make dev-down

# 查看开发环境日志
make dev-logs

# 启动生产环境
make prod-up

# 停止生产环境
make prod-down

# 查看生产环境日志
make prod-logs

# 清理所有环境
make clean

# 查看当前状态
make status
```

### 容器操作
```bash
# 进入开发后端容器
docker exec -it quality_api_dev sh

# 进入开发前端容器
docker exec -it quality_web_dev sh

# 进入生产 Nginx 容器
docker exec -it quality_web sh

# 查看所有容器
docker ps

# 查看容器日志
docker logs -f <container_name>
```

### 构建和重建
```bash
# 重建开发后端（修改依赖后）
docker-compose -f docker-compose.dev.yml build backend

# 重建开发前端
docker-compose -f docker-compose.dev.yml build web

# 重建生产环境
docker-compose build

# 强制重建（清除缓存）
docker-compose build --no-cache
```

## 🔌 端口映射

### 开发环境
| 服务 | 主机端口 | 容器端口 | 访问地址 | 说明 |
|------|----------|----------|----------|------|
| 前端 | 8090 | 5173 | http://localhost:8090 | Vite 开发服务器 |
| 后端 | 3001 | 3001 | http://localhost:3001 | Express API 服务器 |
| 数据库 | 3307 | 3306 | localhost:3307 | MariaDB 数据库 |

### 生产环境
| 服务 | 主机端口 | 容器端口 | 访问地址 | 说明 |
|------|----------|----------|----------|------|
| Web | 80 | 80 | http://localhost | Nginx 反向代理 |
| 后端 | 无 | 3001 | 内部访问 | 通过 Nginx 代理 |
| 数据库 | 无 | 3306 | 内部访问 | 容器内部网络 |

## 🗄️ 数据库管理

### 开发环境数据库访问
```bash
# 连接开发数据库
mysql -h 127.0.0.1 -P 3307 -u quality_user -p quality_guard
# 密码：dev_quality_password

# 查看数据库状态
docker exec quality_db_dev mariadb -u quality_user -p quality_guard -e "SHOW DATABASES;"
```

### 生产环境数据库访问
```bash
# 进入生产数据库容器
docker exec -it quality_db mariadb -u quality_user -p quality_guard

# 从后端容器连接
docker exec -it quality_api mariadb -h mariadb -u quality_user -p quality_guard
```

### 数据库备份和恢复
```bash
# 备份开发数据库
docker exec quality_db_dev mysqldump -u quality_user -p quality_guard > backup.sql

# 恢复开发数据库
docker exec -i quality_db_dev mariadb -u quality_user -p quality_guard < backup.sql
```

## 🔧 故障排除

### 常见问题

#### 1. 端口冲突
```bash
# 检查端口占用
lsof -i :8090
lsof -i :3001
lsof -i :3307

# 停止占用进程
sudo kill -9 <PID>
```

#### 2. 热重载不工作
```bash
# 检查文件权限
chmod -R 755 server/

# 检查卷挂载
docker inspect quality_api_dev | grep -A5 Mounts

# 重启服务
make dev-restart
```

#### 3. 容器启动失败
```bash
# 查看详细日志
docker-compose -f docker-compose.dev.yml logs --tail=50

# 清理并重建
make clean
make dev-up
```

#### 4. 依赖安装问题
```bash
# 清除容器内的 node_modules
docker exec quality_api_dev rm -rf node_modules

# 重建镜像
docker-compose -f docker-compose.dev.yml build --no-cache backend
```

### 日志查看
```bash
# 查看所有服务日志
make dev-logs

# 查看特定服务日志
docker-compose -f docker-compose.dev.yml logs backend
docker-compose -f docker-compose.dev.yml logs web

# 查看生产环境日志
docker-compose logs nginx
docker-compose logs backend
```

## 🚢 部署指南

### 生产环境准备
1. **修改环境变量**
   ```bash
   cp .env.example .env
   # 编辑 .env 文件，修改以下值：
   # - DB_ROOT_PASSWORD: 强密码
   # - DB_PASSWORD: 强密码
   # - JWT_SECRET: 随机长字符串
   # - API_KEY: 真实的 API 密钥
   ```

2. **配置 SSL 证书**（可选但推荐）
   ```bash
   # 创建 ssl 目录
   mkdir -p ssl
   
   # 放置证书文件
   # ssl/your-domain.crt
   # ssl/your-domain.key
   ```

3. **更新 Nginx 配置**
   ```nginx
   # 在 nginx.conf 中添加 SSL 配置
   listen 443 ssl http2;
   ssl_certificate /etc/ssl/certs/your-domain.crt;
   ssl_certificate_key /etc/ssl/private/your-domain.key;
   ```

### 部署步骤
```bash
# 1. 停止开发环境（如果正在运行）
make dev-down

# 2. 构建生产镜像
make prod-build

# 3. 启动生产环境
make prod-up

# 4. 验证部署
curl http://localhost/api/health
```

### 监控和维护
```bash
# 查看资源使用
docker stats

# 查看磁盘空间
docker system df

# 清理未使用的资源
docker system prune -a

# 备份数据库
docker exec quality_db mysqldump -u quality_user -p quality_guard > production_backup_$(date +%Y%m%d).sql
```

## 📚 相关文档

- [DEVELOPMENT.md](DEVELOPMENT.md) - 开发详细文档
- [Dockerfile](Dockerfile) - 生产环境构建配置
- [docker-compose.yml](docker-compose.yml) - 生产环境编排
- [docker-compose.dev.yml](docker-compose.dev.yml) - 开发环境编排
- [nginx.conf](nginx.conf) - Nginx 配置

## 🆘 获取帮助

### 查看帮助
```bash
make help
```

### 查看项目状态
```bash
make status
```

### 重置环境
```bash
# 完全清理并重新开始
make clean
make dev-up
```

## 📞 支持

如有问题，请：
1. 查看本使用指南
2. 检查 [DEVELOPMENT.md](DEVELOPMENT.md)
3. 查看容器日志：`make dev-logs` 或 `make prod-logs`
4. 检查端口冲突和资源占用

---

**最后更新**：2025-12-27  
**版本**：2.3.0  
**维护者**：QualityGuard Pro 团队
