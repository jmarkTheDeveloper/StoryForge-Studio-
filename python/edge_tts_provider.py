from __future__ import annotations

from pathlib import Path
from typing import List

import edge_tts

from python.base import BaseTTSProvider, SpeechResult, WordTimestamp


class EdgeTTSProvider(BaseTTSProvider):
    """Neural TTS provider using Microsoft Edge-TTS with word-by-word timestamps."""

    def __init__(self, voice: str = "en-US-GuyNeural", rate: str = "+5%") -> None:
        super().__init__(voice=voice)
        self.rate = rate

    async def synthesize_scene(
        self, scene_id: str, text: str, output_dir: Path
    ) -> SpeechResult:
        output_dir.mkdir(parents=True, exist_ok=True)
        audio_path = output_dir / f"{scene_id}.mp3"

        communicate = edge_tts.Communicate(
            text=text,
            voice=self.voice,
            rate=self.rate,
            boundary="WordBoundary",
        )

        words: List[WordTimestamp] = []
        with audio_path.open("wb") as audio_file:
            async for chunk in communicate.stream():
                chunk_type = chunk.get("type")
                if chunk_type == "audio":
                    audio_file.write(chunk["data"])
                elif chunk_type == "WordBoundary":
                    # edge-tts offsets/durations are in 100-nanosecond ticks
                    start_ms = int(chunk["offset"] // 10_000)
                    duration_ms = int(chunk["duration"] // 10_000)
                    words.append(
                        WordTimestamp(
                            word=str(chunk["text"]),
                            start_ms=start_ms,
                            end_ms=start_ms + max(duration_ms, 80),
                        )
                    )

        return SpeechResult(scene_id=scene_id, audio_path=audio_path, words=words)
