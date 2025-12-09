# AI Image Generation Platform - SDSC 5003 Final Project

An AI image generation platform built with Node.js + Express + SQLite + Sequelize, featuring user authentication, chat history management, image storage, and data analytics.

## 📋 Features

### Task 1: Database Architecture & Backend Infrastructure
- ✅ Designed complete database schema (Users, Sessions, Messages, Attachments, Statistics tables)
- ✅ Created ER diagram (see `docs/DATABASE_DESIGN.md`)
- ✅ Built database framework using Sequelize ORM
- ✅ SQLite support (lightweight, easy to deploy)

### Task 2: User Authentication Module
- ✅ User registration (bcrypt password hashing)
- ✅ User login/logout functionality
- ✅ JWT Token authentication mechanism
- ✅ Authentication middleware to protect API endpoints

### Task 3: Chat History & Core Logic
- ✅ Store chat messages in database
- ✅ Session list API
- ✅ Historical message retrieval API
- ✅ Batch message saving

### Task 4: Image & Multimedia Processing
- ✅ Image storage solution (server folder + database path)
- ✅ Image upload functionality (supports regular upload and Base64)
- ✅ File management API

### Task 5: Advanced Features & Data Analytics
- ✅ Full-text search functionality
- ✅ Advanced search (multi-condition filtering)
- ✅ Data statistics dashboard
- ✅ Admin backend statistics

### Deployment Configuration
- ✅ Dockerfile
- ✅ docker-compose.yml
- ✅ Production environment configuration

---

## 🚀 Quick Start

### Option 1: Local Development

```bash
# 1. Install dependencies
npm install

# 2. Initialize database
npm run db:init

# 3. (Optional) Add test data
npm run db:seed

# 4. Start server
npm start

# Server will start at http://localhost:3000
```

### Option 2: Docker Deployment

```bash
# 1. Build and start
docker-compose up -d --build

# 2. View logs
docker-compose logs -f

# 3. Stop services
docker-compose down
```

---

## 📁 Project Structure

```
image_gen/
├── src/
│   ├── database/
│   │   ├── config.js       # Database configuration
│   │   ├── init.js         # Initialization script
│   │   └── seed.js         # Seed data script
│   ├── models/
│   │   ├── index.js        # Model index and associations
│   │   ├── User.js         # User model
│   │   ├── Session.js      # Session model
│   │   ├── Message.js      # Message model
│   │   ├── Attachment.js   # Attachment model
│   │   └── Statistics.js   # Statistics model
│   ├── middleware/
│   │   └── auth.js         # JWT authentication middleware
│   └── routes/
│       ├── index.js        # Route index
│       ├── auth.js         # Authentication routes
│       ├── sessions.js     # Session routes
│       ├── upload.js       # Upload routes
│       ├── search.js       # Search routes
│       └── stats.js        # Statistics routes
├── docs/
│   └── DATABASE_DESIGN.md  # Database design documentation
├── data/                   # SQLite database files
├── uploads/                # Uploaded files storage
├── server.js               # Main server entry point
├── image_gen.html          # Frontend main page
├── login.html              # Login/registration page
├── dashboard.html          # Statistics dashboard
├── Dockerfile              # Docker build file
├── docker-compose.yml      # Docker Compose configuration
└── package.json
```

---

## 📚 API Documentation

### Authentication

| Method | Path | Description | Auth Required |
|--------|------|-------------|---------------|
| POST | `/api/auth/register` | User registration | No |
| POST | `/api/auth/login` | User login | No |
| POST | `/api/auth/logout` | User logout | Yes |
| GET | `/api/auth/me` | Get current user | Yes |
| PUT | `/api/auth/profile` | Update profile | Yes |
| PUT | `/api/auth/password` | Change password | Yes |

### Session Management

| Method | Path | Description | Auth Required |
|--------|------|-------------|---------------|
| GET | `/api/sessions` | Get session list | Yes |
| POST | `/api/sessions` | Create session | Yes |
| GET | `/api/sessions/:id` | Get session details | Yes |
| PUT | `/api/sessions/:id` | Update session | Yes |
| DELETE | `/api/sessions/:id` | Delete session | Yes |
| GET | `/api/sessions/:id/messages` | Get messages | Yes |
| POST | `/api/sessions/:id/messages` | Add message | Yes |

### File Upload

| Method | Path | Description | Auth Required |
|--------|------|-------------|---------------|
| POST | `/api/upload` | Upload file | Yes |
| POST | `/api/upload/multiple` | Batch upload | Yes |
| POST | `/api/upload/base64` | Base64 upload | Yes |
| GET | `/api/upload/list` | File list | Yes |
| DELETE | `/api/upload/:id` | Delete file | Yes |

### Search

| Method | Path | Description | Auth Required |
|--------|------|-------------|---------------|
| GET | `/api/search?q=xxx` | Full-text search | Yes |
| GET | `/api/search/sessions?q=xxx` | Search sessions | Yes |
| GET | `/api/search/advanced` | Advanced search | Yes |

### Statistics

| Method | Path | Description | Auth Required |
|--------|------|-------------|---------------|
| GET | `/api/stats` | User statistics | Yes |
| GET | `/api/stats/dashboard` | Admin dashboard | Admin |
| GET | `/api/stats/trends` | Trend data | Yes |

---

## 🔐 Test Accounts

After running `npm run db:seed`, you can use the following test accounts:

| Role | Email | Password |
|------|-------|----------|
| Admin | admin@example.com | admin123 |
| Regular User | test@example.com | test123 |
| Demo User | demo@example.com | demo123 |

---

## ⚙️ Environment Variables

Configure via environment variables or `.env` file:

```env
# Server configuration
PORT=3000
NODE_ENV=production

# JWT configuration
JWT_SECRET=your-super-secret-key
JWT_EXPIRES_IN=7d

# Database configuration
DB_PATH=./data/database.sqlite

# Upload configuration
UPLOAD_DIR=./uploads

# Vertex AI configuration (optional)
VERTEX_SERVICE_ACCOUNT_JSON=
VERTEX_LOCATION=global
VERTEX_API_KEY=

# CORS configuration
CORS_ORIGIN=*
```

---

## 📊 Database ER Diagram

See [`docs/DATABASE_DESIGN.md`](docs/DATABASE_DESIGN.md) for details.

Main tables include:
- **users** - User table
- **sessions** - Session table
- **messages** - Message table
- **attachments** - Attachment table
- **statistics** - Statistics table

---

## 🛠️ Tech Stack

- **Backend**: Node.js + Express.js
- **Database**: SQLite3
- **ORM**: Sequelize
- **Authentication**: JWT + bcrypt
- **File Upload**: Multer
- **Frontend**: HTML + Tailwind CSS + Chart.js
- **Containerization**: Docker + Docker Compose

---

## 📝 Project Description

This project is the final assignment for SDSC 5003, completing the following tasks:

1. **Task 1** - Database architecture design and backend infrastructure
2. **Task 2** - User authentication module (registration, login, permissions)
3. **Task 3** - Chat history persistence and API
4. **Task 4** - Image upload and file management
5. **Task 5** - Full-text search and data statistics dashboard

---

## 📄 License

MIT License