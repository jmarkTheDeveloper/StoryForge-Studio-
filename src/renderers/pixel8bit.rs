use font8x8::{UnicodeFonts, BASIC_FONTS};
use image::{imageops::FilterType, Rgba, RgbaImage};

use crate::core::storyboard::{Banner, Callout, Element, Scene, Storyboard, WellSpec, WordTimestamp};
use crate::renderers::{FrameRenderer, NATIVE_H, NATIVE_W, OUT_H, OUT_W};

/// Crisp 270x480 8-bit pixel-art renderer upscaled 4x Nearest-Neighbor to 1080x1920.
pub struct Pixel8BitRenderer;

impl FrameRenderer for Pixel8BitRenderer {
    fn render_frame(
        &self,
        _sb: &Storyboard,
        scene: &Scene,
        local_t: f32,
        global_t: f32,
        scene_elapsed_ms: u64,
        words: &[WordTimestamp],
    ) -> RgbaImage {
        let bg = parse_hex(&scene.background, Rgba([13, 19, 33, 255]));
        let mut canvas = RgbaImage::from_pixel(NATIVE_W, NATIVE_H, bg);

        draw_subtle_grid(&mut canvas, bg, global_t);

        for elem in &scene.elements {
            match elem {
                Element::LabCard { x, y, wells } => {
                    draw_lab_card(&mut canvas, *x, *y, wells, local_t)
                }
                Element::Dropper {
                    start_x,
                    end_x,
                    y,
                    drop_color,
                } => {
                    let col = parse_hex(drop_color, Rgba([214, 40, 40, 255]));
                    draw_dropper(&mut canvas, *start_x, *end_x, *y, col, local_t);
                }
                Element::MicroscopeCells {
                    cell_count,
                    clumped,
                    cell_color,
                    antibody_color,
                } => {
                    let c_col = parse_hex(cell_color, Rgba([230, 57, 70, 255]));
                    let a_col = parse_hex(antibody_color, Rgba([76, 201, 240, 255]));
                    draw_microscope_cells(
                        &mut canvas,
                        *cell_count,
                        *clumped,
                        c_col,
                        a_col,
                        local_t,
                    );
                }
                Element::Stickman {
                    x,
                    y,
                    pose,
                    color,
                    scale,
                } => {
                    let col = parse_hex(color, Rgba([248, 249, 250, 255]));
                    draw_stickman(&mut canvas, *x, *y, pose, col, (*scale).max(1), local_t);
                }
                Element::Rect {
                    x,
                    y,
                    w,
                    h,
                    color,
                    filled,
                } => {
                    let col = parse_hex(color, Rgba([76, 201, 240, 255]));
                    if *filled {
                        fill_rect(&mut canvas, *x, *y, *w, *h, col);
                    } else {
                        stroke_rect(&mut canvas, *x, *y, *w, *h, col);
                    }
                }
            }
        }

        if let Some(banner) = &scene.banner {
            draw_banner(&mut canvas, banner);
        }

        for callout in &scene.callouts {
            draw_callout(&mut canvas, callout, local_t);
        }

        if !words.is_empty() {
            draw_karaoke_captions(&mut canvas, words, scene_elapsed_ms);
        }

        // Top thin red progress bar
        let bar_w = ((NATIVE_W as f32) * global_t.clamp(0.0, 1.0)) as i32;
        fill_rect(&mut canvas, 0, 0, bar_w, 3, Rgba([230, 57, 70, 255]));

        image::imageops::resize(&canvas, OUT_W, OUT_H, FilterType::Nearest)
    }
}

/// Renders synced word-by-word karaoke captions in a 3-word sliding window at the bottom.
fn draw_karaoke_captions(img: &mut RgbaImage, words: &[WordTimestamp], elapsed_ms: u64) {
    let active_idx = words
        .iter()
        .position(|w| elapsed_ms >= w.start_ms && elapsed_ms <= w.end_ms)
        .or_else(|| words.iter().rposition(|w| elapsed_ms >= w.start_ms))
        .unwrap_or(0);

    let chunk_start = (active_idx / 3) * 3;
    let chunk_end = (chunk_start + 3).min(words.len());
    let window = &words[chunk_start..chunk_end];

    let total_chars: usize = window.iter().map(|w| w.word.chars().count() + 1).sum();
    let total_w = (total_chars.saturating_sub(1) as i32) * 8;
    let box_w = (total_w + 16).min((NATIVE_W as i32) - 16);
    let bx = ((NATIVE_W as i32) - box_w) / 2;
    let by = (NATIVE_H as i32) - 44;

    fill_rect(img, bx, by, box_w, 22, Rgba([8, 10, 16, 235]));
    stroke_rect(img, bx, by, box_w, 22, Rgba([255, 209, 102, 255]));

    let mut cursor_x = bx + 8;
    for (offset, w) in window.iter().enumerate() {
        let is_active = chunk_start + offset == active_idx;
        let col = if is_active {
            Rgba([255, 209, 102, 255])
        } else {
            Rgba([230, 235, 245, 255])
        };
        let upper = w.word.to_uppercase();
        draw_text(img, &upper, cursor_x, by + 7, 1, col);
        cursor_x += (upper.chars().count() as i32 + 1) * 8;
    }
}

