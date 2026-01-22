from typing import List
from pydantic_settings import BaseSettings
from functools import lru_cache
import logging

logger = logging.getLogger(__name__)


class Settings(BaseSettings):
    # Application
    APP_NAME: str = "PresalePilot"
    APP_VERSION: str = "1.0.0"
    DEBUG: bool = False
    SECRET_KEY: str = "your-super-secret-key-change-in-production"
    
    # Database (MongoDB)
    MONGODB_URI: str = "mongodb://localhost:27017"
    MONGODB_DB_NAME: str = "presalepilot"
    
    # JWT
    JWT_SECRET_KEY: str = "your-jwt-secret-key-change-in-production"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60
    
    # LLM / Vertex AI
    LLM_PROVIDER: str = "vertex"
    VERTEX_PROJECT_ID: str = ""
    VERTEX_LOCATION: str = "us-central1"
    VERTEX_API_KEY: str = ""
    VERTEX_MODEL: str = "gemini-2.5-flash-lite"
    EMBEDDING_MODEL: str = "text-embedding-004"
    
    # ChromaDB
    CHROMA_PERSIST_DIRECTORY: str = "./chroma_data"
    CHROMA_COLLECTION_NAME: str = "presalepilot_embeddings"
    
    # Rate Limiting
    RATE_LIMIT_REQUESTS: int = 100
    RATE_LIMIT_WINDOW_SECONDS: int = 60
    
    # LLM Settings
    LLM_TIMEOUT_MS: int = 30000
    LLM_MAX_RETRIES: int = 5
    
    # CORS
    CORS_ORIGINS: str = "http://localhost:8080,http://localhost:5173,http://localhost:3000"
    
    # File Upload
    MAX_UPLOAD_SIZE_MB: int = 20
    UPLOAD_DIRECTORY: str = "./uploads"

    # SMTP (Gmail)
    SMTP_ENABLED: bool = False
    SMTP_HOST: str = "smtp.gmail.com"
    SMTP_PORT: int = 587
    SMTP_USE_TLS: bool = True
    SMTP_USERNAME: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM_EMAIL: str = ""

    # Password Reset
    PASSWORD_RESET_TOKEN_TTL_MINUTES: int = 30
    PASSWORD_RESET_URL_BASE: str = "http://localhost:8080/reset-password"
    
    def model_post_init(self, __context) -> None:
        """Validate settings after initialization"""
        # Validate secret keys in production
        if not self.DEBUG:
            if self.SECRET_KEY.startswith("your-"):
                raise ValueError(
                    "SECRET_KEY must be set to a secure random value in production. "
                    "Set it in your .env file or environment variables."
                )
            if self.JWT_SECRET_KEY.startswith("your-"):
                raise ValueError(
                    "JWT_SECRET_KEY must be set to a secure random value in production. "
                    "Set it in your .env file or environment variables."
                )
            logger.info("✅ Production secret keys validated")
        else:
            logger.warning("⚠️  DEBUG mode is enabled - using default secrets (development only)")
    
    @property
    def cors_origins_list(self) -> List[str]:
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",")]
    
    class Config:
        env_file = ".env"
        case_sensitive = True


@lru_cache()
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
