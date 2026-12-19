import os
from functools import lru_cache
from pathlib import Path

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

REPO_ROOT = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    """Application settings loaded safely from the repo-root .env file."""

    model_config = SettingsConfigDict(
        env_file=REPO_ROOT / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    gemini_api_key: str = Field(default="", repr=False)
    yarngpt_api_key: str = Field(default="", repr=False)
    yarngpt_voice_id: str = "adaora"
    demo_safe_mode: bool = False
    app_env: str = "development"
    programs_data_path: Path = REPO_ROOT / "data" / "kwara_programs.json"
    scam_rules_data_path: Path = REPO_ROOT / "data" / "scam_rules.json"
    demo_fixtures_path: Path = REPO_ROOT / "data" / "demo_fixtures" / "demo_payloads.json"
    eval_summary_path: Path = REPO_ROOT / "data" / "eval_summary.json"
    session_db_path: Path = Field(
        default_factory=lambda: Path("/tmp/ephemeral_sessions.sqlite3")
        if os.environ.get("VERCEL") == "1"
        else REPO_ROOT / "backend" / "ephemeral_sessions.sqlite3"
    )
    gemini_model: str = "gemini-2.5-flash"
    gemini_timeout_seconds: float = 10.0
    yarngpt_timeout_seconds: float = 6.0
    static_audio_dir: Path = REPO_ROOT / "frontend" / "public" / "audio"
    tts_disk_cache_dir: Path = Field(
        default_factory=lambda: Path("/tmp/iranlowo_tts_cache")
        if os.environ.get("VERCEL") == "1"
        else REPO_ROOT / "frontend" / "public" / "audio" / "cache"
    )
    cors_origins: list[str] = Field(
        default_factory=lambda: [
            "http://localhost:5173",
            "http://127.0.0.1:5173",
            "http://localhost:4173",
            "http://127.0.0.1:4173",
        ]
    )
    cors_extra_origins: str = ""
    cors_origin_regex: str | None = r"^https://[a-zA-Z0-9-]+\.vercel\.app$"


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Return cached application settings."""
    return Settings()
