# AI 图像生成平台 - 数据库课程期末作业

基于 Node.js + Express + SQLite + Sequelize 的 AI 图像生成平台，集成了用户认证、聊天历史管理、图片存储和数据统计功能。

## 📋 功能特性

### 任务一：数据库架构 & 后端基建
- ✅ 设计了完整的数据库表结构（用户表、会话表、消息表、附件表、统计表）
- ✅ 绘制了 ER 图（见 `docs/DATABASE_DESIGN.md`）
- ✅ 使用 Sequelize ORM 搭建数据库框架
- ✅ 支持 SQLite（轻量级，易于部署）

### 任务二：用户认证模块
- ✅ 用户注册功能（bcrypt 密码加密存储）
- ✅ 用户登录/登出功能
- ✅ JWT Token 认证机制
- ✅ 认证中间件保护 API 接口

### 任务三：聊天历史与核心逻辑
- ✅ 聊天消息存储到数据库
- ✅ 会话列表 API
- ✅ 历史消息读取 API
- ✅ 批量消息保存

### 任务四：图片及多媒体处理
- ✅ 图片存储方案（服务器文件夹 + 数据库路径）
- ✅ 图片上传功能（支持普通上传和 Base64）
- ✅ 文件管理 API

### 任务五：高级功能与数据分析
- ✅ 全文搜索功能
- ✅ 高级搜索（多条件过滤）
- ✅ 数据统计仪表盘
- ✅ 管理员后台统计

### 部署配置
- ✅ Dockerfile
- ✅ docker-compose.yml
- ✅ 生产环境配置

---

## 🚀 快速开始

### 方式一：本地运行

```bash
# 1. 安装依赖
npm install

# 2. 初始化数据库
npm run db:init

# 3. （可选）添加测试数据
npm run db:seed

# 4. 启动服务
npm start

# 服务将在 http://localhost:3000 启动
```

### 方式二：Docker 部署

```bash
# 1. 构建并启动
docker-compose up -d --build

# 2. 查看日志
docker-compose logs -f

# 3. 停止服务
docker-compose down
```

---

## 📁 项目结构

```
image_gen/
├── src/
│   ├── database/
│   │   ├── config.js       # 数据库配置
│   │   ├── init.js         # 初始化脚本
│   │   └── seed.js         # 种子数据脚本
│   ├── models/
│   │   ├── index.js        # 模型索引和关联
│   │   ├── User.js         # 用户模型
│   │   ├── Session.js      # 会话模型
│   │   ├── Message.js      # 消息模型
│   │   ├── Attachment.js   # 附件模型
│   │   └── Statistics.js   # 统计模型
│   ├── middleware/
│   │   └── auth.js         # JWT 认证中间件
│   └── routes/
│       ├── index.js        # 路由索引
│       ├── auth.js         # 认证路由
│       ├── sessions.js     # 会话路由
│       ├── upload.js       # 上传路由
│       ├── search.js       # 搜索路由
│       └── stats.js        # 统计路由
├── docs/
│   └── DATABASE_DESIGN.md  # 数据库设计文档
├── data/                   # SQLite 数据库文件
├── uploads/                # 上传文件存储
├── server.js               # 主服务器入口
├── image_gen.html          # 前端主页面
├── login.html              # 登录注册页面
├── dashboard.html          # 统计仪表盘
├── Dockerfile              # Docker 构建文件
├── docker-compose.yml      # Docker Compose 配置
└── package.json
```

---

## 📚 API 文档

### 认证相关

| 方法 | 路径 | 说明 | 认证 |
|------|------|------|------|
| POST | `/api/auth/register` | 用户注册 | 否 |
| POST | `/api/auth/login` | 用户登录 | 否 |
| POST | `/api/auth/logout` | 用户登出 | 是 |
| GET | `/api/auth/me` | 获取当前用户 | 是 |
| PUT | `/api/auth/profile` | 更新资料 | 是 |
| PUT | `/api/auth/password` | 修改密码 | 是 |

### 会话管理

| 方法 | 路径 | 说明 | 认证 |
|------|------|------|------|
| GET | `/api/sessions` | 获取会话列表 | 是 |
| POST | `/api/sessions` | 创建会话 | 是 |
| GET | `/api/sessions/:id` | 获取会话详情 | 是 |
| PUT | `/api/sessions/:id` | 更新会话 | 是 |
| DELETE | `/api/sessions/:id` | 删除会话 | 是 |
| GET | `/api/sessions/:id/messages` | 获取消息 | 是 |
| POST | `/api/sessions/:id/messages` | 添加消息 | 是 |

### 文件上传

| 方法 | 路径 | 说明 | 认证 |
|------|------|------|------|
| POST | `/api/upload` | 上传文件 | 是 |
| POST | `/api/upload/multiple` | 批量上传 | 是 |
| POST | `/api/upload/base64` | Base64上传 | 是 |
| GET | `/api/upload/list` | 文件列表 | 是 |
| DELETE | `/api/upload/:id` | 删除文件 | 是 |

### 搜索

| 方法 | 路径 | 说明 | 认证 |
|------|------|------|------|
| GET | `/api/search?q=xxx` | 全文搜索 | 是 |
| GET | `/api/search/sessions?q=xxx` | 搜索会话 | 是 |
| GET | `/api/search/advanced` | 高级搜索 | 是 |

### 统计

| 方法 | 路径 | 说明 | 认证 |
|------|------|------|------|
| GET | `/api/stats` | 用户统计 | 是 |
| GET | `/api/stats/dashboard` | 管理仪表盘 | 管理员 |
| GET | `/api/stats/trends` | 趋势数据 | 是 |

---

## 🔐 测试账号

运行 `npm run db:seed` 后可使用以下测试账号：

| 角色 | 邮箱 | 密码 |
|------|------|------|
| 管理员 | admin@example.com | admin123 |
| 普通用户 | test@example.com | test123 |
| 演示用户 | demo@example.com | demo123 |

---

## ⚙️ 环境变量

可以通过环境变量或 `.env` 文件配置：

```env
# 服务器配置
PORT=3000
NODE_ENV=production

# JWT 配置
JWT_SECRET=your-super-secret-key
JWT_EXPIRES_IN=7d

# 数据库配置
DB_PATH=./data/database.sqlite

# 上传配置
UPLOAD_DIR=./uploads

# Vertex AI 配置（可选）
VERTEX_SERVICE_ACCOUNT_JSON=
VERTEX_LOCATION=global
VERTEX_API_KEY=

# CORS 配置
CORS_ORIGIN=*
```

---

## 📊 数据库 ER 图

详见 [`docs/DATABASE_DESIGN.md`](docs/DATABASE_DESIGN.md)

主要包含以下表：
- **users** - 用户表
- **sessions** - 会话表
- **messages** - 消息表
- **attachments** - 附件表
- **statistics** - 统计表

---

## 🛠️ 技术栈

- **后端**: Node.js + Express.js
- **数据库**: SQLite3
- **ORM**: Sequelize
- **认证**: JWT + bcrypt
- **文件上传**: Multer
- **前端**: HTML + Tailwind CSS + Chart.js
- **容器化**: Docker + Docker Compose

---

## 📝 作业说明

本项目为数据库课程期末作业，完成了以下任务：

1. **任务一** - 数据库架构设计与后端基建
2. **任务二** - 用户认证模块（注册、登录、权限）
3. **任务三** - 聊天历史持久化与 API
4. **任务四** - 图片上传与文件管理
5. **任务五** - 全文搜索与数据统计仪表盘

---

## 📄 License

MIT License