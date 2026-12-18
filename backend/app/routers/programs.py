from functools import lru_cache

from fastapi import APIRouter, HTTPException

from app.config import get_settings
from app.schemas.programs import Program, ProgramRegistry, load_program_registry

router = APIRouter(prefix="/api/programs", tags=["programs"])


@lru_cache(maxsize=1)
def get_program_registry() -> ProgramRegistry:
    """Load and cache the verified Kwara State program registry."""
    settings = get_settings()
    return load_program_registry(settings.programs_data_path)


@router.get("", response_model=ProgramRegistry)
def list_programs() -> ProgramRegistry:
    """Return the full verified Kwara State program registry."""
    return get_program_registry()


@router.get("/{program_id}", response_model=Program)
def get_program(program_id: str) -> Program:
    """Return a single verified Kwara State program by ID."""
    registry = get_program_registry()
    for program in registry.programs:
        if program.id == program_id:
            return program
    raise HTTPException(status_code=404, detail=f"Program '{program_id}' not found")
