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
        let mut prev_scene_last_frame: Option<image::RgbaImage> = None;
        let xfade_frames = 6usize;

        for (scene_idx, scene) in sb.scenes.iter().enumerate() {
            let scene_frames = (scene.duration_sec.max(0.5) * fps as f32).round() as usize;
            let words = audio_tracks
                .iter()
                .find(|a| a.scene_index == scene_idx)
                .map(|a| a.words.as_slice())
                .unwrap_or(&[]);

            let mut last_img_of_scene: Option<image::RgbaImage> = None;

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

                let mut img = renderer.render_frame(
                    sb,
                    scene,
                    local_t,
                    global_t,
                    scene_elapsed_ms,
                    words,
                );

                // Smooth 6-frame crossfade across scene/topic transitions (no harsh snap)
                if f < xfade_frames {
                    if let Some(ref prev) = prev_scene_last_frame {
                        let alpha = (f as f32 + 1.0) / (xfade_frames as f32 + 1.0);
                        blend_rgba_in_place(&mut img, prev, alpha);
                    }
                }

                if save_frames || ffmpeg_bin.is_none() {
                    let png_path = frames_dir.join(format!("frame_{global_frame:05}.png"));
                    img.save(&png_path)?;
                }

                if let Some(ref mut proc) = child {
                    if let Some(stdin) = proc.stdin.as_mut() {
                        stdin.write_all(img.as_raw())?;
                    }
                }

                if f + 1 == scene_frames {
                    last_img_of_scene = Some(img);
                }
                global_frame += 1;
            }
            prev_scene_last_frame = last_img_of_scene;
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

fn blend_rgba_in_place(curr: &mut image::RgbaImage, prev: &image::RgbaImage, alpha: f32) {
    let inv = 1.0 - alpha;
    for (c, p) in curr.as_mut().iter_mut().zip(prev.as_raw().iter()) {
        *c = ((*c as f32) * alpha + (*p as f32) * inv).round() as u8;
    }
}
