from concurrent.futures import ThreadPoolExecutor
from fastapi import APIRouter, Depends, HTTPException
from app.db import supabase
from app.auth import get_current_user

router = APIRouter()

VIDEO_URL_KEYS = (
    "youtube_video_id",
    "youtube_url",
    "video_url",
    "embed_url",
    "youtube_link",
    "url",
    "link",
    "src",
    "youtube_id",
    "video_id",
)

PDF_URL_KEYS = (
    "pdf_url",
    "notes_url",
    "file_url",
    "document_url",
    "notes_pdf",
    "pdf_link",
    "attachment_url",
    "resource_url",
    "pdf",
    "url",
    "link",
    "storage_path",
    "file_path",
    "path",
)


def _fetch_table(table_name: str, eq_col: str | None = None, eq_val: str | None = None) -> list[dict]:
    try:
        q = supabase.table(table_name).select("*")
        if eq_col and eq_val is not None:
            q = q.eq(eq_col, eq_val)
        return q.execute().data or []
    except Exception:
        return []


def _fetch_user_progress(user_id: str) -> list[dict]:
    rows = _fetch_table("video_progress", "user_id", user_id)
    if not rows:
        rows = _fetch_table("video_progress", "student_id", user_id)
    return rows


def _extract_first(row: dict, keys: tuple[str, ...]) -> str:
    for k in keys:
        val = row.get(k)
        if val and isinstance(val, str) and val.strip():
            return val.strip()
    return ""


def _resolve_pdf_url(raw_path: str) -> str:
    val = str(raw_path or "").strip()
    if not val:
        return ""
    if val.startswith("http://") or val.startswith("https://") or val.startswith("/"):
        return val

    clean_rel = val.lstrip("/")
    for bucket_name in ("notes", "module-notes", "pdfs", "documents", "public"):
        object_path = clean_rel
        if object_path.startswith(f"{bucket_name}/"):
            object_path = object_path[len(bucket_name) + 1 :]
        try:
            signed = supabase.storage.from_(bucket_name).create_signed_url(object_path, 3600)
            if isinstance(signed, dict):
                s_url = signed.get("signedURL") or signed.get("signedUrl")
                if s_url:
                    return s_url
        except Exception:
            pass
        try:
            pub_url = supabase.storage.from_(bucket_name).get_public_url(object_path)
            if pub_url:
                return pub_url
        except Exception:
            continue

    return val


def _is_unit_one(mod: dict, videos: list[dict]) -> bool:
    if Number_or_none(mod.get("order_index")) == 1:
        return True
    mod_title = str(mod.get("title") or "").lower()
    if "introduction to quantum" in mod_title or "module 1" in mod_title:
        return True
    return any("introduction to quantum" in str(v.get("title") or "").lower() for v in videos)


def Number_or_none(val):
    try:
        return int(val)
    except (TypeError, ValueError):
        return None


def _fetch_all_notes(module_id: str, mod: dict, videos: list[dict]) -> list[dict]:
    collected: list[dict] = []
    seen_urls: set[str] = set()

    def _add_note(title: str, raw_url: str, row_id: str):
        resolved = _resolve_pdf_url(raw_url)
        if not resolved or resolved in seen_urls:
            return
        seen_urls.add(resolved)
        collected.append(
            {
                "id": row_id,
                "title": title,
                "resolved_pdf_url": resolved,
            }
        )

    for table_name in (
        "module_notes",
        "notes",
        "documents",
        "module_documents",
        "study_materials",
        "resources",
        "pdfs",
    ):
        rows = _fetch_table(table_name, "module_id", module_id)
        for idx, r in enumerate(rows):
            raw_pdf = _extract_first(r, PDF_URL_KEYS)
            if raw_pdf:
                title = (
                    r.get("title")
                    or r.get("file_name")
                    or r.get("name")
                    or f"Unit Study Notes {idx + 1} (PDF)"
                )
                _add_note(str(title), raw_pdf, str(r.get("id") or f"{table_name}-{idx}"))

    mod_pdf = _extract_first(mod, PDF_URL_KEYS)
    if mod_pdf:
        _add_note(f"{mod.get('title', 'Module')} — Syllabus Notes (PDF)", mod_pdf, f"mod-pdf-{module_id}")

    for idx, v in enumerate(videos):
        vid_pdf = _extract_first(v, ("pdf_url", "notes_url", "file_url", "document_url", "notes_pdf", "pdf"))
        if vid_pdf:
            _add_note(f"{v.get('title', f'Lecture {idx + 1}')} — Notes (PDF)", vid_pdf, f"vid-pdf-{v.get('id', idx)}")

    if not collected and _is_unit_one(mod, videos):
        _add_note("Unit 1 Reference Notes (PDF)", "/docs/module1_notes.pdf", f"unit1-default-{module_id}")

    return collected


