from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
import jwt
from app.db import supabase

security = HTTPBearer(auto_error=False)


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(security),
) -> dict:
    if not credentials or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing or invalid Authorization header.",
        )

    token = credentials.credentials.strip()
    uid = ""
    email = ""
    meta: dict = {}

    try:
        user_res = supabase.auth.get_user(token)
        if user_res and user_res.user:
            uid = str(user_res.user.id)
            email = str(user_res.user.email or "")
            meta = dict(user_res.user.user_metadata or {})
    except Exception:
        try:
            decoded = jwt.decode(token, options={"verify_signature": False})
            uid = str(decoded.get("sub") or "")
            email = str(decoded.get("email") or "")
            meta = dict(decoded.get("user_metadata") or {})
        except Exception:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid or expired session token.",
            )

    if not uid:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Could not verify user from token.",
        )

    profile: dict = {}
    try:
        res = supabase.table("profiles").select("*").eq("id", uid).execute()
        if res.data:
            profile = res.data[0]
    except Exception:
        pass

    return {
        "id": uid,
        "email": email or profile.get("email", ""),
        "full_name": profile.get("full_name") or meta.get("full_name") or email.split("@")[0],
        "roll_number": profile.get("roll_number") or meta.get("roll_number") or "",
        "role": profile.get("role") or meta.get("role") or "student",
        **profile,
    }