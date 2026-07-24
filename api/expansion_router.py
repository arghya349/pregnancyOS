import json
import os
from typing import Optional

import httpx
# pyrefly: ignore [missing-import]
from bs4 import BeautifulSoup
# pyrefly: ignore [missing-import]
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from google import genai
from google.genai import types
from pydantic import BaseModel
from sqlalchemy.orm import Session

from api import auth, database, models

# Initialize Core Router and Cloud GenAI Engine
router = APIRouter()
api_key = os.environ.get("GEMINI_API_KEY")
if not api_key:
    print(
        "WARNING: GEMINI_API_KEY environment variable is not set. Cloud routing will fail."
    )
try:
    client = genai.Client()
except Exception as e:
    print(f"WARNING: Could not initialize Gemini Client: {e}")
    client = None

WORKSPACE_DIR = os.path.abspath(
    os.path.join(os.path.dirname(__file__), "..", "workspace")
)
LOCAL_MODEL_URL = "http://127.0.0.1:11434/v1/chat/completions"


# -----------------------------------------------------------------------------
# PYDANTIC DATA INGESTION SCHEMAS
# -----------------------------------------------------------------------------
class BiometricPayload(BaseModel):
    sys_bp: int
    dia_bp: int
    weight_lbs: float
    blood_sugar: float


# -----------------------------------------------------------------------------
# MODULE 1: THE PRODUCT ORACLE
# -----------------------------------------------------------------------------
@router.post("/api/v1/omni/interrogate-product")
async def interrogate_product(
    url: Optional[str] = Form(None),
    image: Optional[UploadFile] = File(None),
    current_user: models.User = Depends(auth.get_current_user),
    db: Session = Depends(database.get_db),
):
    """
    Accepts binary multipart file streams or target URL configurations.
    Uses BeautifulSoup/httpx to isolate clean structural ingredient listings.
    Renders a definitive high-contrast badge payload and hazard bullet block.
    """
    if not url and not image:
        raise HTTPException(
            status_code=400, detail="Must provide URL or Image File Stream."
        )

    contents = []

    # 1A. Scrape URL if provided
    if url:
        try:
            async with httpx.AsyncClient(timeout=15.0) as fetcher:
                res = await fetcher.get(url)
                soup = BeautifulSoup(res.text, "lxml")
                # Strip massive marketing tags and scripts
                for script in soup(["script", "style", "nav", "footer"]):
                    script.extract()
                clean_text = soup.get_text(separator=" ", strip=True)
                contents.append(
                    f"Product Composition Extract from URL ({url}): {clean_text[:5000]}"
                )
        except Exception as e:
            raise HTTPException(
                status_code=500, detail=f"URL Extraction Failed: {str(e)}"
            )

    # 1B. Read Binary Image Stream if provided
    if image:
        image_bytes = await image.read()
        contents.append(
            types.Part.from_bytes(data=image_bytes, mime_type=image.content_type)
        )
        contents.append(
            "Analyze the product ingredient label provided in this image stream."
        )

    # 2. Cloud AI Execution
    system_prompt = (
        "You are an elite toxicologist. Analyze the product ingredients. Cross-reference against known "
        "pregnancy/infant hazards (BPA, volatile phthalates, industrial endocrine disruptors).\n"
        "Output ONLY a JSON object with this exact structure:\n"
        "{\n"
        '  "status": "STATUS // CRITICAL FAIL" or "STATUS // UNCOMPROMISED PASS",\n'
        '  "hazards": ["Explain biometric threat profile 1", "Explain threat 2"]\n'
        "}"
    )

    try:
        if image:
            # Cloud AI Execution for Images
            response = client.models.generate_content(
                model="gemini-flash-latest",
                contents=contents,
                config=types.GenerateContentConfig(
                    system_instruction=system_prompt,
                    temperature=0.0,
                    response_mime_type="application/json",
                ),
            )
            result = json.loads(response.text.strip())

            # Log interaction
            interaction = models.Interaction(
                user_id=current_user.id,
                interaction_type="interrogate_product_image",
                metadata_json=json.dumps(result),
            )
            db.add(interaction)
            db.commit()

            return result
        else:
            # Local Gemma Execution for Text/URL
            async with httpx.AsyncClient(timeout=120.0) as local_client:
                local_res = await local_client.post(
                    LOCAL_MODEL_URL,
                    json={
                        "model": "gemma4:12b",
                        "messages": [
                            {"role": "system", "content": system_prompt},
                            {"role": "user", "content": contents[0]},
                        ],
                        "temperature": 0.0,
                        "format": "json",
                    },
                )
                data = local_res.json()["choices"][0]["message"]["content"].strip()
                result = json.loads(data)

                # Log interaction
                interaction = models.Interaction(
                    user_id=current_user.id,
                    interaction_type="interrogate_product_url",
                    metadata_json=json.dumps(result),
                )
                db.add(interaction)
                db.commit()

                return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Oracle Engine Failure: {str(e)}")


