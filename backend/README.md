# PresalePilot Backend

AI-powered pre-sales platform backend built with FastAPI, featuring Gemini 2.5 Pro Flash integration for intelligent RFP analysis and proposal generation.

## 🚀 Features

- **JWT Authentication** with role-based access control (RBAC)
- **Project Management** for RFP opportunities
- **Document Processing** with PDF/DOCX text extraction
- **AI-Powered Requirement Extraction** using Gemini 2.5 Pro Flash
- **Questionnaire Generation** based on requirements
- **Case Study Recommendation** with RAG (ChromaDB)
- **Proposal Generation** with LangGraph multi-agent workflow
- **Approval Workflow** for analyst-manager collaboration

## 📋 Tech Stack

- **Framework**: FastAPI
- **Database**: MongoDB (PyMongo)
- **Vector Store**: ChromaDB
- **AI/LLM**: Google Vertex AI (Gemini 2.5 Pro Flash)
- **Orchestration**: LangChain + LangGraph
- **Authentication**: JWT with bcrypt

## 🛠️ Setup

### 1. Prerequisites

- Python 3.11+
- MongoDB (local or Atlas)
- Google Cloud account with Vertex AI enabled

### 2. Installation

```bash
# Clone and navigate to backend
cd backend

# Create virtual environment
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt
```

### 3. Configuration

```bash
# Copy environment template
cp .env.example .env

# Edit .env with your settings:
# - MONGODB_URI: MongoDB connection string
# - MONGODB_DB_NAME: Database name
# - JWT_SECRET_KEY: Secret for JWT tokens
# - GOOGLE_CLOUD_PROJECT: Your GCP project ID
# - GOOGLE_APPLICATION_CREDENTIALS: Path to service account JSON
```

### 4. Database Setup

```bash
# Seed with demo data
python -m scripts.seed_data
```

### 5. Run Server

```bash
# Development
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
python -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
# Production
uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers 4
```

## 📚 API Documentation

Once running, access:
- **Swagger UI**: http://localhost:8000/docs
- **ReDoc**: http://localhost:8000/redoc

## 🔐 Authentication

### Demo Credentials

| Role    | Email                  | Password    |
|---------|------------------------|-------------|
| Analyst | analyst@indusnet.com   | password123 |
| Manager | manager@indusnet.com   | password123 |

### Roles & Permissions

**Analyst**:
- Create/view projects
- Upload documents
- Generate questionnaires, value propositions, proposals
- Submit drafts for approval

**Manager**:
- View all projects
- Approve/reject drafts
- Manage knowledge base
- View analytics

## 📁 Project Structure

```
backend/
├── app/
│   ├── api/
│   │   └── routes/          # API endpoints
│   ├── core/                # Config, security, RBAC
│   ├── database/            # Mongo client + helpers
│   ├── models/              # (legacy) SQLAlchemy models (not used at runtime)
│   ├── schemas/             # Pydantic schemas
│   ├── services/            # Business logic
│   │   └── ai/              # AI services (Gemini)
│   ├── workflows/           # LangGraph workflows
│   ├── utils/               # Helper functions
│   └── main.py              # FastAPI app
├── scripts/                 # Utility scripts
├── requirements.txt
└── .env.example
```

## 🔌 API Endpoints

<!-- python -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000 -->

### Authentication
- `POST /api/v1/auth/register` - Register new user
- `POST /api/v1/auth/login` - Login and get JWT token
- `GET /api/v1/auth/me` - Get current user

### Projects
- `GET /api/v1/projects` - List projects
- `POST /api/v1/projects` - Create project
- `GET /api/v1/projects/{id}` - Get project details
- `PATCH /api/v1/projects/{id}` - Update project

### Documents
- `POST /api/v1/documents/upload` - Upload document
- `GET /api/v1/documents/{id}` - Get document

### AI
- `POST /api/v1/ai/extract-requirements` - Extract requirements from documents
- `POST /api/v1/ai/generate-questionnaire` - Generate discovery questionnaire
- `POST /api/v1/ai/generate-proposal` - Generate proposal draft
- `POST /api/v1/ai/recommend-case-studies` - Get case study recommendations
- `POST /api/v1/ai/generate-value-proposition` - Generate value proposition

### Drafts
- `GET /api/v1/drafts/project/{id}` - List project drafts
- `POST /api/v1/drafts/{id}/submit` - Submit for approval
- `POST /api/v1/drafts/{id}/approve` - Approve draft (Manager)
- `POST /api/v1/drafts/{id}/reject` - Reject draft (Manager)

### Knowledge Base
- `GET /api/v1/case-studies` - List case studies
- `POST /api/v1/case-studies` - Create case study

## 🔧 Environment Variables

| Variable | Description | Required |
|----------|-------------|----------|
| `MONGODB_URI` | MongoDB connection string | Yes |
| `MONGODB_DB_NAME` | Mongo database name | Yes |
| `JWT_SECRET_KEY` | Secret key for JWT tokens | Yes |
| `GOOGLE_CLOUD_PROJECT` | GCP project ID | Yes |
| `GOOGLE_APPLICATION_CREDENTIALS` | Path to GCP service account | Yes |
| `GEMINI_MODEL` | Gemini model name | No (default: gemini-2.5-pro-flash) |
| `CORS_ORIGINS` | Allowed CORS origins | No |

### SMTP Configuration (for email features)

To enable email features (password reset, notifications), configure these variables:

| Variable | Description | Required |
|----------|-------------|----------|
| `SMTP_ENABLED` | Enable email sending (`true`/`false`) | No (default: false) |
| `SMTP_HOST` | SMTP server host (e.g., `smtp.gmail.com`) | If SMTP enabled |
| `SMTP_PORT` | SMTP server port (e.g., `587`) | If SMTP enabled |
| `SMTP_USE_TLS` | Use TLS encryption (`true`/`false`) | If SMTP enabled |
| `SMTP_USERNAME` | SMTP authentication username | If SMTP enabled |
| `SMTP_PASSWORD` | SMTP authentication password | If SMTP enabled |
| `SMTP_FROM_EMAIL` | Sender email address | If SMTP enabled |

**Example Gmail Configuration:**
```env
SMTP_ENABLED=true
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USE_TLS=true
SMTP_USERNAME=your-email@gmail.com
SMTP_PASSWORD=your-app-password
SMTP_FROM_EMAIL=your-email@gmail.com
```

> **Note**: For Gmail, you need to use an [App Password](https://support.google.com/accounts/answer/185833) instead of your regular password.

## 🧪 Development

```bash
# Run with auto-reload
uvicorn app.main:app --reload

# Check API health
curl http://localhost:8000/health
```

## 📄 License

Copyright 2024 Indus Net Technologies
