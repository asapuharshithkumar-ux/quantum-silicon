from fastapi import APIRouter, Depends, Body, HTTPException
from app.db import supabase
from app.auth import get_current_user

router = APIRouter()

LETTERS = ("A", "B", "C", "D")


def _safe_select(table_name: str) -> list[dict]:
    try:
        res = supabase.table(table_name).select("*").execute()
        return res.data or []
    except Exception:
        return []


def _first_non_empty_table(candidates: tuple[str, ...]) -> tuple[str, list[dict]]:
    for name in candidates:
        rows = _safe_select(name)
        if rows:
            return name, rows
    return candidates[0], []


def _get_user_map() -> dict[str, dict]:
    users: dict[str, dict] = {}
    for table_name in ("profiles", "users", "students"):
        for row in _safe_select(table_name):
            uid = str(row.get("id") or row.get("user_id") or "")
            if uid:
                users[uid] = row
    return users


def _get_module_map() -> dict[str, str]:
    mods: dict[str, str] = {}
    for m in _safe_select("modules"):
        mid = str(m.get("id") or "")
        if mid:
            mods[mid] = m.get("title") or f"Module {m.get('order_index', '')}"
    return mods


def _normalize_question(q: dict, mod_map: dict[str, str]) -> dict:
    raw_opts = q.get("options")
    opts_list: list[str] = []

    if isinstance(raw_opts, list):
        opts_list = [str(x) for x in raw_opts]
    else:
        for letter in LETTERS:
            val = q.get(f"option_{letter.lower()}") or q.get(f"option{letter}")
            if val is not None:
                opts_list.append(str(val))

    correct_idx = q.get("correct_option_index")
    correct_letter = ""
    if isinstance(correct_idx, int) and 0 <= correct_idx < len(LETTERS):
        correct_letter = LETTERS[correct_idx]
    elif q.get("correct_option"):
        correct_letter = str(q["correct_option"]).strip().upper()
    elif q.get("correct_answer"):
        correct_letter = str(q["correct_answer"]).strip().upper()

    mid = str(q.get("module_id") or "")
    return {
        "id": q.get("id"),
        "module_id": mid,
        "module_title": mod_map.get(mid, "Module 1"),
        "question_text": q.get("question_text") or q.get("question") or "",
        "options": opts_list,
        "correct_option": correct_letter,
        "is_approved": bool(q.get("is_approved", True)),
        "created_at": q.get("created_at"),
    }


def _normalize_doubt(d: dict, user_map: dict[str, dict], mod_map: dict[str, str]) -> dict:
    uid = str(d.get("user_id") or d.get("student_id") or "")
    mid = str(d.get("module_id") or "")
    student = user_map.get(uid, {})

    hod_reply = (
        d.get("hod_reply")
        or d.get("reply")
        or d.get("faculty_reply")
        or d.get("admin_reply")
        or ""
    )
    status = str(d.get("status") or "").lower()
    is_escalated = bool(
        d.get("is_escalated")
        or d.get("escalated")
        or status in ("escalated", "pending_hod", "open")
    )

    return {
        "id": d.get("id"),
        "student_name": student.get("full_name") or d.get("student_name") or "Student",
        "roll_number": student.get("roll_number") or d.get("roll_number") or "",
        "module_title": mod_map.get(mid, d.get("module_title") or "General / Unit 1"),
        "question": d.get("question") or d.get("doubt_text") or d.get("query") or d.get("message") or "",
        "ai_answer": d.get("ai_answer") or d.get("ai_response") or d.get("bot_reply") or "",
        "hod_reply": hod_reply,
        "is_escalated": is_escalated and not bool(hod_reply),
        "created_at": d.get("created_at"),
    }


def _normalize_score(s: dict, user_map: dict[str, dict], mod_map: dict[str, str]) -> dict:
    uid = str(s.get("user_id") or s.get("student_id") or "")
    mid = str(s.get("module_id") or "")
    student = user_map.get(uid, {})
    score = int(s.get("score") or 0)
    total = int(s.get("total_questions") or s.get("total") or 0)
    pct = round((score / total) * 100) if total > 0 else 0

    return {
        "id": s.get("id"),
        "student_name": student.get("full_name") or "Student",
        "roll_number": student.get("roll_number") or "",
        "module_title": mod_map.get(mid, "Module 1"),
        "score": score,
        "total_questions": total,
        "percentage": pct,
        "passed": pct >= 80,
        "created_at": s.get("created_at"),
    }


