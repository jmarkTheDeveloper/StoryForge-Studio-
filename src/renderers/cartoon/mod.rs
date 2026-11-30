pub mod animation;
pub mod character;
pub mod composition;
pub mod environment;

use image::RgbaImage;
use tiny_skia::Pixmap;

use crate::core::storyboard::{
    CharacterSpec, EnvironmentKind, Scene, Storyboard, WordTimestamp,
};
use crate::renderers::{FrameRenderer, OUT_H, OUT_W};

/// Native 1080x1920 anti-aliased Cartoon Documentary Renderer composed of
/// 4 modular engines: Environment, Character, Animation, and Composition.
pub struct CartoonDocumentaryRenderer;

impl FrameRenderer for CartoonDocumentaryRenderer {
    fn render_frame(
        &self,
        sb: &Storyboard,
        scene: &Scene,
        local_t: f32,
        global_t: f32,
        scene_elapsed_ms: u64,
        words: &[WordTimestamp],
    ) -> RgbaImage {
        let mut pixmap = Pixmap::new(OUT_W, OUT_H).expect("1080x1920 pixmap");

        let scene_idx = sb
            .scenes
            .iter()
            .position(|s| s.id == scene.id)
            .unwrap_or(0);

        let env = scene.environment.unwrap_or(EnvironmentKind::IllustratedGreenGarden);
        let cam = animation::solve_camera(scene, local_t, scene_elapsed_ms, words);
        let speaking = animation::is_speaking_at(words, scene_elapsed_ms);

        // 1. Environment Engine (sky, clouds/stars, parallax hills/walls, ground)
        environment::draw_environment(&mut pixmap, env, &cam, local_t);

        // 2. Scene Objects (independently animated sun, plant, water, molecules, glucose)
        composition::draw_scene_objects(&mut pixmap, &scene.objects, &cam, local_t);

        // 3. Character Engine (high-res 2.5D ink rig with beat-driven acting)
        let default_poses = [
            "waving",
            "pointing_up",
            "crouching_inspect",
            "explaining",
            "celebrating",
        ];
        let char_spec = scene.character.clone().unwrap_or_else(|| CharacterSpec {
            id: "main_presenter".into(),
            pose: default_poses[scene_idx % default_poses.len()].into(),
            expression: "explaining".into(),
        });
        character::draw_character(
            &mut pixmap,
            &char_spec,
            scene_idx,
            local_t,
            speaking,
            310.0 + cam.parallax_mid * 0.4,
            920.0 + cam.pan_y * 0.5,
        );

        // 4. Foreground Parallax Foliage
        environment::draw_foreground_parallax(&mut pixmap, env, &cam, local_t);

        // 5. Composition Engine (demultiply + progress bar + heading + synced karaoke captions)
        composition::finalize_frame(&pixmap, scene, global_t, scene_elapsed_ms, words)
    }
}
