"""
Document ingestion, chunking, and vector storage
"""
import os
import fitz  # PyMuPDF
import chromadb
from chromadb.config import Settings
from typing import List, Dict, Any
import uuid

# Initialize ChromaDB
CHROMA_PATH = "storage/chroma_db"
os.makedirs(CHROMA_PATH, exist_ok=True)

chroma_client = chromadb.PersistentClient(path=CHROMA_PATH)

# Get or create collection
def get_collection(user_id: int):
    """Get or create a user-specific collection"""
    collection_name = f"user_{user_id}_materials"
    return chroma_client.get_or_create_collection(name=collection_name)


def extract_chunks_with_metadata(file_path: str, filename: str, doc_type: str) -> List[Dict[str, Any]]:
    """
    Extract text from PDF/text file and split into chunks with metadata
    """
    chunks = []

    if file_path.endswith('.pdf'):
        doc = fitz.open(file_path)
        for page_num in range(len(doc)):
            text = doc[page_num].get_text("text").strip()
            if not text:
                continue

            # Split page text into ~600 character chunks with 100 character overlap
            step = 500
            for i in range(0, len(text), step):
                chunk_text = text[i:i + 600]
                if len(chunk_text.strip()) < 50:
                    continue
                chunks.append({
                    "text": chunk_text,
                    "metadata": {
                        "filename": filename,
                        "doc_type": doc_type,  # "syllabus", "notes", or "past_paper"
                        "page": page_num + 1
                    }
                })
    elif file_path.endswith('.txt'):
        with open(file_path, 'r', encoding='utf-8') as f:
            text = f.read().strip()

        step = 500
        for i in range(0, len(text), step):
            chunk_text = text[i:i + 600]
            if len(chunk_text.strip()) < 50:
                continue
            chunks.append({
                "text": chunk_text,
                "metadata": {
                    "filename": filename,
                    "doc_type": doc_type,
                    "page": 1
                }
            })

    return chunks


def process_uploaded_file(file_path: str, filename: str, doc_type: str, user_id: int) -> List[Dict[str, Any]]:
    """
    Process an uploaded file: extract chunks, generate embeddings, store in ChromaDB
    """
    # Extract chunks with metadata
    chunks = extract_chunks_with_metadata(file_path, filename, doc_type)

    if not chunks:
        return []

    # Get user's collection
    collection = get_collection(user_id)

    # Prepare data for ChromaDB
    documents = [chunk["text"] for chunk in chunks]
    metadatas = [chunk["metadata"] for chunk in chunks]
    ids = [str(uuid.uuid4()) for _ in chunks]

    # Add to collection (ChromaDB handles embeddings automatically with default embedding function)
    collection.add(
        documents=documents,
        metadatas=metadatas,
        ids=ids
    )

    return chunks


def query_user_documents(user_id: int, query_text: str, doc_type: str = None, top_k: int = 5) -> List[Dict[str, Any]]:
    """
    Query the user's document collection
    """
    collection = get_collection(user_id)

    where_clause = {}
    if doc_type:
        where_clause["doc_type"] = doc_type

    results = collection.query(
        query_texts=[query_text],
        n_results=top_k,
        where=where_clause if where_clause else None
    )

    retrieved_blocks = []
    if results["documents"] and results["documents"][0]:
        for doc, meta in zip(results["documents"][0], results["metadatas"][0]):
            retrieved_blocks.append({
                "content": doc,
                "citation": f"{meta['filename']}, Page {meta['page']}",
                "metadata": meta
            })

    return retrieved_blocks


def get_syllabus_chunks(user_id: int) -> List[Dict[str, Any]]:
    """Get all syllabus chunks for topic map generation"""
    return query_user_documents(user_id, "", doc_type="syllabus", top_k=50)


def get_past_paper_chunks(user_id: int) -> List[Dict[str, Any]]:
    """Get all past paper chunks for weightage calculation"""
    return query_user_documents(user_id, "", doc_type="past_paper", top_k=50)


def get_study_material_chunks(user_id: int, topic_name: str) -> List[Dict[str, Any]]:
    """Get study material chunks for a specific topic"""
    return query_user_documents(user_id, topic_name, doc_type="notes", top_k=5)