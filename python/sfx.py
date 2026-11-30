from __future__ import annotations

import math
import random
import struct
import wave
from pathlib import Path


class ProceduralSfxGenerator:
    """Generates crisp royalty-free UI/motion SFX WAVs locally without external downloads."""

    def __init__(self, sfx_dir: Path) -> None:
        self.sfx_dir = sfx_dir
        self.sfx_dir.mkdir(parents=True, exist_ok=True)

    def ensure_all(self) -> dict[str, Path]:
        files = {
            "whoosh": self.sfx_dir / "whoosh.wav",
            "pop": self.sfx_dir / "pop.wav",
            "chime": self.sfx_dir / "chime.wav",
            "tick": self.sfx_dir / "tick.wav",
        }
        if not files["whoosh"].exists():
            self._write_whoosh(files["whoosh"])
        if not files["pop"].exists():
            self._write_pop(files["pop"])
        if not files["chime"].exists():
            self._write_chime(files["chime"])
        if not files["tick"].exists():
            self._write_tick(files["tick"])
        return files

    def _write_wav(self, path: Path, samples: list[float], sr: int = 44100) -> None:
        with wave.open(str(path), "w") as wf:
            wf.setnchannels(1)
            wf.setsampwidth(2)
            wf.setframerate(sr)
            frames = bytearray()
            for s in samples:
                clamped = max(-1.0, min(1.0, s))
                frames.extend(struct.pack("<h", int(clamped * 32767)))
            wf.writeframes(bytes(frames))

    def _write_whoosh(self, path: Path) -> None:
        sr = 44100
        dur = 0.28
        n = int(sr * dur)
        rng = random.Random(42)
        samples: list[float] = []
        lp = 0.0
        for i in range(n):
            t = i / n
            env = math.sin(math.pi * t) ** 1.6
            noise = rng.uniform(-1.0, 1.0)
            alpha = 0.04 + 0.18 * math.sin(math.pi * t)
            lp = lp + alpha * (noise - lp)
            samples.append(lp * env * 0.45)
        self._write_wav(path, samples, sr)

    def _write_pop(self, path: Path) -> None:
        sr = 44100
        dur = 0.09
        n = int(sr * dur)
        samples = []
        for i in range(n):
            t = i / sr
            freq = 420.0 + 380.0 * math.exp(-t * 45.0)
            env = math.exp(-t * 38.0)
            samples.append(math.sin(2 * math.pi * freq * t) * env * 0.4)
        self._write_wav(path, samples, sr)

    def _write_chime(self, path: Path) -> None:
        sr = 44100
        dur = 0.45
        n = int(sr * dur)
        samples = []
        for i in range(n):
            t = i / sr
            env = math.exp(-t * 6.5)
            val = (
                0.5 * math.sin(2 * math.pi * 587.33 * t)
                + 0.35 * math.sin(2 * math.pi * 880.0 * t)
                + 0.15 * math.sin(2 * math.pi * 1174.66 * t)
            )
            samples.append(val * env * 0.35)
        self._write_wav(path, samples, sr)

    def _write_tick(self, path: Path) -> None:
        sr = 44100
        dur = 0.035
        n = int(sr * dur)
        samples = []
        for i in range(n):
            t = i / sr
            env = math.exp(-t * 95.0)
            samples.append(math.sin(2 * math.pi * 1100.0 * t) * env * 0.25)
        self._write_wav(path, samples, sr)
