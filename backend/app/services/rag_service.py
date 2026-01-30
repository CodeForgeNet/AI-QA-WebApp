from pinecone import Pinecone, ServerlessSpec
from sentence_transformers import SentenceTransformer
from app.core.config import settings

# Init Pinecone
pc = Pinecone(api_key=settings.PINECONE_API_KEY) if settings.PINECONE_API_KEY else None
index_name = settings.PINECONE_INDEX_NAME

# Init embedding model (all-MiniLM-L6-v2 is fast and produces 384-dim embeddings)
# Using a 768-dim model to match existing index, or adjust index dimension as needed
EMBEDDING_MODEL = None


def get_embedding_model():
    """Lazy load the embedding model to avoid slow startup."""
    global EMBEDDING_MODEL
    if EMBEDDING_MODEL is None:
        # all-mpnet-base-v2 produces 768-dim embeddings (matches Pinecone index)
        EMBEDDING_MODEL = SentenceTransformer('all-mpnet-base-v2')
    return EMBEDDING_MODEL


def get_index():
    if not pc:
        return None
    # Check if index exists, if not create
    existing_indexes = [index.name for index in pc.list_indexes()]
    if index_name not in existing_indexes:
        pc.create_index(
            name=index_name,
            dimension=768,  # all-mpnet-base-v2 embedding dimension
            metric="cosine",
            spec=ServerlessSpec(cloud="aws", region=settings.PINECONE_ENVIRONMENT)
        )
    return pc.Index(index_name)


def embed_text(text: str):
    """Embeds text using sentence-transformers (local, free)."""
    try:
        model = get_embedding_model()
        embedding = model.encode(text, convert_to_numpy=True)
        return embedding.tolist()
    except Exception as e:
        print(f"Embedding Error: {e}")
        return []


def upsert_vectors(vectors):
    index = get_index()
    if index:
        index.upsert(vectors=vectors)


def query_vectors(query_text: str, top_k: int = 3):
    index = get_index()
    if not index:
        return []
    
    query_embedding = embed_text(query_text)
    if not query_embedding:
        return []
    
    results = index.query(
        vector=query_embedding,
        top_k=top_k,
        include_metadata=True
    )
    return results

def delete_vectors_by_doc_id(doc_id: int):
    """Delete vectors associated with a document ID."""
    index = get_index()
    if index:
        try:
            # Pinecone supports delete by metadata filter
            index.delete(filter={"doc_id": doc_id})
            return True
        except Exception as e:
            print(f"Error deleting vectors for doc_id {doc_id}: {e}")
            return False
