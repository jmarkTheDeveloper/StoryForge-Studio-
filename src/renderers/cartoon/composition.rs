use font8x8::{UnicodeFonts, BASIC_FONTS};
use image::{Rgba, RgbaImage};
use tiny_skia::{
    Color, FillRule, LineCap, LineJoin, Paint, Path, PathBuilder, Pixmap, Rect, Stroke, Transform,
};

use crate::core::storyboard::{Scene, SceneObject, WordTimestamp};
use crate::renderers::cartoon::animation::CameraState;

/// Draws all independently animated scene objects (sun, plant, water, molecule, glucose).
pub fn draw_scene_objects(
    pixmap: &mut Pixmap,
    objects: &[SceneObject],
    cam: &CameraState,
    local_t: f32,
) {
    let ink = Color::from_rgba8(36, 23, 38, 255);
    for (idx, obj) in objects.iter().enumerate() {
        let kind = obj.kind.to_lowercase();
        let ox = 735.0 + cam.parallax_mid + (idx as f32 % 2.0) * 40.0;
        if kind.contains("sun") {
            draw_sun_object(pixmap, 830.0 + cam.parallax_far, 340.0, local_t, ink);
        } else if kind.contains("plant") || kind.contains("leaf") || kind.contains("tree") {
            draw_plant_object(pixmap, 755.0 + cam.parallax_mid, 1295.0, local_t, ink);
        } else if kind.contains("water") || kind.contains("h2o") || kind.contains("drop") {
            draw_water_stream(pixmap, 755.0 + cam.parallax_mid, 960.0, local_t, ink);
        } else if kind.contains("glucose") || kind.contains("sugar") || kind.contains("crystal") {
            draw_glucose_ring(pixmap, ox, 860.0, local_t, ink);
        } else if kind.contains("rocket") {
            draw_rocket_object(pixmap, ox, 920.0, local_t, ink);
        } else if kind.contains("planet") {
            draw_planet_object(pixmap, ox, 840.0, local_t, ink);
        } else if kind.contains("coffee") || kind.contains("mug") {
            draw_coffee_object(pixmap, ox, 1180.0, local_t, ink);
        } else if kind.contains("screen") || kind.contains("book") {
            draw_screen_object(pixmap, ox, 900.0, local_t, ink);
        } else if kind.contains("clock") || kind.contains("coin") {
            draw_clock_object(pixmap, ox, 860.0, local_t, ink);
        } else {
            draw_molecule_object(pixmap, ox, 840.0 + (idx as f32) * 70.0, local_t, ink);
        }
    }
}

fn draw_sun_object(pixmap: &mut Pixmap, cx: f32, cy: f32, local_t: f32, ink: Color) {
    let pulse = 1.0 + (local_t * 8.0).sin() * 0.05;
    // Soft radiant aura + diagonal volumetric sunbeams
    let mut aura = Paint::default();
    aura.set_color(Color::from_rgba8(254, 240, 138, 70));
    aura.anti_alias = true;
    if let Some(c) = PathBuilder::from_circle(cx, cy, 185.0 * pulse) {
        pixmap.fill_path(&c, &aura, FillRule::Winding, Transform::identity(), None);
    }

    let mut beam_pb = PathBuilder::new();
    beam_pb.move_to(cx - 50.0, cy + 70.0);
    beam_pb.line_to(cx + 60.0, cy + 70.0);
    beam_pb.line_to(560.0, 1360.0);
    beam_pb.line_to(260.0, 1360.0);
    beam_pb.close();
    if let Some(p) = beam_pb.finish() {
        let mut bp = Paint::default();
        bp.set_color(Color::from_rgba8(254, 243, 199, 48));
        pixmap.fill_path(&p, &bp, FillRule::Winding, Transform::identity(), None);
    }

    // Core sun disc with ink outline
    if let Some(disc) = PathBuilder::from_circle(cx, cy, 92.0 * pulse) {
        fill_and_outline(pixmap, &disc, Color::from_rgba8(250, 204, 21, 255), ink, 9.0);
    }
}

