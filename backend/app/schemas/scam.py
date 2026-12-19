from datetime import date
from pathlib import Path
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

LanguageCode = Literal["en", "yo", "pcm"]
ScamVerdict = Literal[
    "SCAM_HIGH_RISK",
    "SUSPICIOUS",
    "VERIFIED_OFFICIAL",
    "UNVERIFIED_PROCEED_WITH_CAUTION",
]
RuleSeverity = Literal["HIGH", "MEDIUM", "LOW"]


class ClosedProgramClaim(BaseModel):
    """Rule detecting false 'still open' claims for a closed Kwara State program."""

    model_config = ConfigDict(extra="forbid")

    program_id: str = Field(min_length=1)
    closed_date: date
    keywords: list[str] = Field(min_length=1)
    open_claim_patterns: list[str] = Field(min_length=1)


class ScamPatternRule(BaseModel):
    """Deterministic regex-based fraud signature rule from data/scam_rules.json."""

    model_config = ConfigDict(extra="forbid")

    code: str = Field(min_length=1)
    severity: RuleSeverity
    weight: int = Field(ge=0)
    patterns: list[str] = Field(min_length=1)
    detail: str = Field(min_length=1)


class ScoringThresholds(BaseModel):
    """Risk score cutoffs mapping deterministic scores to verdicts."""

    model_config = ConfigDict(extra="forbid")

    scam_high_risk_min_score: int = Field(ge=0, le=100)
    suspicious_min_score: int = Field(ge=0, le=100)


class LocalizedWarningText(BaseModel):
    """Localized citizen-facing warning templates in English, Yorùbá, and Pidgin."""

    model_config = ConfigDict(extra="forbid")

    en: str = Field(min_length=1)
    yo: str = Field(min_length=1)
    pcm: str = Field(min_length=1)


class ScamRulesConfig(BaseModel):
    """Top-level configuration loaded from data/scam_rules.json."""

    model_config = ConfigDict(extra="forbid")

    schema_version: str = Field(min_length=1)
    last_updated: date
    official_domains_allowlist: list[str] = Field(min_length=1)
    official_domain_suffixes: list[str] = Field(min_length=1)
    url_shorteners: list[str] = Field(min_length=1)
    high_risk_tlds: list[str] = Field(min_length=1)
    government_impersonation_keywords: list[str] = Field(min_length=1)
    closed_program_claims: list[ClosedProgramClaim] = Field(default_factory=list)
    rules: list[ScamPatternRule] = Field(default_factory=list)
    scoring_thresholds: ScoringThresholds
    localized_warnings: dict[ScamVerdict, LocalizedWarningText]


class ScamCheckRequest(BaseModel):
    """Request contract for POST /api/scam/check."""

    model_config = ConfigDict(extra="forbid")

    message_text: str | None = None
    language: LanguageCode = "en"
    as_of_date: date | None = None


class TriggeredRule(BaseModel):
    """Single deterministic scam rule triggered during analysis."""

    model_config = ConfigDict(extra="forbid")

    code: str = Field(min_length=1)
    severity: RuleSeverity
    detail: str = Field(min_length=1)


class ScamCheckResponse(BaseModel):
    """Response contract for POST /api/scam/check."""

    model_config = ConfigDict(extra="forbid")

    verdict: ScamVerdict
    risk_score: int = Field(ge=0, le=100)
    extracted_urls: list[str] = Field(default_factory=list)
    triggered_rules: list[TriggeredRule] = Field(default_factory=list)
    localized_warning: str
    safe_alternative_urls: list[str] = Field(default_factory=list)
    audio_url: str | None = None
    english_gloss: str | None = None


def load_scam_rules(path: Path) -> ScamRulesConfig:
    """Load and strictly validate data/scam_rules.json from disk."""
    raw_json = path.read_text(encoding="utf-8")
    return ScamRulesConfig.model_validate_json(raw_json)
