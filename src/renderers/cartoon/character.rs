use tiny_skia::{
    Color, FillRule, LineCap, LineJoin, Paint, Path, PathBuilder, Pixmap, Stroke, Transform,
};

use crate::core::storyboard::CharacterSpec;

/// Draws a high-resolution, anti-aliased 2.5D ink-outlined character rig at native 1080x1920.
pub fn draw_character(
    pixmap: &mut Pixmap,
    spec: &CharacterSpec,
    scene_idx: usize,
    local_t: f32,
    is_speaking: bool,
    base_x: f32,
    base_y: f32,
) {
    let ink_col = Color::from_rgba8(36, 23, 38, 255); // #241726 plum ink
    let white_col = Color::from_rgba8(255, 255, 255, 255);

    let t = local_t * 10.0;
    let walk_p = (local_t * 3.5).min(1.0);
    let walk_offset = if scene_idx == 0 { (1.0 - walk_p) * -180.0 } else { 0.0 };
    let walk_swing = if scene_idx == 0 && walk_p < 1.0 {
        (t * 2.5).sin() * 44.0
    } else {
        0.0
    };

    let pose = spec.pose.as_str();
    let crouch = if pose == "crouching_inspect" { 68.0 } else { 0.0 };
    let hop = if pose == "celebrating" {
        (t * 1.6).sin().abs() * -38.0
    } else {
        0.0
    };
    let sway = t.sin() * 10.0;

    let cx = base_x + walk_offset + sway;
    let cy = base_y + crouch + hop;

    // Ground contact shadow
    if let Some(shadow) = make_ellipse(cx, base_y + 390.0, 108.0, 22.0) {
        let mut sp = Paint::default();
        sp.set_color(Color::from_rgba8(15, 23, 42, 75));
        sp.anti_alias = true;
        pixmap.fill_path(&shadow, &sp, FillRule::Winding, Transform::identity(), None);
    }

    // 1. Articulated Legs
    let mut legs = PathBuilder::new();
    if pose == "crouching_inspect" {
        legs.move_to(cx - 16.0, cy + 165.0);
        legs.line_to(cx - 82.0, cy + 255.0);
        legs.line_to(cx - 52.0, base_y + 382.0);
        legs.move_to(cx + 16.0, cy + 165.0);
        legs.line_to(cx + 88.0, cy + 255.0);
        legs.line_to(cx + 62.0, base_y + 382.0);
    } else {
        legs.move_to(cx - 16.0, cy + 170.0);
        legs.line_to(cx - 56.0 + walk_swing, cy + 285.0);
        legs.line_to(cx - 68.0 + walk_swing * 1.15, cy + 385.0);
        legs.move_to(cx + 16.0, cy + 170.0);
        legs.line_to(cx + 58.0 - walk_swing, cy + 285.0);
        legs.line_to(cx + 72.0 - walk_swing * 1.15, cy + 385.0);
    }
    if let Some(p) = legs.finish() {
        stroke_ink_limb(pixmap, &p, ink_col, white_col, 24.0);
    }

    // 2. Stylized Torso Capsule
    if let Some(body) = make_rounded_rect(cx - 42.0, cy - 12.0, 84.0, 192.0, 38.0) {
        fill_and_outline(pixmap, &body, white_col, ink_col, 11.0);
    }

    // 3. Expressive Pose-Driven Arms
    let wave = (t * 1.8).sin() * 32.0;
    let mut arms = PathBuilder::new();
    match pose {
        "waving" => {
            arms.move_to(cx - 34.0, cy + 18.0);
            arms.line_to(cx - 96.0, cy + 102.0);
            arms.line_to(cx - 72.0, cy + 158.0);
            arms.move_to(cx + 34.0, cy + 18.0);
            arms.line_to(cx + 112.0, cy - 46.0);
            arms.line_to(cx + 148.0 + wave, cy - 125.0);
        }
        "pointing_up" => {
            arms.move_to(cx - 34.0, cy + 18.0);
            arms.line_to(cx - 78.0, cy + 92.0);
            arms.line_to(cx - 44.0, cy + 138.0);
            arms.move_to(cx + 34.0, cy + 18.0);
            arms.line_to(cx + 108.0, cy - 68.0);
            arms.line_to(cx + 172.0, cy - 160.0 + wave * 0.35);
        }
        "pointing_right" | "pointing" => {
            arms.move_to(cx - 34.0, cy + 18.0);
            arms.line_to(cx - 82.0, cy + 98.0);
            arms.line_to(cx - 52.0, cy + 144.0);
            arms.move_to(cx + 34.0, cy + 18.0);
            arms.line_to(cx + 134.0, cy - 6.0);
            arms.line_to(cx + 210.0 + wave * 0.3, cy - 28.0);
        }
        "crouching_inspect" => {
            arms.move_to(cx - 34.0, cy + 18.0);
            arms.line_to(cx - 88.0, cy + 95.0);
            arms.line_to(cx - 56.0, cy + 145.0);
            arms.move_to(cx + 36.0, cy + 18.0);
            arms.line_to(cx + 128.0, cy + 88.0);
            arms.line_to(cx + 188.0, cy + 125.0 + wave * 0.25);
        }
        "celebrating" => {
            arms.move_to(cx - 34.0, cy + 18.0);
            arms.line_to(cx - 114.0, cy - 52.0 + wave * 0.4);
            arms.line_to(cx - 144.0, cy - 130.0 - wave * 0.45);
            arms.move_to(cx + 34.0, cy + 18.0);
            arms.line_to(cx + 114.0, cy - 52.0 - wave * 0.4);
            arms.line_to(cx + 144.0, cy - 130.0 + wave * 0.45);
        }
        _ => {
            // Conversational explaining gesture
            arms.move_to(cx - 34.0, cy + 18.0);
            arms.line_to(cx - 102.0, cy + 68.0 + wave * 0.55);
            arms.line_to(cx - 136.0, cy + 16.0 + wave * 0.75);
            arms.move_to(cx + 34.0, cy + 18.0);
            arms.line_to(cx + 108.0, cy + 56.0 - wave * 0.55);
            arms.line_to(cx + 158.0, cy + 4.0 - wave * 0.75);
        }
    }
    if let Some(p) = arms.finish() {
        stroke_ink_limb(pixmap, &p, ink_col, white_col, 22.0);
    }

    // 4. Bean Head (h/w ~0.94)
    let head_cy = cy - 98.0;
    if let Some(head) = make_ellipse(cx + 4.0, head_cy, 96.0, 90.0) {
        fill_and_outline(pixmap, &head, white_col, ink_col, 12.0);
    }

    // 5. Eyes & Eyebrows
    let is_blink = ((local_t * 30.0) as u32) % 85 > 81;
    let eye_y = if pose == "pointing_up" {
        head_cy - 18.0
    } else if pose == "crouching_inspect" {
        head_cy + 4.0
    } else {
        head_cy - 8.0
    };
    let brow_lift = if spec.expression == "excited" || pose == "celebrating" {
        -12.0
    } else {
        -4.0
    };

    let mut brow = PathBuilder::new();
    brow.move_to(cx - 46.0, eye_y - 30.0 + brow_lift);
    brow.quad_to(cx - 26.0, eye_y - 42.0 + brow_lift, cx - 8.0, eye_y - 30.0 + brow_lift);
    brow.move_to(cx + 16.0, eye_y - 30.0 + brow_lift);
    brow.quad_to(cx + 36.0, eye_y - 42.0 + brow_lift, cx + 54.0, eye_y - 30.0 + brow_lift);
    if let Some(p) = brow.finish() {
        stroke_path(pixmap, &p, ink_col, 7.0);
    }

    if is_blink {
        let mut blink = PathBuilder::new();
        blink.move_to(cx - 42.0, eye_y);
        blink.line_to(cx - 12.0, eye_y);
        blink.move_to(cx + 18.0, eye_y);
        blink.line_to(cx + 48.0, eye_y);
        if let Some(p) = blink.finish() {
            stroke_path(pixmap, &p, ink_col, 8.0);
        }
    } else {
        for ex in [cx - 24.0, cx + 34.0] {
            if let Some(eye) = make_ellipse(ex, eye_y, 13.0, 18.0) {
                fill_path(pixmap, &eye, ink_col);
            }
            if let Some(glint) = PathBuilder::from_circle(ex + 3.0, eye_y - 6.0, 4.5) {
                fill_path(pixmap, &glint, white_col);
            }
        }
    }

    // 6. Speech-synced swappable mouth shapes
    let mouth_step = ((local_t * 16.0) as u32) % 4;
    if is_speaking && mouth_step < 3 {
        let (rx, ry) = match mouth_step {
            0 => (22.0, 16.0),
            1 => (18.0, 11.0),
            _ => (15.0, 6.0),
        };
        if let Some(m) = make_ellipse(cx + 6.0, head_cy + 34.0, rx, ry) {
            fill_path(pixmap, &m, ink_col);
        }
    } else {
        let mut smile = PathBuilder::new();
        smile.move_to(cx - 18.0, head_cy + 28.0);
        smile.quad_to(cx + 6.0, head_cy + 48.0, cx + 30.0, head_cy + 28.0);
        if let Some(p) = smile.finish() {
            stroke_path(pixmap, &p, ink_col, 8.0);
        }
    }
}

