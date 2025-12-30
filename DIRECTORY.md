# 项目目录结构说明

## 📁 根目录文件

| 文件 | 说明 |
|------|------|
| `README.md` | 项目入口文档，快速了解项目 |
| `USAGE.md` | **完整使用指南**，包含所有操作说明 |
| `DEVELOPMENT.md` | 开发环境详细指南，开发者必读 |
| `DIRECTORY.md` | 本文件，目录结构说明 |
| `Makefile` | 命令简化工具，推荐使用 |
| `package.json` | 前端依赖和脚本 |
| `tsconfig.json` | TypeScript 配置 |
| `vite.config.ts` | Vite 构建配置 |
| `nginx.conf` | Nginx 配置文件 |

## 🐳 Docker 相关文件

| 文件 | 说明 |
|------|------|
| `Dockerfile` | **生产环境**多阶段构建配置 |
| `Dockerfile.backend.dev` | **开发环境**后端构建配置（有热重载） |
| `Dockerfile.web.dev` | **开发环境**前端构建配置（有热重载） |
| `docker-compose.yml` | **生产环境**服务编排配置 |
| `docker-compose.dev.yml` | **开发环境**服务编排配置（有热重载） |
| `.dockerignore` | Docker 构建忽略文件 |

## 🔧 环境配置

| 文件 | 说明 |
|------|------|
| `.env` | **生产环境**环境变量（需修改安全配置） |
| `.env.dev` | **开发环境**环境变量（使用默认值） |
| `.env.local` | 本地开发环境变量（前端用） |

## 📊 源代码目录

### 前端代码
```
components/     # React 组件
constants/      # 常量定义
contexts/       # React Context
hooks/          # 自定义 Hooks
services/       # API 服务
utils/          # 工具函数
types.ts        # TypeScript 类型定义
```

### 后端代码 (`server/`)
```
server/
├── index.js              # 主入口文件
├── database.js           # 数据库连接和初始化
├── routes.js             # API 路由定义
├── middleware.js         # 中间件（认证、验证等）
├── logger.js             # Winston 日志系统
├── scheduler.js          # 定时任务（备份等）
├── aiService.js          # AI 服务集成
├── package.json          # 后端依赖
├── logs/                 # 日志目录
│   ├── error.log         # 错误日志
│   └── combined.log      # 所有日志
├── uploads/              # 上传文件目录
└── backups/              # 数据库备份目录
```

## 🗂️ 生成目录

| 目录 | 说明 |
|------|------|
| `dist/` | 前端构建输出目录 |
| `node_modules/` | 前端依赖目录 |
| `server/node_modules/` | 后端依赖目录 |

## 📋 文档文件关系

```
README.md (入口)
    ↓
USAGE.md (完整使用指南) ←──┐
    ↓                      │
DEVELOPMENT.md (开发指南) ←┼── 相互引用
    ↓                      │
DIRECTORY.md (本文件) ────┘
```

## 🎯 文件使用优先级

### 新用户
1. **README.md** - 快速了解项目
2. **USAGE.md** - 学习如何使用
3. **Makefile** - 使用简化命令

### 开发者
1. **DEVELOPMENT.md** - 开发环境配置
2. **docker-compose.dev.yml** - 开发环境启动
3. **Dockerfile.backend.dev** - 开发环境构建

### 部署人员
1. **docker-compose.yml** - 生产环境启动
2. **Dockerfile** - 生产环境构建
3. **nginx.conf** - Web 服务器配置
4. **.env** - 生产环境变量配置

## 🔄 文件更新说明

### 需要定期检查的文件
1. `package.json` - 依赖版本更新
2. `Dockerfile` - 基础镜像更新
3. `.env.example` - 环境变量模板更新

### 不要手动修改的文件
1. `dist/` - 自动生成，git 忽略
2. `node_modules/` - 自动安装，git 忽略
3. `server/logs/` - 日志文件，git 忽略
4. `server/uploads/` - 上传文件，git 忽略

## 💡 使用建议

### 开发时
```bash
# 使用开发配置
make dev-up          # 启动开发环境
make dev-logs        # 查看开发日志
```

### 部署时
```bash
# 使用生产配置
make prod-up         # 启动生产环境
make prod-logs       # 查看生产日志
```

### 维护时
```bash
# 清理和重置
make clean           # 清理所有环境
make status          # 查看当前状态
```

---

**最后更新**：2025-12-27  
**维护提示**：保持文档与实际代码同步更新
