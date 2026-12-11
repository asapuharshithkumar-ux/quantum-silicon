from typing import Optional
from fastapi import APIRouter, Body, Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from app.db import supabase
from app.auth import get_current_user

router = APIRouter()
optional_bearer = HTTPBearer(auto_error=False)


def _to_int(val, default=0):
    try:
        return int(val)
    except (TypeError, ValueError):
        return default


def _optional_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(optional_bearer),
) -> dict:
    if not credentials or not credentials.credentials:
        return {}
    try:
        return get_current_user(credentials)
    except Exception:
        return {}


def _fetch_module_lectures(mod: dict, module_id: str) -> list[dict]:
    embedded = mod.get("lectures")
    if isinstance(embedded, list) and embedded:
        return embedded

    for table_name in ("lectures", "module_lectures", "lessons", "videos"):
        try:
            res = supabase.table(table_name).select("*").eq("module_id", str(module_id)).execute()
            rows = res.data or []
            if rows:
                rows.sort(
                    key=lambda r: (
                        _to_int(r.get("order_index"), 999),
                        _to_int(r.get("lecture_number"), 999),
                        _to_int(r.get("id"), 999),
                        str(r.get("title") or ""),
                    )
                )
                return rows
        except Exception:
            continue

    video_url = (
        mod.get("youtube_url")
        or mod.get("video_url")
        or mod.get("lecture_url")
        or mod.get("url")
        or ""
    )
    return [
        {
            "id": str(mod.get("id") or module_id),
            "module_id": str(module_id),
            "title": mod.get("title") or "Module Lecture",
            "youtube_url": video_url,
            "video_url": video_url,
            "order_index": 1,
        }
    ]


def _get_watched_ids(uid: str, module_id: str) -> set[str]:
    done: set[str] = set()
    if not uid:
        return done

    for table_name in ("lecture_progress", "user_progress", "module_progress", "progress"):
        try:
            res = supabase.table(table_name).select("*").eq("user_id", uid).execute()
            for r in res.data or []:
                r_mid = r.get("module_id")
                if r_mid is not None and str(r_mid) != str(module_id):
                    continue
                is_done = (
                    r.get("is_watched") is True
                    or r.get("watched") is True
                    or r.get("is_completed") is True
                    or r.get("completed") is True
                    or str(r.get("status") or "").lower() in ("watched", "completed")
                    or (r.get("lecture_id") is not None and r.get("is_completed") is not False)
                )
                if is_done:
                    if r.get("lecture_id") is not None:
                        done.add(str(r["lecture_id"]))
                    if r.get("module_id") is not None:
                        done.add(str(r["module_id"]))
        except Exception:
            continue

    return done


def _save_watched_state(uid: str, module_id: str, lecture_id: str) -> bool:
    if not uid:
        return False

    for table_name in ("lecture_progress", "user_progress", "module_progress", "progress"):
        for payload in (
            {"user_id": uid, "module_id": str(module_id), "lecture_id": str(lecture_id), "is_watched": True, "is_completed": True},
            {"user_id": uid, "module_id": str(module_id), "lecture_id": str(lecture_id), "is_completed": True},
            {"user_id": uid, "module_id": str(module_id), "lecture_id": str(lecture_id), "completed": True},
            {"user_id": uid, "lecture_id": str(lecture_id), "is_completed": True},
            {"user_id": uid, "module_id": str(module_id), "is_completed": True},
        ):
            try:
                existing = supabase.table(table_name).select("*").eq("user_id", uid).execute()
                already = [
                    r for r in (existing.data or [])
                    if str(r.get("lecture_id") or r.get("module_id") or "") in (str(lecture_id), str(module_id))
                ]
                if already and already[0].get("id") is not None:
                    supabase.table(table_name).update(payload).eq("id", already[0]["id"]).execute()
                    return True
                supabase.table(table_name).insert(payload).execute()
                return True
            except Exception:
                continue

    return False


def _fetch_module_questions(module_id: str) -> list[dict]:
    try:
        res = supabase.table("questions").select("*").eq("module_id", str(module_id)).execute()
        return res.data or []
    except Exception:
        return []


