import hashlib
import logging
import uuid
from datetime import datetime, timedelta
from fastapi import APIRouter, Depends, HTTPException, status
from pymongo.database import Database

from app.database.mongo import get_db
from app.schemas.user import UserCreate, UserLogin, UserResponse, TokenResponse
from app.core.security import verify_password, get_password_hash, create_access_token, get_current_user_from_token
from app.schemas.password_reset import ForgotPasswordRequest, ResetPasswordRequest
from app.services.email_service import send_email
from app.core.config import settings
from app.services.audit_service import create_audit_log

logger = logging.getLogger(__name__)
router = APIRouter()


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
async def register(user_data: UserCreate, db: Database = Depends(get_db)):
    existing_user = db["users"].find_one({"email": user_data.email})
    if existing_user is not None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email already registered"
        )

    role = user_data.role if user_data.role in ["analyst", "manager"] else "analyst"
    user_id = str(uuid.uuid4())
    user_doc = {
        "_id": user_id,
        "email": user_data.email,
        "name": user_data.name,
        "password_hash": get_password_hash(user_data.password),
        "role": role,
        "avatar": None,
        "created_at": datetime.utcnow(),
        "updated_at": datetime.utcnow(),
    }
    db["users"].insert_one(user_doc)
    
    access_token = create_access_token(
        data={"sub": user_id, "email": user_doc["email"], "role": user_doc["role"], "name": user_doc["name"]}
    )
    
    return TokenResponse(
        access_token=access_token,
        user=UserResponse(
            id=user_id,
            email=user_doc["email"],
            name=user_doc["name"],
            role=user_doc["role"],
            avatar=user_doc.get("avatar"),
            created_at=user_doc["created_at"],
        )
    )


@router.post("/login", response_model=TokenResponse)
async def login(credentials: UserLogin, db: Database = Depends(get_db)):
    logger.info(f"Login attempt for email: {credentials.email}")
    try:
        user = db["users"].find_one({"email": credentials.email})
        if not user:
            logger.warning(f"Login failed: User not found for email {credentials.email}")
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid email or password"
            )
        
        try:
            password_ok = verify_password(credentials.password, user.get("password_hash", ""))
        except Exception as e:
            logger.warning(
                f"Login failed: Password verification error for email {credentials.email}: {e}"
            )
            password_ok = False

        if not password_ok:
            logger.warning(f"Login failed: Invalid password for email {credentials.email}")
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid email or password"
            )
        
        access_token = create_access_token(
            data={
                "sub": user.get("_id"),
                "email": user.get("email"),
                "role": user.get("role", "analyst"),
                "name": user.get("name", ""),
            }
        )
        
        try:
            await create_audit_log(
                db=db,
                actor_id=str(user.get("_id", "")),
                action="login",
                description=f"User {user.get('email', '')} logged in"
            )
        except Exception as e:
            logger.warning(f"Login audit log failed: {e}")
        
        logger.info(f"Login successful for user: {credentials.email}")
        return TokenResponse(
            access_token=access_token,
            token_type="bearer",
            expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
            user=UserResponse(
                id=user.get("_id", ""),
                email=user.get("email", ""),
                name=user.get("name", ""),
                role=user.get("role", "analyst"),
                avatar=user.get("avatar"),
                created_at=user.get("created_at", datetime.utcnow()),
            )
        )
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Login error: {e}", exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e) if settings.DEBUG else "Internal server error"
        )


@router.get("/me", response_model=UserResponse)
async def get_current_user(
    current_user: dict = Depends(get_current_user_from_token),
    db: Database = Depends(get_db)
):
    user = db["users"].find_one({"_id": current_user["sub"]})
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found"
        )
    return UserResponse(
        id=user["_id"],
        email=user["email"],
        name=user.get("name", ""),
        role=user.get("role", "analyst"),
        avatar=user.get("avatar"),
        created_at=user.get("created_at", datetime.utcnow()),
    )


@router.post("/logout")
async def logout(current_user: dict = Depends(get_current_user_from_token)):
    return {"message": "Successfully logged out"}


@router.post("/forgot-password")
async def forgot_password(payload: ForgotPasswordRequest, db: Database = Depends(get_db)):
    logger.info(f"Password reset requested for email: {payload.email}")
    user = db["users"].find_one({"email": payload.email})

    # Always return success to avoid account enumeration
    if not user:
        logger.info(f"Password reset: No user found for email {payload.email}")
        return {"message": "If an account exists for this email, a reset link has been sent."}

    raw_token = str(uuid.uuid4())
    token_hash = hashlib.sha256(raw_token.encode("utf-8")).hexdigest()
    expires_at = datetime.utcnow() + timedelta(minutes=settings.PASSWORD_RESET_TOKEN_TTL_MINUTES)

    db["password_reset_tokens"].insert_one({
        "_id": str(uuid.uuid4()),
        "user_id": user["_id"],
        "token_hash": token_hash,
        "expires_at": expires_at,
        "created_at": datetime.utcnow(),
        "used_at": None,
    })

    reset_url = f"{settings.PASSWORD_RESET_URL_BASE}?token={raw_token}"
    html_body = (
        f"<p>You requested a password reset.</p>"
        f"<p>Click this link to reset your password (valid for {settings.PASSWORD_RESET_TOKEN_TTL_MINUTES} minutes):</p>"
        f"<p><a href=\"{reset_url}\">Reset Password</a></p>"
        f"<p>If you did not request this, you can ignore this email.</p>"
    )

    try:
        send_email(to_email=user["email"], subject="Reset your password", html_body=html_body)
        logger.info(f"Password reset email sent to {user['email']}")
    except Exception as e:
        logger.error(f"Failed to send password reset email to {user['email']}: {e}")
        # Don't leak SMTP failures to the caller; user can retry.

    await create_audit_log(
        db=db,
        actor_id=user["_id"],
        action="password_reset_requested",
        description=f"Password reset requested for {user['email']}"
    )

    return {"message": "If an account exists for this email, a reset link has been sent."}


@router.post("/reset-password")
async def reset_password(payload: ResetPasswordRequest, db: Database = Depends(get_db)):
    token_hash = hashlib.sha256(payload.token.encode("utf-8")).hexdigest()
    token_doc = db["password_reset_tokens"].find_one({
        "token_hash": token_hash,
        "used_at": None,
        "expires_at": {"$gt": datetime.utcnow()},
    })

    if not token_doc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired reset token"
        )

    user = db["users"].find_one({"_id": token_doc["user_id"]})
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found"
        )

    db["users"].update_one(
        {"_id": user["_id"]},
        {"$set": {"password_hash": get_password_hash(payload.new_password), "updated_at": datetime.utcnow()}},
    )
    db["password_reset_tokens"].update_one(
        {"_id": token_doc["_id"]},
        {"$set": {"used_at": datetime.utcnow()}},
    )

    await create_audit_log(
        db=db,
        actor_id=user["_id"],
        action="password_reset_completed",
        description=f"Password reset completed for {user['email']}"
    )

    return {"message": "Password has been reset successfully"}
