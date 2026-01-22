import logging
from typing import Optional, List, Dict, Any
import httpx
import asyncio

from app.core.config import settings

logger = logging.getLogger(__name__)


class VertexAIClient:
    """Vertex AI client using REST API for text generation and embeddings."""
    
    _instance: Optional["VertexAIClient"] = None
    
    def __init__(self):
        self._validate_config()
    
    def _validate_config(self):
        """Validate required Vertex AI configuration."""
        if not settings.VERTEX_PROJECT_ID:
            raise RuntimeError("Missing VERTEX_PROJECT_ID in configuration")
        if not settings.VERTEX_API_KEY:
            raise RuntimeError("Missing VERTEX_API_KEY in configuration")
        
        logger.info(
            "VertexAIClient initialized: project=%s, location=%s, model=%s",
            settings.VERTEX_PROJECT_ID,
            settings.VERTEX_LOCATION,
            settings.VERTEX_MODEL,
        )
    
    @classmethod
    def get_instance(cls) -> "VertexAIClient":
        if cls._instance is None:
            cls._instance = cls()
        return cls._instance
    
    def _get_generate_url(self) -> str:
        """Build the Vertex AI generateContent REST API URL."""
        return (
            f"https://{settings.VERTEX_LOCATION}-aiplatform.googleapis.com/v1/"
            f"projects/{settings.VERTEX_PROJECT_ID}/"
            f"locations/{settings.VERTEX_LOCATION}/"
            f"publishers/google/models/{settings.VERTEX_MODEL}:generateContent"
        )
    
    def _get_embedding_url(self) -> str:
        """Build the Vertex AI embedding REST API URL."""
        return (
            f"https://{settings.VERTEX_LOCATION}-aiplatform.googleapis.com/v1/"
            f"projects/{settings.VERTEX_PROJECT_ID}/"
            f"locations/{settings.VERTEX_LOCATION}/"
            f"publishers/google/models/{settings.EMBEDDING_MODEL}:predict"
        )
    
    async def generate_text(
        self, 
        prompt: str, 
        system_prompt: Optional[str] = None,
        temperature: float = 0.3,
        generation_config: Optional[Dict[str, Any]] = None,
    ) -> str:
        """Generate text using Vertex AI REST API."""
        url = self._get_generate_url()
        
        payload: Dict[str, Any] = {
            "contents": [
                {
                    "role": "user",
                    "parts": [{"text": prompt}],
                }
            ],
            "generationConfig": {
                "temperature": temperature,
            },
        }

        if generation_config and isinstance(generation_config, dict):
            payload["generationConfig"].update(generation_config)

        if system_prompt:
            payload["systemInstruction"] = {"parts": [{"text": system_prompt}]}

        timeout_s = max(1.0, settings.LLM_TIMEOUT_MS / 1000)
        last_err: Optional[Exception] = None

        async with httpx.AsyncClient(timeout=timeout_s) as client:
            for attempt in range(max(1, settings.LLM_MAX_RETRIES)):
                try:
                    resp = await client.post(
                        url, 
                        params={"key": settings.VERTEX_API_KEY}, 
                        json=payload
                    )

                    # Retry on rate limit / transient errors
                    if resp.status_code in (429, 500, 502, 503, 504):
                        logger.warning(
                            "Vertex AI transient error %s, attempt %s/%s",
                            resp.status_code, attempt + 1, settings.LLM_MAX_RETRIES
                        )
                        raise httpx.HTTPStatusError(
                            f"Vertex AI transient error {resp.status_code}",
                            request=resp.request,
                            response=resp,
                        )

                    resp.raise_for_status()
                    data = resp.json()

                    candidates = data.get("candidates") or []
                    if not candidates:
                        raise RuntimeError(f"Vertex AI response missing candidates: {data}")

                    content = (candidates[0].get("content") or {})
                    parts = content.get("parts") or []
                    if not parts:
                        raise RuntimeError(f"Vertex AI response missing parts: {data}")

                    text = parts[0].get("text")
                    if not isinstance(text, str):
                        raise RuntimeError(f"Vertex AI response missing text: {data}")
                    
                    logger.debug("Vertex AI generation successful, response length: %s", len(text))
                    return text

                except Exception as exc:
                    last_err = exc
                    if attempt >= max(1, settings.LLM_MAX_RETRIES) - 1:
                        break
                    # Exponential backoff with longer delays for rate limits
                    if isinstance(exc, httpx.HTTPStatusError) and exc.response.status_code == 429:
                        delay = 2.0 * (2 ** attempt)
                    else:
                        delay = 0.5 * (2 ** attempt)
                    logger.info("Retrying in %.1fs after error: %s", delay, str(exc)[:100])
                    await asyncio.sleep(delay)

        raise RuntimeError(f"Vertex AI generateContent failed: {type(last_err).__name__}: {last_err}")
    
    async def generate_embeddings(self, texts: List[str]) -> List[List[float]]:
        """Generate embeddings for multiple texts using Vertex AI REST API."""
        url = self._get_embedding_url()
        
        payload = {
            "instances": [{"content": text} for text in texts]
        }
        
        timeout_s = max(1.0, settings.LLM_TIMEOUT_MS / 1000)
        
        async with httpx.AsyncClient(timeout=timeout_s) as client:
            resp = await client.post(
                url,
                params={"key": settings.VERTEX_API_KEY},
                json=payload
            )
            resp.raise_for_status()
            data = resp.json()
            
            predictions = data.get("predictions") or []
            embeddings = []
            for pred in predictions:
                emb = pred.get("embeddings", {}).get("values", [])
                embeddings.append(emb)
            
            logger.debug("Generated %s embeddings", len(embeddings))
            return embeddings
    
    async def generate_single_embedding(self, text: str) -> List[float]:
        """Generate embedding for a single text."""
        embeddings = await self.generate_embeddings([text])
        return embeddings[0] if embeddings else []


def get_vertex_client() -> VertexAIClient:
    return VertexAIClient.get_instance()
