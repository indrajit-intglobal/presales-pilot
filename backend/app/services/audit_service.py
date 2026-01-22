from typing import Optional
from datetime import datetime
from pymongo.database import Database


async def create_audit_log(
    db: Database,
    actor_id: str,
    action: str,
    target_type: Optional[str] = None,
    target_id: Optional[str] = None,
    description: Optional[str] = None,
    metadata: Optional[dict] = None
) -> dict:
    doc = {
        "actor_id": actor_id,
        "action": action,
        "target_type": target_type,
        "target_id": target_id,
        "description": description,
        "metadata": metadata,
        "timestamp": datetime.utcnow(),
    }
    result = db["audit_logs"].insert_one(doc)
    return {**doc, "_id": str(result.inserted_id)}
