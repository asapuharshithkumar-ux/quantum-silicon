import os
import httpx
from fastapi import APIRouter, Body, Depends, HTTPException
from app.db import supabase
from app.auth import get_current_user

router = APIRouter()

LETTERS = ("A", "B", "C", "D")


def _require_hod(current_user: dict = Depends(get_current_user)) -> dict:
    role = str(current_user.get("role") or "").strip().lower()
    if role not in ("hod", "faculty", "admin"):
        raise HTTPException(status_code=403, detail="HOD access required.")
    return current_user


def _to_int(val):
    try:
        return int(val)
    except (TypeError, ValueError):
        return None


def _lookup_maps() -> tuple[dict, dict]:
    profiles_by_id: dict[str, dict] = {}
    modules_by_id: dict[str, dict] = {}

    try:
        p_res = supabase.table("profiles").select("*").execute()
        for p in p_res.data or []:
            if p.get("id") is not None:
                profiles_by_id[str(p["id"])] = p
    except Exception:
        pass

    try:
        m_res = supabase.table("modules").select("*").execute()
        for m in m_res.data or []:
            if m.get("id") is not None:
                modules_by_id[str(m["id"])] = m
    except Exception:
        pass

    return profiles_by_id, modules_by_id


def _send_student_reply_email(
    student_email: str,
    student_name: str,
    module_title: str,
    question: str,
    hod_reply: str,
) -> bool:
    if not student_email or "@" not in student_email:
        return False

    brevo_key = str(os.getenv("BREVO_API_KEY") or "").strip()
    sender_email = str(os.getenv("SENDER_EMAIL") or os.getenv("SMTP_EMAIL") or "").strip()
    if not (brevo_key and sender_email):
        return False

    html_body = f"""
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; border: 1px solid #e4e4e7; border-radius: 10px; padding: 20px;">
      <h2 style="color: #b45309; margin-top: 0;">Quantum Silicon — Official HOD Reply</h2>
      <p>Hello <strong>{student_name or 'Student'}</strong>,</p>
      <p>Dr. Kante Murali (HOD, Dept. of ECE) has replied to your doubt in <strong>{module_title}</strong>:</p>
      <div style="background: #f4f4f5; padding: 12px; border-radius: 6px; margin-bottom: 12px;">
        <strong>Your Question:</strong><br/>{question}
      </div>
      <div style="background: #fefce8; border-left: 4px solid #eab308; padding: 12px; margin-bottom: 16px;">
        <strong>HOD Reply:</strong><br/>{hod_reply}
      </div>
      <a href="https://quantum-silicon.vercel.app/help-desk" style="display: inline-block; background: #eab308; color: #000; font-weight: bold; padding: 10px 18px; border-radius: 6px; text-decoration: none;">
        View in AI Help Desk →
      </a>
    </div>
    """

    try:
        resp = httpx.post(
            "https://api.brevo.com/v3/smtp/email",
            headers={"api-key": brevo_key, "Content-Type": "application/json"},
            json={
                "sender": {"name": "Quantum Silicon Portal", "email": sender_email},
                "to": [{"email": student_email}],
                "subject": f"[Quantum Silicon] HOD Replied to Your Doubt ({module_title})",
                "htmlContent": html_body,
            },
            timeout=10.0,
        )
        return 200 <= resp.status_code < 300
    except Exception:
        return False


