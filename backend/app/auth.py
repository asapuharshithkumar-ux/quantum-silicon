import time
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from app.db import supabase

security = HTTPBearer()

# Cache validated tokens for 60 seconds to avoid repeated Supabase Auth round-trips
_USER_CACHE: dict[str, tuple[float, dict]] = {}
_CACHE_TTL_SECONDS = 60

def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)) -> dict:
    token = credentials.credentials
    now = time.time()

    cached = _USER_CACHE.get(token)
    if cached and (now - cached[0]) < _CACHE_TTL_SECONDS:
        return cached[1]

    try:
        user_response = supabase.auth.get_user(token)
        if not user_response or not user_response.user:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token")
        auth_user = user_response.user
        user_id = auth_user.id
    except Exception:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Could not validate credentials")

    profile_res = supabase.table("profiles").select("*").eq("id", user_id).execute()
    if profile_res.data:
        profile = profile_res.data[0]
        _USER_CACHE[token] = (now, profile)
        return profile

    meta = auth_user.user_metadata or {}
    email_prefix = (auth_user.email or "student").split("@")[0].upper()
    new_profile = {
        "id": user_id,
        "full_name": meta.get("full_name") or email_prefix,
        "roll_number": meta.get("roll_number") or email_prefix,
        "role": "student",
    }

    inserted = supabase.table("profiles").upsert(new_profile, on_conflict="id").execute()
    if not inserted.data:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Failed to initialize profile")

    profile = inserted.data[0]
    _USER_CACHE[token] = (now, profile)
    return profile

def require_hod(current_user: dict = Depends(get_current_user)) -> dict:
    if current_user.get("role") != "hod":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="HOD access required")
    return current_user