@router.get("/")
def list_modules(current_user: dict = Depends(get_current_user)):
    user_id = str(current_user["id"])

    with ThreadPoolExecutor(max_workers=3) as pool:
        f_mods = pool.submit(_fetch_table, "modules")
        f_vids = pool.submit(_fetch_table, "videos")
        f_prog = pool.submit(_fetch_user_progress, user_id)

        mods = sorted(f_mods.result(), key=lambda x: x.get("order_index") or 0)
        videos = f_vids.result()
        progress = f_prog.result()

    completed_ids = {
        str(row["video_id"])
        for row in progress
        if row.get("completed", True) is not False
    }

    videos_by_mod: dict[str, list[str]] = {}
    for v in videos:
        mod_key = str(v.get("module_id", ""))
        videos_by_mod.setdefault(mod_key, []).append(str(v["id"]))

    result = []
    for m in mods:
        mod_id = str(m["id"])
        mod_vids = videos_by_mod.get(mod_id, [])
        total = len(mod_vids)
        done = sum(1 for vid in mod_vids if vid in completed_ids)
        result.append(
            {
                **m,
                "total_videos": total,
                "completed_videos": done,
                "quiz_unlocked": total > 0 and done >= total,
            }
        )

    return result


@router.get("/{module_id}")
def get_module_detail(module_id: str, current_user: dict = Depends(get_current_user)):
    user_id = str(current_user["id"])

    with ThreadPoolExecutor(max_workers=3) as pool:
        f_mod = pool.submit(_fetch_table, "modules", "id", module_id)
        f_vids = pool.submit(_fetch_table, "videos", "module_id", module_id)
        f_prog = pool.submit(_fetch_user_progress, user_id)

        mod_rows = f_mod.result()
        if not mod_rows:
            raise HTTPException(status_code=404, detail="Module not found")
        mod = mod_rows[0]

        vids = sorted(f_vids.result(), key=lambda x: x.get("order_index") or 0)
        progress = f_prog.result()

    notes = _fetch_all_notes(module_id, mod, vids)
    unit1 = _is_unit_one(mod, vids)

    completed_ids = {
        str(row["video_id"])
        for row in progress
        if row.get("completed", True) is not False
    }

    enriched_videos = []
    for v in vids:
        raw_vid_url = _extract_first(v, VIDEO_URL_KEYS)
        if not raw_vid_url and unit1:
            raw_vid_url = "8H5jdkVIpPc"
        enriched_videos.append(
            {
                **v,
                "resolved_video_url": raw_vid_url,
                "completed": str(v["id"]) in completed_ids,
            }
        )

    return {
        **mod,
        "module": mod,
        "videos": enriched_videos,
        "notes": notes,
    }


def _save_video_completion(user_id: str, video_id: str):
    existing = _fetch_user_progress(user_id)
    already_exists = any(str(row.get("video_id")) == str(video_id) for row in existing)

    if already_exists:
        try:
            supabase.table("video_progress").update({"completed": True}).eq("user_id", user_id).eq(
                "video_id", video_id
            ).execute()
        except Exception:
            pass
        return {"status": "completed", "video_id": video_id}

    try:
        supabase.table("video_progress").insert(
            {"user_id": user_id, "video_id": video_id, "completed": True}
        ).execute()
    except Exception:
        supabase.table("video_progress").insert(
            {"student_id": user_id, "video_id": video_id}
        ).execute()

    return {"status": "completed", "video_id": video_id}


@router.post("/videos/{video_id}/complete")
def complete_video(video_id: str, current_user: dict = Depends(get_current_user)):
    return _save_video_completion(str(current_user["id"]), video_id)


@router.post("/{module_id}/videos/{video_id}/complete")
def complete_module_video(
    module_id: str, video_id: str, current_user: dict = Depends(get_current_user)
):
    return _save_video_completion(str(current_user["id"]), video_id)