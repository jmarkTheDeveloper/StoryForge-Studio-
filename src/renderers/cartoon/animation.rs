use crate::core::storyboard::{CameraSpec, Scene, WordTimestamp};

/// Solved per-frame camera transform & parallax offsets for native 1080x1920 composition.
#[derive(Debug, Clone, Copy)]
pub struct CameraState {
    pub zoom: f32,
    pub pan_x: f32,
    pub pan_y: f32,
    pub parallax_far: f32,
    pub parallax_mid: f32,
    pub parallax_near: f32,
}

/// Smooth C2 interpolation curve (smootherstep).
pub fn smootherstep(t: f32) -> f32 {
    let x = t.clamp(0.0, 1.0);
    x * x * x * (x * (x * 6.0 - 15.0) + 10.0)
}

/// Evaluates whether the narrator is actively speaking at `elapsed_ms`.
pub fn is_speaking_at(words: &[WordTimestamp], elapsed_ms: u64) -> bool {
    words
        .iter()
        .any(|w| elapsed_ms >= w.start_ms && elapsed_ms <= w.end_ms)
}

/// Resolves the anticipatory (-100ms) activation progress (0.0..1.0) for a trigger word.
pub fn trigger_progress(
    trigger_word: Option<&str>,
    words: &[WordTimestamp],
    elapsed_ms: u64,
    fallback_t: f32,
) -> f32 {
    if let Some(needle) = trigger_word {
        let lower = needle.to_lowercase();
        if let Some(hit) = words.iter().find(|w| w.word.to_lowercase().contains(&lower)) {
            let start = hit.start_ms.saturating_sub(100);
            if elapsed_ms < start {
                return 0.0;
            }
            return smootherstep((elapsed_ms - start) as f32 / 320.0);
        }
    }
    smootherstep(fallback_t)
}

/// Computes continuous camera motion (dolly, pan, crane, orbit) with parallax factors.
pub fn solve_camera(scene: &Scene, local_t: f32, elapsed_ms: u64, words: &[WordTimestamp]) -> CameraState {
    let cam = scene.camera.as_ref();
    let shot = cam.map(|c| c.shot.as_str()).unwrap_or("medium");
    let movement = cam.map(|c| c.movement.as_str()).unwrap_or("slow_dolly_in");

    let base_zoom = match shot {
        "wide" => 0.96,
        "close_up" => 1.12,
        _ => 1.02,
    };

    let s = smootherstep(local_t);
    let snap = trigger_progress(scene.trigger_word.as_deref(), words, elapsed_ms, local_t) * 0.03;

    let (zoom_delta, pan_x, pan_y) = match movement {
        "pan_right" => (0.03 * s, -45.0 + 90.0 * s, (s * std::f32::consts::PI).sin() * -12.0),
        "pan_left" => (0.03 * s, 45.0 - 90.0 * s, (s * std::f32::consts::PI).sin() * -10.0),
        "crane_down" => (0.06 * s, -15.0 + 30.0 * s, -55.0 + 65.0 * s),
        "orbit_subtle" => (
            0.05 * s,
            (s * std::f32::consts::PI).sin() * 48.0,
            (s * std::f32::consts::PI).cos() * -14.0,
        ),
        _ => (0.08 * s + snap, -18.0 + 36.0 * s, 10.0 - 20.0 * s),
    };

    CameraState {
        zoom: base_zoom + zoom_delta,
        pan_x,
        pan_y,
        parallax_far: pan_x * 0.25,
        parallax_mid: pan_x * 0.65,
        parallax_near: pan_x * 1.45,
    }
}

#[allow(dead_code)]
pub fn default_camera_for_index(idx: usize) -> CameraSpec {
    match idx % 5 {
        0 => CameraSpec { shot: "wide".into(), movement: "slow_dolly_in".into() },
        1 => CameraSpec { shot: "medium".into(), movement: "pan_right".into() },
        2 => CameraSpec { shot: "medium".into(), movement: "crane_down".into() },
        3 => CameraSpec { shot: "close_up".into(), movement: "orbit_subtle".into() },
        _ => CameraSpec { shot: "wide".into(), movement: "pan_left".into() },
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn trigger_activates_100ms_ahead_of_word() {
        let words = vec![WordTimestamp {
            word: "sunlight".into(),
            start_ms: 2000,
            end_ms: 2450,
        }];
        assert_eq!(trigger_progress(Some("sunlight"), &words, 1850, 0.0), 0.0);
        assert!(trigger_progress(Some("sunlight"), &words, 1950, 0.0) > 0.0);
        assert!(is_speaking_at(&words, 2100));
        assert!(!is_speaking_at(&words, 2600));
    }
}