fn draw_plant_object(pixmap: &mut Pixmap, cx: f32, base_y: f32, local_t: f32, ink: Color) {
    // Ground shadow
    if let Some(sh) = make_ellipse(cx, base_y + 12.0, 128.0, 24.0) {
        fill_path(pixmap, &sh, Color::from_rgba8(15, 23, 42, 70));
    }

    // Terracotta pot body
    let mut pot = PathBuilder::new();
    pot.move_to(cx - 102.0, base_y - 160.0);
    pot.line_to(cx + 102.0, base_y - 160.0);
    pot.line_to(cx + 76.0, base_y);
    pot.line_to(cx - 76.0, base_y);
    pot.close();
    if let Some(p) = pot.finish() {
        fill_and_outline(pixmap, &p, Color::from_rgba8(194, 65, 12, 255), ink, 9.0);
    }

    // Pot rim
    if let Some(rim) = Rect::from_xywh(cx - 118.0, base_y - 196.0, 236.0, 42.0) {
        let rim_path = PathBuilder::from_rect(rim);
        fill_and_outline(pixmap, &rim_path, Color::from_rgba8(234, 88, 12, 255), ink, 9.0);
    }

    // Curved organic stem
    let sway = (local_t * 5.0).sin() * 14.0;
    let mut stem = PathBuilder::new();
    stem.move_to(cx, base_y - 196.0);
    stem.cubic_to(
        cx - 12.0,
        base_y - 310.0,
        cx + 16.0 + sway * 0.5,
        base_y - 410.0,
        cx + sway,
        base_y - 505.0,
    );
    if let Some(p) = stem.finish() {
        stroke_path(pixmap, &p, ink, 24.0);
        stroke_path(pixmap, &p, Color::from_rgba8(22, 163, 74, 255), 14.0);
    }

    // 5 sculpted veined leaves
    let leaves = [
        (cx - 4.0, base_y - 290.0, -2.5, 1.0),
        (cx + 6.0, base_y - 315.0, -0.45, 1.05),
        (cx - 2.0 + sway * 0.4, base_y - 405.0, -2.35, 0.92),
        (cx + 8.0 + sway * 0.5, base_y - 425.0, -0.55, 0.95),
        (cx + sway, base_y - 500.0, -1.55, 0.85),
    ];
    for (lx, ly, ang, sc) in leaves {
        draw_leaf(pixmap, lx, ly, ang + sway * 0.004, sc, ink);
    }
}

fn draw_leaf(pixmap: &mut Pixmap, x: f32, y: f32, angle: f32, scale: f32, ink: Color) {
    let mut pb = PathBuilder::new();
    pb.move_to(0.0, 0.0);
    pb.cubic_to(45.0, -68.0, 130.0, -56.0, 165.0, -6.0);
    pb.cubic_to(122.0, 52.0, 44.0, 44.0, 0.0, 0.0);
    pb.close();

    let xf = Transform::from_scale(scale, scale)
        .post_rotate(angle.to_degrees())
        .post_translate(x, y);

    if let Some(raw) = pb.finish() {
        if let Some(path) = raw.transform(xf) {
            fill_and_outline(pixmap, &path, Color::from_rgba8(34, 197, 94, 255), ink, 8.0);
        }
    }
}

fn draw_water_stream(pixmap: &mut Pixmap, cx: f32, base_y: f32, local_t: f32, ink: Color) {
    for i in 0..5 {
        let cycle = (local_t * 2.2 + i as f32 * 0.2) % 1.0;
        let dx = ((i as f32 * 2.1).sin()) * 68.0;
        let dy = -160.0 + cycle * 320.0;
        if let Some(drop) = make_ellipse(cx + dx, base_y + dy, 22.0, 30.0) {
            fill_and_outline(pixmap, &drop, Color::from_rgba8(56, 189, 248, 255), ink, 6.0);
        }
    }
}

