# ==========================================
# Stage 1: Builder (构建前端静态资源)
# ==========================================
FROM node:20-alpine AS builder

WORKDIR /app

# 1. 安装依赖 (利用 Docker 缓存层)
# 复制根目录的 package.json (包含前端依赖)
COPY package.json package-lock.json* ./
RUN npm ci --registry=https://registry.npmmirror.com

# 2. 复制源代码并构建
COPY . .
# 生产环境构建命令 (生成 /dist 目录)
RUN npm run build

# ==========================================
# Stage 2: Backend (后端 API 服务)
# ==========================================
FROM node:20-alpine AS backend

WORKDIR /app

# Install tzdata for timezone support
RUN apk add --no-cache tzdata

# 1. 仅安装后端依赖
# 假设 server 目录下有独立的 package.json
COPY server/package.json server/package-lock.json* ./
# --production 标志只安装 dependencies，忽略 devDependencies
RUN npm install --production --registry=https://registry.npmmirror.com

# 2. 复制后端源码
COPY server/ ./

# 3. 创建必要的目录 (挂载 Volume 用)
RUN mkdir -p uploads logs backups

# 4. 环境配置
ENV NODE_ENV=production
EXPOSE 3001

# 5. 启动命令
CMD ["node", "index.js"]

# ==========================================
# Stage 3: Web (Nginx 前端服务)
# ==========================================
FROM nginx:alpine AS web

# 1. 清理默认页面
RUN rm -rf /usr/share/nginx/html/*

# 2. 从 Builder 阶段复制构建好的前端文件
COPY --from=builder /app/dist /usr/share/nginx/html

# 3. 复制 Nginx 配置文件
COPY nginx.conf /etc/nginx/conf.d/default.conf

# 4. 创建上传目录挂载点 (用于和 Backend 共享 Volume)
RUN mkdir -p /usr/share/nginx/html/uploads

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]