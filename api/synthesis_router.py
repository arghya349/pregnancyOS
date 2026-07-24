import asyncio
import json
import os
import urllib.parse
import uuid

import httpx
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session
from youtube_transcript_api import YouTubeTranscriptApi

from api import auth, database, models

router = APIRouter()

WORKSPACE_DIR = os.path.abspath(
    os.path.join(os.path.dirname(__file__), "..", "workspace")
)
MEMORY_DIR = os.path.join(WORKSPACE_DIR, "memory")
LOCAL_MODEL_URL = "http://127.0.0.1:11434/v1/chat/completions"

os.makedirs(MEMORY_DIR, exist_ok=True)
NOTEBOOKS_DB_FILE = os.path.join(MEMORY_DIR, "notebooks_db.json")


# ── Pydantic Schemas ──
class NotebookCreatePayload(BaseModel):
    name: str


class VideoAddPayload(BaseModel):
    url: str


class ChatPayload(BaseModel):
    question: str


# ── Persistence helpers ──
def load_notebooks():
    if os.path.exists(NOTEBOOKS_DB_FILE):
        with open(NOTEBOOKS_DB_FILE, "r") as f:
            return json.load(f)
    return []


def save_notebooks(notebooks):
    with open(NOTEBOOKS_DB_FILE, "w") as f:
        json.dump(notebooks, f, indent=4)


# ── YouTube helpers ──
def extract_video_id(url):
    """Extract a YouTube video ID from any common URL format."""
    parsed_url = urllib.parse.urlparse(url)
    if parsed_url.hostname == "youtu.be":
        return parsed_url.path[1:]
    if parsed_url.hostname in ("www.youtube.com", "youtube.com"):
        if parsed_url.path == "/watch":
            p = urllib.parse.parse_qs(parsed_url.query)
            return p.get("v", [None])[0]
        if parsed_url.path.startswith("/embed/"):
            return parsed_url.path.split("/")[2]
        if parsed_url.path.startswith("/v/"):
            return parsed_url.path.split("/")[2]
    return url  # fallback: assume raw ID


def fetch_transcript(url):
    """Fetch a single video transcript. Uses the same API pattern as proxy.py."""
    video_id = extract_video_id(url)
    try:
        ytt = YouTubeTranscriptApi()
        transcript_list = ytt.list(video_id)
        transcript = transcript_list.find_transcript(["en", "en-US", "en-GB"])
        snippets = transcript.fetch()
        return " ".join([t.text for t in snippets])
    except Exception as e:
        print(f"Transcript fetch failed for {url}: {e}")
        return f"[Transcript unavailable for {url}: {e}]"


# ── Ollama call helper ──
async def call_ollama(system_prompt, user_content):
    """Single call to local gemma4:12b via Ollama OpenAI-compatible endpoint."""
    async with httpx.AsyncClient(timeout=300.0) as client:
        try:
            res = await client.post(
                LOCAL_MODEL_URL,
                json={
                    "model": "gemma4:12b",
                    "messages": [
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": user_content},
                    ],
                    "temperature": 0.1,
                },
            )
            return res.json()["choices"][0]["message"]["content"].strip()
        except Exception as e:
            print(f"Ollama call failed: {e}")
            return f"[Agent Error: {e}]"


