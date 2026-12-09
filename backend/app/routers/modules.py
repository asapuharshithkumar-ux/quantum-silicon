from fastapi import APIRouter, Depends, HTTPException
from app.auth import get_current_user
from app.db import supabase

router = APIRouter()

@router.get("/")
def list_modules(current_user: dict = Depends(get_current_user)):
    modules_res = supabase.table("modules").select("*").order("order_index").execute()
    modules = modules_res.data or []

    videos_res = supabase.table("videos").select("id, module_id").execute()
    videos = videos_res.data or []

    progress_res = (
        supabase.table("video_progress")
        .select("video_id")
        .eq("student_id", current_user["id"])
        .eq("completed", True)
        .execute()
    )
    completed_ids = {row["video_id"] for row in (progress_res.data or [])}

    for mod in modules:
        mod_videos = [v for v in videos if v["module_id"] == mod["id"]]
        total = len(mod_videos)
        done = sum(1 for v in mod_videos if v["id"] in completed_ids)
        mod["total_videos"] = total
        mod["completed_videos"] = done
        mod["quiz_unlocked"] = total > 0 and done == total

    return modules

@router.get("/{module_id}")
def get_module_detail(module_id: str, current_user: dict = Depends(get_current_user)):
    mod_res = supabase.table("modules").select("*").eq("id", module_id).execute()
    if not mod_res.data:
        raise HTTPException(status_code=404, detail="Module not found")

    module = mod_res.data[0]

    videos_res = (
        supabase.table("videos")
        .select("*")
        .eq("module_id", module_id)
        .order("order_index")
        .execute()
    )
    videos = videos_res.data or []

    progress_res = (
        supabase.table("video_progress")
        .select("video_id")
        .eq("student_id", current_user["id"])
        .eq("completed", True)
        .execute()
    )
    completed_ids = {row["video_id"] for row in (progress_res.data or [])}

    for v in videos:
        v["completed"] = v["id"] in completed_ids

    materials_res = (
        supabase.table("materials")
        .select("*")
        .eq("module_id", module_id)
        .execute()
    )
    materials = materials_res.data or []

    for mat in materials:
        signed = supabase.storage.from_("module-pdfs").create_signed_url(
            mat["storage_path"], 3600
        )
        mat["signed_url"] = signed.get("signedURL") or signed.get("signedUrl")

    quiz_unlocked = len(videos) > 0 and all(v["completed"] for v in videos)

    return {
        "module": module,
        "videos": videos,
        "materials": materials,
        "quiz_unlocked": quiz_unlocked,
    }

@router.post("/videos/{video_id}/complete")
def mark_video_complete(video_id: str, current_user: dict = Depends(get_current_user)):
    video_res = supabase.table("videos").select("id").eq("id", video_id).execute()
    if not video_res.data:
        raise HTTPException(status_code=404, detail="Video not found")

    supabase.table("video_progress").upsert(
        {
            "student_id": current_user["id"],
            "video_id": video_id,
            "completed": True,
        },
        on_conflict="student_id,video_id",
    ).execute()

    return {"status": "completed", "video_id": video_id}