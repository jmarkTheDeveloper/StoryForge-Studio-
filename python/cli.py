from __future__ import annotations

import argparse
import asyncio
import json
from pathlib import Path
from typing import List

from python.base import BaseTTSProvider, SpeechResult
from python.edge_tts_provider import EdgeTTSProvider


class NarrationPipeline:
    """Coordinates scene-by-scene narration synthesis and word-timing export."""

    def __init__(self, provider: BaseTTSProvider) -> None:
        self.provider = provider

    async def run(self, storyboard_path: Path, output_dir: Path) -> Path:
        storyboard = json.loads(storyboard_path.read_text(encoding="utf-8"))
        scenes = storyboard.get("scenes", [])
        results: List[SpeechResult] = []

        for idx, scene in enumerate(scenes):
            narration = (scene.get("narration") or "").strip()
            if not narration:
                continue
            scene_key = f"scene_{idx:02d}"
            result = await self.provider.synthesize_scene(
                scene_id=scene_key,
                text=narration,
                output_dir=output_dir,
            )
            results.append(result)

        manifest_path = output_dir / "timings.json"
        manifest_path.write_text(
            json.dumps([r.to_dict() for r in results], indent=2),
            encoding="utf-8",
        )
        return manifest_path


def main() -> None:
    parser = argparse.ArgumentParser(description="StoryForge Python OOP Audio Worker")
    parser.add_argument("--storyboard", required=True, type=Path)
    parser.add_argument("--out", required=True, type=Path)
    parser.add_argument("--voice", default="en-US-GuyNeural")
    parser.add_argument("--rate", default="+5%")
    args = parser.parse_args()

    provider = EdgeTTSProvider(voice=args.voice, rate=args.rate)
    pipeline = NarrationPipeline(provider=provider)
    manifest = asyncio.run(pipeline.run(args.storyboard, args.out))
    print(f"Wrote narration manifest -> {manifest}")


if __name__ == "__main__":
    main()