def _fetch_all_doubts() -> list[dict]:
    profiles_by_id, modules_by_id = _lookup_maps()

    try:
        res = supabase.table("doubts").select("*").order("created_at", desc=True).execute()
        rows = res.data or []
    except Exception:
        try:
            res = supabase.table("doubts").select("*").execute()
            rows = res.data or []
        except Exception:
            rows = []

    formatted: list[dict] = []
    for r in rows:
        uid = str(r.get("user_id") or r.get("student_id") or "")
        mid = str(r.get("module_id") or "")
        profile = profiles_by_id.get(uid, {})
        mod = modules_by_id.get(mid, {})

        is_esc = (
            bool(r.get("is_escalated"))
            or bool(r.get("escalated"))
            or str(r.get("status") or "").strip().lower() == "escalated"
        )
        hod_reply = str(r.get("hod_reply") or "").strip()

        formatted.append(
            {
                "id": r.get("id"),
                "user_id": uid,
                "student_name": profile.get("full_name") or r.get("student_name") or "Student",
                "roll_number": profile.get("roll_number") or r.get("roll_number") or "ECE",
                "student_email": profile.get("email") or r.get("student_email") or "",
                "module_id": mid or None,
                "module_title": mod.get("title")
                or r.get("module_title")
                or "Module 1: Introduction to Quantum Theory and Technologies",
                "question": str(r.get("question") or r.get("doubt_text") or ""),
                "ai_answer": str(r.get("ai_answer") or ""),
                "hod_reply": hod_reply,
                "is_escalated": is_esc,
                "created_at": str(r.get("created_at") or ""),
            }
        )

    # Unreplied escalated doubts first (newest on top), then remaining doubts (newest on top)
    formatted.sort(
        key=lambda item: (
            1 if (item["is_escalated"] and not item["hod_reply"]) else 0,
            item["created_at"],
            _to_int(item.get("id")) or 0,
        ),
        reverse=True,
    )
    return formatted


def _fetch_all_questions() -> list[dict]:
    _, modules_by_id = _lookup_maps()
    try:
        res = supabase.table("questions").select("*").order("id", desc=True).execute()
        rows = res.data or []
    except Exception:
        try:
            res = supabase.table("questions").select("*").execute()
            rows = res.data or []
        except Exception:
            rows = []

    out: list[dict] = []
    for r in rows:
        mid = str(r.get("module_id") or "")
        mod = modules_by_id.get(mid, {})
        raw_opts = r.get("options")
        if isinstance(raw_opts, list) and raw_opts:
            opts = [str(x) for x in raw_opts]
        else:
            opts = [
                str(r[k])
                for k in ("option_a", "option_b", "option_c", "option_d")
                if r.get(k) is not None and str(r[k]).strip() != ""
            ]

        c_idx = _to_int(r.get("correct_option_index"))
        if c_idx is None:
            letter = str(r.get("correct_option") or "A").strip().upper()
            c_idx = LETTERS.index(letter) if letter in LETTERS else 0

        out.append(
            {
                "id": r.get("id"),
                "module_id": mid,
                "module_title": mod.get("title") or "Quantum Technologies",
                "question_text": str(r.get("question_text") or r.get("question") or ""),
                "options": opts,
                "correct_option_index": c_idx,
                "correct_option": LETTERS[c_idx] if 0 <= c_idx < 4 else "A",
            }
        )
    return out


def _fetch_all_scores() -> list[dict]:
    profiles_by_id, modules_by_id = _lookup_maps()
    try:
        res = supabase.table("quiz_attempts").select("*").order("created_at", desc=True).execute()
        rows = res.data or []
    except Exception:
        try:
            res = supabase.table("quiz_attempts").select("*").execute()
            rows = res.data or []
        except Exception:
            rows = []

    out: list[dict] = []
    for r in rows:
        uid = str(r.get("user_id") or "")
        mid = str(r.get("module_id") or "")
        profile = profiles_by_id.get(uid, {})
        mod = modules_by_id.get(mid, {})

        score = _to_int(r.get("score")) or 0
        total = _to_int(r.get("total_questions")) or 5
        pct = _to_int(r.get("percentage"))
        if pct is None:
            pct = round((score / total) * 100) if total > 0 else 0

        out.append(
            {
                "id": r.get("id"),
                "student_name": profile.get("full_name") or "Student",
                "roll_number": profile.get("roll_number") or "ECE",
                "student_email": profile.get("email") or "",
                "module_title": mod.get("title") or "Module Quiz",
                "score": score,
                "total_questions": total,
                "percentage": pct,
                "passed": bool(r.get("passed")) if r.get("passed") is not None else pct >= 80,
                "created_at": str(r.get("created_at") or ""),
            }
        )
    return out


@router.get("/dashboard")
@router.get("/overview")
def get_hod_dashboard(current_user: dict = Depends(_require_hod)):
    return {
        "doubts": _fetch_all_doubts(),
        "questions": _fetch_all_questions(),
        "scores": _fetch_all_scores(),
    }


@router.get("/doubts")
def get_hod_doubts(current_user: dict = Depends(_require_hod)):
    return _fetch_all_doubts()


