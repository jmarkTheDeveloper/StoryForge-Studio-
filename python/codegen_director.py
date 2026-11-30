from __future__ import annotations

import json
import os
import subprocess
import time
import urllib.request
from pathlib import Path
from typing import Any

from python.config import get_gemini_api_key


class CodeGenDirector:
    """
    Hybrid Pro Code-Generation Agent:
    Uses Gemini to write bespoke Remotion TSX that composes real AI-illustrated
    scene artwork (`sceneImages[activeIdx]`) with our studio-grade `./MotionKit`
    component library (2.5D Ken Burns parallax, kinetic headers, glowing callouts,
    animated flow diagrams, ambient particles, exposure transitions, karaoke captions),
    validated with `tsc --noEmit` + automatic self-repair.
    """

    SYSTEM_PROMPT = """You are a senior motion-graphics director building viral @RicksClips3000 2.5D-characters-in-a-3D-world Remotion Shorts.
Given ANY user prompt, output ONLY valid JSON with these exact fields:
{
  "title": "Short punchy video title",
  "aspect_ratio": "9:16" | "16:9",
  "fps": 30,
  "scenes": [
    {
      "id": "s1",
      "beat": "HOOK" | "SETUP" | "MECHANISM" | "TWIST" | "PAYOFF",
      "heading": "Short 2-5 word punchy headline",
      "duration_sec": 6.0,
      "narration": "Exact punchy spoken narration for this beat (12-22 words).",
      "image_prompt": "Detailed 3D Blender room/environment description for this beat (glossy panels, consoles, lighting, props, camera angle — MUST be an EMPTY 3D set with NO people, NO characters, NO text)."
    }
  ],
  "tsx_code": "Full valid TypeScript React component code"
}

STRICT RULES FOR `tsx_code`:
1. Export `CustomGeneratedScene`:
   `export const CustomGeneratedScene: React.FC<HybridSceneProps> = ({ timings = [], sceneImages = [], sceneDurations = [] }) => { ... };`
2. Import ONLY from `"react"`, `"remotion"`, and `"./MotionKit"`:
   `import { AbsoluteFill, useVideoConfig } from "remotion";`
   `import { AnimatedFlowDiagram, CalloutBadge, IllustratedSceneBackdrop, KineticHeader, ParticleField, RicksCaptionBar, RicksCastStage, SceneTransitionVeil, useSceneClock, type HybridSceneProps, type RicksCharacterSpec } from "./MotionKit";`
3. Use `const { activeIdx, localFrame, activeDurFrames } = useSceneClock(sceneDurations.length ? sceneDurations : [6, 6, 6, 6, 6], fps);`
4. ACHIEVE THE AUTHENTIC @RicksClips3000 LOOK IN EVERY SCENE:
   - Background: `<IllustratedSceneBackdrop imageUrl={sceneImages[activeIdx]} localFrame={localFrame} durFrames={activeDurFrames} cameraMove={...} roomTheme={"spacecraft" | "workshop" | "science_lab" | "nature" | "microscopic"} />` (ALWAYS set `roomTheme` matching the topic AND vary `cameraMove` across `"zoom_in"`, `"pan_right"`, `"zoom_out"`, `"pan_left"`!).
   - Expressive 2.5D Cast: Keep 2–3 recurring characters with CONSISTENT shirts, hats (`"captain" | "goggles" | "messy_hair" | "beanie" | "lab_hair" | "none"`), and badges across scenes using `<RicksCastStage characters={...} localFrame={localFrame} words={timings[activeIdx]?.words || []} />`! Vary their `expression` (`"skeptical" | "shocked" | "smirk" | "happy" | "annoyed"`), `pose` (`"explaining" | "pointing" | "shocked" | "crossed" | "holding"`), `prop` (`"magnet" | "clipboard" | "drink" | "beaker" | "magnifying" | "none"`), and set `speaking: true` on the active narrator!
   - Position characters cleanly in the middle/lower-middle (`yPercent: 64` to `70`, `xPercent: 24, 52, 78`, `scale: 0.95` to `1.15`).
   - Add `<CalloutBadge ... />` (placed cleanly near `y="28%"` to `y="38%"` so it never covers characters!) or `<AnimatedFlowDiagram ... />` on schematic/explainer beats, plus subtle `<ParticleField ... />`.
   - Use `<RicksCaptionBar words={timings[activeIdx]?.words || []} localFrame={localFrame} />` for authentic bold white thick-black-outlined 1–2 word captions!
   - Include `<SceneTransitionVeil activeIdx={activeIdx} localFrame={localFrame} />`.
5. NEVER hand-draw crude `<svg>` characters or stickmen — ALWAYS use `<RicksCastStage>`!
6. Zero TypeScript errors under strict mode (`tsconfig.json` strict: true). Type every variable/array explicitly!
7. Output raw JSON only, no markdown fences."""

    def __init__(
        self,
        studio_dir: Path,
        models: tuple[str, ...] = ("gemini-3.5-flash", "gemini-3.5-flash-lite"),
    ) -> None:
        self.studio_dir = studio_dir
        self.models = models
        self.target_tsx = studio_dir / "src" / "remotion" / "CustomGeneratedScene.tsx"

    def _call_gemini(self, messages: list[dict[str, Any]]) -> dict[str, Any]:
        api_key = get_gemini_api_key()
        last_exc: Exception | None = None

        for model in self.models:
            url = (
                f"https://generativelanguage.googleapis.com/v1beta/models/"
                f"{model}:generateContent?key={api_key}"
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
            try:
                with urllib.request.urlopen(req, timeout=75) as resp:
                    data = json.loads(resp.read().decode("utf-8"))
                raw = data["candidates"][0]["content"]["parts"][0]["text"].strip()
                if raw.startswith("```"):
                    raw = raw.strip("`")
                    if raw.startswith("json"):
                        raw = raw[4:].strip()
                return json.loads(raw)
            except Exception as exc:
                print(f"[CodeGenDirector] model {model} failed: {exc}", flush=True)
                last_exc = exc

        raise RuntimeError(f"All Gemini CodeGen models failed: {last_exc}")

    def _typecheck(self) -> tuple[bool, str]:
        npx_bin = "npx.cmd" if os.name == "nt" else "npx"
        res = subprocess.run(
            [npx_bin, "tsc", "--noEmit"],
            cwd=str(self.studio_dir),
            capture_output=True,
            text=True,
            timeout=60,
        )
        return res.returncode == 0, (res.stdout + "\n" + res.stderr).strip()

    def generate_and_verify(self, prompt: str, max_repairs: int = 2) -> dict[str, Any]:
        messages: list[dict[str, Any]] = [
            {
                "role": "user",
                "parts": [
                    {
                        "text": (
                            "Create a high-craft 5-scene Hybrid Pro Remotion video (with rich `image_prompt` "
                            "for each scene and clean `./MotionKit` TSX composition) for:\n\n" + prompt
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
