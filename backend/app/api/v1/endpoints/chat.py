from fastapi import APIRouter, Depends
from fastapi.responses import StreamingResponse
import json
from pydantic import BaseModel
from sqlalchemy.orm import Session
from app.api import deps
from app.services import ai_service, rag_service

router = APIRouter()

class ChatRequest(BaseModel):
    query: str

class ChatResponse(BaseModel):
    answer: str
    sources: list

@router.post("/", response_model=ChatResponse)
def chat(
    request: ChatRequest,
    db: Session = Depends(deps.get_db),
    current_user = Depends(deps.get_current_user)
):
    # 1. Retrieve Context
    vectors = rag_service.query_vectors(request.query)
    context = ""
    sources = []
    
    if vectors and vectors.get('matches'):
        context = "\n".join([v['metadata']['text'] for v in vectors['matches']])
        sources = [v['metadata'] for v in vectors['matches']]

    # 2. Generate Answer
    system_prompt = "You are a helpful AI assistant. Answer the question based on the Context provided. "
    prompt = f"{system_prompt}\nContext:\n{context}\n\nQuestion: {request.query}\nAnswer:"
    
    answer = ai_service.generate_text(prompt)

    return {"answer": answer, "sources": sources}


@router.post("/stream")
async def chat_stream(
    request: ChatRequest,
    db: Session = Depends(deps.get_db),
    current_user = Depends(deps.get_current_user)
):
    # 1. Retrieve Context
    vectors = rag_service.query_vectors(request.query)
    context = ""
    sources = []
    
    if vectors and vectors.get('matches'):
        context = "\n".join([v['metadata']['text'] for v in vectors['matches']])
        sources = [v['metadata'] for v in vectors['matches']]

    # 2. Generate Answer
    system_prompt = "You are a helpful AI assistant. Answer the question based on the Context provided. "
    prompt = f"{system_prompt}\nContext:\n{context}\n\nQuestion: {request.query}\nAnswer:"

    async def event_generator():
        # First, send sources as a special event
        if sources:
             yield f"event: sources\ndata: {json.dumps(sources)}\n\n"
        
        # Then stream text
        # Note: ai_service.generate_text_stream_async is an async generator
        async for chunk in ai_service.generate_text_stream_async(prompt):
            # SSE format: data: <content>\n\n
            if chunk:
                # Escape newlines if necessary, but for raw text usually passing plain is ok if structured right
                # Better to just send raw chunk.
                # However, newlines in data can break SSE if not careful.
                # Safest is to json encode the data payload, or just replace newlines.
                # Standard practice for OpenAI-like streaming is data: <json_with_content>
                # But here we are building a custom simple protocol.
                # Let's wrap chunk in JSON to be safe for special characters.
                payload = json.dumps({"content": chunk})
                yield f"data: {payload}\n\n"
            
        yield "event: done\ndata: [DONE]\n\n"

    return StreamingResponse(event_generator(), media_type="text/event-stream")