@router.post("/doubts/{doubt_id}/reply")
@router.put("/doubts/{doubt_id}/reply")
def reply_to_doubt(
    doubt_id: str,
    payload: dict = Body(...),
    current_user: dict = Depends(_require_hod),
):
    reply_text = str(payload.get("hod_reply") or payload.get("reply") or "").strip()
    if not reply_text:
        raise HTTPException(status_code=400, detail="Reply cannot be empty.")

    existing = {}
    try:
        res = supabase.table("doubts").select("*").eq("id", str(doubt_id)).execute()
        if res.data:
            existing = res.data[0]
    except Exception:
        pass

    if not existing:
        raise HTTPException(status_code=404, detail="Doubt not found.")

    updated = False
    for candidate in (
        {"hod_reply": reply_text, "is_escalated": True, "status": "resolved"},
        {"hod_reply": reply_text, "is_escalated": True},
        {"hod_reply": reply_text},
    ):
        try:
            supabase.table("doubts").update(candidate).eq("id", str(doubt_id)).execute()
            updated = True
            break
        except Exception:
            continue

    if not updated:
        raise HTTPException(status_code=500, detail="Failed to save HOD reply.")

    profiles_by_id, modules_by_id = _lookup_maps()
    uid = str(existing.get("user_id") or existing.get("student_id") or "")
    mid = str(existing.get("module_id") or "")
    profile = profiles_by_id.get(uid, {})
    mod = modules_by_id.get(mid, {})

    _send_student_reply_email(
        student_email=str(profile.get("email") or ""),
        student_name=str(profile.get("full_name") or "Student"),
        module_title=str(mod.get("title") or "Quantum Technologies"),
        question=str(existing.get("question") or existing.get("doubt_text") or ""),
        hod_reply=reply_text,
    )

    return {"status": "replied", "id": doubt_id, "hod_reply": reply_text}


@router.get("/questions")
def get_hod_questions(current_user: dict = Depends(_require_hod)):
    return _fetch_all_questions()


@router.post("/questions")
def add_hod_question(payload: dict = Body(...), current_user: dict = Depends(_require_hod)):
    module_id = str(payload.get("module_id") or "").strip()
    q_text = str(payload.get("question_text") or payload.get("question") or "").strip()
    opts = payload.get("options") or [
        payload.get("option_a"),
        payload.get("option_b"),
        payload.get("option_c"),
        payload.get("option_d"),
    ]
    opts = [str(o).strip() for o in opts if o is not None and str(o).strip()]
    c_idx = _to_int(payload.get("correct_option_index"))
    if c_idx is None:
        letter = str(payload.get("correct_option") or "A").strip().upper()
        c_idx = LETTERS.index(letter) if letter in LETTERS else 0

    if not module_id or not q_text or len(opts) < 2:
        raise HTTPException(status_code=400, detail="Module, question text, and at least 2 options are required.")

    c_letter = LETTERS[c_idx] if 0 <= c_idx < 4 else "A"
    for candidate in (
        {
            "module_id": module_id,
            "question_text": q_text,
            "options": opts,
            "correct_option_index": c_idx,
            "is_approved": True,
        },
        {
            "module_id": module_id,
            "question": q_text,
            "option_a": opts[0],
            "option_b": opts[1] if len(opts) > 1 else "",
            "option_c": opts[2] if len(opts) > 2 else "",
            "option_d": opts[3] if len(opts) > 3 else "",
            "correct_option": c_letter,
            "is_approved": True,
        },
        {
            "module_id": module_id,
            "question": q_text,
            "option_a": opts[0],
            "option_b": opts[1] if len(opts) > 1 else "",
            "option_c": opts[2] if len(opts) > 2 else "",
            "option_d": opts[3] if len(opts) > 3 else "",
            "correct_option": c_letter,
        },
    ):
        try:
            res = supabase.table("questions").insert(candidate).execute()
            if res.data:
                return res.data[0]
        except Exception:
            continue

    raise HTTPException(status_code=500, detail="Could not save question.")


@router.delete("/questions/{question_id}")
def delete_hod_question(question_id: str, current_user: dict = Depends(_require_hod)):
    try:
        supabase.table("questions").delete().eq("id", str(question_id)).execute()
        return {"status": "deleted", "id": question_id}
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Failed to delete question: {exc}")


@router.get("/scores")
def get_hod_scores(current_user: dict = Depends(_require_hod)):
    return _fetch_all_scores()