from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import List


@dataclass
class WordTimestamp:
    """Represents a single spoken word and its millisecond span."""

    word: str
    start_ms: int
    end_ms: int

    def to_dict(self) -> dict:
        return asdict(self)


@dataclass
class SpeechResult:
    """Output artifact produced by a TTS provider for one scene."""

    scene_id: str
    audio_path: Path
    words: List[WordTimestamp]

    def to_dict(self) -> dict:
        return {
            "scene_id": self.scene_id,
            "audio_path": str(self.audio_path),
            "words": [w.to_dict() for w in self.words],
        }


class BaseTTSProvider(ABC):
    """Abstract base class for all Python TTS engines."""

    def __init__(self, voice: str) -> None:
        self.voice = voice

    @abstractmethod
    async def synthesize_scene(
        self, scene_id: str, text: str, output_dir: Path
    ) -> SpeechResult:
        """Synthesize narration audio and word-level timestamps for a single scene."""
        raise NotImplementedError
