from __future__ import annotations

import os
import subprocess
import time
from pathlib import Path
from typing import Any, Optional


class VeoVideoProvider:
    """
    Cloud AI video provider using Google's official `google-genai` SDK (Veo).
    Runs 100% in Google's cloud — requires zero local NVIDIA GPU.
    """

    def __init__(self, model: str = "veo-2.0-generate-001") -> None:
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

    def generate_clip(
        self,
        prompt: str,
        output_mp4: Path,
        aspect_ratio: str = "9:16",
    ) -> Path:
        try:
            from google import genai
            from google.genai import types
        except ImportError as exc:
            raise RuntimeError("google-genai package is not installed") from exc

        api_key = self._load_api_key()
        client = genai.Client(api_key=api_key)

        operation = client.models.generate_videos(
            model=self.model,
            prompt=prompt,
            config=types.GenerateVideosConfig(
                aspect_ratio=aspect_ratio,
            ),
        )

        # Poll cloud operation until complete
        while not operation.done:
            time.sleep(10)
            operation = client.operations.get(operation)

        generated = getattr(operation.response, "generated_videos", None) or []
        if not generated:
            raise RuntimeError(f"Veo returned no video clips for model {self.model}")

        video_file = generated[0].video
        client.files.download(file=video_file)
        output_mp4.parent.mkdir(parents=True, exist_ok=True)
        video_file.save(str(output_mp4))
        return output_mp4

    def stitch_clips(
        self, ffmpeg_bin: str, clip_paths: list[Path], output_mp4: Path
    ) -> Path:
        concat_file = output_mp4.parent / "veo_concat.txt"
        lines = [f"file '{p.resolve().as_posix()}'" for p in clip_paths]
        concat_file.write_text("\n".join(lines), encoding="utf-8")

        cmd = [
            ffmpeg_bin,
            "-y",
            "-f",
            "concat",
            "-safe",
            "0",
            "-i",
            str(concat_file),
            "-c:v",
            "libx264",
            "-preset",
            "veryfast",
            "-pix_fmt",
            "yuv420p",
            str(output_mp4),
        ]
        res = subprocess.run(cmd, capture_output=True, text=True)
        if res.returncode != 0:
            raise RuntimeError(f"FFmpeg Veo concat failed:\n{res.stderr}")
        return output_mp4
