import json
import sqlite3
import threading
from collections.abc import Mapping
from pathlib import Path
from typing import Any

from pydantic import BaseModel, ConfigDict

from app.schemas.eligibility import CitizenProfile
from app.schemas.scam import LanguageCode

ALLOWED_PROFILE_FIELDS: frozenset[str] = frozenset(CitizenProfile.model_fields.keys()) - {
    "as_of_date"
}


class SessionState(BaseModel):
    """Ephemeral session state stored in SQLite (zero PII or image blobs)."""

    model_config = ConfigDict(extra="forbid")

    session_id: str
    language: LanguageCode
    profile: CitizenProfile
    turn_count: int = 0
    last_asked_slot: str | None = None


def _dedupe_str_list(values: list[str]) -> list[str]:
    seen: set[str] = set()
    result: list[str] = []
    for item in values:
        cleaned = str(item).strip()
        if not cleaned:
            continue
        key = cleaned.upper()
        if key not in seen:
            seen.add(key)
            result.append(cleaned)
    return result


def sanitize_profile_dict(raw: Mapping[str, Any]) -> dict[str, Any]:
    """Keep only allowed non-null CitizenProfile fields, stripping PII or unknown keys."""
    return {
        key: value
        for key, value in raw.items()
        if key in ALLOWED_PROFILE_FIELDS and value is not None
    }


def merge_citizen_profile(
    existing: CitizenProfile, updates: Mapping[str, Any]
) -> CitizenProfile:
    """Merge non-null sanitized updates onto an existing CitizenProfile."""
    clean_updates = sanitize_profile_dict(updates)
    merged = existing.model_dump(exclude_none=True)

    existing_owned = _dedupe_str_list(list(existing.docs_owned))
    existing_missing = _dedupe_str_list(list(existing.missing_docs))
    incoming_owned = clean_updates.pop("docs_owned", None)
    incoming_missing = clean_updates.pop("missing_docs", None)

    merged.update(clean_updates)

    if incoming_owned:
        new_owned_keys = {str(x).strip().upper() for x in incoming_owned if str(x).strip()}
        owned = _dedupe_str_list(existing_owned + list(incoming_owned))
        missing = [m for m in existing_missing if m.upper() not in new_owned_keys]
    else:
        owned = existing_owned
        missing = existing_missing

    if incoming_missing:
        new_missing_keys = {str(x).strip().upper() for x in incoming_missing if str(x).strip()}
        if not incoming_owned:
            owned = [o for o in owned if o.upper() not in new_missing_keys]
        missing = _dedupe_str_list(missing + list(incoming_missing))
        owned_keys = {o.upper() for o in owned}
        missing = [m for m in missing if m.upper() not in owned_keys]

    # Keep doc lists consistent with explicit boolean flags
    flag_doc_map = (
        ("has_nin", "NIN"),
        ("has_bank_account", "BVN"),
        ("has_cac", "CAC"),
        ("has_kwasrra_id", "KWASRRA"),
    )
    for flag, label in flag_doc_map:
        val = clean_updates.get(flag)
        if val is True:
            if label.upper() not in {o.upper() for o in owned}:
                owned.append(label)
            missing = [m for m in missing if m.upper() != label.upper()]
        elif val is False:
            owned = [o for o in owned if o.upper() != label.upper()]
            if label.upper() not in {m.upper() for m in missing}:
                missing.append(label)

    merged["docs_owned"] = owned
    merged["missing_docs"] = missing
    return CitizenProfile.model_validate(merged)


