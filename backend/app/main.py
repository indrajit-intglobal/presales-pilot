import os
import logging
import sys
import time
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request, status, WebSocket
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.exceptions import RequestValidationError
from slowapi.errors import RateLimitExceeded

from app.core.config import settings
from app.database.mongo import ping_db
from app.api.routes import api_router
from app.middleware.rate_limiter import limiter, rate_limit_exceeded_handler

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
    handlers=[
        logging.StreamHandler(sys.stdout)
    ]
)
# Reduce pymongo logging verbosity
logging.getLogger("pymongo").setLevel(logging.WARNING)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Starting up application...")
    os.makedirs(settings.UPLOAD_DIRECTORY, exist_ok=True)
    os.makedirs(settings.CHROMA_PERSIST_DIRECTORY, exist_ok=True)

    logger.info(
        "Runtime config: DEBUG=%s | CORS_ORIGINS=%s | MONGODB_DB_NAME=%s",
        settings.DEBUG,
        settings.cors_origins_list,
        settings.MONGODB_DB_NAME,
    )

    # Test MongoDB connection on startup (non-blocking)
    try:
        if ping_db():
            logger.info("MongoDB connection successful")
    except Exception as e:
        logger.warning(f"MongoDB connection failed on startup: {e}")
        logger.warning("The application will start but database operations may fail.")
        logger.warning("Please ensure your IP is whitelisted in MongoDB Atlas Network Access.")
    
    logger.info(f"Application {settings.APP_NAME} v{settings.APP_VERSION} started")
    logger.info(f"API docs available at: http://localhost:8000/docs")
    yield
    logger.info("Shutting down application...")


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description="AI-powered pre-sales platform for RFP analysis and proposal generation",
    docs_url="/docs",
    redoc_url="/redoc",
    openapi_url="/openapi.json",
    lifespan=lifespan
)

# Add rate limiter
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, rate_limit_exceeded_handler)

allowed_origins = [o.strip() for o in settings.cors_origins_list if o and o.strip()]
# Only add localhost in DEBUG mode
if settings.DEBUG and "http://localhost:8080" not in allowed_origins:
    allowed_origins.append("http://localhost:8080")
    logger.info("Added localhost:8080 to CORS origins (DEBUG mode)")

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    errors = []
    for error in exc.errors():
        field = ".".join(str(loc) for loc in error["loc"])
        errors.append({
            "field": field,
            "message": error["msg"],
            "type": error["type"]
        })
    return JSONResponse(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        content={"detail": "Validation error", "errors": errors}
    )


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    if settings.DEBUG:
        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content={"detail": str(exc), "type": type(exc).__name__}
        )
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={"detail": "An internal server error occurred"}
    )


app.include_router(api_router, prefix="/api/v1")


@app.middleware("http")
async def request_logging_middleware(request: Request, call_next):
    started_at = time.perf_counter()
    method = request.method
    path = request.url.path
    query = request.url.query
    request_id = request.headers.get("x-request-id") or str(int(time.time() * 1000))

    try:
        response = await call_next(request)
        elapsed_ms = int((time.perf_counter() - started_at) * 1000)
        logger.info(
            "[REQ] %s %s%s -> %s (%sms) rid=%s",
            method,
            path,
            f"?{query}" if query else "",
            response.status_code,
            elapsed_ms,
            request_id,
        )
        return response
    except Exception as exc:
        elapsed_ms = int((time.perf_counter() - started_at) * 1000)
        logger.exception(
            "[REQ] %s %s%s -> 500 (%sms) rid=%s error=%s",
            method,
            path,
            f"?{query}" if query else "",
            elapsed_ms,
            request_id,
            type(exc).__name__,
        )
        raise


@app.get("/")
async def root():
    return {
        "name": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "status": "running",
        "docs": "/docs"
    }


@app.get("/health")
async def health_check():
    mongo_ok = False
    try:
        mongo_ok = ping_db()
    except Exception:
        mongo_ok = False
    return {
        "status": "healthy",
        "version": settings.APP_VERSION,
        "mongo": "ok" if mongo_ok else "error",
    }


@app.websocket("/ws/{token}")
async def websocket_endpoint(websocket: WebSocket, token: str):
    """
    WebSocket endpoint for real-time notifications.
    
    Clients connect with their JWT token in the path parameter.
    Connection is maintained for bi-directional real-time communication.
    """
    from app.core.security import decode_access_token
    from app.services.websocket_manager import websocket_manager
    import asyncio
    
    # Validate token and extract user_id
    try:
        payload = decode_access_token(token)
        if payload is None:
            await websocket.close(code=4001, reason="Invalid token")
            return
        
        user_id = payload.get("sub")
        if not user_id:
            await websocket.close(code=4001, reason="Invalid token payload")
            return
    except Exception as e:
        logger.error(f"WebSocket authentication error: {e}")
        await websocket.close(code=4001, reason="Authentication failed")
        return
    
    # Connect the WebSocket
    await websocket_manager.connect(user_id, websocket)
    
    try:
        # Keep connection alive and listen for messages
        while True:
            try:
                # Wait for messages (with timeout for keep-alive)
                data = await asyncio.wait_for(
                    websocket.receive_text(),
                    timeout=30.0
                )
                
                # Handle ping/pong for keep-alive
                if data == "ping":
                    await websocket.send_text("pong")
                
            except asyncio.TimeoutError:
                # Send periodic ping to keep connection alive
                try:
                    await websocket.send_text("ping")
                except Exception:
                    # Connection lost
                    break
            except Exception as e:
                logger.debug(f"WebSocket receive error for user {user_id}: {e}")
                break
    
    except Exception as e:
        logger.error(f"WebSocket error for user {user_id}: {e}")
    finally:
        # Disconnect and cleanup
        websocket_manager.disconnect(user_id, websocket)
        logger.info(f"WebSocket connection closed for user {user_id}")


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "app.main:app",
        host="0.0.0.0",
        port=8000,
        reload=settings.DEBUG
    )
