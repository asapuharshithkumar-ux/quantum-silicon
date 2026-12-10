import os
from fastapi import APIRouter, Body, Depends, HTTPException
from supabase import create_client
from app.db import supabase
from app.auth import get_current_user

router = APIRouter()


def _fresh_auth_client():
    url = os.getenv("SUPABASE_URL", "")
    key = (
        os.getenv("SUPABASE_KEY")
        or os.getenv("SUPABASE_ANON_KEY")
        or os.getenv("SUPABASE_SERVICE_ROLE_KEY")
        or ""
    )
    if not url or not key:
        return supabase
    return create_client(url, key)


def _resolve_email(identifier: str) -> str:
    val = str(identifier or "").strip()
    if not val:
        return ""
    if "@" in val:
        return val.lower()

    # Look up email by roll number in profiles table
    try:
        res = supabase.table("profiles").select("email").ilike("roll_number", val).execute()
        if res.data and res.data[0].get("email"):
            return str(res.data[0]["email"]).strip().lower()
    except Exception:
        pass
    return val.lower()


def _get_or_create_profile(user_id: str, email: str, meta: dict | None = None) -> dict:
    meta = meta or {}
    try:
        res = supabase.table("profiles").select("*").eq("id", str(user_id)).execute()
        if res.data:
            profile = res.data[0]
            updates = {}
            if meta.get("full_name") and not profile.get("full_name"):
                updates["full_name"] = meta["full_name"]
            if meta.get("roll_number") and not profile.get("roll_number"):
                updates["roll_number"] = meta["roll_number"]
            if updates:
                supabase.table("profiles").update(updates).eq("id", str(user_id)).execute()
                profile.update(updates)
            return profile
    except Exception:
        pass

    new_profile = {
        "id": str(user_id),
        "email": email,
        "full_name": meta.get("full_name") or email.split("@")[0],
        "roll_number": meta.get("roll_number") or "",
        "role": meta.get("role") or "student",
    }
    try:
        supabase.table("profiles").insert(new_profile).execute()
    except Exception:
        pass
    return new_profile


@router.get("/me")
@router.get("/users/me")
@router.get("/profile")
def read_current_user(current_user: dict = Depends(get_current_user)):
    uid = str(current_user.get("id") or "")
    email = str(current_user.get("email") or "")
    profile = _get_or_create_profile(uid, email, current_user)
    return {**current_user, **profile}


@router.post("/send-otp")
@router.post("/otp/send")
@router.post("/request-otp")
@router.post("/send-code")
def send_gmail_otp(payload: dict = Body(...)):
    raw_id = payload.get("email") or payload.get("identifier") or ""
    email = _resolve_email(raw_id)
    if not email or "@" not in email:
        raise HTTPException(status_code=400, detail="Valid Gmail address is required.")

    client = _fresh_auth_client()
    try:
        client.auth.sign_in_with_otp(
            {
                "email": email,
                "options": {
                    "should_create_user": True,
                    "data": {
                        "full_name": payload.get("full_name") or "",
                        "roll_number": payload.get("roll_number") or "",
                        "role": payload.get("role") or "student",
                    },
                },
            }
        )
        return {"status": "sent", "message": f"8-digit OTP sent to {email}"}
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@router.post("/verify-otp")
@router.post("/otp/verify")
@router.post("/verify-code")
def verify_gmail_otp(payload: dict = Body(...)):
    email = _resolve_email(payload.get("email") or payload.get("identifier") or "")
    otp_code = str(
        payload.get("otp")
        or payload.get("code")
        or payload.get("token")
        or payload.get("otp_code")
        or ""
    ).strip()

    if not email or not otp_code:
        raise HTTPException(status_code=400, detail="Email and 8-digit OTP are required.")

    client = _fresh_auth_client()
    auth_res = None
    last_err = None

    for otp_type in ("email", "signup", "magiclink"):
        try:
            auth_res = client.auth.verify_otp(
                {"email": email, "token": otp_code, "type": otp_type}
            )
            if auth_res and auth_res.session:
                break
        except Exception as exc:
            last_err = exc
            continue

    if not auth_res or not auth_res.session or not auth_res.user:
        raise HTTPException(
            status_code=400,
            detail=str(last_err) if last_err else "Invalid or expired 8-digit OTP.",
        )

    user_meta = {
        **(auth_res.user.user_metadata or {}),
        "full_name": payload.get("full_name") or (auth_res.user.user_metadata or {}).get("full_name"),
        "roll_number": payload.get("roll_number") or (auth_res.user.user_metadata or {}).get("roll_number"),
    }
    profile = _get_or_create_profile(str(auth_res.user.id), email, user_meta)
    access_token = auth_res.session.access_token

    return {
        "access_token": access_token,
        "token": access_token,
        "token_type": "bearer",
        "user": profile,
        "profile": profile,
    }


@router.post("/login")
@router.post("/signin")
@router.post("/password-login")
@router.post("/login-password")
def password_login(payload: dict = Body(...)):
    identifier = (
        payload.get("email")
        or payload.get("identifier")
        or payload.get("roll_number")
        or payload.get("username")
        or ""
    )
    email = _resolve_email(identifier)
    password = str(payload.get("password") or "")

    if not email or not password:
        raise HTTPException(status_code=400, detail="Roll number/email and password are required.")

    client = _fresh_auth_client()
    try:
        auth_res = client.auth.sign_in_with_password({"email": email, "password": password})
    except Exception as exc:
        raise HTTPException(status_code=401, detail=str(exc))

    if not auth_res or not auth_res.session or not auth_res.user:
        raise HTTPException(status_code=401, detail="Invalid credentials.")

    profile = _get_or_create_profile(
        str(auth_res.user.id), email, auth_res.user.user_metadata or {}
    )
    access_token = auth_res.session.access_token

    return {
        "access_token": access_token,
        "token": access_token,
        "token_type": "bearer",
        "user": profile,
        "profile": profile,
    }


@router.post("/register")
@router.post("/signup")
def register_user(payload: dict = Body(...)):
    email = _resolve_email(payload.get("email") or "")
    password = str(payload.get("password") or "").strip()
    full_name = str(payload.get("full_name") or "").strip()
    roll_number = str(payload.get("roll_number") or "").strip()

    if not email:
        raise HTTPException(status_code=400, detail="Gmail address is required.")

    client = _fresh_auth_client()
    try:
        if password:
            res = client.auth.sign_up(
                {
                    "email": email,
                    "password": password,
                    "options": {
                        "data": {
                            "full_name": full_name,
                            "roll_number": roll_number,
                            "role": "student",
                        }
                    },
                }
            )
            token = res.session.access_token if res and res.session else None
            profile = (
                _get_or_create_profile(
                    str(res.user.id),
                    email,
                    {"full_name": full_name, "roll_number": roll_number, "role": "student"},
                )
                if res and res.user
                else {}
            )
            return {
                "status": "registered",
                "message": "Verification OTP sent to your Gmail.",
                "access_token": token,
                "token": token,
                "user": profile,
                "profile": profile,
            }

        client.auth.sign_in_with_otp(
            {
                "email": email,
                "options": {
                    "should_create_user": True,
                    "data": {
                        "full_name": full_name,
                        "roll_number": roll_number,
                        "role": "student",
                    },
                },
            }
        )
        return {"status": "sent", "message": f"8-digit OTP sent to {email}"}
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc))