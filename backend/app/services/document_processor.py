import os
import logging
import asyncio
from datetime import datetime
from app.database.mongo import get_mongo_client
from app.core.config import settings
from app.services.rag_service import get_rag_service


logger = logging.getLogger(__name__)


def extract_text_from_pdf(file_path: str) -> str:
    try:
        from pypdf import PdfReader
        reader = PdfReader(file_path)
        parts = []
        for page in reader.pages:
            page_text = page.extract_text() or ""
            if page_text:
                parts.append(page_text)
        return "\n".join(parts).strip()
    except Exception as e:
        logger.exception("Error extracting text from PDF file_path=%s", file_path)
        return ""


def extract_text_from_docx(file_path: str) -> str:
    try:
        from docx import Document as DocxDocument
        doc = DocxDocument(file_path)
        text = "\n".join([para.text for para in doc.paragraphs])
        return text.strip()
    except Exception as e:
        logger.exception("Error extracting text from DOCX file_path=%s", file_path)
        return ""


def extract_text_from_file(file_path: str) -> str:
    ext = os.path.splitext(file_path)[1].lower()
    
    if ext == ".pdf":
        return extract_text_from_pdf(file_path)
    elif ext in [".docx", ".doc"]:
        return extract_text_from_docx(file_path)
    elif ext == ".txt":
        try:
            with open(file_path, 'r', encoding='utf-8') as f:
                return f.read()
        except Exception as e:
            logger.exception("Error reading text file file_path=%s", file_path)
            return ""
    else:
        return ""


async def _process_document_async(document_id: str, file_path: str):
    """Internal async implementation of document processing."""
    try:
        client = get_mongo_client()
        db = client[settings.MONGODB_DB_NAME]

        document = db["documents"].find_one({"_id": document_id})
        if document is None:
            logger.warning("Document not found in DB document_id=%s", document_id)
            return

        if not os.path.exists(file_path):
            db["documents"].update_one(
                {"_id": document_id},
                {
                    "$set": {
                        "status": "error",
                        "error_message": f"File not found on disk: {file_path}",
                        "processed_at": datetime.utcnow(),
                        "updated_at": datetime.utcnow(),
                    }
                },
            )
            logger.error("Document file missing document_id=%s file_path=%s", document_id, file_path)
            return
        
        logger.info("Extracting text from document_id=%s file_path=%s", document_id, file_path)
        content = extract_text_from_file(file_path)
        
        if content:
            update_doc: dict = {"content": content}
            
            try:
                rag_service = get_rag_service()
                embedding_id = await rag_service.add_document(
                    document_id=document_id,
                    content=content,
                    metadata={
                        "project_id": document.get("project_id"),
                        "document_name": document.get("name"),
                        "document_type": document.get("type")
                    }
                )
                update_doc["embedding_id"] = embedding_id
                logger.info("RAG indexing complete document_id=%s", document_id)
            except Exception as rag_err:
                logger.warning("RAG indexing failed (continuing without embeddings) document_id=%s error=%s", document_id, rag_err)
                update_doc["embedding_id"] = None
            
            update_doc["status"] = "processed"
            update_doc["error_message"] = None
        else:
            update_doc = {
                "status": "error",
                "error_message": "Text extraction returned empty content (scanned PDF or unsupported format)",
            }

        update_doc["processed_at"] = datetime.utcnow()
        update_doc["updated_at"] = datetime.utcnow()

        db["documents"].update_one({"_id": document_id}, {"$set": update_doc})
        logger.info("Document processing complete document_id=%s status=%s", document_id, update_doc.get("status"))
        
    except Exception as e:
        logger.exception("Error processing document document_id=%s file_path=%s", document_id, file_path)
        try:
            client = get_mongo_client()
            db = client[settings.MONGODB_DB_NAME]
            db["documents"].update_one(
                {"_id": document_id},
                {
                    "$set": {
                        "status": "error",
                        "error_message": f"Processing failed: {type(e).__name__}: {e}",
                        "updated_at": datetime.utcnow(),
                        "processed_at": datetime.utcnow(),
                    }
                }
            )
        except Exception:
            pass


def process_document(document_id: str, file_path: str):
    """Sync wrapper for background task - creates event loop if needed."""
    logger.info("Starting document processing document_id=%s", document_id)
    try:
        # Try to get current event loop
        loop = asyncio.get_event_loop()
        if loop.is_running():
            # If already in async context, create a new task
            asyncio.ensure_future(_process_document_async(document_id, file_path))
        else:
            loop.run_until_complete(_process_document_async(document_id, file_path))
    except RuntimeError:
        # No event loop exists, create a new one
        loop = asyncio.new_event_loop()
        asyncio.set_event_loop(loop)
        try:
            loop.run_until_complete(_process_document_async(document_id, file_path))
        finally:
            loop.close()
