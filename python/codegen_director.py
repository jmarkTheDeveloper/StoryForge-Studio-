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

    SYSTEM_PROMPT = """You are a senior motion-graphics director building viral Vox / Kurzgesagt / RicksClips Remotion videos.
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
      "image_prompt": "Detailed visual scene description for an AI illustrator (subject, lighting, angle, environment, mood, concrete physical props — NO text in the image)."
    }
  ],
  "tsx_code": "Full valid TypeScript React component code"
}

STRICT RULES FOR `tsx_code`:
1. Export `CustomGeneratedScene`:
   `export const CustomGeneratedScene: React.FC<HybridSceneProps> = ({ timings = [], sceneImages = [], sceneDurations = [] }) => { ... };`
2. Import ONLY from `"react"`, `"remotion"`, and `"./MotionKit"`:
   `import { AbsoluteFill, useVideoConfig } from "remotion";`
   `import { AnimatedFlowDiagram, CalloutBadge, IllustratedSceneBackdrop, KaraokeSubtitleBar, KineticHeader, ParticleField, SceneTransitionVeil, useSceneClock, type HybridSceneProps } from "./MotionKit";`
3. Use `const { activeIdx, localFrame, activeDurFrames } = useSceneClock(sceneDurations.length ? sceneDurations : [6, 6, 6, 6, 6], fps);`
4. NEVER hand-draw crude stickmen or ugly primitive SVG characters! Instead, for EVERY scene compose:
   - `<IllustratedSceneBackdrop imageUrl={sceneImages[activeIdx]} localFrame={localFrame} durFrames={activeDurFrames} cameraMove={...} gradientFallback={[...]} />` (vary `cameraMove` across `"zoom_in"`, `"pan_right"`, `"zoom_out"`, `"pan_left"`)
   - `<ParticleField localFrame={localFrame} color={...} direction={...} count={16} />`
   - `<KineticHeader beat={...} title={...} localFrame={localFrame} accent={...} />`
   - Topic-specific `<CalloutBadge ... />` (1-2 per scene with concise labels & sublabels positioned cleanly between y="38%" and y="62%") OR `<AnimatedFlowDiagram steps={[...]} localFrame={localFrame} durFrames={activeDurFrames} accent={...} />` on mechanism/process beats!
   - `<KaraokeSubtitleBar words={timings[activeIdx]?.words || []} localFrame={localFrame} accent={...} />`
   - `<SceneTransitionVeil activeIdx={activeIdx} localFrame={localFrame} />`
5. Pick a cohesive, vibrant accent color palette matching the topic (e.g. amber/cyan for magnets, emerald/gold for photosynthesis, crimson/cyan for white blood cells).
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
