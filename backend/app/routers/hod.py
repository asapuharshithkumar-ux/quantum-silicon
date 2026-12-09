from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from app.auth import require_hod
from app.db import supabase

router = APIRouter()

class HodReplyRequest(BaseModel):
    reply: str

class NewQuestionRequest(BaseModel):
    module_id: str
    question_text: str
    options: list[str]
    correct_option_index: int
    is_approved: bool = True

class ApprovalUpdate(BaseModel):
    is_approved: bool

@router.get("/doubts")
def get_all_doubts(hod_user: dict = Depends(require_hod)):
    res = (
        supabase.table("doubts")
        .select("*, profiles(full_name, roll_number), modules(title)")
        .order("created_at", desc=True)
        .execute()
    )
    return res.data or []

@router.post("/doubts/{doubt_id}/reply")
def reply_to_doubt(
    doubt_id: str,
    payload: HodReplyRequest,
    hod_user: dict = Depends(require_hod),
):
    if not payload.reply.strip():
        raise HTTPException(status_code=400, detail="Reply cannot be empty")

    updated = (
        supabase.table("doubts")
        .update(
            {
                "hod_reply": payload.reply.strip(),
                "status": "hod_replied",
                "replied_at": datetime.now(timezone.utc).isoformat(),
            }
        )
        .eq("id", doubt_id)
        .execute()
    )
    if not updated.data:
        raise HTTPException(status_code=404, detail="Doubt not found")

    return updated.data[0]

@router.get("/questions")
def list_all_questions(
    module_id: str | None = None,
    hod_user: dict = Depends(require_hod),
):
    query = (
        supabase.table("questions")
        .select("*, modules(title)")
        .order("created_at", desc=True)
    )
    if module_id:
        query = query.eq("module_id", module_id)

    res = query.execute()
    return res.data or []

@router.post("/questions")
def create_question(
    payload: NewQuestionRequest,
    hod_user: dict = Depends(require_hod),
):
    if len(payload.options) != 4 or not (0 <= payload.correct_option_index <= 3):
        raise HTTPException(status_code=400, detail="Provide 4 options and index 0-3")

    res = (
        supabase.table("questions")
        .insert(
            {
                "module_id": payload.module_id,
                "question_text": payload.question_text.strip(),
                "options": payload.options,
                "correct_option_index": payload.correct_option_index,
                "is_approved": payload.is_approved,
            }
        )
        .execute()
    )
    return res.data[0]

@router.patch("/questions/{question_id}/approve")
def approve_question(
    question_id: str,
    payload: ApprovalUpdate,
    hod_user: dict = Depends(require_hod),
):
    res = (
        supabase.table("questions")
        .update({"is_approved": payload.is_approved})
        .eq("id", question_id)
        .execute()
    )
    if not res.data:
        raise HTTPException(status_code=404, detail="Question not found")

    return res.data[0]

@router.get("/scores")
def get_student_scores(hod_user: dict = Depends(require_hod)):
    res = (
        supabase.table("quiz_attempts")
        .select("*, profiles(full_name, roll_number), modules(title)")
        .order("submitted_at", desc=True)
        .execute()
    )
    return res.data or []