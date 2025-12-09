# ==========================================
# AI 图像生成平台 Dockerfile
# AI Image Generation Platform
# ==========================================

# 使用 Node.js 20 LTS Alpine 镜像（轻量）
FROM node:20-alpine AS base

# 安装必要的系统依赖
RUN apk add --no-cache \
    python3 \
    make \
    g++ \
    sqlite

# 设置工作目录
WORKDIR /app

# ==========================================
# 依赖安装阶段
# ==========================================
FROM base AS deps

# 复制 package 文件
COPY package*.json ./

# 安装依赖（包括开发依赖，用于编译原生模块）
#RUN npm ci --include=dev
# 先设置淘宝镜像源，否则下一步会卡死
RUN npm install --include=dev --verbose
# ==========================================
# 构建阶段
# ==========================================
FROM base AS builder

WORKDIR /app

# 复制依赖
COPY --from=deps /app/node_modules ./node_modules

# 复制源代码
COPY . .

# 创建必要的目录
RUN mkdir -p data uploads

# ==========================================
# 生产阶段
# ==========================================
FROM base AS runner

WORKDIR /app

# 设置环境变量
ENV NODE_ENV=production
ENV PORT=3000

# 创建非 root 用户
RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 appuser

# 复制应用文件
COPY --from=builder /app/package*.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/server.js ./
COPY --from=builder /app/vertexAuth.js ./
COPY --from=builder /app/vertexImagen.js ./
COPY --from=builder /app/image_gen.html ./
COPY --from=builder /app/login.html ./
COPY --from=builder /app/dashboard.html ./
COPY --from=builder /app/presentation.html ./
COPY --from=builder /app/ringed-bond-479216-c1-d35a6b7fc885.json ./
COPY --from=builder /app/src ./src
COPY --from=builder /app/docs ./docs

# 创建数据目录并设置权限
RUN mkdir -p data uploads && \
    chown -R appuser:nodejs /app

# 切换到非 root 用户
USER appuser

# 暴露端口
EXPOSE 3000

# 健康检查
HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
    CMD wget --no-verbose --tries=1 --spider http://localhost:3000/api/health || exit 1

# 启动命令
CMD ["node", "server.js"]