fn draw_subtle_grid(img: &mut RgbaImage, bg: Rgba<u8>, global_t: f32) {
    let step = 24i32;
    let shift = ((global_t * 48.0) as i32) % step;
    let grid_col = Rgba([
        bg[0].saturating_add(8),
        bg[1].saturating_add(8),
        bg[2].saturating_add(12),
        255,
    ]);
    for y in (shift..NATIVE_H as i32).step_by(step as usize) {
        for x in 0..NATIVE_W as i32 {
            if x % 4 == 0 {
                put_px(img, x, y, grid_col);
            }
        }
    }
}

fn draw_banner(img: &mut RgbaImage, banner: &Banner) {
    let scale = banner.scale.max(1) as i32;
    let col = parse_hex(&banner.color, Rgba([255, 209, 102, 255]));
    let text_w = (banner.text.chars().count() as i32) * 8 * scale;
    let x = ((NATIVE_W as i32) - text_w) / 2;
    let y = 24;
    draw_text(img, &banner.text, x + 1, y + 1, scale as u32, Rgba([0, 0, 0, 220]));
    draw_text(img, &banner.text, x, y, scale as u32, col);
}

fn draw_lab_card(img: &mut RgbaImage, x: i32, y: i32, wells: &[WellSpec], local_t: f32) {
    let card_w = 230;
    let card_h = 104;
    let card_bg = Rgba([234, 224, 204, 255]);
    let card_border = Rgba([60, 56, 48, 255]);

    fill_rect(img, x, y, card_w, card_h, card_bg);
    stroke_rect(img, x, y, card_w, card_h, card_border);
    stroke_rect(img, x + 2, y + 2, card_w - 4, card_h - 4, Rgba([180, 170, 150, 255]));

    let count = wells.len().max(1) as i32;
    let slot_w = (card_w - 16) / count;
    for (i, well) in wells.iter().enumerate() {
        let cx = x + 8 + slot_w * (i as i32) + slot_w / 2;
        let cy = y + 42;
        let r = 18;

        draw_circle(img, cx, cy, r + 2, Rgba([110, 102, 90, 255]));
        draw_circle(img, cx, cy, r, Rgba([250, 246, 238, 255]));

        if well.filled {
            let fill_col = Rgba([196, 30, 42, 255]);
            draw_circle(img, cx, cy, r - 2, fill_col);
            if well.clumped {
                for sy in -(r - 4)..=(r - 4) {
                    for sx in -(r - 4)..=(r - 4) {
                        if sx * sx + sy * sy <= (r - 4) * (r - 4) {
                            let hash = (sx * 31 + sy * 17 + (i as i32) * 7) & 7;
                            if hash < 2 {
                                put_px(img, cx + sx, cy + sy, Rgba([115, 10, 18, 255]));
                            } else if hash == 3 {
                                put_px(img, cx + sx, cy + sy, Rgba([245, 120, 120, 255]));
                            }
                        }
                    }
                }
            }
        }

        if well.highlighted && ((local_t * 6.0) as i32 % 2 == 0 || local_t > 0.4) {
            stroke_rect(
                img,
                cx - r - 5,
                cy - r - 5,
                (r + 5) * 2,
                (r + 5) * 2,
                Rgba([255, 209, 102, 255]),
            );
        }

        let lbl_w = (well.label.chars().count() as i32) * 8;
        draw_text(
            img,
            &well.label,
            cx - lbl_w / 2,
            cy + r + 8,
            1,
            Rgba([30, 30, 35, 255]),
        );
    }
}

fn draw_dropper(
    img: &mut RgbaImage,
    start_x: i32,
    end_x: i32,
    y: i32,
    drop_col: Rgba<u8>,
    local_t: f32,
) {
    let x = start_x + ((end_x - start_x) as f32 * local_t) as i32;
    fill_rect(img, x - 5, y - 24, 10, 12, Rgba([70, 75, 90, 255]));
    fill_rect(img, x - 3, y - 12, 6, 18, Rgba([200, 230, 245, 255]));
    fill_rect(img, x - 2, y - 4, 4, 8, drop_col);
    fill_rect(img, x - 1, y + 6, 2, 6, Rgba([200, 230, 245, 255]));

    let cycle = (local_t * 4.0).fract();
    let dy = y + 14 + (cycle * 75.0) as i32;
    draw_circle(img, x, dy, 3, drop_col);
}

