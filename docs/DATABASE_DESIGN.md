# 数据库设计文档

## 1. 技术方案

### 1.1 数据库选型
- **数据库类型**: SQLite（轻量级，适合课程演示；生产环境可切换到MySQL/PostgreSQL）
- **ORM框架**: Sequelize（Node.js主流ORM，支持多种数据库）
- **认证方式**: JWT (JSON Web Token)
- **密码加密**: bcrypt

### 1.2 项目技术栈
- **后端**: Node.js + Express.js
- **数据库**: SQLite3
- **ORM**: Sequelize
- **认证**: JWT + bcrypt
- **文件存储**: 本地文件系统（/uploads目录）

---

## 2. 数据库ER图

```
┌─────────────────────────────────────────────────────────────────────────────────┐
│                                    ER 图                                         │
└─────────────────────────────────────────────────────────────────────────────────┘

    ┌──────────────────┐          ┌──────────────────┐          ┌──────────────────┐
    │      users       │          │    sessions      │          │    messages      │
    ├──────────────────┤          ├──────────────────┤          ├──────────────────┤
    │ PK  id           │──────┐   │ PK  id           │──────┐   │ PK  id           │
    │     username     │      │   │ FK  user_id      │◄─────┘   │ FK  session_id   │◄─┐
    │     email        │      │   │     title        │      │   │     role         │  │
    │     password_hash│      │   │     model_id     │      │   │     content      │  │
    │     avatar       │      └──►│     created_at   │      └──►│     images       │  │
    │     created_at   │          │     updated_at   │          │     metadata     │  │
    │     updated_at   │          │     is_deleted   │          │     created_at   │  │
    └──────────────────┘          └──────────────────┘          └──────────────────┘
           │                                                            │
           │                                                            │
           │         ┌──────────────────┐          ┌──────────────────┐ │
           │         │   attachments    │          │   statistics     │ │
           │         ├──────────────────┤          ├──────────────────┤ │
           │         │ PK  id           │          │ PK  id           │ │
           └────────►│ FK  user_id      │          │     date         │ │
                     │ FK  message_id   │◄─────────│     total_users  │ │
                     │     filename     │          │     total_msgs   │ │
                     │     filepath     │          │     total_sess   │ │
                     │     mimetype     │          │     total_imgs   │ │
                     │     size         │          │     created_at   │ │
                     │     created_at   │          └──────────────────┘ │
                     └──────────────────┘                               │
                                                                        │
```

---

## 3. 数据表详细设计

### 3.1 用户表 (users)

| 字段名 | 数据类型 | 约束 | 说明 |
|--------|----------|------|------|
| id | INTEGER | PRIMARY KEY, AUTO_INCREMENT | 用户唯一标识 |
| username | VARCHAR(50) | UNIQUE, NOT NULL | 用户名 |
| email | VARCHAR(100) | UNIQUE, NOT NULL | 邮箱地址 |
| password_hash | VARCHAR(255) | NOT NULL | 加密后的密码 |
| avatar | VARCHAR(255) | NULL | 头像URL |
| role | ENUM('user', 'admin') | DEFAULT 'user' | 用户角色 |
| created_at | DATETIME | NOT NULL | 创建时间 |
| updated_at | DATETIME | NOT NULL | 更新时间 |

**索引**:
- `idx_users_username` ON username
- `idx_users_email` ON email

---

### 3.2 会话表 (sessions)

| 字段名 | 数据类型 | 约束 | 说明 |
|--------|----------|------|------|
| id | INTEGER | PRIMARY KEY, AUTO_INCREMENT | 会话唯一标识 |
| user_id | INTEGER | FOREIGN KEY, NOT NULL | 关联用户ID |
| title | VARCHAR(200) | NULL | 会话标题（默认取首条消息前30字） |
| model_id | VARCHAR(100) | NULL | 使用的模型ID |
| system_instruction | TEXT | NULL | 系统指令 |
| config | TEXT | NULL | 会话配置(JSON) |
| is_deleted | BOOLEAN | DEFAULT FALSE | 软删除标记 |
| created_at | DATETIME | NOT NULL | 创建时间 |
| updated_at | DATETIME | NOT NULL | 更新时间 |

**索引**:
- `idx_sessions_user_id` ON user_id
- `idx_sessions_created_at` ON created_at

**外键约束**:
- `user_id` REFERENCES `users(id)` ON DELETE CASCADE

---

### 3.3 消息表 (messages)

| 字段名 | 数据类型 | 约束 | 说明 |
|--------|----------|------|------|
| id | INTEGER | PRIMARY KEY, AUTO_INCREMENT | 消息唯一标识 |
| session_id | INTEGER | FOREIGN KEY, NOT NULL | 关联会话ID |
| role | ENUM('user', 'model', 'system') | NOT NULL | 消息角色 |
| content | TEXT | NULL | 文本内容 |
| images | TEXT | NULL | 图片数据(JSON数组，存储路径) |
| metadata | TEXT | NULL | 元数据(JSON，如thinking等) |
| tokens_used | INTEGER | NULL | 消耗的token数 |
| created_at | DATETIME | NOT NULL | 创建时间 |

