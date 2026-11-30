use std::io::Write;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};

use anyhow::{bail, Context, Result};

use crate::core::storyboard::{SceneAudio, Storyboard};
use crate::renderers::{FrameRenderer, OUT_H, OUT_W};

/// Trait implemented by video encoders.
pub trait VideoEncoder {
    fn encode(
        &self,
        sb: &Storyboard,
        renderer: &dyn FrameRenderer,
        audio_tracks: &[SceneAudio],
        out_dir: &Path,
        save_frames: bool,
    ) -> Result<Option<PathBuf>>;
}

/// FFmpeg encoder that auto-detects `tools/ffmpeg/bin/ffmpeg.exe` or system `ffmpeg`.
pub struct FfmpegEncoder;

impl FfmpegEncoder {
    pub fn find_ffmpeg() -> Option<PathBuf> {
        let local = PathBuf::from("tools/ffmpeg/bin/ffmpeg.exe");
        if local.exists() {
            return Some(local);
        }
        let ok = Command::new("ffmpeg")
            .arg("-version")
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .status()
            .map(|s| s.success())
            .unwrap_or(false);
        if ok {
            Some(PathBuf::from("ffmpeg"))
        } else {
            None
        }
    }
}

impl VideoEncoder for FfmpegEncoder {
    fn encode(
        &self,
        sb: &Storyboard,
        renderer: &dyn FrameRenderer,
        audio_tracks: &[SceneAudio],
        out_dir: &Path,
        save_frames: bool,
    ) -> Result<Option<PathBuf>> {
        std::fs::create_dir_all(out_dir)?;
        let ffmpeg_bin = Self::find_ffmpeg();
        let frames_dir = out_dir.join("frames");
        if save_frames || ffmpeg_bin.is_none() {
            std::fs::create_dir_all(&frames_dir)?;
        }

        let fps = sb.fps.max(1);
        let total_frames: usize = sb
            .scenes
            .iter()
            .map(|s| (s.duration_sec.max(0.5) * fps as f32).round() as usize)
            .sum();

        let mut scene_starts_ms = Vec::with_capacity(sb.scenes.len());
        let mut cursor_ms = 0u64;
        for s in &sb.scenes {
            scene_starts_ms.push(cursor_ms);
            cursor_ms += (s.duration_sec.max(0.5) * 1000.0).round() as u64;
        }

        let mp4_path = out_dir.join("output.mp4");
        let mut child = if let Some(ref bin) = ffmpeg_bin {
            let mut cmd = Command::new(bin);
            cmd.arg("-y")
                .args(["-f", "rawvideo"])
                .args(["-pix_fmt", "rgba"])
                .args(["-s", &format!("{OUT_W}x{OUT_H}")])
                .args(["-r", &fps.to_string()])
                .args(["-i", "-"]);

            for track in audio_tracks {
                cmd.arg("-i").arg(&track.audio_path);
            }

            if !audio_tracks.is_empty() {
                let mut filter = String::new();
                let mut labels = Vec::new();
                for (i, track) in audio_tracks.iter().enumerate() {
                    let input_idx = i + 1;
                    let delay = scene_starts_ms
                        .get(track.scene_index)
                        .copied()
                        .unwrap_or(0);
                    let lbl = format!("a{i}");
                    filter.push_str(&format!("[{input_idx}:a]adelay={delay}|{delay}[{lbl}];"));
                    labels.push(format!("[{lbl}]"));
                }
                filter.push_str(&format!(
                    "{}amix=inputs={}:normalize=0[aout]",
                    labels.join(""),
                    audio_tracks.len()
                ));
                cmd.args(["-filter_complex", &filter])
                    .args(["-map", "0:v"])
                    .args(["-map", "[aout]"])
                    .args(["-c:a", "aac"])
                    .args(["-shortest"]);
            }

            cmd.args(["-c:v", "libx264"])
                .args(["-pix_fmt", "yuv420p"])
                .args(["-movflags", "+faststart"])
                .arg(&mp4_path)
                .stdin(Stdio::piped())
                .stderr(Stdio::null());

            Some(cmd.spawn().context("Failed to spawn ffmpeg")?)
        } else {
            None
        };

        let mut global_frame = 0usize;
        for (scene_idx, scene) in sb.scenes.iter().enumerate() {
            let scene_frames = (scene.duration_sec.max(0.5) * fps as f32).round() as usize;
            let words = audio_tracks
                .iter()
                .find(|a| a.scene_index == scene_idx)
                .map(|a| a.words.as_slice())
                .unwrap_or(&[]);

            for f in 0..scene_frames {
                let local_t = if scene_frames <= 1 {
                    1.0
                } else {
                    f as f32 / (scene_frames - 1) as f32
                };
                let global_t = if total_frames <= 1 {
                    1.0
                } else {
                    global_frame as f32 / (total_frames - 1) as f32
                };
                let scene_elapsed_ms = ((f as f32 / fps as f32) * 1000.0).round() as u64;

                let img = renderer.render_frame(
                    sb,
                    scene,
                    local_t,
                    global_t,
                    scene_elapsed_ms,
                    words,
                );

                if save_frames || ffmpeg_bin.is_none() {
                    let png_path = frames_dir.join(format!("frame_{global_frame:05}.png"));
                    img.save(&png_path)?;
                }

                if let Some(ref mut proc) = child {
                    if let Some(stdin) = proc.stdin.as_mut() {
                        stdin.write_all(img.as_raw())?;
                    }
                }
                global_frame += 1;
            }
        }

        if let Some(mut proc) = child {
            drop(proc.stdin.take());
            let status = proc.wait()?;
            if !status.success() {
                bail!("ffmpeg exited with status {status}");
            }
            Ok(Some(mp4_path))
        } else {
            Ok(None)
        }
    }
}
