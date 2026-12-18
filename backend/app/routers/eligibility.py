from fastapi import APIRouter

from app.engines.eligibility import evaluate_eligibility
from app.routers.programs import get_program_registry
from app.schemas.eligibility import CitizenProfile, EligibilityMatchResponse

router = APIRouter(prefix="/api/eligibility", tags=["eligibility"])


@router.post("/match", response_model=EligibilityMatchResponse)
def match_eligibility(profile: CitizenProfile) -> EligibilityMatchResponse:
    """Deterministically match a CitizenProfile against verified Kwara programs."""
    registry = get_program_registry()
    return evaluate_eligibility(profile, registry)
