import json
from pathlib import Path

from pydantic import BaseModel, ConfigDict, Field, ValidationError


class EvalSummary(BaseModel):
    """Persisted summary of the 25-case Golden Evaluation Suite."""

    model_config = ConfigDict(extra="forbid")

    passed: int = Field(ge=0)
    total: int = Field(ge=1)
    pass_rate: str = Field(min_length=1)
    buckets: dict[str, str] = Field(default_factory=dict)


def write_eval_summary(
    path: Path,
    *,
    passed: int,
    total: int,
    buckets: dict[str, str],
) -> EvalSummary:
    """Write the Golden Eval Suite summary JSON to disk."""
    summary = EvalSummary(
        passed=passed,
        total=total,
        pass_rate=f"{passed}/{total}",
        buckets=buckets,
    )
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(
        json.dumps(summary.model_dump(), indent=2) + "\n",
        encoding="utf-8",
    )
    return summary


def read_eval_last_pass_rate(path: Path) -> str | None:
    """Read the last recorded Golden Eval pass rate, or return None if missing/invalid."""
    if not path.exists() or not path.is_file():
        return None
    try:
        raw = path.read_text(encoding="utf-8")
        summary = EvalSummary.model_validate_json(raw)
        return summary.pass_rate
    except (OSError, ValidationError, ValueError):
        return None
