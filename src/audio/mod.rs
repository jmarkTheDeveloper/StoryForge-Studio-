use std::path::{Path, PathBuf};
use std::process::Command;

use anyhow::{bail, Context, Result};
use serde::Deserialize;

use crate::core::storyboard::{SceneAudio, Storyboard, WordTimestamp};

/// Trait implemented by all TTS narration engines.
pub trait TtsEngine {
    fn synthesize(
        &self,
        sb: &Storyboard,
        storyboard_path: &Path,
        audio_dir: &Path,
    ) -> Result<Vec<SceneAudio>>;
}

/// Calls the Python OOP Edge-TTS worker (`.venv/Scripts/python.exe -m python.cli`)
/// to produce neural MP3 narration + word-by-word timestamps.
pub struct PythonEdgeTtsEngine {
    pub voice: String,
    pub rate: String,
}

impl Default for PythonEdgeTtsEngine {
    fn default() -> Self {
        Self {
            voice: "en-US-GuyNeural".into(),
            rate: "+5%".into(),
        }
    }
}

#[derive(Deserialize)]
struct PySpeechResult {
    audio_path: PathBuf,
    words: Vec<WordTimestamp>,
}

impl TtsEngine for PythonEdgeTtsEngine {
    fn synthesize(
        &self,
        _sb: &Storyboard,
        storyboard_path: &Path,
        audio_dir: &Path,
    ) -> Result<Vec<SceneAudio>> {
        std::fs::create_dir_all(audio_dir)?;
        let python_bin = resolve_python_exe();

        let status = Command::new(&python_bin)
            .args(["-m", "python.cli", "--storyboard"])
            .arg(storyboard_path)
            .arg("--out")
            .arg(audio_dir)
            .args(["--voice", &self.voice, "--rate", &self.rate])
            .status()
            .with_context(|| format!("Failed to invoke Python worker ({})", python_bin.display()))?;

        if !status.success() {
            bail!("Python Edge-TTS worker exited with status {status}");
        }

        let manifest_path = audio_dir.join("timings.json");
        let raw = std::fs::read_to_string(&manifest_path)
            .with_context(|| format!("Missing {}", manifest_path.display()))?;
        let parsed: Vec<PySpeechResult> = serde_json::from_str(&raw)?;

        let mut out = Vec::with_capacity(parsed.len());
        for (idx, item) in parsed.into_iter().enumerate() {
            out.push(SceneAudio {
                scene_index: idx,
                audio_path: item.audio_path,
                words: item.words,
            });
        }
        Ok(out)
    }
}

/// Built-in Windows SAPI fallback (zero Python dependencies, no word timestamps).
pub struct WindowsSapiTtsEngine;

impl TtsEngine for WindowsSapiTtsEngine {
    fn synthesize(
        &self,
        sb: &Storyboard,
        _storyboard_path: &Path,
        audio_dir: &Path,
    ) -> Result<Vec<SceneAudio>> {
        std::fs::create_dir_all(audio_dir)?;
        let mut outputs = Vec::new();
        for (idx, scene) in sb.scenes.iter().enumerate() {
            let Some(text) = &scene.narration else { continue };
            let trimmed = text.trim();
            if trimmed.is_empty() {
                continue;
            }
            let wav_path = audio_dir.join(format!("scene_{idx:02}.wav"));
            synthesize_sapi(trimmed, &wav_path)?;
            outputs.push(SceneAudio {
                scene_index: idx,
                audio_path: wav_path,
                words: Vec::new(),
            });
        }
        Ok(outputs)
    }
}

fn resolve_python_exe() -> PathBuf {
    let venv_win = PathBuf::from(".venv/Scripts/python.exe");
    if venv_win.exists() {
        return venv_win;
    }
    let venv_unix = PathBuf::from(".venv/bin/python");
    if venv_unix.exists() {
        return venv_unix;
    }
    PathBuf::from("python")
}

#[cfg(target_os = "windows")]
fn synthesize_sapi(text: &str, out_wav: &Path) -> Result<()> {
    let escaped_text = text.replace('\'', "''");
    let escaped_path = out_wav.to_string_lossy().replace('\'', "''");
    let ps_script = format!(
        "Add-Type -AssemblyName System.Speech; \
         $s = New-Object System.Speech.Synthesis.SpeechSynthesizer; \
         $s.Rate = 1; \
         $s.SetOutputToWaveFile('{escaped_path}'); \
         $s.Speak('{escaped_text}'); \
         $s.Dispose();"
    );
    let status = Command::new("powershell")
        .args(["-NoProfile", "-NonInteractive", "-Command", &ps_script])
        .status()?;
    if !status.success() {
        bail!("PowerShell SAPI TTS exited with status {status}");
    }
    Ok(())
}

#[cfg(not(target_os = "windows"))]
fn synthesize_sapi(_text: &str, _out_wav: &Path) -> Result<()> {
    bail!("Windows SAPI TTS is only available on Windows")
}
