from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from app.auth import get_current_user
from app.db import supabase

router = APIRouter()

class QuizSubmission(BaseModel):
    answers: dict[str, int]

def verify_quiz_unlocked(module_id: str, user: dict):
    if user.get("role") == "hod":
        return

    videos_res = (
        supabase.table("videos")
        .select("id")
        .eq("module_id", module_id)
        .execute()
    )
    videos = videos_res.data or []
    if not videos:
        raise HTTPException(status_code=403, detail="No videos available in this module")

    progress_res = (
        supabase.table("video_progress")
        .select("video_id")
        .eq("student_id", user["id"])
        .eq("completed", True)
        .execute()
    )
    completed_ids = {row["video_id"] for row in (progress_res.data or [])}

    if not all(v["id"] in completed_ids for v in videos):
        raise HTTPException(
            status_code=403,
            detail="Finish all module videos to unlock this quiz",
        )

@router.get("/{module_id}")
def get_module_quiz(module_id: str, current_user: dict = Depends(get_current_user)):
    verify_quiz_unlocked(module_id, current_user)

    q_res = (
        supabase.table("questions")
        .select("id, module_id, question_text, options")
        .eq("module_id", module_id)
        .eq("is_approved", True)
        .execute()
    )

    attempts_res = (
        supabase.table("quiz_attempts")
        .select("*")
        .eq("module_id", module_id)
        .eq("student_id", current_user["id"])
        .order("submitted_at", desc=True)
        .execute()
    )

    return {
        "questions": q_res.data or [],
        "past_attempts": attempts_res.data or [],
    }

@router.post("/{module_id}/submit")
def submit_module_quiz(
    module_id: str,
    payload: QuizSubmission,
    current_user: dict = Depends(get_current_user),
):
    verify_quiz_unlocked(module_id, current_user)

    q_res = (
        supabase.table("questions")
        .select("id, question_text, options, correct_option_index")
        .eq("module_id", module_id)
        .eq("is_approved", True)
        .execute()
    )
    questions = q_res.data or []
    if not questions:
        raise HTTPException(status_code=404, detail="No approved questions for this module")

    score = 0
    breakdown = []

    for q in questions:
        selected = payload.answers.get(q["id"])
        is_correct = selected == q["correct_option_index"]
        if is_correct:
            score += 1
        breakdown.append(
            {
                "question_id": q["id"],
                "selected_option_index": selected,
                "correct_option_index": q["correct_option_index"],
                "is_correct": is_correct,
            }
        )

    total = len(questions)
    supabase.table("quiz_attempts").insert(
        {
            "student_id": current_user["id"],
            "module_id": module_id,
            "score": score,
            "total_questions": total,
        }
    ).execute()

    return {
        "score": score,
        "total_questions": total,
        "breakdown": breakdown,
    }