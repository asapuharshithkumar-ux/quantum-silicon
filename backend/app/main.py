from fastapi import FastAPI, Depends
from fastapi.middleware.cors import CORSMiddleware
from app.auth import get_current_user
from app.routers import modules, quiz, doubts, hod

app = FastAPI(title="Quantum Silicon API")

app.add_middleware(app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_origin_regex=r"https://.*\.(vercel\.app|devtunnels\.ms)",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(modules.router, prefix="/modules", tags=["Modules"])
app.include_router(quiz.router, prefix="/modules", tags=["Quiz"])
app.include_router(doubts.router, prefix="/doubts", tags=["Doubts"])
app.include_router(hod.router, prefix="/hod", tags=["HOD"])

@app.get("/")
def health_check():
    return {"status": "ok", "service": "Quantum Silicon API"}

@app.get("/me")
def read_current_user(current_user: dict = Depends(get_current_user)):
    return current_user