fn stroke_ink_limb(pixmap: &mut Pixmap, path: &Path, ink: Color, fill: Color, width: f32) {
    stroke_path(pixmap, path, ink, width + 14.0);
    stroke_path(pixmap, path, fill, width);
}

fn stroke_path(pixmap: &mut Pixmap, path: &Path, color: Color, width: f32) {
    let mut paint = Paint::default();
    paint.set_color(color);
    paint.anti_alias = true;
    let mut stroke = Stroke::default();
    stroke.width = width;
    stroke.line_cap = LineCap::Round;
    stroke.line_join = LineJoin::Round;
    pixmap.stroke_path(path, &paint, &stroke, Transform::identity(), None);
}

fn fill_path(pixmap: &mut Pixmap, path: &Path, color: Color) {
    let mut paint = Paint::default();
    paint.set_color(color);
    paint.anti_alias = true;
    pixmap.fill_path(path, &paint, FillRule::Winding, Transform::identity(), None);
}

fn fill_and_outline(pixmap: &mut Pixmap, path: &Path, fill: Color, ink: Color, ink_w: f32) {
    fill_path(pixmap, path, fill);
    stroke_path(pixmap, path, ink, ink_w);
}

fn make_ellipse(cx: f32, cy: f32, rx: f32, ry: f32) -> Option<Path> {
    let c = PathBuilder::from_circle(0.0, 0.0, 1.0)?;
    c.transform(Transform::from_scale(rx, ry).post_translate(cx, cy))
}

fn make_rounded_rect(x: f32, y: f32, w: f32, h: f32, r: f32) -> Option<Path> {
    let r = r.min(w * 0.5).min(h * 0.5);
    let mut pb = PathBuilder::new();
    pb.move_to(x + r, y);
    pb.line_to(x + w - r, y);
    pb.quad_to(x + w, y, x + w, y + r);
    pb.line_to(x + w, y + h - r);
    pb.quad_to(x + w, y + h, x + w - r, y + h);
    pb.line_to(x + r, y + h);
    pb.quad_to(x, y + h, x, y + h - r);
    pb.line_to(x, y + r);
    pb.quad_to(x, y, x + r, y);
    pb.close();
    pb.finish()
}
