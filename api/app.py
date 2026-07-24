import json
import os

import httpx
from fastapi import (BackgroundTasks, Depends, FastAPI, File, Form,
                     HTTPException, UploadFile)
from fastapi.middleware.cors import CORSMiddleware
from google import genai
from google.genai import types
from pydantic import BaseModel
from sqlalchemy.orm import Session

from api import auth, database, models
from api.auth_router import router as auth_router
from api.database import Base, engine
from api.expansion_router import router as expansion_router
from api.memory_router import router as memory_router
from api.synthesis_router import router as synthesis_router

# Create database tables
Base.metadata.create_all(bind=engine)

# Initialize Gemini Client (Requires GEMINI_API_KEY environment variable)
try:
    client = genai.Client()
except Exception as e:
    print(f"WARNING: Could not initialize Gemini Client: {e}")
    client = None

app = FastAPI()

# Enable clean communication vectors for the frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount sub-routers
app.include_router(auth_router)
app.include_router(expansion_router)
app.include_router(synthesis_router)
app.include_router(memory_router)

WORKSPACE_DIR = os.path.abspath(
    os.path.join(os.path.dirname(__file__), "..", "workspace")
)
LOCAL_MODEL_URL = "http://127.0.0.1:11434/v1/chat/completions"


class IngestionPayload(BaseModel):
    source_type: str
    content_raw: str
    metadata: dict


async def execute_agent_loop(payload: IngestionPayload):
    """
    Executes the advanced autonomous planning loop.
    1. Assess the objective.
    2. Invoke specialized scripts if calculation or extraction is required.
    3. Run internal reflection against structural profile files.
    4. Write output to workspace disk to alert the UI layer.
    """
    client = httpx.AsyncClient(timeout=120.0)

    # Phase 1: Planning and Tool Route Detection
    planning_prompt = (
        "You are an advanced systems routing coordinator. Analyze the following user entry. "
        "Determine if the execution requires an external operational tool.\n"
        "Available Tools:\n"
        "- USE_TOOL: fetch_media (For YouTube links or video strings)\n"
        "- USE_TOOL: extract_pdf (For raw text arrays matching clinical forms)\n"
        "- NO_TOOL (For pure stream-of-consciousness text adjustments)\n\n"
        "Output ONLY the tool token indicator string or NO_TOOL."
    )

    try:
        response = await client.post(
            LOCAL_MODEL_URL,
            json={
                "model": "gemma4:12b",
                "messages": [
                    {"role": "system", "content": planning_prompt},
                    {"role": "user", "content": payload.content_raw},
                ],
                "temperature": 0.0,
            },
        )
        routing_decision = response.json()["choices"][0]["message"]["content"].strip()

        # Phase 2: Tool Execution Logic
        processed_data = payload.content_raw
        if "fetch_media" in routing_decision or payload.source_type == "youtube_link":
            # Code would trigger tools/fetch_media.py execution string here
            processed_data = f"[Parsed Video Subtitles Context]: {payload.content_raw}"
        elif "extract_pdf" in routing_decision or payload.source_type == "medical_pdf":
            # Code would trigger tools/extract_pdf.py execution string here
            processed_data = f"[Parsed PDF Document Context]: {payload.content_raw}"

        # Phase 3: The Memory Reflection Matrix
        # Read historical state parameters from workspace disk storage
        memory_path = os.path.join(WORKSPACE_DIR, "memory", "patient_profile.json")
        historical_profile = {}
        if os.path.exists(memory_path):
            with open(memory_path, "r") as f:
                historical_profile = json.load(f)

        synthesis_prompt = (
            "You are a clinical tracking supervisor operating locally. Take the newly processed context data "
            "and cross-reference it against the historical state array. Synthesize a unified update. "
            "Highlight critical timeline milestones and extract explicit action protocols.\n\n"
            f"Historical Profile: {json.dumps(historical_profile)}\n"
            "Format the output strictly as a clean JSON object containing 'profile_update' and 'clinical_brief_html'."
            "Do NOT wrap in markdown code blocks. Output raw JSON only."
        )

        final_response = await client.post(
            LOCAL_MODEL_URL,
            json={
                "model": "gemma4:12b",
                "messages": [
                    {"role": "system", "content": synthesis_prompt},
                    {"role": "user", "content": processed_data},
                ],
                "temperature": 0.2,
            },
            timeout=120.0,
        )

        # Parse the final output structures from the local engine
        result_content = final_response.json()["choices"][0]["message"]["content"]

        # Clean up markdown formatting if the model still outputs it
        result_content = (
            result_content.replace("```json", "").replace("```", "").strip()
        )

        # Validate it's JSON
        try:
            json.loads(result_content)
        except Exception:
            # Fallback if the model hallucinated
            fallback = {
                "profile_update": "Processed context from local agent.",
                "clinical_brief_html": f"<h3>Agent Insight</h3><p>{result_content}</p>",
            }
            result_content = json.dumps(fallback)

        # Phase 4: Write Result directly to Local Storage
        os.makedirs(os.path.join(WORKSPACE_DIR, "outputs"), exist_ok=True)

        # For our UI polling to easily find it without knowing the week exact ID:
        week_val = payload.metadata.get("week", "unknown")
        output_filename = f"state_mutation_{week_val}.json"

        with open(
            os.path.join(WORKSPACE_DIR, "outputs", output_filename), "w"
        ) as out_file:
            out_file.write(result_content)

    except Exception as e:
        print(f"Agent iteration failed operationally: {str(e)}")
    finally:
        await client.aclose()


