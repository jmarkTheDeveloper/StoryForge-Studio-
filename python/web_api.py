from __future__ import annotations

import asyncio
import json
import os
import re
import shutil
import subprocess
import time
from pathlib import Path
from typing import Any, Optional

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from python.codegen_director import CodeGenDirector
from python.config import is_veo_enabled
from python.director import GeminiWebDirector
from python.edge_tts_provider import EdgeTTSProvider
from python.image_generator import SceneIllustrationProvider
from python.prompt_refiner import PromptRefiner
from python.sfx import ProceduralSfxGenerator
from python.veo_provider import VeoVideoProvider


class RenderPlanRequest(BaseModel):
    plan: dict[str, Any]
    voice: str = "en-US-AndrewNeural"
    trim_silence: bool = True


class WebStudioService:
    """OOP coordinator for the Matte-Dark StoryForge Web Studio."""

    def __init__(self, root_dir: Path) -> None:
        self.root_dir = root_dir
        self.studio_dir = root_dir / "studio"
        self.output_dir = root_dir / "output" / "studio"
        self.uploads_dir = root_dir / "output" / "uploads"
        self.sfx_dir = root_dir / "assets" / "sfx"
        self.bgm_dir = root_dir / "assets" / "bgm"
        self.ai_videos_dir = Path(os.environ.get("USERPROFILE", str(Path.home()))) / "Videos" / "AI Videos"
        self.ffmpeg_bin = self._resolve_ffmpeg()

        self.output_dir.mkdir(parents=True, exist_ok=True)
        self.uploads_dir.mkdir(parents=True, exist_ok=True)
        self.bgm_dir.mkdir(parents=True, exist_ok=True)
        self.ai_videos_dir.mkdir(parents=True, exist_ok=True)
        self.sfx_files = ProceduralSfxGenerator(self.sfx_dir).ensure_all()

    def _resolve_ffmpeg(self) -> str:
        local = self.root_dir / "tools" / "ffmpeg" / "bin" / "ffmpeg.exe"
        if local.exists():
            return str(local)
        return "ffmpeg"

    def _slugify(self, text: str) -> str:
        slug = re.sub(r"[^A-Za-z0-9]+", "_", text).strip("_")
        return slug[:48] or f"story_{int(time.time())}"

    async def synthesize_with_timings(
        self, plan: dict[str, Any], project_dir: Path, voice: str
    ) -> list[dict[str, Any]]:
        audio_dir = project_dir / "audio"
        audio_dir.mkdir(parents=True, exist_ok=True)
        provider = EdgeTTSProvider(voice=voice, rate="+4%")

        timings: list[dict[str, Any]] = []
        for idx, scene in enumerate(plan.get("scenes", [])):
            narration = (scene.get("narration") or "").strip()
            if not narration:
                timings.append(
                    {"scene_id": f"scene_{idx:02d}", "audio_path": "", "audio_url": "", "words": []}
                )
                continue
            res = await provider.synthesize_scene(f"scene_{idx:02d}", narration, audio_dir)
            d = res.to_dict()
            d["audio_url"] = f"/media/studio/{project_dir.name}/audio/{res.audio_path.name}"
            # Speech-safe duration sync so scene transitions never cut mid-word
            if res.words:
                speech_sec = (res.words[-1].end_ms / 1000.0) + 0.35
                scene["duration_sec"] = round(max(2.5, min(18.0, speech_sec)), 2)
            timings.append(d)
        return timings

    def _ensure_remotion_bundle(self, npx_bin: str) -> Path:
        """Builds the Remotion Webpack bundle once and reuses it to eliminate 30s re-bundling."""
        bundle_dir = self.studio_dir / "remotion-bundle"
        if (bundle_dir / "index.html").exists():
            return bundle_dir
        res = subprocess.run(
            [npx_bin, "remotion", "bundle", "src/remotion/index.ts", "--out-dir", str(bundle_dir)],
            cwd=str(self.studio_dir),
            capture_output=True,
            text=True,
        )
        if res.returncode != 0:
            raise RuntimeError(f"Remotion bundle failed:\n{res.stderr}\n{res.stdout}")
        return bundle_dir

    def _detect_fast_concurrency(self) -> int:
        # Cap headless Chromium workers to 2-3 on 15GB/integrated-GPU laptops to avoid RAM spikes
        cores = os.cpu_count() or 4
        return max(2, min(3, cores // 4))

    def _prune_old_projects(self, keep_latest: int = 10) -> None:
        """Prevents unbounded disk growth in output/studio/ while keeping Videos/AI Videos intact."""
        try:
            dirs = sorted(
                [p for p in self.output_dir.iterdir() if p.is_dir()],
                key=lambda p: p.stat().st_mtime,
                reverse=True,
            )
            for stale in dirs[keep_latest:]:
                shutil.rmtree(stale, ignore_errors=True)
        except Exception:
            pass

    def render_fast_rust(
        self, plan: dict[str, Any], voice: str, project_dir: Path
    ) -> Optional[dict[str, str]]:
        """Uses the native Rust CartoonDocumentaryRenderer for ~6-12s 1080x1920 MP4 exports."""
        rust_bin = self.root_dir / "target" / "release" / (
            "storyforge.exe" if os.name == "nt" else "storyforge"
        )
        if not rust_bin.exists():
            return None

        rust_scenes = []
        for idx, sc in enumerate(plan.get("scenes", [])):
            pres = sc.get("presenter") or {}
            objs = [
                {
                    "type": p.get("kind", "molecule"),
                    "action": "active",
                    "label": p.get("label"),
                    "color": p.get("color"),
                }
                for p in (sc.get("props_3d") or [])
            ]
            cam = sc.get("camera")
            cam_spec = (
                cam
                if isinstance(cam, dict)
                else {"shot": "medium", "movement": "slow_dolly_in"}
            )
            rust_scenes.append(
                {
                    "id": sc.get("id") or f"scene_{idx}",
                    "duration_sec": float(sc.get("duration_sec", 5.0)),
                    "beat": sc.get("beat"),
                    "heading": sc.get("heading"),
                    "narration": sc.get("narration"),
                    "environment": sc.get("environment") or "illustrated_green_garden",
                    "character": {
                        "id": "main_presenter",
                        "pose": pres.get("pose", "explaining"),
                        "expression": pres.get("expression", "explaining"),
                    },
                    "objects": objs,
                    "camera": cam_spec,
                    "trigger_word": sc.get("trigger_word"),
                }
            )

        rust_sb = {
            "title": plan.get("title", "StoryForge Video"),
            "style": "documentary",
            "fps": int(plan.get("fps", 30)),
            "scenes": rust_scenes,
        }
        sb_path = project_dir / "rust_storyboard.json"
        sb_path.write_text(json.dumps(rust_sb, indent=2), encoding="utf-8")

        res = subprocess.run(
            [
                str(rust_bin),
                "render",
                str(sb_path),
                "--out",
                str(project_dir),
                "--tts",
                "edge",
                "--voice",
                voice,
            ],
            cwd=str(self.root_dir),
            capture_output=True,
            text=True,
            timeout=120,
        )
        if res.returncode != 0:
            raise RuntimeError(f"Rust native render failed:\n{res.stderr}\n{res.stdout}")

        final_mp4 = project_dir / "output.mp4"
        if not final_mp4.exists():
            return None

        slug = self._slugify(plan.get("title", "story"))
        dest = self.ai_videos_dir / f"{slug}.mp4"
        return {
            "project_mp4": f"/media/studio/{project_dir.name}/output.mp4",
            "ai_videos_path": str(dest),
        }

    def render_remotion_and_mix(
        self, plan: dict[str, Any], timings: list[dict[str, Any]], project_dir: Path
    ) -> dict[str, str]:
        props_path = project_dir / "props.json"
        props_path.write_text(
            json.dumps({"plan": plan, "timings": timings}, indent=2),
            encoding="utf-8",
        )

        silent_mp4 = project_dir / "silent.mp4"
        final_mp4 = project_dir / "output.mp4"

        npx_bin = "npx.cmd" if os.name == "nt" else "npx"
        bundle_dir = self._ensure_remotion_bundle(npx_bin)
        concurrency = self._detect_fast_concurrency()

        cmd = [
            npx_bin,
            "remotion",
            "render",
            str(bundle_dir.resolve()),
            "StoryComposition",
            str(silent_mp4.resolve()),
            "--props",
            str(props_path.resolve()),
            "--gl=angle",
            "--hardware-acceleration=if-possible",
            "--image-format=jpeg",
            "--jpeg-quality=85",
            "--x264-preset=veryfast",
            "--crf=21",
            f"--concurrency={concurrency}",
            "--overwrite",
        ]
        res = subprocess.run(cmd, cwd=str(self.studio_dir), capture_output=True, text=True, timeout=300)
        if res.returncode != 0:
            raise RuntimeError(f"Remotion render failed:\n{res.stderr}\n{res.stdout}")

        self._mix_audio_with_ffmpeg(plan, timings, silent_mp4, final_mp4)
        silent_mp4.unlink(missing_ok=True)
        self._prune_old_projects()

        slug = self._slugify(plan.get("title", "story"))
        dest = self.ai_videos_dir / f"{slug}.mp4"
        if dest.exists():
            dest = self.ai_videos_dir / f"{slug}_{int(time.time())}.mp4"
        shutil.copy2(final_mp4, dest)

        return {
            "project_mp4": f"/media/studio/{project_dir.name}/output.mp4",
            "ai_videos_path": str(dest),
        }

    def _mix_audio_with_ffmpeg(
        self,
        plan: dict[str, Any],
        timings: list[dict[str, Any]],
        silent_mp4: Path,
        final_mp4: Path,
    ) -> None:
        inputs: list[str] = ["-y", "-i", str(silent_mp4)]
        filter_parts: list[str] = []
        mix_labels: list[str] = []

        cursor_ms = 0
        input_idx = 1
        for idx, scene in enumerate(plan.get("scenes", [])):
            dur_ms = int(float(scene.get("duration_sec", 4.0)) * 1000)

            # Narration audio
            if idx < len(timings) and timings[idx].get("audio_path"):
                ap = Path(timings[idx]["audio_path"])
                if ap.exists():
                    inputs.extend(["-i", str(ap)])
                    lbl = f"v{input_idx}"
                    filter_parts.append(f"[{input_idx}:a]adelay={cursor_ms}|{cursor_ms},volume=1.15[{lbl}];")
                    mix_labels.append(f"[{lbl}]")
                    input_idx += 1

            # Scene transition SFX
            sfx_name = scene.get("sfx", "whoosh")
            sfx_path = self.sfx_files.get(sfx_name)
            if sfx_path and sfx_path.exists():
                inputs.extend(["-i", str(sfx_path)])
                lbl = f"s{input_idx}"
                filter_parts.append(f"[{input_idx}:a]adelay={cursor_ms}|{cursor_ms},volume=0.35[{lbl}];")
                mix_labels.append(f"[{lbl}]")
                input_idx += 1

            cursor_ms += dur_ms

        if not mix_labels:
            shutil.copy2(silent_mp4, final_mp4)
            return

        filter_complex = (
            "".join(filter_parts)
            + f"{''.join(mix_labels)}amix=inputs={len(mix_labels)}:normalize=0[aout]"
        )
        cmd = [
            self.ffmpeg_bin,
            *inputs,
            "-filter_complex",
            filter_complex,
            "-map",
            "0:v",
            "-map",
            "[aout]",
            "-c:v",
            "copy",
            "-c:a",
            "aac",
            "-shortest",
            str(final_mp4),
        ]
        res = subprocess.run(cmd, capture_output=True, text=True, timeout=120)
        if res.returncode != 0:
            raise RuntimeError(f"FFmpeg audio mix failed:\n{res.stderr}")


ROOT_DIR = Path(__file__).resolve().parent.parent
service = WebStudioService(ROOT_DIR)
app = FastAPI(title="StoryForge Web Studio")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)
app.mount("/media", StaticFiles(directory=str(ROOT_DIR / "output")), name="media")
app.mount("/ai-videos", StaticFiles(directory=str(service.ai_videos_dir)), name="ai_videos")
app.mount("/cc0-props", StaticFiles(directory=str(ROOT_DIR / "assets" / "props")), name="cc0_props")


@app.get("/api/projects")
def list_projects() -> dict[str, Any]:
    ai_videos = sorted(
        [
            {
                "name": p.name,
                "path": str(p),
                "url": f"/ai-videos/{p.name}",
                "size_kb": p.stat().st_size // 1024,
            }
            for p in service.ai_videos_dir.glob("*.mp4")
        ],
        key=lambda x: x["name"].lower(),
    )
    return {"ai_videos_dir": str(service.ai_videos_dir), "videos": ai_videos}


@app.post("/api/upload-image")
async def upload_image(file: UploadFile = File(...)) -> dict[str, str]:
    ext = Path(file.filename or "image.png").suffix or ".png"
    safe_name = f"img_{int(time.time() * 1000)}{ext}"
    dest = service.uploads_dir / safe_name
    dest.write_bytes(await file.read())
    return {"url": f"/media/uploads/{safe_name}", "name": file.filename or safe_name}


@app.post("/api/preview-plan")
async def preview_plan(
    prompt: str = Form(...),
    style: str = Form("stickman_story"),
    duration_sec: int = Form(45),
    aspect_ratio: str = Form("auto"),
    voice: str = Form("en-US-AndrewNeural"),
    reference: Optional[UploadFile] = File(None),
) -> dict[str, Any]:
    ref_bytes = await reference.read() if reference else None
    ref_mime = reference.content_type if reference else None

    refined_prompt = await asyncio.to_thread(PromptRefiner().refine, prompt)
    director = GeminiWebDirector()
    try:
        plan = await asyncio.to_thread(
            director.direct,
            refined_prompt,
            style,
            duration_sec,
            aspect_ratio,
            ref_bytes,
            ref_mime,
        )
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))

    slug = service._slugify(plan.get("title", "story")) + f"_{int(time.time())}"
    project_dir = service.output_dir / slug
    project_dir.mkdir(parents=True, exist_ok=True)
    timings = await service.synthesize_with_timings(plan, project_dir, voice)

    return {"project_id": slug, "plan": plan, "timings": timings}