@router.get("")
@router.get("/")
def list_modules(current_user: dict = Depends(_optional_user)):
    uid = str(current_user.get("id") or "")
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

    completed_mod_ids: set[str] = set()
    if uid:
        try:
            q_res = supabase.table("quiz_attempts").select("*").eq("user_id", uid).execute()
            for a in q_res.data or []:
                score = _to_int(a.get("score"), 0)
                total = _to_int(a.get("total_questions"), 5)
                pct = _to_int(a.get("percentage"), round((score / total) * 100) if total > 0 else 0)
                if a.get("passed") is True or pct >= 80:
                    if a.get("module_id") is not None:
                        completed_mod_ids.add(str(a["module_id"]))
        except Exception:
            pass

    enriched = []
    for m in rows:
        mid = str(m.get("id") or "")
        done = mid in completed_mod_ids
        enriched.append({**m, "is_completed": done, "completed": done})
    return enriched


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


@router.get("/{module_id}/lectures")
def get_module_lectures_endpoint(module_id: str, current_user: dict = Depends(_optional_user)):
    try:
        res = supabase.table("modules").select("*").eq("id", str(module_id)).execute()
        mod = res.data[0] if res.data else {"id": module_id}
    except Exception:
        mod = {"id": module_id}

    uid = str(current_user.get("id") or "")
    lectures = _fetch_module_lectures(mod, str(module_id))
    watched_ids = _get_watched_ids(uid, str(module_id))

    return [
        {
            **lec,
            "is_watched": bool(
                lec.get("is_watched")
                or lec.get("watched")
                or lec.get("is_completed")
                or str(lec.get("id") or "") in watched_ids
                or str(module_id) in watched_ids
            ),
            "is_completed": bool(
                lec.get("is_completed")
                or lec.get("is_watched")
                or str(lec.get("id") or "") in watched_ids
                or str(module_id) in watched_ids
            ),
        }
        for lec in lectures
    ]


@router.get("/{module_id}")
def get_module_detail(module_id: str, current_user: dict = Depends(_optional_user)):
    try:
        res = supabase.table("modules").select("*").eq("id", str(module_id)).execute()
        if not res.data:
            raise HTTPException(status_code=404, detail="Module not found.")
        mod = res.data[0]
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Failed to load module: {exc}")

    uid = str(current_user.get("id") or "")
    lectures = _fetch_module_lectures(mod, str(module_id))
    watched_ids = _get_watched_ids(uid, str(module_id))

    enriched_lectures = []
    for lec in lectures:
        lid = str(lec.get("id") or "")
        is_done = bool(
            lec.get("is_watched")
            or lec.get("watched")
            or lec.get("is_completed")
            or lid in watched_ids
            or str(module_id) in watched_ids
        )
        enriched_lectures.append(
            {
                **lec,
                "is_watched": is_done,
                "watched": is_done,
                "is_completed": is_done,
                "completed": is_done,
            }
        )

    questions = _fetch_module_questions(str(module_id))
    mod_watched = any(l["is_watched"] for l in enriched_lectures)

    return {
        **mod,
        "is_watched": mod_watched,
        "is_completed": mod_watched,
        "lectures": enriched_lectures,
        "completed_lecture_ids": list(watched_ids),
        "questions": questions,
    }


@router.post("/{module_id}/lectures/{lecture_id}/watch")
@router.post("/{module_id}/lectures/{lecture_id}/complete")
@router.put("/{module_id}/lectures/{lecture_id}/complete")
def mark_lecture_watched(
    module_id: str,
    lecture_id: str,
    current_user: dict = Depends(get_current_user),
):
    uid = str(current_user.get("id") or "")
    saved = _save_watched_state(uid, str(module_id), str(lecture_id))
    return {
        "status": "watched",
        "module_id": module_id,
        "lecture_id": lecture_id,
        "is_watched": True,
        "is_completed": True,
        "saved": saved,
    }


@router.post("/{module_id}/watch")
@router.post("/{module_id}/complete")
@router.put("/{module_id}/complete")
def mark_module_watched(
    module_id: str,
    payload: dict = Body(default={}),
    current_user: dict = Depends(get_current_user),
):
    uid = str(current_user.get("id") or "")
    lec_id = str((payload or {}).get("lecture_id") or module_id)
    saved = _save_watched_state(uid, str(module_id), lec_id)
    return {
        "status": "watched",
        "module_id": module_id,
        "is_watched": True,
        "is_completed": True,
        "saved": saved,
    }