@app.post("/api/v1/agent/ingest")
async def handle_ingestion(
    payload: IngestionPayload,
    background_tasks: BackgroundTasks,
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(database.get_db),
):
    # Delegate the heavy multi-step workflow loops to background workers to prevent UI lockups
    background_tasks.add_task(execute_agent_loop, payload)

    # Log interaction
    interaction = models.Interaction(
        user_id=current_user.id,
        interaction_type="agent_ingest",
        metadata_json=json.dumps(payload.dict()),
    )
    db.add(interaction)
    db.commit()

    return {"status": "queued", "message": "Autonomous agent execution initialized."}


@app.get("/api/v1/workspace/check")
async def check_workspace(week: str):
    """
    Endpoint for frontend to poll for completion.
    Checks if the corresponding state mutation file exists.
    """
    output_filename = f"state_mutation_{week}.json"
    file_path = os.path.join(WORKSPACE_DIR, "outputs", output_filename)

    if os.path.exists(file_path):
        with open(file_path, "r") as f:
            data = json.load(f)
        return data

    from fastapi import HTTPException

    raise HTTPException(status_code=404, detail="Result not ready yet")


@app.post("/api/v1/omni/analyze-ultrasound")
async def analyze_ultrasound(
    image: UploadFile = File(...),
    remarks: str = Form(...),
    week: str = Form(...),
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(database.get_db),
):
    """
    Multimodal Ultrasound Analysis Endpoint.
    Uses google-genai to process the ultrasound image and clinical remarks.
    """
    try:
        # Read the file contents
        image_bytes = await image.read()

        # System prompt for strict medical guidelines and biometric extraction
        system_prompt = (
            "You are an elite clinical assistant specialized in translating ultrasound imagery and notes "
            "into clean, accessible structural language for expecting parents.\n"
            "CRITICAL RULES:\n"
            "1. DO NOT issue absolute medical diagnoses or give medical advice.\n"
            "2. Extract and decode standard biometric acronyms (e.g., BPD, HC, AC, FL, CRL) into everyday language.\n"
            "3. Match the visual and textual content against structural embryonic landmarks common for this gestational week.\n"
            "4. Format the output strictly as HTML using Swiss typography elements (e.g. <h3 class='swiss-subtitle'>).\n"
            "5. Do NOT use markdown code blocks or emojis in your final output string."
        )

        user_prompt = f"Gestational Week: {week}\nClinical Remarks: {remarks}\nAnalyze the attached ultrasound image."

        import base64
        import httpx

        base64_image = base64.b64encode(image_bytes).decode('utf-8')
        
        headers = {
            "Authorization": f"Bearer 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",
            "Content-Type": "application/json"
        }
        
        payload = {
            "model": "qwen/qwen3.6-27b",
            "messages": [
                {
                    "role": "user",
                    "content": [
                        {
                            "type": "text",
                            "text": system_prompt + "\n\n" + user_prompt
                        },
                        {
                            "type": "image_url",
                            "image_url": {
                                "url": f"data:{image.content_type};base64,{base64_image}"
                            }
                        }
                    ]
                }
            ],
            "temperature": 0.2
        }
        
        async with httpx.AsyncClient() as http_client:
            response = await http_client.post(
                "https://api.groq.com/openai/v1/chat/completions", 
                headers=headers, 
                json=payload, 
                timeout=60.0
            )
            
        if response.status_code != 200:
            raise Exception(f"Groq API Error: {response.text}")
            
        response_data = response.json()
        final_html = response_data['choices'][0]['message']['content'].strip()

        # Save output locally
        os.makedirs(os.path.join(WORKSPACE_DIR, "outputs"), exist_ok=True)
        output_filename = f"ultrasound_week_{week}.json"

        output_data = {"week": week, "remarks": remarks, "analysis_html": final_html}

        with open(
            os.path.join(WORKSPACE_DIR, "outputs", output_filename), "w"
        ) as out_file:
            json.dump(output_data, out_file)

        # Log to database
        interaction = models.Interaction(
            user_id=current_user.id,
            interaction_type="ultrasound_analysis",
            metadata_json=json.dumps(output_data),
        )
        db.add(interaction)
        db.commit()

        return {"status": "success", "analysis_html": final_html}

    except Exception as e:
        print(f"Vision Vault execution failed: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))
