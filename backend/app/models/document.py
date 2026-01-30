from sqlalchemy import Column, Integer, String, ForeignKey, DateTime, Text, JSON
from sqlalchemy.orm import relationship
from datetime import datetime
from app.db.base import Base

class Document(Base):
    __tablename__ = "documents"

    id = Column(Integer, primary_key=True, index=True)
    filename = Column(String, index=True)
    file_path = Column(String)  # Local path or Cloudinary URL
    file_type = Column(String)  # pdf, audio, video
    cloudinary_public_id = Column(String, nullable=True)  # Cloudinary public ID for deletion
    upload_date = Column(DateTime, default=datetime.utcnow)
    owner_id = Column(Integer, ForeignKey("users.id"))
    
    # Transcription fields (for audio/video)
    transcript = Column(Text, nullable=True)  # Full transcript text
    timestamps = Column(JSON, nullable=True)  # JSON array: [{"timestamp": "[00:00:00]", "topic": "..."}]
    formatted_timestamps = Column(Text, nullable=True)  # Formatted string: [00:00:00] Topic 1\n...
    processing_status = Column(String, default="pending")  # pending, processing, completed, failed

    owner = relationship("User", back_populates="documents")