fn draw_glucose_ring(pixmap: &mut Pixmap, cx: f32, cy: f32, local_t: f32, ink: Color) {
    let rot = local_t * 1.4;
    let r = 92.0;
    let mut pts = [(0.0f32, 0.0f32); 6];
    for i in 0..6 {
        let a = rot + (i as f32) * std::f32::consts::FRAC_PI_3;
        pts[i] = (cx + a.cos() * r, cy + a.sin() * r);
    }

    let mut bonds = PathBuilder::new();
    bonds.move_to(pts[0].0, pts[0].1);
    for pt in &pts[1..] {
        bonds.line_to(pt.0, pt.1);
    }
    bonds.close();
    if let Some(p) = bonds.finish() {
        stroke_path(pixmap, &p, ink, 16.0);
        stroke_path(pixmap, &p, Color::from_rgba8(254, 240, 138, 255), 8.0);
    }

    for (px, py) in pts {
        if let Some(node) = PathBuilder::from_circle(px, py, 24.0) {
            fill_and_outline(pixmap, &node, Color::from_rgba8(250, 204, 21, 255), ink, 7.0);
        }
    }
}

fn draw_molecule_object(pixmap: &mut Pixmap, cx: f32, cy: f32, local_t: f32, ink: Color) {
    let bob = (local_t * 6.0).sin() * 18.0;
    let mut bond = PathBuilder::new();
    bond.move_to(cx - 72.0, cy + bob);
    bond.line_to(cx + 72.0, cy + bob);
    if let Some(p) = bond.finish() {
        stroke_path(pixmap, &p, ink, 16.0);
        stroke_path(pixmap, &p, Color::from_rgba8(226, 232, 240, 255), 8.0);
    }
    if let Some(left) = PathBuilder::from_circle(cx - 72.0, cy + bob, 34.0) {
        fill_and_outline(pixmap, &left, Color::from_rgba8(56, 189, 248, 255), ink, 7.0);
    }
    if let Some(right) = PathBuilder::from_circle(cx + 72.0, cy + bob, 34.0) {
        fill_and_outline(pixmap, &right, Color::from_rgba8(56, 189, 248, 255), ink, 7.0);
    }
    if let Some(mid) = PathBuilder::from_circle(cx, cy + bob, 40.0) {
        fill_and_outline(pixmap, &mid, Color::from_rgba8(51, 65, 85, 255), ink, 7.0);
    }
}

fn draw_rocket_object(pixmap: &mut Pixmap, cx: f32, cy: f32, local_t: f32, ink: Color) {
    let lift = (local_t * 7.0).sin() * 24.0;
    let y = cy + lift;
    // Exhaust flame
    let mut flame = PathBuilder::new();
    flame.move_to(cx - 32.0, y + 110.0);
    flame.line_to(cx + 32.0, y + 110.0);
    flame.line_to(cx, y + 195.0 + (local_t * 25.0).sin() * 14.0);
    flame.close();
    if let Some(p) = flame.finish() {
        fill_path(pixmap, &p, Color::from_rgba8(250, 204, 21, 240));
    }
    // Fuselage
    if let Some(body) = Rect::from_xywh(cx - 48.0, y - 90.0, 96.0, 200.0) {
        let p = PathBuilder::from_rect(body);
        fill_and_outline(pixmap, &p, Color::from_rgba8(248, 250, 252, 255), ink, 9.0);
    }
    // Nose cone
    let mut nose = PathBuilder::new();
    nose.move_to(cx - 48.0, y - 90.0);
    nose.line_to(cx + 48.0, y - 90.0);
    nose.line_to(cx, y - 185.0);
    nose.close();
    if let Some(p) = nose.finish() {
        fill_and_outline(pixmap, &p, Color::from_rgba8(239, 68, 68, 255), ink, 9.0);
    }
    // Window
    if let Some(win) = PathBuilder::from_circle(cx, y - 20.0, 26.0) {
        fill_and_outline(pixmap, &win, Color::from_rgba8(56, 189, 248, 255), ink, 7.0);
    }
}

