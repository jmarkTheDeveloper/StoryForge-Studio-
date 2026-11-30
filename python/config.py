from __future__ import annotations

import os
from functools import lru_cache
from pathlib import Path


@lru_cache(maxsize=1)
def get_gemini_api_key() -> str:
    """Single source of truth for GEMINI_API_KEY (cached, no repeated disk reads)."""
    key = os.environ.get("GEMINI_API_KEY", "").strip()
    if key:
        return key
    env_path = Path(".env")
    if env_path.exists():
        for line in env_path.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if line.startswith("GEMINI_API_KEY="):
                val = line.split("=", 1)[1].strip().strip('"').strip("'")
                if val:
                    return val
    raise RuntimeError("GEMINI_API_KEY not found in environment or .env")


def is_veo_enabled() -> bool:
    """Opt-in flag for paid Gemini Veo cloud clips (avoids wasted 403/billing calls)."""
    val = os.environ.get("ENABLE_VEO", "").strip().lower()
    if val in {"1", "true", "yes"}:
        return True
    env_path = Path(".env")
    if env_path.exists():
        for line in env_path.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if line.startswith("ENABLE_VEO="):
                v = line.split("=", 1)[1].strip().strip('"').strip("'").lower()
                return v in {"1", "true", "yes"}
    return False
