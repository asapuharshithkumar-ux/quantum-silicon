import importlib
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.routers import modules, quiz, hod

app = FastAPI(title="Quantum Silicon API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount auth router (supports both app.routers.auth and app.auth)
for _auth_path in ("app.routers.auth", "app.auth"):
    try:
        _auth_mod = importlib.import_module(_auth_path)
        if hasattr(_auth_mod, "router"):
            app.include_router(_auth_mod.router)
            break
    except ModuleNotFoundError:
        continue

app.include_router(modules.router, prefix="/modules", tags=["Modules"])
app.include_router(quiz.router, prefix="/modules", tags=["Quiz"])
app.include_router(hod.router, prefix="/hod", tags=["HOD"])

# Mount doubts / help desk router without duplicating route prefixes
for _doubt_path in ("app.routers.doubts", "app.routers.help_desk"):
    try:
        _doubt_mod = importlib.import_module(_doubt_path)
        if hasattr(_doubt_mod, "router"):
            _prefix = "" if getattr(_doubt_mod.router, "prefix", "") else "/doubts"
            app.include_router(_doubt_mod.router, prefix=_prefix, tags=["Doubts"])
            break
    except ModuleNotFoundError:
        continue


@app.get("/")
def health_check():
    return {"status": "ok", "service": "Quantum Silicon API"}