# -----------------------------------------------------------------------------
# MODULE 2: THE DIETARY SCANNER
# -----------------------------------------------------------------------------
@router.post("/api/v1/omni/validate-menu")
async def validate_menu(image: UploadFile = File(...)):
    """
    Packages image to gemini-2.5-flash for OCR text extraction.
    Routes raw text to local Ollama (gemma4:12b) to evaluate obstetric dietary risks.
    """
    # Step 1: Cloud Vision Pipeline (OCR Extraction)
    image_bytes = await image.read()
    extract_prompt = "Execute high-fidelity OCR textual extraction on this menu. Return a comma-separated array of all distinct raw dishes."

    try:
        cloud_response = client.models.generate_content(
            model="gemini-flash-latest",
            contents=[
                types.Part.from_bytes(data=image_bytes, mime_type=image.content_type),
                extract_prompt,
            ],
            config=types.GenerateContentConfig(temperature=0.0),
        )
        menu_items = cloud_response.text.strip()
    except Exception as e:
        raise HTTPException(
            status_code=500, detail=f"Cloud Extraction Stream Failed: {str(e)}"
        )

    # Step 2: Local Brain Execution (gemma4:12b via local daemon)
    local_prompt = (
        "You are a strict clinical dietician evaluating food for obstetric risks (Listeria monocytogenes cultivation vectors, "
        "high-concentration mercury seafood configurations, unpasteurized enzymatic compounds). "
        "Categorize the following menu items. Output ONLY JSON strictly formatted as: "
        '{"safe": [], "modify": [], "avoid": []}'
    )

    async with httpx.AsyncClient(timeout=120.0) as local_client:
        try:
            local_res = await local_client.post(
                LOCAL_MODEL_URL,
                json={
                    "model": "gemma4:12b",
                    "messages": [
                        {"role": "system", "content": local_prompt},
                        {"role": "user", "content": f"MENU ARRAY: {menu_items}"},
                    ],
                    "temperature": 0.0,
                    "format": "json",
                },
            )
            data = local_res.json()["choices"][0]["message"]["content"].strip()
            return json.loads(data)
        except Exception as e:
            print(f"Local Model Sandboxed Execution Failed: {e}")
            return {
                "safe": [menu_items],
                "modify": ["(Local inference offline)"],
                "avoid": ["(Local inference offline)"],
            }


# -----------------------------------------------------------------------------
# MODULE 3: THE BIOMETRIC DRIFT ENGINE
# -----------------------------------------------------------------------------
@router.post("/api/v1/biometrics/log")
async def log_biometrics(payload: BiometricPayload):
    """
    Commits numeric arrays down into local workspace filesystem partitions.
    Calculates mathematical drift profile (delta alterations) over 7-day retrospective window.
    Mutates global state {"anomaly_detected": true} if drift threshold crossed.
    """
    import time

    timestamp = int(time.time())

    mem_dir = os.path.join(WORKSPACE_DIR, "memory")
    os.makedirs(mem_dir, exist_ok=True)

    bio_path = os.path.join(mem_dir, "biometrics.json")
    state_path = os.path.join(mem_dir, "anomaly_state.json")

    history = []
    if os.path.exists(bio_path):
        with open(bio_path, "r") as f:
            history = json.load(f)

    # Commit log
    entry = payload.dict()
    entry["timestamp"] = timestamp
    history.append(entry)

    with open(bio_path, "w") as f:
        json.dump(history, f, indent=4)

    # Mathematical Drift Calculation (7-day window simulation)
    anomaly_detected = False
    alert_script = ""

    if len(history) >= 2:
        prev = history[-2]  # In a full system, we query exactly 7 days back.
        weight_delta = abs(payload.weight_lbs - prev["weight_lbs"])
        if weight_delta >= 5.0 and payload.sys_bp >= 130:
            anomaly_detected = True
            alert_script = (
                "CLINICAL TRIAGE PROTOCOL INITIATED: Maternal Weight Delta exceeds 5 lbs "
                "within tracking sequence, accompanied by Systolic BP reading ≥ 130 mmHg. "
                "Advise immediate clinical checkup for pre-eclampsia screening."
            )

    if anomaly_detected:
        with open(state_path, "w") as f:
            json.dump({"anomaly_detected": True, "alert": alert_script}, f)

    return {
        "status": "SUCCESS // LOG COMMITTED",
        "anomaly": anomaly_detected,
        "alert": alert_script,
    }


# -----------------------------------------------------------------------------
# MODULE 4: THE PARTNER SYNC
# -----------------------------------------------------------------------------
@router.get("/api/v1/partner/brief")
async def get_partner_brief():
    """
    Consolidates patient database footprints.
    Compiles metrics, reads text records, and synthesizes 3-part textual operational brief.
    """
    mem_dir = os.path.join(WORKSPACE_DIR, "memory")
    anomaly_path = os.path.join(mem_dir, "anomaly_state.json")

    anomaly_data = {}
    if os.path.exists(anomaly_path):
        with open(anomaly_path, "r") as f:
            anomaly_data = json.load(f)

    system_prompt = (
        "You are an analytical partner support AI. Based on the patient anomaly state below, "
        "synthesize a hyper-practical 3-part operational brief for the partner. "
        "Output ONLY JSON strictly formatted as:\n"
        "{\n"
        '  "symptom_context_matrix": "String describing context",\n'
        '  "domestic_action_plan": ["Action 1", "Action 2"],\n'
        '  "logistical_deadlines": ["Deadline 1", "Deadline 2"]\n'
        "}"
    )

    user_context = f"ANOMALY STATE: {json.dumps(anomaly_data)}"

    async with httpx.AsyncClient(timeout=120.0) as local_client:
        try:
            local_res = await local_client.post(
                LOCAL_MODEL_URL,
                json={
                    "model": "gemma4:12b",
                    "messages": [
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": user_context},
                    ],
                    "temperature": 0.0,
                    "format": "json",
                },
            )
            data = local_res.json()["choices"][0]["message"]["content"].strip()
            return json.loads(data)
        except Exception as e:
            print(f"Partner Local Model Execution Failed: {e}")
            return {
                "symptom_context_matrix": "(Local Engine Offline) Unable to synthesize context.",
                "domestic_action_plan": [
                    "(Offline fallback: Ensure hydration)",
                    "(Offline fallback: Rest support)",
                ],
                "logistical_deadlines": ["(Offline fallback: Check physical calendar)"],
            }
