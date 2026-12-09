import os
import smtplib
from email.message import EmailMessage
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException
from pydantic import BaseModel
from app.auth import get_current_user
from app.db import supabase
from app.rag.answer import answer_doubt

router = APIRouter()

class AskDoubtRequest(BaseModel):
    module_id: str
    question: str

def send_hod_email_alert(student_name: str, roll_number: str, module_title: str, question: str, ai_answer: str):
    sender = os.getenv("SMTP_SENDER_EMAIL")
    password = os.getenv("SMTP_APP_PASSWORD")
    hod_email = os.getenv("HOD_NOTIFY_EMAIL")
    if not (sender and password and hod_email):
        print("Email alert skipped: Missing SMTP credentials in .env")
        return

    msg = EmailMessage()
    msg["Subject"] = f"[Quantum Silicon] New Student Doubt from {roll_number or student_name}"
    msg["From"] = sender
    msg["To"] = hod_email
    msg.set_content(
        f"Hello,\n\n"
        f"A student has escalated a doubt on Quantum Silicon:\n\n"
        f"Student: {student_name} ({roll_number or 'N/A'})\n"
        f"Module: {module_title}\n"
        f"Question: {question}\n\n"
        f"AI Answer Given:\n{ai_answer}\n\n"
        f"Sign in to the HOD Dashboard to post your reply."
    )

    try:
        with smtplib.SMTP_SSL("smtp.gmail.com", 465) as smtp:
            smtp.login(sender, password)
            smtp.send_message(msg)
        print("HOD email alert sent successfully.")
    except Exception as err:
        print(f"Email alert skipped: {err}")

@router.get("/")
def list_my_doubts(
    module_id: str | None = None,
    current_user: dict = Depends(get_current_user),
):
    query = (
        supabase.table("doubts")
        .select("*, modules(title)")
        .eq("student_id", current_user["id"])
        .order("created_at", desc=True)
    )
    if module_id:
        query = query.eq("module_id", module_id)

    res = query.execute()
    return res.data or []

@router.post("/ask")
def ask_ai_helpdesk(
    payload: AskDoubtRequest,
    current_user: dict = Depends(get_current_user),
):
    if not payload.question.strip():
        raise HTTPException(status_code=400, detail="Question cannot be empty")

    try:
        rag_result = answer_doubt(payload.module_id, payload.question.strip())

        insert_res = (
            supabase.table("doubts")
            .insert(
                {
                    "student_id": current_user["id"],
                    "module_id": payload.module_id,
                    "question": payload.question.strip(),
                    "ai_answer": rag_result["answer"],
                    "cited_pages": rag_result["cited_pages"],
                    "status": "ai_answered",
                }
            )
            .execute()
        )

        doubt_record = insert_res.data[0]
        doubt_record["found_in_notes"] = rag_result["found_in_notes"]
        return doubt_record
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"AI Help Desk error: {exc}")

@router.post("/{doubt_id}/escalate")
def escalate_doubt_to_hod(
    doubt_id: str,
    background_tasks: BackgroundTasks,
    current_user: dict = Depends(get_current_user),
):
    existing = (
        supabase.table("doubts")
        .select("*, modules(title)")
        .eq("id", doubt_id)
        .eq("student_id", current_user["id"])
        .execute()
    )
    if not existing.data:
        raise HTTPException(status_code=404, detail="Doubt not found")

    doubt = existing.data[0]
    updated = (
        supabase.table("doubts")
        .update({"status": "escalated"})
        .eq("id", doubt_id)
        .execute()
    )

    background_tasks.add_task(
        send_hod_email_alert,
        current_user.get("full_name", "Student"),
        current_user.get("roll_number", ""),
        (doubt.get("modules") or {}).get("title", "Quantum Module"),
        doubt.get("question", ""),
        doubt.get("ai_answer", ""),
    )

    return updated.data[0]