from langchain_community.document_loaders import PyPDFLoader
from langchain_text_splitters import RecursiveCharacterTextSplitter
from app.services import rag_service


def process_pdf(file_path: str, doc_id: int):
    """
    Process a PDF file and index it in Pinecone for RAG search.
    
    Args:
        file_path: Local path to the PDF file
        doc_id: Document ID for metadata
    
    Returns:
        bool: True if processing was successful
    """
    try:
        # Load and process PDF
        loader = PyPDFLoader(file_path)
        documents = loader.load()
        text_splitter = RecursiveCharacterTextSplitter(chunk_size=1000, chunk_overlap=100)
        texts = text_splitter.split_documents(documents)
        
        vectors = []
        for i, text in enumerate(texts):
            embedding = rag_service.embed_text(text.page_content)
            if not embedding:
                continue
            vectors.append({
                "id": f"doc_{doc_id}_{i}",
                "values": embedding,
                "metadata": {
                    "text": text.page_content,
                    "page": text.metadata.get('page', 0),
                    "doc_id": doc_id,
                    "type": "pdf"
                }
            })
        
        if vectors:
            rag_service.upsert_vectors(vectors)
            print(f"Successfully indexed {len(vectors)} chunks from PDF (doc_id: {doc_id})")
        return True
        
    except Exception as e:
        print(f"Error processing PDF: {e}")
        return False
