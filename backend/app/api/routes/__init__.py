from fastapi import APIRouter

from app.api.routes import auth, projects, documents, requirements, questionnaires, case_studies, drafts, templates, ai, analytics, comments, users, notifications, chat, config

api_router = APIRouter()

api_router.include_router(auth.router, prefix="/auth", tags=["Authentication"])
api_router.include_router(users.router, prefix="/users", tags=["Users"])
api_router.include_router(projects.router, prefix="/projects", tags=["Projects"])
api_router.include_router(documents.router, prefix="/documents", tags=["Documents"])
api_router.include_router(requirements.router, prefix="/requirements", tags=["Requirements"])
api_router.include_router(questionnaires.router, prefix="/questionnaires", tags=["Questionnaires"])
api_router.include_router(case_studies.router, prefix="/case-studies", tags=["Case Studies"])
api_router.include_router(drafts.router, prefix="/drafts", tags=["Drafts"])
api_router.include_router(templates.router, prefix="/templates", tags=["Templates"])
api_router.include_router(ai.router, prefix="/ai", tags=["AI"])
api_router.include_router(analytics.router, prefix="/analytics", tags=["Analytics"])
api_router.include_router(comments.router, prefix="/comments", tags=["Comments"])
api_router.include_router(notifications.router, prefix="/notifications", tags=["Notifications"])
api_router.include_router(chat.router, prefix="/chat", tags=["Chat"])
api_router.include_router(config.router, prefix="/config", tags=["Configuration"])
