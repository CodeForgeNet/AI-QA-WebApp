from typing import List
from fastapi import APIRouter, Depends, UploadFile, File, BackgroundTasks, HTTPException
from sqlalchemy.orm import Session
from app.api import deps
from app.models.document import Document
from app.schemas import document as doc_schema
from app.services.file_service import save_upload_file, delete_file
from app.services import ingestion_service, rag_service, transcription_service

router = APIRouter()


def process_media_background(file_path_or_url: str, doc_id: int, db_url: str):
    """
    Background task to process audio/video files.
    Transcribes and extracts timestamps with topics.
    """
    print(f"Background Task Started: Processing doc_id={doc_id} from {file_path_or_url}")
    try:
        from sqlalchemy import create_engine
        from sqlalchemy.orm import sessionmaker
        
        # Create new database session for background task
        engine = create_engine(db_url)
        SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
        db = SessionLocal()
    except Exception as e:
        print(f"CRITICAL: Failed to create DB session in background task: {e}")
        return

    try:
        # Update status to processing
        doc = db.query(Document).filter(Document.id == doc_id).first()
        if doc:
            print(f"Doc found. Status: {doc.processing_status}. Updating to 'processing'.")
            doc.processing_status = "processing"
            db.commit()
        else:
            print(f"CRITICAL: Doc {doc_id} not found in background task!")
            return
        
        # Process media file (transcribe + topic detection)
        print("Calling process_media_file_sync...")
        result = transcription_service.process_media_file_sync(file_path_or_url, doc_id)
        print(f"Processing result: {result.keys() if result else 'None'}")
        
        # Re-fetch doc to ensure session is fresh
        doc = db.query(Document).filter(Document.id == doc_id).first()
        if doc:
            if "error" in result:
                print(f"Processing failed with error: {result['error']}")
                doc.processing_status = "failed"
                doc.transcript = result.get("error", "Unknown error")
            else:
                print("Processing completed successfully.")
                doc.transcript = result.get("transcript", "")
                doc.timestamps = result.get("topics", [])
                doc.formatted_timestamps = result.get("formatted_timestamps", "")
                doc.processing_status = "completed"
            
            db.commit()
            
            # Also index the transcript in Pinecone for Q&A
            if doc.transcript and doc.processing_status == "completed":
                print("Indexing transcript...")
                _index_transcript(doc.transcript, doc_id, db)
                
    except Exception as e:
        print(f"Background processing error: {e}")
        # Need to use a new session if the previous one is broken, but reusing db here to try last-ditch update
        try:
            if doc:
                doc.processing_status = "failed"
                doc.transcript = str(e)
                db.commit()
        except Exception:
             pass
    finally:
        print("Closing background DB session.")
        db.close()


def _index_transcript(transcript: str, doc_id: int, db: Session):
    """Index transcript chunks in Pinecone for RAG search."""
    try:
        from langchain_text_splitters import RecursiveCharacterTextSplitter
        
        text_splitter = RecursiveCharacterTextSplitter(chunk_size=1000, chunk_overlap=100)
        chunks = text_splitter.split_text(transcript)
        
        vectors = []
        for i, chunk in enumerate(chunks):
            embedding = rag_service.embed_text(chunk)
            if not embedding:
                continue
            vectors.append({
                "id": f"doc_{doc_id}_transcript_{i}",
                "values": embedding,
                "metadata": {
                    "text": chunk,
                    "chunk_index": i,
                    "doc_id": doc_id,
                    "type": "transcript"
                }
            })
        
        if vectors:
            rag_service.upsert_vectors(vectors)
    except Exception as e:
        print(f"Error indexing transcript: {e}")


@router.post("/", response_model=doc_schema.Document)
def upload_file(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    db: Session = Depends(deps.get_db),
    current_user = Depends(deps.get_current_user)
):
    """
    Upload a file (PDF, audio, or video).
    - PDFs: Processed and indexed for Q&A
    - Audio/Video: Transcribed with Groq Whisper, topics extracted with AI
    """
    from app.core.config import settings
    
    # Save file (Cloudinary for audio/video, local for PDFs)
    file_path_or_url, cloudinary_public_id = save_upload_file(file)
    
    # Determine initial processing status
    is_media = file.content_type and (
        file.content_type.startswith("audio") or 
        file.content_type.startswith("video")
    )
    initial_status = "pending" if is_media else "completed"
    
    db_doc = Document(
        filename=file.filename,
        file_path=file_path_or_url,
        file_type=file.content_type,
        cloudinary_public_id=cloudinary_public_id,
        owner_id=current_user.id,
        processing_status=initial_status
    )
    db.add(db_doc)
    db.commit()
    db.refresh(db_doc)

    # Trigger Background Processing
    if file.content_type == "application/pdf":
        background_tasks.add_task(ingestion_service.process_pdf, file_path_or_url, db_doc.id)
    elif is_media:
        # Process audio/video with transcription service
        background_tasks.add_task(
            process_media_background, 
            file_path_or_url, 
            db_doc.id,
            settings.DATABASE_URL
        )

    return db_doc


