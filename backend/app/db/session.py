from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from app.core.config import settings

# Create Engine
# pool_pre_ping=True handles DB connection drops gracefully
engine = create_engine(settings.DATABASE_URL, pool_pre_ping=True)

# Session Local
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
