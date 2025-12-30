# 开发环境详细指南

## 🎯 开发环境特性

### 热重载系统
- **后端热重载**：通过 nodemon 监控文件变化，自动重启 Node.js 服务器
- **前端热重载**：通过 Vite 开发服务器，实现浏览器自动刷新和状态保持
- **文件同步**：Docker 卷挂载实现本地代码实时同步到容器

### 开发工具链
- **代码编辑器**：支持 VS Code、WebStorm 等
- **调试工具**：Chrome DevTools、Node.js 调试器
- **API 测试**：Postman、curl、浏览器开发者工具

## 🔧 开发环境架构

```
本地开发机
    ↓（卷挂载）
Docker 容器（开发环境）
    ├── quality_web_dev (Vite 开发服务器)
    ├── quality_api_dev (Node.js + nodemon)
    └── quality_db_dev (MariaDB)
```

## 🚀 开发工作流

### 1. 日常开发
```bash
# 启动开发环境
make dev-up

# 开始编码
# - 修改后端代码 → 自动重启
# - 修改前端代码 → 浏览器自动刷新

# 查看实时日志
make dev-logs
```

### 2. 添加新依赖
```bash
# 后端添加依赖
cd server
npm install <package-name>

# 前端添加依赖
npm install <package-name>

# 重建容器（使依赖生效）
docker-compose -f docker-compose.dev.yml build backend
# 或
docker-compose -f docker-compose.dev.yml build web
```

### 3. 数据库开发
```bash
# 连接开发数据库
mysql -h 127.0.0.1 -P 3307 -u quality_user -p quality_guard

# 执行 SQL 脚本
docker exec -i quality_db_dev mariadb -u quality_user -p quality_guard < script.sql

# 查看表结构
docker exec quality_db_dev mariadb -u quality_user -p quality_guard -e "DESCRIBE users;"
```

## 🐛 调试指南

### 后端调试
```bash
# 查看后端日志
docker-compose -f docker-compose.dev.yml logs backend

# 进入后端容器
docker exec -it quality_api_dev sh

# 在容器内调试
cd /app/server
node --inspect=0.0.0.0:9229 index.js
```

### 前端调试
```bash
# 查看前端日志
docker-compose -f docker-compose.dev.yml logs web

# 进入前端容器
docker exec -it quality_web_dev sh

# 检查构建
cd /app
npm run build
```

### 数据库调试
```bash
# 查看数据库日志
docker-compose -f docker-compose.dev.yml logs mariadb

# 检查数据库状态
docker exec quality_db_dev mariadb-admin -u root -p status
```

## 📁 项目结构详解

### 后端结构 (`server/`)
```
server/
├── index.js              # 主入口，服务器配置
├── database.js           # 数据库连接和初始化
├── routes.js             # API 路由定义
├── middleware.js         # 认证、验证等中间件
├── logger.js             # Winston 日志系统
├── scheduler.js          # 定时任务（备份等）
├── aiService.js          # AI 服务集成
├── package.json          # 后端依赖
├── logs/                 # 日志文件
│   ├── error.log         # 错误日志
│   └── combined.log      # 所有日志
├── uploads/              # 上传文件
└── backups/              # 数据库备份
```

### 前端结构
```
components/               # React 组件
constants/                # 常量定义
contexts/                 # React Context
hooks/                    # 自定义 Hooks
services/                 # API 服务
utils/                    # 工具函数
types.ts                  # TypeScript 类型定义
vite.config.ts            # Vite 配置
```

## 🔌 API 开发

### API 端点
- `GET /api/health` - 健康检查
- `POST /api/auth/login` - 用户登录
- `POST /api/auth/register` - 用户注册
- `GET /api/quality` - 质量记录查询
- `POST /api/quality` - 创建质量记录
- `GET /api/uploads/:filename` - 获取上传文件

### API 测试
```bash
# 健康检查
curl http://localhost:3001/api/health

# 用户登录
curl -X POST http://localhost:3001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"password"}'

# 带 Token 的请求
curl -H "Authorization: Bearer <token>" http://localhost:3001/api/quality
```

