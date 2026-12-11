from fastapi import FastAPI, Depends
from fastapi.middleware.cors import CORSMiddleware
from app.routers import auth, modules, quiz, hod, doubts
from app.auth import get_current_user
from app.db import supabase

app = FastAPI(title="Quantum Silicon API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def health_check():
    return {"status": "ok", "service": "Quantum Silicon API"}


@app.get("/me")
def get_me_root(current_user: dict = Depends(get_current_user)):
    uid = str(current_user.get("id") or "")
    email = str(current_user.get("email") or "")
    try:
        res = supabase.table("profiles").select("*").eq("id", uid).execute()
        if res.data:
            return {**current_user, **res.data[0]}
    except Exception:
        pass
    return {
        **current_user,
        "id": uid,
        "email": email,
        "full_name": current_user.get("full_name") or email.split("@")[0],
        "roll_number": current_user.get("roll_number") or "",
        "role": current_user.get("role") or "student",
    }


app.include_router(auth.router, prefix="/auth", tags=["Auth"])
app.include_router(auth.router, tags=["AuthRoot"])
app.include_router(modules.router, prefix="/modules", tags=["Modules"])
app.include_router(quiz.router, prefix="/modules", tags=["Quiz"])
app.include_router(hod.router, prefix="/hod", tags=["HOD"])
app.include_router(doubts.router, prefix="/doubts", tags=["Doubts"])
app.include_router(doubts.router, prefix="/help-desk", tags=["HelpDesk"])