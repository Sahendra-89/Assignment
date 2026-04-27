# 🎓 Course Compass — MERN Stack Course Management System

A production-ready full-stack web application for discovering and managing university courses, built with the MERN stack (MongoDB, Express, React/Next.js, Node.js).

---

## ✨ Features

- 🔐 **Admin Authentication** — JWT-based login with bcrypt password hashing and brute-force protection
- 📚 **Course Management** — CSV upload to bulk-import courses into MongoDB
- 🔍 **Smart Search** — Full-text search with filters (level, category, tuition)
- 🤖 **AI Recommendations** — Gemini AI-powered course suggestions (with mock fallback)
- ⚡ **Redis Caching** — 1-hour cache for course queries, 30-min for AI responses
- 📊 **Admin Dashboard** — Live stats: total courses, levels breakdown, top categories
- 🐳 **Docker Ready** — Multi-stage Dockerfile + Docker Compose for full stack
- 🚀 **CI/CD** — GitHub Actions pipeline (test → build → deploy)
- 📨 **Kafka Concept** — Async CSV processing and distributed logging pattern

---

## 🗂️ Project Structure

```
├── backend/                  # Express.js API server
│   ├── config/               # MongoDB & Redis connection
│   ├── controllers/          # Business logic
│   ├── middleware/           # Auth, error handling, upload
│   ├── models/               # Mongoose schemas
│   ├── routes/               # API route definitions
│   ├── services/             # Logger, Gemini AI, Kafka
│   ├── tests/                # Jest integration tests
│   ├── Dockerfile            # Multi-stage production image
│   ├── docker-compose.yml    # Full stack orchestration
│   └── ecosystem.config.js   # PM2 + Nginx deployment
│
└── src/                      # Next.js 15 Frontend
    ├── app/                  # App Router pages
    ├── components/           # Reusable UI components
    ├── context/              # AuthContext & CourseContext (Context API)
    └── lib/                  # API client & utilities
```

---

## 🚀 Getting Started

### Prerequisites

- Node.js >= 18
- MongoDB (local or Atlas)
- Redis (optional — app works without it)

### 1. Clone the Repository

```bash
git clone https://github.com/Sahendra-89/Assignment.git
cd Assignment
```

### 2. Start the Backend

```bash
cd backend
npm install
copy .env.example .env
```

Edit `.env` with your MongoDB URI and JWT secret, then:

```bash
npm run dev
```

Backend runs at **http://localhost:5000**

### 3. Start the Frontend

Open a new terminal in the project root:

```bash
npm install
npm run dev
```

Frontend runs at **http://localhost:9002**

---

## 📡 API Endpoints

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/auth/signup` | Public | Create admin account |
| POST | `/api/auth/login` | Public | Login → JWT token |
| GET | `/api/auth/me` | 🔒 | Get admin profile |
| GET | `/api/courses` | Public | Search courses |
| POST | `/api/courses/upload` | 🔒 | Upload CSV |
| POST | `/api/recommendations` | Public | AI recommendations |
| GET | `/api/admin/dashboard` | 🔒 | Dashboard stats |

---

## 🐳 Docker

```bash
cd backend
docker compose up -d
```

Starts MongoDB + Redis + Backend API automatically.

---

## 🧪 Testing

```bash
cd backend
npm test
```

---

## 🔑 Environment Variables

Copy `backend/.env.example` to `backend/.env` and fill in:

| Variable | Description |
|----------|-------------|
| `MONGO_URI` | MongoDB connection string |
| `JWT_SECRET` | Secret key for JWT signing (min 32 chars) |
| `REDIS_HOST` | Redis host (default: localhost) |
| `GEMINI_API_KEY` | Google AI Studio key (optional) |
| `GEMINI_MOCK` | `true` = mock AI, `false` = real Gemini |

---

## 🛠️ Tech Stack

**Frontend:** Next.js 15, React 18, TypeScript, Tailwind CSS, Context API  
**Backend:** Node.js, Express.js, MongoDB, Mongoose, Redis, JWT, Multer  
**AI:** Google Gemini 1.5 Flash (with mock fallback)  
**DevOps:** Docker, GitHub Actions, PM2, Nginx  
**Testing:** Jest, Supertest

---

## 📄 License

MIT License