@app.post("/api/render-plan")
def render_plan(req: RenderPlanRequest) -> dict[str, Any]:
    slug = service._slugify(req.plan.get("title", "story")) + f"_{int(time.time())}"
    project_dir = service.output_dir / slug
    project_dir.mkdir(parents=True, exist_ok=True)

    # Prefer fast native Rust CartoonDocumentaryRenderer (~6-12s) when available
    fast_result = service.render_fast_rust(req.plan, req.voice, project_dir)
    if fast_result is not None:
        return {"plan": req.plan, "timings": [], "engine": "rust_cartoon", **fast_result}

    timings = asyncio.run(
        service.synthesize_with_timings(req.plan, project_dir, req.voice)
    )
    result = service.render_remotion_and_mix(req.plan, timings, project_dir)
    return {"plan": req.plan, "timings": timings, "engine": "remotion", **result}


@app.post("/api/create-hybrid")
async def create_hybrid(
    prompt: str = Form(...),
    voice: str = Form("en-US-AndrewNeural"),
    reference: Optional[UploadFile] = File(None),
) -> dict[str, Any]:
    """
    Unified Auto-Hybrid Pipeline (all engines working together):
    1. PromptRefiner auto-upgrades short/casual prompts into a strict multi-beat brief.
    2. Optional Gemini Veo cloud clip if ENABLE_VEO=1 is enabled in .env.
    3. CodeGenDirector generates bespoke topic-specific Remotion TSX + tsc self-repair.
    4. Edge-TTS synthesizes voiceover + speech-safe millisecond word timings.
    5. Renders MP4 with memory-safe concurrency, mixes SFX/audio, cleans temp files,
       and saves to Videos\\AI Videos. Falls back cleanly to Director + fast Rust if needed.
    """
    ref_bytes = await reference.read() if reference else None
    ref_mime = reference.content_type if reference else None

    refined_prompt = await asyncio.to_thread(PromptRefiner().refine, prompt)
    engines_used: list[str] = ["prompt_refiner"]

    # Optional cloud Veo clip when explicitly enabled on a Veo-capable key
    if is_veo_enabled():
        try:
            slug_veo = f"veo_{int(time.time())}"
            veo_dir = service.output_dir / slug_veo
            veo_dir.mkdir(parents=True, exist_ok=True)
            raw_mp4 = veo_dir / "veo_raw.mp4"
            aspect = "16:9" if "16:9" in prompt or "landscape" in prompt.lower() else "9:16"
            await asyncio.to_thread(
                VeoVideoProvider().generate_clip, refined_prompt, raw_mp4, aspect
            )
            dest = service.ai_videos_dir / f"{slug_veo}.mp4"
            shutil.copy2(raw_mp4, dest)
            service._prune_old_projects()
            return {
                "engine": "hybrid_veo",
                "engines_used": ["prompt_refiner", "gemini_veo"],
                "refined_prompt": refined_prompt,
                "project_mp4": f"/media/studio/{veo_dir.name}/veo_raw.mp4",
                "ai_videos_path": str(dest),
            }
        except Exception:
            # Seamlessly fall through to Code-Gen TSX so the user's render never fails
            pass

    # Primary: Claude-Style Code-Gen TSX for bespoke topic visuals
    try:
        director = CodeGenDirector(service.studio_dir)
        plan = await asyncio.to_thread(director.generate_and_verify, refined_prompt)
        engines_used.append("codegen_tsx")

        slug = service._slugify(plan.get("title", "hybrid_story")) + f"_{int(time.time())}"
        project_dir = service.output_dir / slug
        project_dir.mkdir(parents=True, exist_ok=True)

        # Run Edge-TTS voiceover + Parallel Cloud Flux Illustrations simultaneously!
        aspect_ratio = plan.get("aspect_ratio", "9:16")
        illustrator = SceneIllustrationProvider()
        timings, scene_images = await asyncio.gather(
            service.synthesize_with_timings(plan, project_dir, voice),
            asyncio.to_thread(
                illustrator.generate_for_scenes,
                plan.get("scenes", []),
                project_dir,
                aspect_ratio,
            ),
        )
        engines_used.extend(["flux_illustrations", "edge_tts"])

        # Attach generated image URLs back onto the plan scenes for the UI
        for idx, sc in enumerate(plan.get("scenes", [])):
            if idx < len(scene_images) and scene_images[idx]:
                sc["image_url"] = scene_images[idx]

        fps = int(plan.get("fps", 30))
        scene_durations = [float(s.get("duration_sec", 5.0)) for s in plan.get("scenes", [])]
        total_frames = sum(max(30, int(round(d * fps))) for d in scene_durations)
        props_path = project_dir / "custom_props.json"
        props_path.write_text(
            json.dumps(
                {
                    "timings": timings,
                    "sceneImages": scene_images,
                    "sceneDurations": scene_durations,
                    "durationInFrames": max(90, total_frames),
                    "aspect_ratio": aspect_ratio,
                },
                indent=2,
            ),
            encoding="utf-8",
        )

        silent_mp4 = project_dir / "silent.mp4"
        final_mp4 = project_dir / "output.mp4"
        npx_bin = "npx.cmd" if os.name == "nt" else "npx"
        concurrency = service._detect_fast_concurrency()

        cmd = [
            npx_bin,
            "remotion",
            "render",
            "src/remotion/index.ts",
            "CustomStoryComposition",
            str(silent_mp4.resolve()),
            "--props",
            str(props_path.resolve()),
            "--hardware-acceleration=if-possible",
            "--image-format=jpeg",
            "--jpeg-quality=85",
            "--x264-preset=veryfast",
            "--crf=21",
            f"--concurrency={concurrency}",
            "--overwrite",
        ]
        res = await asyncio.to_thread(
            subprocess.run,
            cmd,
            cwd=str(service.studio_dir),
            capture_output=True,
            text=True,
            timeout=300,
        )
        if res.returncode != 0:
            raise RuntimeError(res.stderr[-1000:] or res.stdout[-600:])

        await asyncio.to_thread(
            service._mix_audio_with_ffmpeg, plan, timings, silent_mp4, final_mp4
        )
        silent_mp4.unlink(missing_ok=True)
        dest = (
            service.ai_videos_dir
            / f"{service._slugify(plan.get('title', 'story'))}_{int(time.time())}.mp4"
        )
        shutil.copy2(final_mp4, dest)
        service._prune_old_projects()

        return {
            "plan": plan,
            "timings": timings,
            "refined_prompt": refined_prompt,
            "engine": "auto_hybrid",
            "engines_used": engines_used,
            "project_mp4": f"/media/studio/{project_dir.name}/output.mp4",
            "ai_videos_path": str(dest),
        }
    except Exception as exc:
        print(f"[Auto-Hybrid] CodeGen TSX failed, falling back to Rust renderer: {exc}", flush=True)
        # Automatic Fallback: Director + fast native Rust renderer (never leaves user stuck)
        web_dir = GeminiWebDirector()
        plan = await asyncio.to_thread(
            web_dir.direct,
            refined_prompt,
            "auto",
            0,
            "auto",
            ref_bytes,
            ref_mime,
        )
        slug = service._slugify(plan.get("title", "story")) + f"_{int(time.time())}"
        project_dir = service.output_dir / slug
        project_dir.mkdir(parents=True, exist_ok=True)
        fast = await asyncio.to_thread(service.render_fast_rust, plan, voice, project_dir)
        service._prune_old_projects()
        if fast is not None:
            return {
                "plan": plan,
                "timings": [],
                "refined_prompt": refined_prompt,
                "engine": "hybrid_rust_fallback",
                "engines_used": ["prompt_refiner", "director", "rust_renderer"],
                **fast,
            }
        raise HTTPException(status_code=500, detail="Hybrid render failed across all engines.")


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


dist_dir = ROOT_DIR / "studio" / "dist"
if dist_dir.exists():
    app.mount("/", StaticFiles(directory=str(dist_dir), html=True), name="ui")
