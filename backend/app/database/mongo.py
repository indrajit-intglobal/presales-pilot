import logging
import certifi
from typing import Generator, Optional
from fastapi import HTTPException, status
from pymongo.mongo_client import MongoClient
from pymongo.database import Database

from app.core.config import settings

logger = logging.getLogger(__name__)

_client: Optional[MongoClient] = None
_connection_tested: bool = False


def get_mongo_client() -> MongoClient:
    global _client, _connection_tested
    if _client is None:
        try:
            # For MongoDB Atlas (mongodb+srv://), use proper TLS with certifi
            is_atlas = settings.MONGODB_URI.startswith("mongodb+srv://")
            
            if is_atlas:
                _client = MongoClient(
                    settings.MONGODB_URI,
                    serverSelectionTimeoutMS=5000,
                    connectTimeoutMS=5000,
                    socketTimeoutMS=10000,
                    retryWrites=False,
                    w='majority',
                    tlsCAFile=certifi.where()
                )
            else:
                _client = MongoClient(
                    settings.MONGODB_URI, 
                    serverSelectionTimeoutMS=5000,
                    connectTimeoutMS=5000,
                    socketTimeoutMS=10000,
                )
            
            # Test the connection only once
            if not _connection_tested:
                _client.admin.command("ping")
                _connection_tested = True
                logger.info("MongoDB connection established successfully")
        except Exception as e:
            logger.error(f"MongoDB connection error: {e}")
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Database is unavailable. Check MongoDB Atlas Network Access IP whitelist and TLS settings."
            )
    return _client


def get_db() -> Generator[Database, None, None]:
    client = get_mongo_client()
    if client is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database is unavailable. Check MongoDB Atlas Network Access IP whitelist and TLS settings."
        )
    db = client[settings.MONGODB_DB_NAME]
    try:
        yield db
    finally:
        pass


def ping_db() -> bool:
    client = get_mongo_client()
    if client is None:
        return False
    client.admin.command("ping")
    return True
