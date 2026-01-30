from pydantic import BaseModel
from datetime import datetime
from typing import Optional, List, Dict, Any

class DocumentBase(BaseModel):
    filename: str
    file_type: str

class DocumentCreate(DocumentBase):
    pass

class TimestampTopic(BaseModel):
    """Individual timestamp with topic"""
    timestamp: str  # [HH:MM:SS]
    topic: str

class Document(DocumentBase):
    id: int
    file_path: str
    cloudinary_public_id: Optional[str] = None
    upload_date: datetime
    owner_id: int
    
    # Transcription fields
    transcript: Optional[str] = None
    timestamps: Optional[List[Dict[str, Any]]] = None
    formatted_timestamps: Optional[str] = None
    processing_status: Optional[str] = "pending"

    class Config:
        from_attributes = True

class DocumentTimestamps(BaseModel):
    """Response model for timestamps endpoint"""
    id: int
    filename: str
    processing_status: str
    formatted_timestamps: Optional[str] = None
    timestamps: Optional[List[TimestampTopic]] = None
    transcript: Optional[str] = None
