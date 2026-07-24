import json
from typing import Any, Dict, List

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from api import auth, database, models, schemas

router = APIRouter()


@router.get("/api/v1/memory")
async def get_interactive_memory(
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(database.get_db),
):
    """
    Fetches all historical interactions, summaries, and chats for the logged-in user,
    standardizes them into a single chronological timeline payload.
    """
    timeline: List[Dict[str, Any]] = []

    # 1. Fetch Interactions
    interactions = (
        db.query(models.Interaction)
        .filter(models.Interaction.user_id == current_user.id)
        .all()
    )
    for interaction in interactions:
        try:
            metadata = (
                json.loads(interaction.metadata_json)
                if interaction.metadata_json
                else {}
            )
        except json.JSONDecodeError:
            metadata = {"raw": interaction.metadata_json}

        timeline.append(
            {
                "id": f"interaction_{interaction.id}",
                "type": "interaction",
                "subtype": interaction.interaction_type,
                "content": metadata,
                "created_at": interaction.created_at.isoformat(),
                "timestamp": interaction.created_at.timestamp(),
            }
        )

    # 2. Fetch Summaries (Synthesized Notebooks)
    summaries = (
        db.query(models.Summary).filter(models.Summary.user_id == current_user.id).all()
    )
    for summary in summaries:
        timeline.append(
            {
                "id": f"summary_{summary.id}",
                "type": "summary",
                "subtype": "notebook_synthesis",
                "content": {
                    "source": summary.source_content,
                    "summary": summary.generated_summary,
                },
                "created_at": summary.created_at.isoformat(),
                "timestamp": summary.created_at.timestamp(),
            }
        )

    # 3. Fetch Chats
    chats = db.query(models.Chat).filter(models.Chat.user_id == current_user.id).all()
    for chat in chats:
        timeline.append(
            {
                "id": f"chat_{chat.id}",
                "type": "chat",
                "subtype": chat.role,  # 'user' or 'assistant'
                "content": {"message": chat.message},
                "created_at": chat.created_at.isoformat(),
                "timestamp": chat.created_at.timestamp(),
            }
        )

    # Sort everything by timestamp descending (newest first)
    timeline.sort(key=lambda x: x["timestamp"], reverse=True)

    return {"timeline": timeline}


@router.post("/api/v1/memory/log-chat")
async def log_chat(
    req: schemas.ChatLogRequest,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(database.get_db),
):
    """
    Logs a back-and-forth chat interaction into the memory database.
    """
    # Save the user's message
    user_chat = models.Chat(
        user_id=current_user.id,
        role="user",
        message=req.user_message
    )
    db.add(user_chat)
    
    # Save the assistant's message
    assistant_chat = models.Chat(
        user_id=current_user.id,
        role="assistant",
        message=req.assistant_message
    )
    db.add(assistant_chat)
    
    db.commit()
    return {"status": "success"}

@router.post("/api/v1/memory/log-interaction")
async def log_interaction(
    req: schemas.InteractionLogRequest,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(database.get_db),
):
    """
    Logs an arbitrary interaction into the memory database.
    """
    new_interaction = models.Interaction(
        user_id=current_user.id,
        interaction_type=req.interaction_type,
        metadata_json=json.dumps(req.metadata)
    )
    db.add(new_interaction)
    db.commit()
    return {"status": "success"}
