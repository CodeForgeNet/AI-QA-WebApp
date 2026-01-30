# DocuMind AI

A full-stack web application that leverages AI to provide intelligent Q&A capabilities, real-time chat, and media processing. Built with FastAPI, React, and modern AI/ML libraries.

## 🚀 Features

- **AI-Powered Chat**: Interactive chat interface powered by LLMs (Gemini, OpenRouter).
- **Media Processing**: Video upload with streaming and seeking support.
- **Transcription**: Automated transcription services (inferred).
- **Authentication**: User management and secure access.
- **Modern UI**: Responsive and polished interface using React & TailwindCSS.

## 🛠 Tech Stack

### Backend
- **Framework**: [FastAPI](https://fastapi.tiangolo.com/)
- **Database**: PostgreSQL (via SQLAlchemy & Alembic)
- **AI/ML**: LangChain, Pinecone, OpenAI, Groq
- **Runtime**: Python 3.10+
- **Deployment**: Ready for AWS Lambda (Mangum)

### Frontend
- **Framework**: [React](https://react.dev/)
- **Build Tool**: [Vite](https://vitejs.dev/)
- **Styling**: [TailwindCSS](https://tailwindcss.com/)
- **Language**: JavaScript/JSX

### Infrastructure
- **Containerization**: Docker & Docker Compose (for Database)

## 📋 Prerequisites

Before you begin, ensure you have the following installed:
- [Node.js](https://nodejs.org/) (v18 or higher)
- [Python](https://www.python.org/) (v3.10 or higher)
- [Docker Desktop](https://www.docker.com/products/docker-desktop/)

## 🚀 How to Run the Application

This project supports two running modes. Choose the one that fits your workflow.

### Mode A: Full Docker (Recommended for Quick Start)
Run the entire stack (Database + Backend + Frontend) in containers.

1.  **Configure Environment**:
    Create a `.env` file in the root directory:
    ```env
    POSTGRES_USER=postgres
    POSTGRES_PASSWORD=postgres
    POSTGRES_DB=ai_qa_app
    OPENROUTER_API_KEY=your_key
    ```

2.  **Start Services**:
    ```bash
    docker-compose up --build
    ```

    - **Frontend**: [http://localhost:5173](http://localhost:5173)
    - **Backend API**: [http://localhost:8000](http://localhost:8000)
    - **Docs**: [http://localhost:8000/docs](http://localhost:8000/docs)

### Mode B: Hybrid Local Development
Best for active development where you want to edit code and see changes instantly without rebuilding containers.

**1. Start Database Only (Docker)**
Run the PostgreSQL container while keeping backend/frontend local.
```bash
docker-compose up -d db
```

**2. Start Backend (Local)**
```bash
cd backend
python -m venv venv
source venv/bin/activate  # Windows: .\venv\Scripts\activate
pip install -r requirements.txt

# Ensure your backend/.env has DATABASE_URL=postgresql://postgres:postgres@localhost:5432/ai_qa_app
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

**3. Start Frontend (Local)**
```bash
cd frontend
npm install
npm run dev
```

## 📚 API Documentation


Once the backend is running, you can access the interactive API documentation:
- **Swagger UI**: [http://localhost:8000/docs](http://localhost:8000/docs)
- **ReDoc**: [http://localhost:8000/redoc](http://localhost:8000/redoc)

## 🧪 Testing

The project includes a comprehensive test suite for the backend using `pytest`.

### Running Tests

**Using Docker (Recommended):**
```bash
docker-compose exec backend pytest
```

**Local Environment:**
To run the backend tests locally:
```bash
cd backend
source venv/bin/activate
pytest
```

### Checking Coverage
To see test coverage reports:
```bash
# Docker
docker-compose exec backend pytest --cov=app --cov-report=term-missing

# Local
pytest --cov=app --cov-report=term-missing
```

### Current Test Scope
- **Unit Tests**: API endpoints (Auth, Health Check, Root).
- **Integration Tests**: Database interactions using an in-memory SQLite database.

## 📝 License

This project is licensed under the MIT License.
