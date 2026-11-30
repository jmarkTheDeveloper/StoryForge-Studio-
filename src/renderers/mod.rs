pub mod cartoon;
pub mod pixel8bit;

use image::RgbaImage;

use crate::core::storyboard::{Scene, Storyboard, WordTimestamp};

pub const NATIVE_W: u32 = 270;
pub const NATIVE_H: u32 = 480;
pub const OUT_W: u32 = 1080;
pub const OUT_H: u32 = 1920;

/// Trait implemented by all frame renderers.
pub trait FrameRenderer {
    fn render_frame(
        &self,
        sb: &Storyboard,
        scene: &Scene,
        local_t: f32,
        global_t: f32,
        scene_elapsed_ms: u64,
        words: &[WordTimestamp],
    ) -> RgbaImage;
}
