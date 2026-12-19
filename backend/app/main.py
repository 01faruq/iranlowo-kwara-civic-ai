from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.routers.documents import router as documents_router
from app.routers.eligibility import router as eligibility_router
from app.routers.intake import router as intake_router
from app.routers.pack import router as pack_router
from app.routers.programs import get_program_registry
from app.routers.programs import router as programs_router
from app.routers.scam import router as scam_router
from app.routers.tts import router as tts_router
from app.schemas.programs import HealthResponse
from app.services.eval_reporter import read_eval_last_pass_rate

app = FastAPI(title="Iranlowo — Kwara Civic AI Assistant", version="0.1.0")

_settings = get_settings()
_extra_origins = [
    origin.strip().rstrip("/")
    for origin in _settings.cors_extra_origins.split(",")
    if origin.strip()
]
_all_origins = list(dict.fromkeys([*_settings.cors_origins, *_extra_origins]))

app.add_middleware(
    CORSMiddleware,
    allow_origins=_all_origins,
    allow_origin_regex=_settings.cors_origin_regex,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(programs_router)
app.include_router(eligibility_router)
app.include_router(scam_router)
app.include_router(intake_router)
app.include_router(documents_router)
app.include_router(pack_router)
app.include_router(tts_router)


@app.get("/api/health", response_model=HealthResponse, tags=["health"])
def health_check() -> HealthResponse:
    """Return service health, loaded program count, and demo safe mode status."""
    settings = get_settings()
    registry = get_program_registry()
    return HealthResponse(
        status="ok",
        programs_loaded=len(registry.programs),
        demo_safe_mode=settings.demo_safe_mode,
        eval_last_pass_rate=read_eval_last_pass_rate(settings.eval_summary_path),
    )
