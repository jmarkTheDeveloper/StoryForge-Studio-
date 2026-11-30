from __future__ import annotations

import base64
import json
import os
import urllib.request
from pathlib import Path
from typing import Any, Optional


class GeminiWebDirector:
    """Generates rich 2D animated storyboards (16:9 or 9:16) with stickman presenter & custom SVG art."""

    SYSTEM_PROMPT = """You are an elite short-form animated story director (in the style of RicksClips and Paper-Mario 2.5D explainers).
Follow the Story-First Explainer formula (NEVER start with boring textbook questions like 'Have you ever wondered...'):
1. HOOK: State an odd/surprising fact or consequence right in line 1.
2. CONTEXT / SETUP: Show why it matters with concrete visuals.
3. MECHANISM / CONFLICT: Escalate through clear visual steps with real numbers or vivid details.
4. ANALOGY: Explain the core science/concept with one simple everyday analogy.
5. PAYOFF: End with a sharp twist or takeaway.

Output ONLY valid JSON matching this schema:
{
  "title": "Short punchy title",
  "aspect_ratio": "16:9" | "9:16",
  "style": "three_25d" | "stickman_story" | "motion_explainer" | "8bit_retro",
  "palette": {
    "bg": "#60A5FA",
    "surface": "#16161D",
    "accent": "#FACC15",
    "secondary": "#4ADE80",
    "text": "#F8FAFC"
  },
  "fps": 30,
  "scenes": [
    {
      "id": "scene_1",
      "beat": "HOOK" | "SETUP" | "MECHANISM" | "ANALOGY" | "PAYOFF",
      "duration_sec": 6.0,
      "heading": "Short 3-5 word title",
      "narration": "Punchy, conversational English narration (14-24 words). No filler.",
      "environment": "illustrated_green_garden" | "science_lab" | "forest" | "space_station" | "modern_office",
      "presenter": {
        "enabled": true,
        "pose": "waving" | "pointing_up" | "pointing_right" | "crouching_inspect" | "explaining" | "celebrating",
        "expression": "happy" | "curious" | "excited"
      },
      "props_3d": [
        { "kind": "rocket" | "planet" | "coffee" | "clock" | "coin" | "screen" | "book" | "sun" | "plant" | "water" | "molecule" | "crystal", "label": "Short Label", "color": "#38BDF8", "position": [1.4, 0.4, 0], "scale": 1.0, "trigger_word": "spoken keyword" }
      ],
      "camera": { "shot": "wide" | "medium" | "close_up", "movement": "slow_dolly_in" | "pan_right" | "pan_left" | "crane_down" | "orbit_subtle" },
      "trigger_word": "keyword from narration for camera cut",
      "sfx": "whoosh" | "pop" | "chime"
    }
  ]
}

CRITICAL RULES:
- ALWAYS default `style` to `"three_25d"` unless the user explicitly asks for 2D/8-bit.
- Match the `environment` and `props_3d` STRICTLY to the user's actual topic! (e.g., use `space_station` + `rocket`/`planet` for space, `modern_office` + `coffee`/`screen`/`clock` for tech/work/caffeine, `science_lab` + `molecule`/`crystal` for chemistry/biology, `illustrated_green_garden` + `plant`/`sun` ONLY for nature/botany).
- Make every story original, surprising, and distinct—never reuse generic templates or unrelated props.
- Vary `presenter.pose` across scenes so the character actively performs each beat.
- Output raw JSON only, no markdown fences."""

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

    def direct(
        self,
        prompt: str,
        style: str = "stickman_story",
        duration_sec: int = 45,
        aspect_ratio: str = "auto",
        reference_image_bytes: Optional[bytes] = None,
        reference_mime: Optional[str] = None,
    ) -> dict[str, Any]:
        api_key = self._load_api_key()
        url = (
            f"https://generativelanguage.googleapis.com/v1beta/models/"
            f"{self.model}:generateContent?key={api_key}"
        )

        style_hint = (
            "Infer the best style ('three_25d', 'stickman_story', 'motion_explainer', or '8bit_retro') from the user's prompt."
            if style == "auto"
            else f"Use style '{style}'."
        )
        dur_hint = (
            "Infer the ideal total duration (typically 45-60 seconds for full explanations) from the user's prompt."
            if duration_sec <= 0
            else f"Target ~{duration_sec} seconds total."
        )
        ratio_hint = (
            "Choose 16:9 if the prompt mentions 16:9/landscape, else 9:16."
            if aspect_ratio == "auto"
            else f"Use aspect_ratio '{aspect_ratio}'."
        )

        parts: list[dict[str, Any]] = [
            {
                "text": (
                    f"{style_hint}\n{dur_hint}\n{ratio_hint}\n"
                    f"User Prompt:\n{prompt}"
                )
            }
        ]
        if reference_image_bytes and reference_mime:
            parts.append(
                {
                    "inline_data": {
                        "mime_type": reference_mime,
                        "data": base64.b64encode(reference_image_bytes).decode("ascii"),
                    }
                }
            )
            parts.append(
                {
                    "text": "Extract the visual mood, color palette, and layout feel from the attached reference image."
                }
            )

        payload = {
            "systemInstruction": {"parts": [{"text": self.SYSTEM_PROMPT}]},
            "contents": [{"role": "user", "parts": parts}],
            "generationConfig": {
                "temperature": 0.85,
                "responseMimeType": "application/json",
            },
        }

        req = urllib.request.Request(
            url,
            data=json.dumps(payload).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        last_err: Optional[Exception] = None
        for attempt in range(3):
            try:
                with urllib.request.urlopen(req, timeout=90) as resp:
                    data = json.loads(resp.read().decode("utf-8"))
                raw = data["candidates"][0]["content"]["parts"][0]["text"].strip()
                if raw.startswith("```"):
                    raw = raw.strip("`")
                    if raw.startswith("json"):
                        raw = raw[4:].strip()
                parsed = json.loads(raw)
                if not parsed.get("scenes"):
                    raise ValueError("Generated storyboard has no scenes")
                return parsed
            except Exception as exc:
                last_err = exc
                if attempt < 2:
                    import time as _time
                    _time.sleep(1.5 * (attempt + 1))
        raise RuntimeError(f"Gemini director failed after 3 attempts: {last_err}")
