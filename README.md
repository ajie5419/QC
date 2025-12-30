# QualityGuard Pro - 质量管理系统

![Docker](https://img.shields.io/badge/Docker-✓-blue)
![Node.js](https://img.shields.io/badge/Node.js-20-green)
![React](https://img.shields.io/badge/React-18-61dafb)
![TypeScript](https://img.shields.io/badge/TypeScript-✓-3178c6)
![MariaDB](https://img.shields.io/badge/MariaDB-10.11-003545)

一个现代化的全栈质量管理系统，支持生产缺陷追踪、质量分析和报告生成。

## ✨ 特性

- 🚀 **全栈应用**：React 前端 + Node.js 后端 + MariaDB 数据库
- 🔥 **热重载开发**：前后端代码修改即时生效
- 🐳 **容器化部署**：Docker + Docker Compose 一键部署
- 🔒 **生产就绪**：Nginx 反向代理、安全加固、性能优化
- 📊 **完整功能**：质量记录、统计分析、报告导出、AI 辅助

## 🚀 快速开始

### 环境要求
- Docker Desktop 20.10+
- Docker Compose 2.0+
- Git

### 一键启动
```bash
# 克隆项目
git clone <repository-url>
cd copy-of-qualityguard-pro

# 启动开发环境（推荐）
make dev-up

# 访问应用
# 前端：http://localhost:8090
# 后端API：http://localhost:3001/api/health
```

## 📖 详细文档

- [**USAGE.md**](USAGE.md) - 完整使用指南（推荐先阅读）
- [**DEVELOPMENT.md**](DEVELOPMENT.md) - 开发环境详细指南
- [Docker 配置](Dockerfile) - 生产环境多阶段构建
- [docker-compose.yml](docker-compose.yml) - 生产环境编排
- [docker-compose.dev.yml](docker-compose.dev.yml) - 开发环境编排

## 🛠️ 常用命令

```bash
# 启动开发环境（有热重载）
make dev-up

# 启动生产环境（优化配置）
make prod-up

# 查看环境状态
make status

# 查看帮助
make help

# 清理所有环境
make clean
```

## 🏗️ 项目架构

```
用户请求 → Nginx (生产环境) / Vite (开发环境)
                ↓
           React 前端应用
                ↓
           Node.js API 服务器
                ↓
           MariaDB 数据库
```

### 开发环境
- **前端**：Vite 开发服务器 (端口 8090)
- **后端**：Express + nodemon 热重载 (端口 3001)
- **数据库**：MariaDB (端口 3307)

### 生产环境
- **前端**：Nginx 静态文件服务 (端口 80)
- **后端**：Node.js 生产服务器 (内部端口 3001)
- **数据库**：MariaDB (内部端口 3306)

## 🔧 技术栈

### 前端
- **框架**：React 18 + TypeScript
- **构建工具**：Vite
- **UI 库**：Tailwind CSS + Lucide React
- **状态管理**：React Query
- **路由**：React Router DOM

### 后端
- **运行时**：Node.js 20
- **框架**：Express.js
- **数据库**：MariaDB
- **认证**：JWT + bcryptjs
- **日志**：Winston + Morgan
- **文件上传**：Multer
- **AI 集成**：Google Gemini API

### 运维
- **容器化**：Docker + Docker Compose
- **Web 服务器**：Nginx
- **进程管理**：PM2 (生产环境)
- **监控**：内置健康检查端点

## 📁 项目结构

```
copy-of-qualityguard-pro/
├── server/                    # 后端代码
├── components/               # React 组件
├── dist/                     # 前端构建输出
├── Dockerfile                # 生产环境构建
├── docker-compose.yml        # 生产环境编排
├── docker-compose.dev.yml    # 开发环境编排
├── nginx.conf               # Nginx 配置
├── Makefile                 # 命令简化工具
├── USAGE.md                 # 使用指南
├── DEVELOPMENT.md           # 开发指南
└── README.md                # 本文件
```

## 🚢 部署指南

### 生产环境部署
1. 修改 `.env` 文件中的安全配置
2. 构建生产镜像：`make prod-build`
3. 启动生产环境：`make prod-up`
4. 验证部署：访问 http://localhost

### 环境变量配置
```env
# 生产环境必须修改
DB_ROOT_PASSWORD=your_strong_password
DB_PASSWORD=your_strong_password
JWT_SECRET=your_random_jwt_secret
API_KEY=your_actual_api_key
```

## 🤝 贡献指南

1. Fork 项目
2. 创建特性分支：`git checkout -b feature/amazing-feature`
3. 提交更改：`git commit -m 'Add amazing feature'`
4. 推送到分支：`git push origin feature/amazing-feature`
5. 创建 Pull Request

## 📄 许可证

本项目采用 MIT 许可证 - 查看 [LICENSE](LICENSE) 文件了解详情

## 🆘 支持

- 查看 [USAGE.md](USAGE.md) 获取完整使用指南
- 查看 [DEVELOPMENT.md](DEVELOPMENT.md) 获取开发帮助
- 检查容器日志：`make dev-logs` 或 `make prod-logs`
- 确保端口 8090、3001、3307 未被占用

---

**Happy Coding!** 🎉

> 提示：首次使用建议先阅读 [USAGE.md](USAGE.md) 文档