fn draw_planet_object(pixmap: &mut Pixmap, cx: f32, cy: f32, local_t: f32, ink: Color) {
    let bob = (local_t * 4.0).sin() * 16.0;
    if let Some(ring) = make_ellipse(cx, cy + bob, 165.0, 42.0) {
        stroke_path(pixmap, &ring, Color::from_rgba8(253, 230, 138, 230), 18.0);
    }
    if let Some(body) = PathBuilder::from_circle(cx, cy + bob, 98.0) {
        fill_and_outline(pixmap, &body, Color::from_rgba8(56, 189, 248, 255), ink, 9.0);
    }
}

fn draw_coffee_object(pixmap: &mut Pixmap, cx: f32, base_y: f32, local_t: f32, ink: Color) {
    // Steam wisps
    let wisp = (local_t * 5.0).sin() * 16.0;
    for dx in [-24.0, 24.0] {
        let mut s = PathBuilder::new();
        s.move_to(cx + dx, base_y - 165.0);
        s.quad_to(cx + dx + wisp, base_y - 220.0, cx + dx - wisp, base_y - 265.0);
        if let Some(p) = s.finish() {
            stroke_path(pixmap, &p, Color::from_rgba8(255, 255, 255, 160), 8.0);
        }
    }
    // Mug handle
    if let Some(h) = PathBuilder::from_circle(cx + 74.0, base_y - 75.0, 38.0) {
        stroke_path(pixmap, &h, ink, 20.0);
        stroke_path(pixmap, &h, Color::from_rgba8(248, 250, 252, 255), 10.0);
    }
    // Mug body
    if let Some(r) = Rect::from_xywh(cx - 68.0, base_y - 150.0, 136.0, 150.0) {
        let p = PathBuilder::from_rect(r);
        fill_and_outline(pixmap, &p, Color::from_rgba8(248, 250, 252, 255), ink, 9.0);
    }
}

fn draw_screen_object(pixmap: &mut Pixmap, cx: f32, cy: f32, local_t: f32, ink: Color) {
    let bob = (local_t * 4.0).sin() * 12.0;
    if let Some(frame) = Rect::from_xywh(cx - 120.0, cy - 82.0 + bob, 240.0, 164.0) {
        let p = PathBuilder::from_rect(frame);
        fill_and_outline(pixmap, &p, Color::from_rgba8(30, 41, 59, 255), ink, 9.0);
    }
    if let Some(inner) = Rect::from_xywh(cx - 102.0, cy - 64.0 + bob, 204.0, 128.0) {
        let p = PathBuilder::from_rect(inner);
        fill_path(pixmap, &p, Color::from_rgba8(56, 189, 248, 255));
    }
}

fn draw_clock_object(pixmap: &mut Pixmap, cx: f32, cy: f32, local_t: f32, ink: Color) {
    if let Some(face) = PathBuilder::from_circle(cx, cy, 94.0) {
        fill_and_outline(pixmap, &face, Color::from_rgba8(254, 249, 195, 255), ink, 10.0);
    }
    let ang = local_t * 6.0;
    let mut hand = PathBuilder::new();
    hand.move_to(cx, cy);
    hand.line_to(cx + ang.cos() * 62.0, cy + ang.sin() * 62.0);
    hand.move_to(cx, cy);
    hand.line_to(cx, cy - 46.0);
    if let Some(p) = hand.finish() {
        stroke_path(pixmap, &p, ink, 10.0);
    }
}