@router.get("/", response_model=List[doc_schema.Document])
def read_documents(
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(deps.get_db),
    current_user = Depends(deps.get_current_user)
):
    """Get all documents for the current user."""
    documents = db.query(Document).filter(Document.owner_id == current_user.id).offset(skip).limit(limit).all()
    return documents


@router.get("/{doc_id}", response_model=doc_schema.Document)
def read_document(
    doc_id: int,
    db: Session = Depends(deps.get_db),
    current_user = Depends(deps.get_current_user)
):
    """Get a specific document by ID."""
    doc = db.query(Document).filter(Document.id == doc_id, Document.owner_id == current_user.id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    return doc


@router.get("/{doc_id}/timestamps", response_model=doc_schema.DocumentTimestamps)
def get_document_timestamps(
    doc_id: int,
    db: Session = Depends(deps.get_db),
    current_user = Depends(deps.get_current_user)
):
    """
    Get extracted timestamps and topics for an audio/video document.
    
    Returns:
        - processing_status: pending | processing | completed | failed
        - formatted_timestamps: "[00:00:00] Topic 1\n[00:01:30] Topic 2..."
        - timestamps: [{timestamp: "[00:00:00]", topic: "Topic 1"}, ...]
        - transcript: Full transcript text
    """
    doc = db.query(Document).filter(Document.id == doc_id, Document.owner_id == current_user.id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    
    # Check if it's a media file
    if not (doc.file_type and (doc.file_type.startswith("audio") or doc.file_type.startswith("video"))):
        raise HTTPException(status_code=400, detail="Timestamps are only available for audio/video files")
    
    return {
        "id": doc.id,
        "filename": doc.filename,
        "processing_status": doc.processing_status or "pending",
        "formatted_timestamps": doc.formatted_timestamps,
        "timestamps": doc.timestamps,
        "transcript": doc.transcript
    }


@router.post("/{doc_id}/reprocess")
def reprocess_document(
    doc_id: int,
    background_tasks: BackgroundTasks,
    db: Session = Depends(deps.get_db),
    current_user = Depends(deps.get_current_user)
):
    """
    Reprocess an audio/video document to re-extract timestamps.
    Useful if processing failed or you want to retry.
    """
    from app.core.config import settings
    
    doc = db.query(Document).filter(Document.id == doc_id, Document.owner_id == current_user.id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    
    if not (doc.file_type and (doc.file_type.startswith("audio") or doc.file_type.startswith("video"))):
        raise HTTPException(status_code=400, detail="Reprocessing is only available for audio/video files")
    
    # Reset status and trigger reprocessing
    doc.processing_status = "pending"
    doc.transcript = None
    doc.timestamps = None
    doc.formatted_timestamps = None
    db.commit()
    
    background_tasks.add_task(
        process_media_background, 
        doc.file_path, 
        doc.id,
        settings.DATABASE_URL
    )
    
    return {"message": "Reprocessing started", "doc_id": doc.id}


@router.delete("/{doc_id}", status_code=204)
def delete_document(
    doc_id: int,
    db: Session = Depends(deps.get_db),
    current_user = Depends(deps.get_current_user)
):
    """Delete a document and its associated data."""
    doc = db.query(Document).filter(Document.id == doc_id, Document.owner_id == current_user.id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")

    # 1. Delete file (Cloudinary or Local) - pass file_type for proper resource detection
    delete_file(doc.file_path, doc.cloudinary_public_id, doc.file_type)

    # 2. Delete vectors (both PDF and transcript vectors)
    rag_service.delete_vectors_by_doc_id(doc.id)

    # 3. Delete from DB
    db.delete(doc)
    db.commit()
    return None
