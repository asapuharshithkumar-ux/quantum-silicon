from fastapi import APIRouter, Depends, HTTPException
from app.db import supabase
from app.auth import get_current_user

router = APIRouter()


def _to_int(val, default=0):
    try:
        return int(val)
    except (TypeError, ValueError):
        return default


@router.get("")
@router.get("/")
def list_modules():
    try:
        res = supabase.table("modules").select("*").execute()
        rows = res.data or []
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Failed to fetch modules: {exc}")

    rows.sort(
        key=lambda m: (
            _to_int(m.get("order_index"), 999),
            _to_int(m.get("unit_number"), 999),
            str(m.get("title") or ""),
        )
    )
    return rows


@router.get("/progress")
def get_my_module_progress(current_user: dict = Depends(get_current_user)):
    uid = str(current_user.get("id") or "")
    if not uid:
        return {"completed_module_ids": [], "attempts": []}

    try:
        res = supabase.table("quiz_attempts").select("*").eq("user_id", uid).execute()
        attempts = res.data or []
    except Exception:
        try:
            res = supabase.table("quiz_attempts").select("*").execute()
            attempts = [r for r in (res.data or []) if str(r.get("user_id") or "") == uid]
        except Exception:
            attempts = []

    completed_ids: list[str] = []
    for a in attempts:
        score = _to_int(a.get("score"), 0)
        total = _to_int(a.get("total_questions"), 5)
        pct = a.get("percentage")
        if pct is None:
            pct = round((score / total) * 100) if total > 0 else 0
        else:
            pct = _to_int(pct, 0)

        is_passed = bool(a.get("passed")) or pct >= 80
        mid = a.get("module_id")
        if is_passed and mid is not None and str(mid) not in completed_ids:
            completed_ids.append(str(mid))

    return {
        "completed_module_ids": completed_ids,
        "attempts": attempts,
    }


@router.get("/{module_id}")
def get_module_detail(module_id: str):
    try:
        res = supabase.table("modules").select("*").eq("id", str(module_id)).execute()
        if not res.data:
            raise HTTPException(status_code=404, detail="Module not found.")
        return res.data[0]
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Failed to load module: {exc}")