from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(title="Quantum Silicon API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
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