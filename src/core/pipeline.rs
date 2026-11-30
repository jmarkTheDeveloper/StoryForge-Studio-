use std::path::{Path, PathBuf};

use anyhow::Result;

use crate::audio::TtsEngine;
use crate::core::storyboard::Storyboard;
use crate::directors::StoryDirector;
use crate::renderers::FrameRenderer;
use crate::video::VideoEncoder;

/// Dependency-injected orchestrator coordinating Director -> TTS -> Renderer -> Encoder.
pub struct StoryPipeline<'a> {
    pub director: &'a dyn StoryDirector,
    pub tts: Option<&'a dyn TtsEngine>,
    pub renderer: &'a dyn FrameRenderer,
    pub encoder: &'a dyn VideoEncoder,
}

impl<'a> StoryPipeline<'a> {
    pub fn execute(&self, out_dir: &Path, save_frames: bool) -> Result<()> {
        std::fs::create_dir_all(out_dir)?;

        println!("[1/4] Directing storyboard...");
        let sb: Storyboard = self.director.direct()?;

        let sb_path = out_dir.join("storyboard.json");
        std::fs::write(&sb_path, serde_json::to_string_pretty(&sb)?)?;
        println!("[2/4] Saved storyboard -> {}", sb_path.display());

        let audio_tracks = match self.tts {
            Some(engine) => {
                println!("[3/4] Synthesizing narration & word timings...");
                engine.synthesize(&sb, &sb_path, &out_dir.join("audio"))?
            }
            None => {
                println!("[3/4] Skipping TTS (--no-tts).");
                Vec::new()
            }
        };

        println!(
            "[4/4] Rendering {} scenes (1080x1920, {} fps)...",
            sb.scenes.len(),
            sb.fps
        );
        match self
            .encoder
            .encode(&sb, self.renderer, &audio_tracks, out_dir, save_frames)?
        {
            Some(mp4) => {
                println!("Done! Video written to {}", mp4.display());
                if let Some(exported) = copy_to_ai_videos(&mp4, &sb.title)? {
                    println!("Saved to AI Videos -> {}", exported.display());
                }
            }
            None => println!(
                "Rendered PNG frames to {}/frames/ (ffmpeg not found).",
                out_dir.display()
            ),
        }

        Ok(())
    }
}

/// Copies the finished MP4 into `%USERPROFILE%\Videos\AI Videos\<safe_title>.mp4`.
fn copy_to_ai_videos(mp4_path: &Path, title: &str) -> Result<Option<PathBuf>> {
    let home = std::env::var("USERPROFILE").or_else(|_| std::env::var("HOME"));
    let Ok(home_dir) = home else {
        return Ok(None);
    };

    let ai_videos_dir = PathBuf::from(home_dir).join("Videos").join("AI Videos");
    std::fs::create_dir_all(&ai_videos_dir)?;

    let slug: String = title
        .chars()
        .map(|c| if c.is_ascii_alphanumeric() { c } else { '_' })
        .collect::<String>()
        .trim_matches('_')
        .to_string();
    let base = if slug.is_empty() {
        "storyforge_video".to_string()
    } else {
        slug
    };

    let mut dest = ai_videos_dir.join(format!("{base}.mp4"));
    if dest.exists() {
        let secs = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|d| d.as_secs())
            .unwrap_or(0);
        dest = ai_videos_dir.join(format!("{base}_{secs}.mp4"));
    }

    std::fs::copy(mp4_path, &dest)?;
    Ok(Some(dest))
}
