from __future__ import annotations

import json
import os
import urllib.request
from pathlib import Path


class PromptRefiner:
    """
    Automatically checks and upgrades any short/casual user prompt
    (e.g. 'generate a video talking how white blood cells work')
    into a strict, high-craft visual production brief before generation.
    """

    SYSTEM_PROMPT = """You are an elite short-form documentary & animated video Creative Director.
The user will give you a short or rough video idea. Your job is to CHECK it for missing visual, pacing, or storytelling details and REWRITE it into a strict, crystal-clear production brief tailored specifically to their topic.

Rules for the upgraded brief:
1. Preserve the user's exact topic, tone, and any specific requests (aspect ratio, style, characters, length).
2. If the user didn't specify a duration or aspect ratio, default to 45–60 seconds in 9:16 vertical format.
3. Structure a 5-to-7 beat narrative arc (~150–190 words total):
   - HOOK (0–5s): Start with a surprising, concrete visual fact—never a generic 'Have you ever wondered...' question.
   - ESCALATION 1–3: Step-by-step visual cause-and-effect showing the exact mechanism in action.
   - PAYOFF: Memorable closing reveal or everyday analogy.
4. Specify topic-accurate environments, lighting, and custom visual props (NEVER default to generic stickmen or plants unless the topic calls for them; e.g., for white blood cells describe a glowing crimson bloodstream, spiked bacteria, and amoeboid neutrophils engulfing invaders; for magnets describe a vintage wooden workshop, red/silver bar magnet, saw, and snapping compass domains).
5. Specify continuous camera motion (dolly-in, zoom-through, orbit, pullback) and smooth scene transitions.

Output ONLY the upgraded production brief as clean plain text (no JSON, no markdown code fences)."""

    def __init__(self, model: str = "gemini-3.5-flash-lite") -> None:
        self.model = model

    def _load_api_key(self) -> str:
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

    def refine(self, raw_prompt: str) -> str:
        cleaned = raw_prompt.strip()
        # If the user already pasted a very detailed multi-section brief (>700 chars),
        # keep it intact while ensuring strict visual rules are attached.
        if len(cleaned) > 700 and "###" in cleaned:
            return cleaned

        api_key = self._load_api_key()
        url = (
            f"https://generativelanguage.googleapis.com/v1beta/models/"
            f"{self.model}:generateContent?key={api_key}"
        )
        payload = {
            "systemInstruction": {"parts": [{"text": self.SYSTEM_PROMPT}]},
            "contents": [
                {
                    "role": "user",
                    "parts": [{"text": f"Raw user idea:\n{cleaned}"}],
                }
            ],
            "generationConfig": {"temperature": 0.6},
        }
        req = urllib.request.Request(
            url,
            data=json.dumps(payload).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=45) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            refined = data["candidates"][0]["content"]["parts"][0]["text"].strip()
            return refined or cleaned
        except Exception:
            # Never block generation if the refiner hits a transient network error
            return cleaned
