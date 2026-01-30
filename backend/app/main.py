from fastapi import FastAPI, Request, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse, FileResponse
from mangum import Mangum
from app.core.config import settings
from app.api.v1.api import api_router
from app.db.session import engine
from app.db.base import Base
# Import models to ensure they are registered with SQLAlchemy Base

import os
import mimetypes

# Create Tables (Simple Auto-Migration for Dev)
Base.metadata.create_all(bind=engine)

app = FastAPI(title=settings.PROJECT_NAME, openapi_url=f"{settings.API_V1_STR}/openapi.json")

# CORS (Allow Frontend) - must be BEFORE routes
origins = [
    "http://localhost:5173",  # Local React Frontend
    "http://localhost:3000",  # Alternative Local Frontend
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Content-Range", "Accept-Ranges", "Content-Length"],
)


@app.get("/uploads/{file_path:path}")
async def serve_upload(file_path: str, request: Request):
    """
    Serve uploaded files with proper Range request support for video seeking.
    """
    full_path = os.path.join("uploads", file_path)
    
    if not os.path.exists(full_path):
        raise HTTPException(status_code=404, detail="File not found")
    
    file_size = os.path.getsize(full_path)
    content_type, _ = mimetypes.guess_type(full_path)
    content_type = content_type or "application/octet-stream"
    
    # Check for Range header (required for video seeking)
    range_header = request.headers.get("range")
    
    if range_header:
        # Parse range header: "bytes=start-end"
        try:
            range_spec = range_header.replace("bytes=", "")
            if "-" in range_spec:
                parts = range_spec.split("-")
                start = int(parts[0]) if parts[0] else 0
                end = int(parts[1]) if parts[1] else file_size - 1
            else:
                start = int(range_spec)
                end = file_size - 1
        except ValueError:
            start = 0
            end = file_size - 1
        
        # Ensure valid range
        start = max(0, start)
        end = min(end, file_size - 1)
        content_length = end - start + 1
        
        # Generator to stream the file chunk
        def iter_file():
            with open(full_path, "rb") as f:
                f.seek(start)
                remaining = content_length
                chunk_size = 1024 * 1024  # 1MB chunks
                while remaining > 0:
                    read_size = min(chunk_size, remaining)
                    data = f.read(read_size)
                    if not data:
                        break
                    remaining -= len(data)
                    yield data
        
        headers = {
            "Content-Range": f"bytes {start}-{end}/{file_size}",
            "Accept-Ranges": "bytes",
            "Content-Length": str(content_length),
            "Content-Type": content_type,
        }
        
        return StreamingResponse(
            iter_file(),
            status_code=206,
            headers=headers,
            media_type=content_type
        )
    else:
        # No range header - return full file
        headers = {
            "Accept-Ranges": "bytes",
            "Content-Length": str(file_size),
        }
        return FileResponse(
            full_path,
            headers=headers,
            media_type=content_type
        )


app.include_router(api_router, prefix=settings.API_V1_STR)

@app.get("/")
def read_root():
    return {"message": "Welcome to the AI-Powered Q&A API"}

@app.get("/health")
def health_check():
    return {"status": "ok"}

# Lambda Handler
handler = Mangum(app)