@router.get("/dashboard")
def get_hod_dashboard(current_user: dict = Depends(get_current_user)):
    user_map = _get_user_map()
    mod_map = _get_module_map()

    _, raw_doubts = _first_non_empty_table(
        ("doubts", "student_doubts", "help_desk_doubts", "help_desk_queries", "help_desk")
    )
    _, raw_questions = _first_non_empty_table(
        ("questions", "quiz_questions", "module_questions")
    )
    _, raw_scores = _first_non_empty_table(
        ("quiz_attempts", "attempts", "student_scores")
    )

    doubts = [_normalize_doubt(d, user_map, mod_map) for d in raw_doubts]
    doubts.sort(key=lambda x: (not x["is_escalated"], str(x.get("created_at") or "")), reverse=False)

    questions = [_normalize_question(q, mod_map) for q in raw_questions]
    scores = [_normalize_score(s, user_map, mod_map) for s in raw_scores]
    scores.sort(key=lambda x: str(x.get("created_at") or ""), reverse=True)

    return {
        "doubts": doubts,
        "questions": questions,
        "scores": scores,
        "modules": _safe_select("modules"),
    }


@router.get("/doubts")
def list_hod_doubts(current_user: dict = Depends(get_current_user)):
    return get_hod_dashboard(current_user)["doubts"]


@router.post("/doubts/{doubt_id}/reply")
@router.put("/doubts/{doubt_id}/reply")
def reply_to_doubt(
    doubt_id: str,
    payload: dict = Body(...),
    current_user: dict = Depends(get_current_user),
):
    reply_text = str(payload.get("reply") or payload.get("hod_reply") or "").strip()
    if not reply_text:
        raise HTTPException(status_code=400, detail="Reply message cannot be empty.")

    for table_name in ("doubts", "student_doubts", "help_desk_doubts", "help_desk_queries", "help_desk"):
        existing = _safe_select(table_name)
        if not any(str(r.get("id")) == str(doubt_id) for r in existing):
            continue

        for update_data in (
            {"hod_reply": reply_text, "is_escalated": False, "status": "resolved"},
            {"hod_reply": reply_text, "is_escalated": False},
            {"hod_reply": reply_text},
            {"reply": reply_text},
        ):
            try:
                supabase.table(table_name).update(update_data).eq("id", doubt_id).execute()
                return {"status": "replied", "id": doubt_id, "hod_reply": reply_text}
            except Exception:
                continue

    raise HTTPException(status_code=404, detail="Doubt record not found in Supabase.")


@router.get("/questions")
def list_hod_questions(current_user: dict = Depends(get_current_user)):
    return get_hod_dashboard(current_user)["questions"]


@router.post("/questions/{question_id}/approve")
@router.put("/questions/{question_id}/approve")
def toggle_question_approval(
    question_id: str,
    payload: dict = Body(default={}),
    current_user: dict = Depends(get_current_user),
):
    for table_name in ("questions", "quiz_questions", "module_questions"):
        rows = _safe_select(table_name)
        match = next((r for r in rows if str(r.get("id")) == str(question_id)), None)
        if not match:
            continue

        new_state = (
            bool(payload["is_approved"])
            if isinstance(payload, dict) and "is_approved" in payload
            else not bool(match.get("is_approved", True))
        )
        supabase.table(table_name).update({"is_approved": new_state}).eq("id", question_id).execute()
        return {"id": question_id, "is_approved": new_state}

    raise HTTPException(status_code=404, detail="Question not found.")


@router.post("/questions")
def create_hod_question(
    payload: dict = Body(...),
    current_user: dict = Depends(get_current_user),
):
    module_id = payload.get("module_id")
    question_text = str(payload.get("question_text") or "").strip()
    options = payload.get("options") or []
    correct_idx = int(payload.get("correct_option_index", 0))

    if not module_id or not question_text or len(options) < 2:
        raise HTTPException(status_code=400, detail="Module, question text, and options are required.")

    res = (
        supabase.table("questions")
        .insert(
            {
                "module_id": module_id,
                "question_text": question_text,
                "options": options,
                "correct_option_index": correct_idx,
                "is_approved": True,
            }
        )
        .execute()
    )
    return {"status": "created", "question": (res.data or [{}])[0]}


@router.get("/scores")
def list_hod_scores(current_user: dict = Depends(get_current_user)):
    return get_hod_dashboard(current_user)["scores"]