from __future__ import annotations

import json
import os
import subprocess
import time
import urllib.request
from pathlib import Path
from typing import Any, Optional


class CodeGenDirector:
    """
    Claude-Edit style Code-Generation Agent (inspired by webturtles18/ai-video-generator):
    Generates bespoke Remotion + Three.js/SVG TypeScript code specifically for the user's prompt,
    then runs a `tsc --noEmit` validation + self-repair loop so any custom props/scenes
    (magnets, saws, compass needles, vintage workshops, etc.) actually render cleanly.
    """

    SYSTEM_PROMPT = """You are a senior Remotion + React + SVG/Canvas/Three.js motion graphics engineer.
Given ANY user video prompt, output ONLY valid JSON with two fields:
{
  "title": "Short video title",
  "aspect_ratio": "9:16" | "16:9",
  "fps": 30,
  "scenes": [
    { "id": "s1", "duration_sec": 6.0, "narration": "Exact spoken narration for this beat." }
  ],
  "tsx_code": "Full valid TypeScript React component code"
}

STRICT RULES FOR `tsx_code`:
1. Export a React component named `CustomGeneratedScene`:
   `export const CustomGeneratedScene: React.FC<{ timings?: Array<{ words: Array<{ word: string; start_ms: number; end_ms: number }> }> }> = ({ timings = [] }) => { ... };`
2. Import ONLY from `"react"` and `"remotion"` (`AbsoluteFill`, `interpolate`, `spring`, `useCurrentFrame`, `useVideoConfig`).
   DO NOT import external packages, CSS files, or local images that do not exist.
3. Build RICH, CUSTOM, BESPOKE visual artwork directly matching EVERY detail of the user's prompt using detailed layered `<svg>` vector illustrations (with `<defs>` linear/radial gradients, soft drop shadows, wood grain, metallic shading, animated camera zoom/pan via `interpolate`, `spring` motion, animated props, articulated characters, and kinetic particle/field-line effects!).
4. Compute `totalFrames` and active scene index from `useCurrentFrame()` and `fps` so every beat transitions smoothly with a subtle crossfade/flash, and render a crisp synced karaoke subtitle bar at the bottom using `timings[activeSceneIdx]?.words`.
5. Zero TypeScript errors under strict mode (`tsconfig.json` strict: true). Type every parameter explicitly!
6. Output raw JSON only, no markdown fences."""

    def __init__(self, studio_dir: Path, model: str = "gemini-3.5-flash-lite") -> None:
        self.studio_dir = studio_dir
        self.model = model
        self.target_tsx = studio_dir / "src" / "remotion" / "CustomGeneratedScene.tsx"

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

    def _call_gemini(self, messages: list[dict[str, Any]]) -> dict[str, Any]:
        api_key = self._load_api_key()
        url = (
            f"https://generativelanguage.googleapis.com/v1beta/models/"
            f"{self.model}:generateContent?key={api_key}"
        )
        payload = {
            "systemInstruction": {"parts": [{"text": self.SYSTEM_PROMPT}]},
            "contents": messages,
            "generationConfig": {
                "temperature": 0.65,
                "responseMimeType": "application/json",
            },
        }
        req = urllib.request.Request(
            url,
            data=json.dumps(payload).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=120) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        raw = data["candidates"][0]["content"]["parts"][0]["text"].strip()
        if raw.startswith("```"):
            raw = raw.strip("`")
            if raw.startswith("json"):
                raw = raw[4:].strip()
        return json.loads(raw)

    def _typecheck(self) -> tuple[bool, str]:
        npx_bin = "npx.cmd" if os.name == "nt" else "npx"
        res = subprocess.run(
            [npx_bin, "tsc", "--noEmit"],
            cwd=str(self.studio_dir),
            capture_output=True,
            text=True,
        )
        return res.returncode == 0, (res.stdout + "\n" + res.stderr).strip()

    def generate_and_verify(self, prompt: str, max_repairs: int = 2) -> dict[str, Any]:
        messages: list[dict[str, Any]] = [
            {
                "role": "user",
                "parts": [
                    {
                        "text": (
                            "Write a bespoke, richly illustrated Remotion TSX composition and narration script "
                            "for this exact prompt:\n\n" + prompt
                        )
                    }
                ],
            }
        ]

        last_err = ""
        for attempt in range(max_repairs + 1):
            result = self._call_gemini(messages)
            tsx_code = (result.get("tsx_code") or "").strip()
            if not tsx_code or "CustomGeneratedScene" not in tsx_code:
                last_err = "Generated tsx_code missing `export const CustomGeneratedScene`"
            else:
                self.target_tsx.write_text(tsx_code, encoding="utf-8")
                ok, tsc_out = self._typecheck()
                if ok:
                    return result
                last_err = tsc_out[:1800]

            if attempt < max_repairs:
                messages.append({"role": "model", "parts": [{"text": json.dumps(result)}]})
                messages.append(
                    {
                        "role": "user",
                        "parts": [
                            {
                                "text": (
                                    f"TypeScript check failed with:\n{last_err}\n\n"
                                    "Fix all TypeScript errors in `tsx_code` and return the complete valid JSON."
                                )
                            }
                        ],
                    }
                )
                time.sleep(1.0)

        raise RuntimeError(f"Code-Gen TSX failed TypeScript verification:\n{last_err}")
