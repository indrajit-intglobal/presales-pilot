import uuid
from typing import List, Dict, Any, Optional

from app.core.config import settings
from app.core.vertex_client import get_vertex_client
from app.database.mongo import get_mongo_client


class RAGService:
    _instance: Optional["RAGService"] = None
    
    def __init__(self):
        self._collection = None
        self._client = None
    
    @classmethod
    def get_instance(cls) -> "RAGService":
        if cls._instance is None:
            cls._instance = cls()
        return cls._instance
    
    def _get_collection(self):
        if self._collection is None:
            try:
                import chromadb
                self._client = chromadb.PersistentClient(path=settings.CHROMA_PERSIST_DIRECTORY)
                self._collection = self._client.get_or_create_collection(
                    name=settings.CHROMA_COLLECTION_NAME,
                    metadata={"hnsw:space": "cosine"}
                )
            except Exception as e:
                print(f"Error initializing ChromaDB: {e}")
                raise
        return self._collection
    
    async def add_document(
        self,
        document_id: str,
        content: str,
        metadata: Dict[str, Any]
    ) -> str:
        try:
            vertex_client = get_vertex_client()
            
            chunks = self._chunk_text(content)
            
            collection = self._get_collection()
            
            ids = []
            documents = []
            metadatas = []
            
            for i, chunk in enumerate(chunks):
                chunk_id = f"{document_id}_chunk_{i}"
                ids.append(chunk_id)
                documents.append(chunk)
                metadatas.append({
                    **metadata,
                    "chunk_index": i,
                    "document_id": document_id
                })
            
            if ids:
                embeddings = await vertex_client.generate_embeddings(documents)
                collection.add(
                    ids=ids,
                    documents=documents,
                    embeddings=embeddings,
                    metadatas=metadatas
                )
            
            return document_id
            
        except Exception as e:
            print(f"Error adding document to RAG: {e}")
            return document_id
    
    async def search(
        self,
        query: str,
        top_k: int = 5,
        filters: Optional[Dict[str, Any]] = None
    ) -> List[Dict[str, Any]]:
        try:
            vertex_client = get_vertex_client()
            query_embedding = await vertex_client.generate_single_embedding(query)
            
            collection = self._get_collection()
            
            where_clause = None
            if filters:
                where_clause = filters
            
            results = collection.query(
                query_embeddings=[query_embedding],
                n_results=top_k,
                where=where_clause
            )
            
            search_results = []
            if results and results['documents']:
                for i, doc in enumerate(results['documents'][0]):
                    search_results.append({
                        "content": doc,
                        "metadata": results['metadatas'][0][i] if results['metadatas'] else {},
                        "distance": results['distances'][0][i] if results['distances'] else 0,
                        "id": results['ids'][0][i] if results['ids'] else None
                    })
            
            return search_results
            
        except Exception as e:
            print(f"Error searching RAG: {e}")
            return []
    
    def _chunk_text(self, text: str, chunk_size: int = 1000, overlap: int = 200) -> List[str]:
        if len(text) <= chunk_size:
            return [text]
        
        chunks = []
        start = 0
        while start < len(text):
            end = start + chunk_size
            chunk = text[start:end]
            
            if end < len(text):
                last_period = chunk.rfind('.')
                last_newline = chunk.rfind('\n')
                break_point = max(last_period, last_newline)
                if break_point > chunk_size // 2:
                    chunk = chunk[:break_point + 1]
                    end = start + break_point + 1
            
            chunks.append(chunk.strip())
            start = end - overlap
        
        return chunks


def get_rag_service() -> RAGService:
    return RAGService.get_instance()


async def index_case_study(case_study_id: str):
    try:
        client = get_mongo_client()
        db = client[settings.MONGODB_DB_NAME]

        case_study = db["case_studies"].find_one({"_id": case_study_id})
        if case_study is None:
            return
        
        content = (
            f"{case_study.get('title', '')}\n\n{case_study.get('summary', '')}"
            f"\n\nClient: {case_study.get('client', '')}\nIndustry: {case_study.get('industry', '')}"
        )
        if case_study.get("metrics_json"):
            content += f"\n\nKey Metrics: {', '.join(case_study.get('metrics_json') or [])}"
        
        rag_service = get_rag_service()
        embedding_id = await rag_service.add_document(
            document_id=f"case_study_{case_study_id}",
            content=content,
            metadata={
                "type": "case_study",
                "case_study_id": case_study_id,
                "industry": case_study.get("industry"),
                "client": case_study.get("client"),
                "tags": case_study.get("tags") or []
            }
        )

        db["case_studies"].update_one(
            {"_id": case_study_id},
            {"$set": {"embedding_id": embedding_id, "index_status": "indexed"}}
        )
        
    except Exception as e:
        print(f"Error indexing case study {case_study_id}: {e}")
        try:
            client = get_mongo_client()
            db = client[settings.MONGODB_DB_NAME]
            db["case_studies"].update_one(
                {"_id": case_study_id},
                {"$set": {"index_status": "error"}}
            )
        except Exception:
            pass