class SessionStore:
    """Ephemeral SQLite-backed session store storing non-PII slot state."""

    def __init__(self, db_path: Path | str) -> None:
        self._is_memory = str(db_path) == ":memory:"
        self._db_path = Path(db_path) if not self._is_memory else Path(":memory:")
        self._lock = threading.Lock()
        self._conn: sqlite3.Connection | None = None

        if self._is_memory:
            self._conn = sqlite3.connect(":memory:", check_same_thread=False)
            self._ensure_schema(self._conn)
        else:
            self._db_path.parent.mkdir(parents=True, exist_ok=True)
            with sqlite3.connect(self._db_path) as conn:
                self._ensure_schema(conn)

    @staticmethod
    def _ensure_schema(conn: sqlite3.Connection) -> None:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS sessions (
                session_id TEXT PRIMARY KEY,
                language TEXT NOT NULL,
                profile_json TEXT NOT NULL,
                turn_count INTEGER NOT NULL DEFAULT 0,
                last_asked_slot TEXT
            )
            """
        )
        columns = {
            row[1]
            for row in conn.execute("PRAGMA table_info(sessions)").fetchall()
        }
        if "last_asked_slot" not in columns:
            conn.execute("ALTER TABLE sessions ADD COLUMN last_asked_slot TEXT")
        conn.commit()

    def _connect(self) -> sqlite3.Connection:
        if self._is_memory:
            if self._conn is None:
                self._conn = sqlite3.connect(":memory:", check_same_thread=False)
                self._ensure_schema(self._conn)
            return self._conn
        conn = sqlite3.connect(self._db_path)
        self._ensure_schema(conn)
        return conn

    def get_session(self, session_id: str) -> SessionState | None:
        """Load session state by ID, or return None if not found."""
        with self._lock:
            conn = self._connect()
            try:
                row = conn.execute(
                    "SELECT session_id, language, profile_json, turn_count, last_asked_slot "
                    "FROM sessions WHERE session_id = ?",
                    (session_id,),
                ).fetchone()
            finally:
                if not self._is_memory:
                    conn.close()

        if row is None:
            return None

        raw_profile = json.loads(row[2])
        profile = CitizenProfile.model_validate(sanitize_profile_dict(raw_profile))
        return SessionState(
            session_id=row[0],
            language=row[1],
            profile=profile,
            turn_count=int(row[3]),
            last_asked_slot=row[4] if len(row) > 4 else None,
        )

    def save_session(self, state: SessionState) -> SessionState:
        """Persist sanitized session state (zero PII, zero binary media)."""
        clean_profile = CitizenProfile.model_validate(
            sanitize_profile_dict(state.profile.model_dump(exclude_none=True))
        )
        profile_json = json.dumps(clean_profile.model_dump(exclude_none=True))

        with self._lock:
            conn = self._connect()
            try:
                conn.execute(
                    """
                    INSERT INTO sessions (
                        session_id, language, profile_json, turn_count, last_asked_slot
                    )
                    VALUES (?, ?, ?, ?, ?)
                    ON CONFLICT(session_id) DO UPDATE SET
                        language = excluded.language,
                        profile_json = excluded.profile_json,
                        turn_count = excluded.turn_count,
                        last_asked_slot = excluded.last_asked_slot
                    """,
                    (
                        state.session_id,
                        state.language,
                        profile_json,
                        state.turn_count,
                        state.last_asked_slot,
                    ),
                )
                conn.commit()
            finally:
                if not self._is_memory:
                    conn.close()

        return SessionState(
            session_id=state.session_id,
            language=state.language,
            profile=clean_profile,
            turn_count=state.turn_count,
            last_asked_slot=state.last_asked_slot,
        )

    def delete_session(self, session_id: str) -> None:
        """Delete a single session from the store."""
        with self._lock:
            conn = self._connect()
            try:
                conn.execute("DELETE FROM sessions WHERE session_id = ?", (session_id,))
                conn.commit()
            finally:
                if not self._is_memory:
                    conn.close()

    def clear(self) -> None:
        """Remove all sessions from the store."""
        with self._lock:
            conn = self._connect()
            try:
                conn.execute("DELETE FROM sessions")
                conn.commit()
            finally:
                if not self._is_memory:
                    conn.close()

    def close(self) -> None:
        """Close persistent in-memory SQLite connection if open."""
        with self._lock:
            if self._conn is not None:
                self._conn.close()
                self._conn = None
