import shutil
import os
from fastapi import UploadFile
from pathlib import Path
from typing import Tuple, Optional

# Local upload directory
UPLOAD_DIR = Path("uploads")
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)


def save_upload_file(upload_file: UploadFile) -> Tuple[str, Optional[str]]:
    """
    Save uploaded file to local storage.
    ALL files (PDFs, audio, video) are stored locally in uploads/ directory.
    
    Returns:
        Tuple[str, Optional[str]]: (local_file_path, None)
        - Second value is always None (no cloudinary_public_id)
    """
    try:
        return _save_locally(upload_file), None
    finally:
        upload_file.file.close()


def _save_locally(upload_file: UploadFile) -> str:
    """
    Save file to local uploads directory with unique filename.
    
    Returns:
        str: Local file path
    """
    # Generate unique filename to avoid collisions
    filename = upload_file.filename or "upload"
    base_name = os.path.splitext(filename)[0]
    extension = os.path.splitext(filename)[1]
    unique_id = os.urandom(4).hex()
    unique_filename = f"{base_name}_{unique_id}{extension}"
    
    file_path = UPLOAD_DIR / unique_filename
    with file_path.open("wb") as buffer:
        shutil.copyfileobj(upload_file.file, buffer)
    return str(file_path)


def delete_file(file_path: str, cloudinary_public_id: str = None, file_type: str = None) -> bool:
    """
    Delete file from local storage.
    
    Args:
        file_path: The local file path
        cloudinary_public_id: Ignored (kept for API compatibility)
        file_type: Ignored (kept for API compatibility)
    
    Returns:
        bool: True if deletion was successful
    """
    try:
        p = Path(file_path)
        if p.exists():
            p.unlink()
            return True
    except Exception as e:
        print(f"Error deleting local file: {e}")
        return False
    return False


def get_file_url(file_path: str, request_base_url: str = "") -> str:
    """
    Get the URL/path for accessing a file.
    For local files, returns the static file URL.
    
    Args:
        file_path: The local file path
        request_base_url: Base URL of the request (e.g., 'http://localhost:8000')
    
    Returns:
        str: URL to access the file
    """
    # Return path relative to uploads directory for static file serving
    return f"{request_base_url}/uploads/{Path(file_path).name}"
