from fastapi import APIRouter, Depends, Body
from app.db import supabase
from app.auth import get_current_user

router = APIRouter()

LETTERS = ("A", "B", "C", "D")

ANSWER_KEYS = (
    "correct_option_index",
    "correct_option",
    "correct_answer",
    "answer",
    "correct",
    "correct_choice",
    "answer_key",
)


def _fetch_quiz_rows(module_id: str) -> list[dict]:
    for table_name in ("questions", "quiz_questions", "module_questions", "quizzes"):
        try:
            res = supabase.table(table_name).select("*").eq("module_id", str(module_id)).execute()
            rows = res.data or []
            if rows:
                approved = [
                    r
                    for r in rows
                    if r.get("is_approved", True) is not False
                    and r.get("approved", True) is not False
                ]
                return sorted(approved if approved else rows, key=lambda x: x.get("order_index") or 0)
        except Exception:
            continue
    return []


def _fetch_attempts(user_id: str, module_id: str) -> list[dict]:
    for table_name in ("quiz_attempts", "attempts", "user_quiz_attempts"):
        for user_col in ("user_id", "student_id"):
            try:
                res = (
                    supabase.table(table_name)
                    .select("*")
                    .eq(user_col, str(user_id))
                    .eq("module_id", str(module_id))
                    .execute()
                )
                if res.data:
                    return sorted(res.data, key=lambda x: x.get("score", 0), reverse=True)
            except Exception:
                continue
    return []


def _normalize_option_letter(val, question: dict) -> str:
    if val is None:
        return ""

    # 0-indexed integer from correct_option_index (0 -> A, 1 -> B, 2 -> C, 3 -> D)
    if isinstance(val, int):
        return LETTERS[val] if 0 <= val < len(LETTERS) else ""

    raw = str(val).strip()
    if not raw:
        return ""

    upper = raw.upper()
    if upper in LETTERS:
        return upper

    if raw.isdigit():
        idx = int(raw)
        if 0 <= idx < len(LETTERS):
            return LETTERS[idx]

    for letter in LETTERS:
        if upper in (f"OPTION {letter}", f"OPTION_{letter}", f"OPT {letter}", f"{letter})", f"{letter}."):
            return letter

    # Match option text if stored as text
    opts = question.get("options")
    if isinstance(opts, list):
        for idx, opt_val in enumerate(opts):
            if idx < len(LETTERS) and str(opt_val).strip().lower() == raw.lower():
                return LETTERS[idx]

    for letter in LETTERS:
        opt_text = str(
            question.get(f"option_{letter.lower()}")
            or question.get(f"option{letter}")
            or ""
        ).strip()
        if opt_text and opt_text.lower() == raw.lower():
            return letter

    return upper


def _extract_correct_answer(question: dict) -> str:
    for key in ANSWER_KEYS:
        val = question.get(key)
        if val is not None and str(val).strip() != "":
            return _normalize_option_letter(val, question)
    return ""


def _extract_submitted_answer(answers_payload, question: dict, idx: int) -> str:
    qid = str(question.get("id", ""))
    raw_choice = ""

    if isinstance(answers_payload, dict):
        raw_choice = (
            answers_payload.get(qid)
            or answers_payload.get(str(idx))
            or answers_payload.get(f"q_{qid}")
            or ""
        )
    elif isinstance(answers_payload, list):
        for item in answers_payload:
            if isinstance(item, dict) and str(item.get("question_id") or item.get("id")) == qid:
                raw_choice = item.get("selected") or item.get("answer") or item.get("option") or ""
                break
        if not raw_choice and idx < len(answers_payload):
            entry = answers_payload[idx]
            raw_choice = entry.get("selected") or entry.get("answer") if isinstance(entry, dict) else entry

    return _normalize_option_letter(raw_choice, question)


@router.get("/{module_id}/quiz")
@router.get("/quiz/{module_id}")
def get_module_quiz(module_id: str, current_user: dict = Depends(get_current_user)):
    questions = _fetch_quiz_rows(module_id)
    attempts = _fetch_attempts(str(current_user["id"]), module_id)

    sanitized = []
    for q in questions:
        q_copy = dict(q)
        for k in ANSWER_KEYS:
            q_copy.pop(k, None)
        sanitized.append(q_copy)

    return {
        "module_id": module_id,
        "questions": sanitized,
        "attempts": attempts,
    }


@router.post("/{module_id}/quiz/submit")
@router.post("/quiz/{module_id}/submit")
def submit_module_quiz(
    module_id: str,
    payload: dict = Body(...),
    current_user: dict = Depends(get_current_user),
):
    user_id = str(current_user["id"])
    answers = payload.get("answers") if isinstance(payload, dict) else {}
    questions = _fetch_quiz_rows(module_id)

    score = 0
    total = len(questions)

    for idx, q in enumerate(questions):
        submitted = _extract_submitted_answer(answers, q, idx)
        correct = _extract_correct_answer(q)
        if submitted and correct and submitted == correct:
            score += 1

    for table_name in ("quiz_attempts", "attempts"):
        try:
            supabase.table(table_name).insert(
                {
                    "user_id": user_id,
                    "module_id": module_id,
                    "score": score,
                    "total_questions": total,
                }
            ).execute()
            break
        except Exception:
            try:
                supabase.table(table_name).insert(
                    {
                        "student_id": user_id,
                        "module_id": module_id,
                        "score": score,
                        "total_questions": total,
                    }
                ).execute()
                break
            except Exception:
                continue

    percentage = round((score / total) * 100) if total > 0 else 0
    return {
        "module_id": module_id,
        "score": score,
        "total_questions": total,
        "percentage": percentage,
        "passed": percentage >= 80,
    }