/// Converts a premultiplied `tiny_skia::Pixmap` into an un-premultiplied `image::RgbaImage`
/// and overlays the top progress bar, scene heading badge, and synced karaoke subtitles.
pub fn finalize_frame(
    pixmap: &Pixmap,
    scene: &Scene,
    global_t: f32,
    elapsed_ms: u64,
    words: &[WordTimestamp],
) -> RgbaImage {
    let w = pixmap.width();
    let h = pixmap.height();
    let mut raw = Vec::with_capacity((w * h * 4) as usize);
    for px in pixmap.pixels() {
        let c = px.demultiply();
        raw.push(c.red());
        raw.push(c.green());
        raw.push(c.blue());
        raw.push(c.alpha());
    }
    let mut img = RgbaImage::from_raw(w, h, raw).expect("pixmap size matches image");

    // Top thin gold progress bar
    let bar_w = ((w as f32) * global_t.clamp(0.0, 1.0)) as u32;
    fill_rgba_rect(&mut img, 0, 0, bar_w, 8, Rgba([250, 204, 21, 255]));

    // Top-left high-contrast scene heading pill
    if let Some(heading) = scene.heading.as_deref().or_else(|| scene.banner.as_ref().map(|b| b.text.as_str())) {
        let upper = heading.to_uppercase();
        let scale = 4u32;
        let text_w = (upper.chars().count() as u32) * 8 * scale;
        let box_w = (text_w + 56).min(w - 80);
        fill_rgba_rect(&mut img, 48, 56, box_w, 72, Rgba([15, 23, 42, 220]));
        draw_bitmap_text(&mut img, &upper, 76, 76, scale, Rgba([255, 255, 255, 255]));
    }

    // Bottom synced karaoke subtitle pill
    if !words.is_empty() {
        draw_karaoke_bar(&mut img, words, elapsed_ms);
    }

    img
}

fn draw_karaoke_bar(img: &mut RgbaImage, words: &[WordTimestamp], elapsed_ms: u64) {
    let active_idx = words
        .iter()
        .position(|w| elapsed_ms >= w.start_ms && elapsed_ms <= w.end_ms)
        .or_else(|| words.iter().rposition(|w| elapsed_ms >= w.start_ms))
        .unwrap_or(0);

    let chunk_start = (active_idx / 3) * 3;
    let chunk_end = (chunk_start + 3).min(words.len());
    let window = &words[chunk_start..chunk_end];

    let scale = 4u32;
    let total_chars: usize = window.iter().map(|w| w.word.chars().count() + 1).sum();
    let total_w = (total_chars.saturating_sub(1) as u32) * 8 * scale;
    let box_w = (total_w + 64).min(img.width() - 64);
    let bx = (img.width() - box_w) / 2;
    let by = img.height() - 210;

    fill_rgba_rect(img, bx, by, box_w, 84, Rgba([15, 23, 42, 228]));

    let mut cx = bx + 32;
    for (offset, w) in window.iter().enumerate() {
        let is_active = chunk_start + offset == active_idx;
        let col = if is_active {
            Rgba([250, 204, 21, 255])
        } else {
            Rgba([248, 250, 252, 255])
        };
        let upper = w.word.to_uppercase();
        draw_bitmap_text(img, &upper, cx, by + 22, scale, col);
        cx += (upper.chars().count() as u32 + 1) * 8 * scale;
    }
}

fn fill_rgba_rect(img: &mut RgbaImage, x: u32, y: u32, w: u32, h: u32, col: Rgba<u8>) {
    let max_x = (x + w).min(img.width());
    let max_y = (y + h).min(img.height());
    for py in y..max_y {
        for px in x..max_x {
            img.put_pixel(px, py, col);
        }
    }
}

fn draw_bitmap_text(img: &mut RgbaImage, text: &str, x: u32, y: u32, scale: u32, col: Rgba<u8>) {
    for (idx, ch) in text.chars().enumerate() {
        let glyph = BASIC_FONTS.get(ch).unwrap_or([0; 8]);
        let gx = x + (idx as u32) * 8 * scale;
        for (row, bits) in glyph.iter().enumerate() {
            for col_bit in 0..8 {
                if (bits >> col_bit) & 1 == 1 {
                    fill_rgba_rect(
                        img,
                        gx + (col_bit as u32) * scale,
                        y + (row as u32) * scale,
                        scale,
                        scale,
                        col,
                    );
                }
            }
        }
    }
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
