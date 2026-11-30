from __future__ import annotations

import hashlib
import time
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from typing import Any


class SceneIllustrationProvider:
    """
    Parallel cloud AI illustration generator (zero local GPU required).
    Generates cohesive, style-locked 9:16 or 16:9 scene artwork per beat so
    Remotion animates real illustrated art instead of primitive hand-coded SVG.
    """

    STYLE_LOCK = (
        "3D Blender Eevee rendered interior set, bright glossy specular lighting, "
        "stylized Pixar-like 3D environment with detailed consoles, walls, and props, "
        "clean cinematic depth of field, vibrant colors, empty stage with NO people, "
        "NO characters, NO faces, NO text, NO watermark"
    )

    def __init__(self, base_media_url: str = "http://127.0.0.1:8000") -> None:
        self.base_media_url = base_media_url.rstrip("/")

    def _fetch_one(
        self,
        idx: int,
        prompt: str,
        out_path: Path,
        width: int,
        height: int,
        seed: int,
    ) -> bool:
        full_prompt = f"{prompt.strip()}, {self.STYLE_LOCK}"
        encoded = urllib.parse.quote(full_prompt[:480], safe="")
        url = (
            f"https://image.pollinations.ai/prompt/{encoded}"
            f"?width={width}&height={height}&nologo=true&seed={seed}"
        )
        for attempt in range(2):
            try:
                req = urllib.request.Request(
                    url,
                    headers={"User-Agent": "StoryForge-Studio/2.0"},
                )
                with urllib.request.urlopen(req, timeout=45) as resp:
                    data = resp.read()
                if len(data) > 4096:
                    out_path.write_bytes(data)
                    return True
            except Exception as exc:
                print(
                    f"[Illustrations] scene {idx} attempt {attempt + 1} failed: {exc}",
                    flush=True,
                )
                time.sleep(1.0)
        return False

    def generate_for_scenes(
        self,
        scenes: list[dict[str, Any]],
        project_dir: Path,
        aspect_ratio: str = "9:16",
    ) -> list[str]:
        """Generates all scene illustrations in parallel and returns local HTTP URLs."""
        img_dir = project_dir / "images"
        img_dir.mkdir(parents=True, exist_ok=True)

        is_landscape = aspect_ratio == "16:9"
        width, height = (1280, 720) if is_landscape else (768, 1344)

        tasks: list[tuple[int, str, Path, int]] = []
        for idx, sc in enumerate(scenes):
            raw_prompt = (
                sc.get("image_prompt")
                or sc.get("visual_prompt")
                or f"{sc.get('heading', '')}: {sc.get('narration', '')}"
            ).strip()
            seed = int(hashlib.md5(f"{raw_prompt}_{idx}".encode("utf-8")).hexdigest()[:7], 16)
            out_path = img_dir / f"scene_{idx:02d}.jpg"
            tasks.append((idx, raw_prompt, out_path, seed))

        results: list[str] = [""] * len(scenes)
        with ThreadPoolExecutor(max_workers=min(4, max(1, len(tasks)))) as pool:
            futures = [
                (idx, out_path, pool.submit(self._fetch_one, idx, p, out_path, width, height, seed))
                for idx, p, out_path, seed in tasks
            ]
            for idx, out_path, fut in futures:
                if fut.result():
                    results[idx] = (
                        f"{self.base_media_url}/media/studio/{project_dir.name}/images/{out_path.name}"
                    )
        return results