fn draw_microscope_cells(
    img: &mut RgbaImage,
    cell_count: usize,
    clumped: bool,
    cell_col: Rgba<u8>,
    antibody_col: Rgba<u8>,
    local_t: f32,
) {
    let mut positions = Vec::with_capacity(cell_count);
    for i in 0..cell_count {
        let fi = i as f32;
        let base_x = 45.0 + ((i * 53) % 180) as f32;
        let base_y = 120.0 + ((i * 79) % 210) as f32;
        let (cx, cy) = if clumped {
            let target_x = 135.0 + (fi * 1.7).cos() * 34.0;
            let target_y = 225.0 + (fi * 2.3).sin() * 34.0;
            let t = ease_out_cubic(local_t);
            (
                (base_x + (target_x - base_x) * t) as i32,
                (base_y + (target_y - base_y) * t) as i32,
            )
        } else {
            (
                (base_x + (local_t * 6.0 + fi).sin() * 10.0) as i32,
                (base_y + (local_t * 5.0 + fi).cos() * 10.0) as i32,
            )
        };
        positions.push((cx, cy));
    }

    if clumped {
        for pair in positions.windows(2) {
            let (x1, y1) = pair[0];
            let (x2, y2) = pair[1];
            draw_line(img, x1, y1, x2, y2, antibody_col);
            let mx = (x1 + x2) / 2;
            let my = (y1 + y2) / 2;
            fill_rect(img, mx - 2, my - 2, 4, 4, antibody_col);
        }
    }

    for (cx, cy) in positions {
        draw_circle(img, cx, cy, 10, cell_col);
        draw_circle(img, cx, cy, 5, Rgba([160, 22, 32, 255]));
        let antigen = Rgba([255, 209, 102, 255]);
        put_px(img, cx - 10, cy, antigen);
        put_px(img, cx + 10, cy, antigen);
        put_px(img, cx, cy - 10, antigen);
        put_px(img, cx, cy + 10, antigen);
    }
}

fn draw_stickman(
    img: &mut RgbaImage,
    x: i32,
    y: i32,
    pose: &str,
    col: Rgba<u8>,
    scale: u32,
    local_t: f32,
) {
    let s = scale as i32;
    let bob = if (local_t * 8.0).sin() > 0.0 { -1 } else { 0 };
    let head_y = y - 28 * s + bob;

    draw_circle(img, x, head_y, 7 * s, col);
    draw_circle(img, x, head_y, 5 * s, Rgba([20, 24, 36, 255]));
    fill_rect(img, x - 3 * s, head_y - s, s, 2 * s, col);
    fill_rect(img, x + 2 * s, head_y - s, s, 2 * s, col);

    draw_line(img, x, head_y + 7 * s, x, y + 6 * s, col);
    draw_line(img, x, y + 6 * s, x - 8 * s, y + 24 * s, col);
    draw_line(img, x, y + 6 * s, x + 8 * s, y + 24 * s, col);

    let shoulder_y = head_y + 11 * s;
    match pose {
        "pointing" => {
            draw_line(img, x, shoulder_y, x - 9 * s, shoulder_y + 8 * s, col);
            draw_line(img, x, shoulder_y, x + 16 * s, shoulder_y - 4 * s, col);
        }
        "celebrating" => {
            draw_line(img, x, shoulder_y, x - 12 * s, shoulder_y - 12 * s, col);
            draw_line(img, x, shoulder_y, x + 12 * s, shoulder_y - 12 * s, col);
        }
        "thinking" => {
            draw_line(img, x, shoulder_y, x - 8 * s, shoulder_y + 9 * s, col);
            draw_line(img, x, shoulder_y, x + 6 * s, head_y + 3 * s, col);
        }
        "shocked" => {
            draw_line(img, x, shoulder_y, x - 12 * s, head_y, col);
            draw_line(img, x, shoulder_y, x + 12 * s, head_y, col);
        }
        _ => {
            draw_line(img, x, shoulder_y, x - 10 * s, shoulder_y + 10 * s, col);
            draw_line(img, x, shoulder_y, x + 10 * s, shoulder_y + 10 * s, col);
        }
    }
}