# ── Agent 1: Deterministic text splitter ──
def split_text_into_chunks(text, num_chunks=5):
    """Split text into roughly equal word-count chunks."""
    words = text.split()
    if len(words) == 0:
        return [""] * num_chunks
    chunk_size = max(1, len(words) // num_chunks)
    chunks = []
    for i in range(num_chunks):
        start = i * chunk_size
        end = None if i == num_chunks - 1 else (i + 1) * chunk_size
        chunks.append(" ".join(words[start:end]))
    return chunks


# ═══════════════════════════════════════════════════════════════
# ENDPOINTS
# ═══════════════════════════════════════════════════════════════


@router.get("/api/v1/synthesis/notebooks")
async def get_notebooks(
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(database.get_db),
):
    # Only return notebooks created by this user? For now just log the view interaction.
    # We could scope load_notebooks to user, but let's just log it.
    interaction = models.Interaction(
        user_id=current_user.id, interaction_type="get_notebooks", metadata_json="{}"
    )
    db.add(interaction)
    db.commit()
    return {"notebooks": load_notebooks()}


@router.post("/api/v1/synthesis/notebooks")
async def create_notebook(
    payload: NotebookCreatePayload,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(database.get_db),
):
    notebooks = load_notebooks()
    new_nb = {
        "id": str(uuid.uuid4()),
        "name": payload.name,
        "videos": [],
        "synthesized": False,
    }
    notebooks.append(new_nb)
    save_notebooks(notebooks)

    interaction = models.Interaction(
        user_id=current_user.id,
        interaction_type="create_notebook",
        metadata_json=json.dumps(new_nb),
    )
    db.add(interaction)
    db.commit()
    return new_nb


@router.delete("/api/v1/synthesis/notebooks/{notebook_id}")
async def delete_notebook(
    notebook_id: str,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(database.get_db),
):
    notebooks = load_notebooks()
    notebooks = [nb for nb in notebooks if nb["id"] != notebook_id]
    save_notebooks(notebooks)
    # Clean up memory file if it exists
    mem_file = os.path.join(MEMORY_DIR, f"notebook_mem_{notebook_id}.txt")
    if os.path.exists(mem_file):
        os.remove(mem_file)

    interaction = models.Interaction(
        user_id=current_user.id,
        interaction_type="delete_notebook",
        metadata_json=json.dumps({"notebook_id": notebook_id}),
    )
    db.add(interaction)
    db.commit()

    return {"status": "deleted"}


@router.post("/api/v1/synthesis/notebooks/{notebook_id}/videos")
async def add_video(
    notebook_id: str,
    payload: VideoAddPayload,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(database.get_db),
):
    notebooks = load_notebooks()
    for nb in notebooks:
        if nb["id"] == notebook_id:
            if len(nb["videos"]) >= 20:
                raise HTTPException(
                    status_code=400, detail="Maximum 20 videos per notebook."
                )
            nb["videos"].append(payload.url)
            nb["synthesized"] = False
            save_notebooks(notebooks)

            interaction = models.Interaction(
                user_id=current_user.id,
                interaction_type="add_video",
                metadata_json=json.dumps(
                    {"notebook_id": notebook_id, "url": payload.url}
                ),
            )
            db.add(interaction)
            db.commit()

            return nb
    raise HTTPException(status_code=404, detail="Notebook not found.")


@router.post("/api/v1/synthesis/notebooks/{notebook_id}/synthesize")
async def synthesize_notebook(
    notebook_id: str,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(database.get_db),
):
    """
    Multi-agent synthesis pipeline:
      1. Fetch all transcripts
      2. Agent 1 splits into 5 chunks
      3. Agents 2-6 summarize in parallel
      4. Agent 7 aggregates into master memory
    """
    notebooks = load_notebooks()
    notebook = next((nb for nb in notebooks if nb["id"] == notebook_id), None)

    if not notebook:
        raise HTTPException(status_code=404, detail="Notebook not found.")
    if not notebook["videos"]:
        raise HTTPException(status_code=400, detail="Notebook has no videos.")

    # ── Step 1: Fetch all transcripts ──
    all_transcripts = []
    for url in notebook["videos"]:
        text = fetch_transcript(url)
        all_transcripts.append(text)

    combined_text = "\n\n".join(all_transcripts)

    # ── Step 2: Agent 1 — split into 5 chunks ──
    chunks = split_text_into_chunks(combined_text, num_chunks=5)

    # ── Step 3: Agents 2-6 — parallel summarization ──
    summary_prompt = (
        "You are an expert analytical agent. Summarize the following transcript chunk comprehensively. "
        "Retain ALL factual information, clinical advice, names, dates, procedures, and key insights. "
        "Do not omit anything. Be thorough and detailed."
    )

    tasks = [call_ollama(summary_prompt, chunk) for chunk in chunks]
    summaries = await asyncio.gather(*tasks)

    # ── Step 4: Agent 7 — aggregation into master memory ──
    aggregator_prompt = (
        "You are the Master Synthesis Agent. You will receive 5 comprehensive summaries from parallel agents. "
        "Synthesize them into a single, cohesive, well-structured Master Memory document. "
        "Preserve all facts, advice, and details. Organize by topic. Do not lose any information."
    )
    combined_summaries = "\n\n--- SUMMARY FROM AGENT ---\n\n".join(summaries)

    master_memory = await call_ollama(aggregator_prompt, combined_summaries)

    # Save master memory to disk
    memory_file = os.path.join(MEMORY_DIR, f"notebook_mem_{notebook_id}.txt")
    with open(memory_file, "w") as f:
        f.write(master_memory)

    # Mark as synthesized
    for nb in notebooks:
        if nb["id"] == notebook_id:
            nb["synthesized"] = True
            break
    save_notebooks(notebooks)

    summary_entry = models.Summary(
        user_id=current_user.id,
        source_content=combined_text,
        generated_summary=master_memory,
    )
    db.add(summary_entry)
    db.commit()

    return {"status": "success", "message": "Notebook synthesized."}


@router.post("/api/v1/synthesis/notebooks/{notebook_id}/chat")
async def chat_with_notebook(
    notebook_id: str,
    payload: ChatPayload,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(database.get_db),
):
    """Agent 8: The Chatbot — answers questions from master memory."""
    memory_file = os.path.join(MEMORY_DIR, f"notebook_mem_{notebook_id}.txt")
    if not os.path.exists(memory_file):
        raise HTTPException(
            status_code=400, detail="Master memory not found. Synthesize first."
        )

    with open(memory_file, "r") as f:
        master_memory = f.read()

    chat_prompt = (
        "You are Agent 8, an intelligent chatbot assistant. Answer the user's question based on "
        "the Master Memory provided below. If the answer is not in the memory, use your internal "
        "knowledge but clearly note that it was not covered in the videos.\n\n"
        f"MASTER MEMORY:\n{master_memory}"
    )

    answer = await call_ollama(chat_prompt, payload.question)

    # Store user query
    user_chat = models.Chat(
        user_id=current_user.id, role="user", message=payload.question
    )
    db.add(user_chat)

    # Store assistant response
    assistant_chat = models.Chat(
        user_id=current_user.id, role="assistant", message=answer
    )
    db.add(assistant_chat)
    db.commit()

    return {"answer": answer}
