"""Check latest proposal draft in database"""
import asyncio
from app.database.mongo import get_mongo_client
from app.core.config import settings
import json

client = get_mongo_client()
db = client[settings.MONGODB_DB_NAME]

# Get latest draft
drafts = list(db["drafts"].find().sort("created_at", -1).limit(1))
if not drafts:
    print("No drafts found in database")
else:
    draft = drafts[0]
    print(f"Latest draft ID: {draft['_id']}")
    print(f"Title: {draft.get('title')}")
    print(f"Status: {draft.get('status')}")
    print(f"Word count: {draft.get('word_count', 0)}")
    print(f"\nSections count: {len(draft.get('sections_json', []))}")
    
    sections = draft.get("sections_json", [])
    if sections:
        print(f"\nFirst section:")
        first = sections[0]
        print(f"  ID: {first.get('id')}")
        print(f"  Title: {first.get('title')}")
        print(f"  Content length: {len(first.get('content', ''))}")
        print(f"  Content preview: {first.get('content', '')[:100]}...")
        print(f"  Word count: {first.get('word_count', 0)}")
    else:
        print("\nNo sections in draft!")