fn draw_callout(img: &mut RgbaImage, callout: &Callout, local_t: f32) {
    if local_t < callout.start_at {
        return;
    }
    let progress = ((local_t - callout.start_at) / 0.35).clamp(0.0, 1.0);
    let total_chars = callout.text.chars().count();
    let visible_chars = ((total_chars as f32) * progress).ceil() as usize;
    let shown: String = callout.text.chars().take(visible_chars).collect();

    let box_w = (total_chars as i32) * 8 + 12;
    let box_h = 20;
    let bx = callout.box_x.clamp(4, (NATIVE_W as i32) - box_w - 4);
    let by = callout.box_y.clamp(4, (NATIVE_H as i32) - box_h - 4);

    let from_x = bx + box_w / 2;
    let from_y = by + box_h / 2;
    draw_dotted_line(
        img,
        from_x,
        from_y,
        callout.target_x,
        callout.target_y,
        Rgba([220, 225, 235, 255]),
    );
    fill_rect(
        img,
        callout.target_x - 2,
        callout.target_y - 2,
        4,
        4,
        Rgba([255, 209, 102, 255]),
    );

    fill_rect(img, bx, by, box_w, box_h, Rgba([10, 12, 18, 255]));
    stroke_rect(img, bx, by, box_w, box_h, Rgba([235, 240, 250, 255]));
    draw_text(img, &shown, bx + 6, by + 6, 1, Rgba([255, 255, 255, 255]));
}

fn draw_text(img: &mut RgbaImage, text: &str, x: i32, y: i32, scale: u32, col: Rgba<u8>) {
    let s = scale.max(1) as i32;
    for (idx, ch) in text.chars().enumerate() {
        let glyph = BASIC_FONTS.get(ch).unwrap_or([0; 8]);
        let gx = x + (idx as i32) * 8 * s;
        for (row, bits) in glyph.iter().enumerate() {
            for col_bit in 0..8 {
                if (bits >> col_bit) & 1 == 1 {
                    fill_rect(img, gx + col_bit * s, y + (row as i32) * s, s, s, col);
                }
            }
        }
    }
}

fn draw_circle(img: &mut RgbaImage, cx: i32, cy: i32, r: i32, col: Rgba<u8>) {
    for dy in -r..=r {
        for dx in -r..=r {
            if dx * dx + dy * dy <= r * r {
                put_px(img, cx + dx, cy + dy, col);
            }
        }
    }
}

fn fill_rect(img: &mut RgbaImage, x: i32, y: i32, w: i32, h: i32, col: Rgba<u8>) {
    for py in y..(y + h) {
        for px in x..(x + w) {
            put_px(img, px, py, col);
        }
    }
}

fn stroke_rect(img: &mut RgbaImage, x: i32, y: i32, w: i32, h: i32, col: Rgba<u8>) {
    for px in x..(x + w) {
        put_px(img, px, y, col);
        put_px(img, px, y + h - 1, col);
    }
    for py in y..(y + h) {
        put_px(img, x, py, col);
        put_px(img, x + w - 1, py, col);
    }
}

fn draw_line(img: &mut RgbaImage, x0: i32, y0: i32, x1: i32, y1: i32, col: Rgba<u8>) {
    let steps = (x1 - x0).abs().max((y1 - y0).abs()).max(1);
    for i in 0..=steps {
        let t = i as f32 / steps as f32;
        let px = x0 + ((x1 - x0) as f32 * t).round() as i32;
        let py = y0 + ((y1 - y0) as f32 * t).round() as i32;
        put_px(img, px, py, col);
    }
}

fn draw_dotted_line(img: &mut RgbaImage, x0: i32, y0: i32, x1: i32, y1: i32, col: Rgba<u8>) {
    let steps = (x1 - x0).abs().max((y1 - y0).abs()).max(1);
    for i in 0..=steps {
        if (i / 3) % 2 == 0 {
            let t = i as f32 / steps as f32;
            let px = x0 + ((x1 - x0) as f32 * t).round() as i32;
            let py = y0 + ((y1 - y0) as f32 * t).round() as i32;
            put_px(img, px, py, col);
        }
    }
}

#[inline]
fn put_px(img: &mut RgbaImage, x: i32, y: i32, col: Rgba<u8>) {
    if x >= 0 && y >= 0 && (x as u32) < NATIVE_W && (y as u32) < NATIVE_H {
        img.put_pixel(x as u32, y as u32, col);
    }
}

fn ease_out_cubic(t: f32) -> f32 {
    let inv = 1.0 - t.clamp(0.0, 1.0);
    1.0 - inv * inv * inv
}

fn parse_hex(hex: &str, fallback: Rgba<u8>) -> Rgba<u8> {
    let clean = hex.trim().trim_start_matches('#');
    if clean.len() != 6 {
        return fallback;
    }
    let r = u8::from_str_radix(&clean[0..2], 16);
    let g = u8::from_str_radix(&clean[2..4], 16);
    let b = u8::from_str_radix(&clean[4..6], 16);
    match (r, g, b) {
        (Ok(r), Ok(g), Ok(b)) => Rgba([r, g, b, 255]),
        _ => fallback,
    }
}
