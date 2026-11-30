# StoryForge — Rust + Python OOP AI Storytelling CLI Guide

**StoryForge** is a clean, OOP/trait-driven command-line pipeline that turns a **single prompt** into a `1080×1920` (9:16) `.mp4` short with neural voiceover, word-by-word karaoke captions, and crisp 8-bit or stickman visuals.

---

## 1. Clean OOP Project Structure

```text
AI Storytelling/
├── Cargo.toml                      # Rust dependencies (pure Rust, zero C/MSVC deps)
├── requirements.txt                # Python dependencies (edge-tts, imageio-ffmpeg)
├── tools/ffmpeg/bin/ffmpeg.exe     # Local FFmpeg binary (auto-detected by StoryForge)
├── .venv/                          # Isolated Python virtual environment
├── python/                         # Python OOP Audio & Caption Worker
│   ├── __init__.py
│   ├── base.py                     # BaseTTSProvider(ABC), SpeechResult, WordTimestamp
│   ├── edge_tts_provider.py        # EdgeTTSProvider(BaseTTSProvider) + WordBoundary timings
│   └── cli.py                      # NarrationPipeline CLI invoked by Rust
└── src/                            # Rust Trait-Based Core
    ├── main.rs                     # CLI entrypoint (clap)
    ├── core/
    │   ├── storyboard.rs           # Typed Storyboard, Scene, Element, WordTimestamp
    │   └── pipeline.rs             # StoryPipeline orchestrator (dependency injection)
    ├── directors/mod.rs            # trait StoryDirector (GeminiDirector, DemoDirector, FileDirector)
    ├── renderers/
    │   ├── mod.rs                  # trait FrameRenderer
    │   └── pixel8bit.rs            # Pixel8BitRenderer (270x480 -> 1080x1920 + karaoke captions)
    ├── audio/mod.rs                # trait TtsEngine (PythonEdgeTtsEngine, WindowsSapiTtsEngine)
    └── video/mod.rs                # trait VideoEncoder (FfmpegEncoder via rawvideo stdin pipe)
```

---

## 2. Quick Start Commands

### Run the Offline 8-Bit Demo (Outputs `output/demo_v2/output.mp4`)
```powershell
cargo run --release -- demo
```

### Generate a New Video from a Single Prompt
1. Set your Gemini API key:
   ```powershell
   $env:GEMINI_API_KEY = "your-api-key-here"
   ```
2. Run **8-Bit Explainer** or **Stickman Story**:
   ```powershell
   cargo run --release -- generate "How photosynthesis works in plant leaves" --style 8bit
   cargo run --release -- generate "A programmer debugging at 3 AM realizes he forgot a semicolon" --style stickman
   ```

### Edit & Re-render a Storyboard
```powershell
cargo run --release -- render output/latest/storyboard.json --out output/custom
```

### CLI Options
* `--tts edge` *(default)* — Neural voiceover + word-by-word karaoke captions via Python `EdgeTTSProvider`.
* `--tts sapi` — Offline Windows `System.Speech` fallback.
* `--tts none` — Silent/visual-only loop.
* `--voice en-US-GuyNeural` — Any Edge-TTS neural voice (e.g., `en-US-AriaNeural`, `en-GB-RyanNeural`).
* `--save-frames` — Also save PNG frames to `output/<dir>/frames/`.
