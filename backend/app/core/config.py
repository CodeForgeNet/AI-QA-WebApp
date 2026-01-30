from pydantic_settings import BaseSettings
from typing import Optional

class Settings(BaseSettings):
    PROJECT_NAME: str = "AI QA App"
    API_V1_STR: str = "/api/v1"
    
    # Database
    DATABASE_URL: str = "postgresql://postgres:postgres@db:5432/ai_qa_app"
    
    # Security
    SECRET_KEY: str  # Must be set in environment variable or .env
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 120
    
    # AI Keys
    GEMINI_API_KEY: Optional[str] = None
    OPENROUTER_API_KEY: Optional[str] = None
    GROQ_API_KEY: Optional[str] = None  # For Whisper transcription
    
    # Pinecone Vector Database
    PINECONE_API_KEY: Optional[str] = None
    PINECONE_INDEX_NAME: str = "ai-qa-index"
    PINECONE_ENVIRONMENT: str = "us-east-1"  # e.g., us-east-1, eu-west-1

    class Config:
        env_file = ".env"

settings = Settings()