**索引**:
- `idx_messages_session_id` ON session_id
- `idx_messages_created_at` ON created_at
- `idx_messages_content` FULLTEXT ON content（用于全文搜索）

**外键约束**:
- `session_id` REFERENCES `sessions(id)` ON DELETE CASCADE

---

### 3.4 附件表 (attachments)

| 字段名 | 数据类型 | 约束 | 说明 |
|--------|----------|------|------|
| id | INTEGER | PRIMARY KEY, AUTO_INCREMENT | 附件唯一标识 |
| user_id | INTEGER | FOREIGN KEY, NOT NULL | 上传用户ID |
| message_id | INTEGER | FOREIGN KEY, NULL | 关联消息ID |
| filename | VARCHAR(255) | NOT NULL | 原始文件名 |
| filepath | VARCHAR(500) | NOT NULL | 存储路径 |
| mimetype | VARCHAR(100) | NOT NULL | MIME类型 |
| size | INTEGER | NOT NULL | 文件大小(bytes) |
| created_at | DATETIME | NOT NULL | 上传时间 |

**索引**:
- `idx_attachments_user_id` ON user_id
- `idx_attachments_message_id` ON message_id

**外键约束**:
- `user_id` REFERENCES `users(id)` ON DELETE CASCADE
- `message_id` REFERENCES `messages(id)` ON DELETE SET NULL

---

### 3.5 统计表 (statistics)

| 字段名 | 数据类型 | 约束 | 说明 |
|--------|----------|------|------|
| id | INTEGER | PRIMARY KEY, AUTO_INCREMENT | 记录唯一标识 |
| date | DATE | UNIQUE, NOT NULL | 统计日期 |
| total_users | INTEGER | DEFAULT 0 | 累计用户数 |
| new_users | INTEGER | DEFAULT 0 | 当日新增用户 |
| total_sessions | INTEGER | DEFAULT 0 | 累计会话数 |
| new_sessions | INTEGER | DEFAULT 0 | 当日新增会话 |
| total_messages | INTEGER | DEFAULT 0 | 累计消息数 |
| new_messages | INTEGER | DEFAULT 0 | 当日新增消息 |
| total_images | INTEGER | DEFAULT 0 | 累计图片数 |
| new_images | INTEGER | DEFAULT 0 | 当日新增图片 |
| created_at | DATETIME | NOT NULL | 记录创建时间 |

**索引**:
- `idx_statistics_date` ON date

---

## 4. 关系说明

1. **users ↔ sessions**: 一对多关系，一个用户可以有多个会话
2. **sessions ↔ messages**: 一对多关系，一个会话包含多条消息
3. **users ↔ attachments**: 一对多关系，一个用户可以上传多个附件
4. **messages ↔ attachments**: 一对多关系，一条消息可以包含多个附件

---

## 5. 数据流设计

```
┌──────────────────────────────────────────────────────────────────────────┐
│                            数据流程图                                      │
└──────────────────────────────────────────────────────────────────────────┘

  用户请求                                                    
     │                                                        
     ▼                                                        
┌─────────┐     ┌─────────────┐     ┌─────────────┐     ┌──────────┐
│ 前端    │────►│ Express API │────►│ Sequelize   │────►│ SQLite   │
│ (HTML)  │◄────│ 路由层       │◄────│ ORM层       │◄────│ 数据库   │
└─────────┘     └─────────────┘     └─────────────┘     └──────────┘
                      │                    │
                      ▼                    ▼
               ┌─────────────┐     ┌─────────────┐
               │ JWT中间件    │     │ 模型定义    │
               │ 认证/授权    │     │ 数据验证    │
               └─────────────┘     └─────────────┘
```

---

## 6. API设计概览

### 6.1 认证相关
- `POST /api/auth/register` - 用户注册
- `POST /api/auth/login` - 用户登录
- `POST /api/auth/logout` - 用户登出
- `GET /api/auth/me` - 获取当前用户信息

### 6.2 会话相关
- `GET /api/sessions` - 获取用户会话列表
- `POST /api/sessions` - 创建新会话
- `GET /api/sessions/:id` - 获取会话详情
- `PUT /api/sessions/:id` - 更新会话
- `DELETE /api/sessions/:id` - 删除会话

### 6.3 消息相关
- `GET /api/sessions/:id/messages` - 获取会话消息
- `POST /api/sessions/:id/messages` - 发送消息（调用AI）

### 6.4 文件相关
- `POST /api/upload` - 上传图片
- `GET /api/uploads/:filename` - 获取图片

### 6.5 搜索相关
- `GET /api/search` - 全文搜索消息

### 6.6 统计相关
- `GET /api/stats` - 获取统计数据
- `GET /api/stats/dashboard` - 管理员仪表盘