## 🧪 测试

### 运行测试
```bash
# 前端测试（如果配置了）
npm test

# API 测试
# 使用 Postman 或编写测试脚本
```

### 测试数据
```bash
# 重置开发数据库
make dev-down
docker volume rm copy-of-qualityguard-pro_quality_db_data_dev
make dev-up
```

## 🔄 代码质量

### 代码检查
```bash
# TypeScript 类型检查
npx tsc --noEmit

# ESLint 检查
npx eslint .

# 代码格式化
npx prettier --write .
```

### Git 工作流
```bash
# 提交前检查
make dev-up  # 确保开发环境运行正常
curl http://localhost:3001/api/health  # 确保 API 正常

# 提交信息格式
feat: 添加新功能
fix: 修复问题
docs: 更新文档
style: 代码格式调整
refactor: 代码重构
test: 添加测试
chore: 构建过程或辅助工具变动
```

## 🚨 常见问题解决

### 热重载问题
```bash
# 1. 检查 nodemon 是否运行
docker exec quality_api_dev ps aux | grep nodemon

# 2. 检查文件权限
ls -la server/
chmod -R 755 server/

# 3. 检查卷挂载
docker inspect quality_api_dev | grep -A10 Mounts

# 4. 重启 nodemon
docker exec quality_api_dev pkill -f nodemon
```

### 依赖问题
```bash
# 清除并重新安装
docker exec quality_api_dev rm -rf node_modules package-lock.json
docker-compose -f docker-compose.dev.yml build --no-cache backend
```

### 数据库连接问题
```bash
# 检查数据库状态
docker-compose -f docker-compose.dev.yml logs mariadb

# 重启数据库
docker-compose -f docker-compose.dev.yml restart mariadb

# 检查连接
docker exec quality_api_dev node -e "
const mariadb = require('mariadb');
const pool = mariadb.createPool({
  host: 'mariadb',
  user: 'quality_user',
  password: 'dev_quality_password',
  database: 'quality_guard'
});
pool.getConnection().then(conn => {
  console.log('Database connected successfully');
  conn.end();
}).catch(err => {
  console.error('Database connection failed:', err);
});
"
```

## 📈 性能优化

### 开发环境优化
```bash
# 减少容器内存使用
docker update --memory 512m quality_api_dev

# 监控资源使用
docker stats quality_api_dev quality_web_dev quality_db_dev

# 清理 Docker 缓存
docker system prune -f
```

### 构建优化
```bash
# 使用构建缓存
docker-compose -f docker-compose.dev.yml build

# 跳过缓存强制重建
docker-compose -f docker-compose.dev.yml build --no-cache
```

## 🔗 相关资源

### 文档链接
- [Express.js 文档](https://expressjs.com/)
- [React 文档](https://reactjs.org/docs/getting-started.html)
- [MariaDB 文档](https://mariadb.com/kb/en/documentation/)
- [Docker 文档](https://docs.docker.com/)
- [Vite 文档](https://vitejs.dev/guide/)

### 工具推荐
- **API 测试**: Postman, Insomnia
- **数据库管理**: TablePlus, DBeaver
- **容器管理**: Docker Desktop, Lazydocker
- **代码编辑**: VS Code with Docker extension

## 🎓 新成员上手

### 第一天：环境搭建
1. 安装 Docker Desktop
2. 克隆项目仓库
3. 运行 `make dev-up`
4. 访问 http://localhost:8090

### 第二天：了解项目
1. 阅读代码结构
2. 测试 API 端点
3. 查看数据库结构
4. 运行现有功能

### 第三天：开始开发
1. 创建第一个组件
2. 添加 API 端点
3. 测试热重载
4. 提交代码

---

**保持更新**：定期运行 `git pull` 获取最新代码  
**及时沟通**：遇到问题及时与团队沟通  
**持续学习**：关注技术栈的最新发展
