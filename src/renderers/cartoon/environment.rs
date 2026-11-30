use tiny_skia::{
    Color, FillRule, GradientStop, LinearGradient, Paint, PathBuilder, Pixmap, Point, Rect,
    SpreadMode, Stroke, Transform,
};

use crate::core::storyboard::EnvironmentKind;
use crate::renderers::cartoon::animation::CameraState;

/// Renders the multi-layer parallax environment (sky, clouds/stars, hills/walls, ground, foliage).
pub fn draw_environment(
    pixmap: &mut Pixmap,
    env: EnvironmentKind,
    cam: &CameraState,
    local_t: f32,
) {
    let w = pixmap.width() as f32;
    let h = pixmap.height() as f32;

    match env {
        EnvironmentKind::IllustratedGreenGarden => draw_garden(pixmap, w, h, cam, local_t),
        EnvironmentKind::ScienceLab => draw_science_lab(pixmap, w, h, cam, local_t),
        EnvironmentKind::Forest => draw_forest(pixmap, w, h, cam, local_t),
        EnvironmentKind::SpaceStation => draw_space_station(pixmap, w, h, cam, local_t),
        EnvironmentKind::ModernOffice => draw_modern_office(pixmap, w, h, cam, local_t),
    }
}

/// Renders foreground parallax blades/silhouettes on top of the character & props.
pub fn draw_foreground_parallax(
    pixmap: &mut Pixmap,
    env: EnvironmentKind,
    cam: &CameraState,
    local_t: f32,
) {
    if !matches!(
        env,
        EnvironmentKind::IllustratedGreenGarden | EnvironmentKind::Forest
    ) {
        return;
    }

    let w = pixmap.width() as f32;
    let h = pixmap.height() as f32;
    let sway = (local_t * 6.0).sin() * 14.0;
    let blade_col = if env == EnvironmentKind::Forest {
        Color::from_rgba8(20, 83, 45, 240)
    } else {
        Color::from_rgba8(22, 101, 52, 235)
    };

    let positions = [40.0, 120.0, 210.0, w - 220.0, w - 130.0, w - 45.0];
    for (i, base_x) in positions.iter().enumerate() {
        let x = base_x + cam.parallax_near;
        let bh = 135.0 + (i % 3) as f32 * 38.0;
        let tilt = if i % 2 == 0 { sway } else { -sway };

        let mut pb = PathBuilder::new();
        pb.move_to(x - 28.0, h + 10.0);
        pb.quad_to(x - 18.0 + tilt * 0.5, h - bh * 0.55, x + tilt, h - bh);
        pb.quad_to(x + 22.0 + tilt * 0.5, h - bh * 0.55, x + 28.0, h + 10.0);
        pb.close();

        if let Some(path) = pb.finish() {
            let mut paint = Paint::default();
            paint.set_color(blade_col);
            paint.anti_alias = true;
            pixmap.fill_path(&path, &paint, FillRule::Winding, Transform::identity(), None);
        }
    }
}

fn fill_vertical_gradient(pixmap: &mut Pixmap, rect: Rect, stops: Vec<GradientStop>) {
    let mut paint = Paint::default();
    paint.shader = LinearGradient::new(
        Point::from_xy(0.0, rect.top()),
        Point::from_xy(0.0, rect.bottom()),
        stops,
        SpreadMode::Pad,
        Transform::identity(),
    )
    .unwrap();
    pixmap.fill_rect(rect, &paint, Transform::identity(), None);
}

fn draw_garden(pixmap: &mut Pixmap, w: f32, h: f32, cam: &CameraState, local_t: f32) {
    // 1. Bright daytime / golden-hour sky
    fill_vertical_gradient(
        pixmap,
        Rect::from_xywh(0.0, 0.0, w, h * 0.72).unwrap(),
        vec![
            GradientStop::new(0.0, Color::from_rgba8(59, 130, 246, 255)),
            GradientStop::new(0.45, Color::from_rgba8(125, 211, 252, 255)),
            GradientStop::new(0.82, Color::from_rgba8(224, 242, 254, 255)),
            GradientStop::new(1.0, Color::from_rgba8(254, 243, 199, 255)),
        ],
    );

    // 2. Drifting soft clouds
    let drift = local_t * 36.0 + cam.parallax_far;
    draw_cloud(pixmap, 190.0 + drift, 260.0, 1.15);
    draw_cloud(pixmap, 760.0 + drift * 0.7, 360.0, 0.95);
    draw_cloud(pixmap, 480.0 + drift * 0.5, 500.0, 0.75);

    // 3. Far & near rolling hills
    draw_hill_layer(
        pixmap,
        w,
        h,
        1040.0 + cam.pan_y * 0.3,
        130.0,
        cam.parallax_far,
        Color::from_rgba8(110, 231, 183, 255),
    );
    draw_hill_layer(
        pixmap,
        w,
        h,
        1180.0 + cam.pan_y * 0.6,
        115.0,
        cam.parallax_mid,
        Color::from_rgba8(34, 197, 94, 255),
    );

    // 4. Sunlit meadow ground
    fill_vertical_gradient(
        pixmap,
        Rect::from_xywh(0.0, 1270.0 + cam.pan_y * 0.8, w, h - 1200.0).unwrap(),
        vec![
            GradientStop::new(0.0, Color::from_rgba8(101, 163, 13, 255)),
            GradientStop::new(0.55, Color::from_rgba8(77, 124, 15, 255)),
            GradientStop::new(1.0, Color::from_rgba8(54, 83, 20, 255)),
        ],
    );
}

fn draw_forest(pixmap: &mut Pixmap, w: f32, h: f32, cam: &CameraState, local_t: f32) {
    fill_vertical_gradient(
        pixmap,
        Rect::from_xywh(0.0, 0.0, w, h).unwrap(),
        vec![
            GradientStop::new(0.0, Color::from_rgba8(30, 58, 138, 255)),
            GradientStop::new(0.45, Color::from_rgba8(56, 189, 248, 255)),
            GradientStop::new(0.75, Color::from_rgba8(167, 243, 208, 255)),
            GradientStop::new(1.0, Color::from_rgba8(20, 83, 45, 255)),
        ],
    );

    // Distant pine tree silhouettes
    let tree_xs = [90.0, 240.0, 420.0, 620.0, 810.0, 980.0];
    for (i, tx) in tree_xs.iter().enumerate() {
        let x = tx + cam.parallax_mid;
        let top_y = 660.0 + (i % 3) as f32 * 55.0;
        let mut pb = PathBuilder::new();
        pb.move_to(x, top_y);
        pb.line_to(x - 115.0, 1320.0);
        pb.line_to(x + 115.0, 1320.0);
        pb.close();
        if let Some(p) = pb.finish() {
            let mut paint = Paint::default();
            paint.set_color(Color::from_rgba8(22, 101, 52, 220));
            paint.anti_alias = true;
            pixmap.fill_path(&p, &paint, FillRule::Winding, Transform::identity(), None);
        }
    }

    // Filtered golden sunbeams
    let beam_shift = (local_t * 1.5).sin() * 20.0;
    let mut pb = PathBuilder::new();
    pb.move_to(720.0 + beam_shift, 0.0);
    pb.line_to(960.0 + beam_shift, 0.0);
    pb.line_to(560.0, 1500.0);
    pb.line_to(260.0, 1500.0);
    pb.close();
    if let Some(p) = pb.finish() {
        let mut paint = Paint::default();
        paint.set_color(Color::from_rgba8(254, 240, 138, 42));
        pixmap.fill_path(&p, &paint, FillRule::Winding, Transform::identity(), None);
    }

    fill_vertical_gradient(
        pixmap,
        Rect::from_xywh(0.0, 1280.0, w, h - 1280.0).unwrap(),
        vec![
            GradientStop::new(0.0, Color::from_rgba8(21, 128, 61, 255)),
            GradientStop::new(1.0, Color::from_rgba8(20, 83, 45, 255)),
        ],
    );
}

fn draw_science_lab(pixmap: &mut Pixmap, w: f32, h: f32, cam: &CameraState, _local_t: f32) {
    // Clean sunlit architectural lab wall
    fill_vertical_gradient(
        pixmap,
        Rect::from_xywh(0.0, 0.0, w, h).unwrap(),
        vec![
            GradientStop::new(0.0, Color::from_rgba8(226, 232, 240, 255)),
            GradientStop::new(0.65, Color::from_rgba8(203, 213, 225, 255)),
            GradientStop::new(1.0, Color::from_rgba8(148, 163, 184, 255)),
        ],
    );

    // Subtle wall panels
    let mut stroke = Stroke::default();
    stroke.width = 3.0;
    let mut line_paint = Paint::default();
    line_paint.set_color(Color::from_rgba8(148, 163, 184, 140));
    for i in 0..6 {
        let x = i as f32 * 220.0 + cam.parallax_far;
        let mut pb = PathBuilder::new();
        pb.move_to(x, 0.0);
        pb.line_to(x, 1280.0);
        if let Some(p) = pb.finish() {
            pixmap.stroke_path(&p, &line_paint, &stroke, Transform::identity(), None);
        }
    }

    // Lab bench foreground counter
    fill_vertical_gradient(
        pixmap,
        Rect::from_xywh(0.0, 1260.0, w, h - 1260.0).unwrap(),
        vec![
            GradientStop::new(0.0, Color::from_rgba8(51, 65, 85, 255)),
            GradientStop::new(0.08, Color::from_rgba8(30, 41, 59, 255)),
            GradientStop::new(1.0, Color::from_rgba8(15, 23, 42, 255)),
        ],
    );
}

fn draw_space_station(pixmap: &mut Pixmap, w: f32, h: f32, cam: &CameraState, local_t: f32) {
    fill_vertical_gradient(
        pixmap,
        Rect::from_xywh(0.0, 0.0, w, h).unwrap(),
        vec![
            GradientStop::new(0.0, Color::from_rgba8(15, 23, 42, 255)),
            GradientStop::new(0.6, Color::from_rgba8(30, 41, 59, 255)),
            GradientStop::new(1.0, Color::from_rgba8(51, 65, 85, 255)),
        ],
    );

    // Twinkling stars
    let mut star_paint = Paint::default();
    for i in 0..60 {
        let sx = ((i * 197 + 43) % 1080) as f32 + cam.parallax_far * 0.4;
        let sy = ((i * 113 + 71) % 1050) as f32;
        let alpha = (140.0 + ((local_t * 5.0 + i as f32).sin() * 90.0)) as u8;
        star_paint.set_color(Color::from_rgba8(248, 250, 252, alpha));
        if let Some(r) = Rect::from_xywh(sx, sy, 5.0, 5.0) {
            pixmap.fill_rect(r, &star_paint, Transform::identity(), None);
        }
    }

    // Glowing curved Earth horizon
    draw_hill_layer(
        pixmap,
        w,
        h,
        1180.0,
        160.0,
        cam.parallax_far,
        Color::from_rgba8(56, 189, 248, 190),
    );

    // Metallic station deck
    fill_vertical_gradient(
        pixmap,
        Rect::from_xywh(0.0, 1280.0, w, h - 1280.0).unwrap(),
        vec![
            GradientStop::new(0.0, Color::from_rgba8(71, 85, 105, 255)),
            GradientStop::new(1.0, Color::from_rgba8(30, 41, 59, 255)),
        ],
    );
}

fn draw_modern_office(pixmap: &mut Pixmap, w: f32, h: f32, cam: &CameraState, _local_t: f32) {
    fill_vertical_gradient(
        pixmap,
        Rect::from_xywh(0.0, 0.0, w, h).unwrap(),
        vec![
            GradientStop::new(0.0, Color::from_rgba8(241, 245, 249, 255)),
            GradientStop::new(0.7, Color::from_rgba8(226, 232, 240, 255)),
            GradientStop::new(1.0, Color::from_rgba8(203, 213, 225, 255)),
        ],
    );

    // Warm sunlit window panel
    if let Some(win) = Rect::from_xywh(120.0 + cam.parallax_far, 220.0, 840.0, 620.0) {
        fill_vertical_gradient(
            pixmap,
            win,
            vec![
                GradientStop::new(0.0, Color::from_rgba8(186, 230, 253, 255)),
                GradientStop::new(1.0, Color::from_rgba8(254, 243, 199, 255)),
            ],
        );
    }

    // Warm oak floor
    fill_vertical_gradient(
        pixmap,
        Rect::from_xywh(0.0, 1280.0, w, h - 1280.0).unwrap(),
        vec![
            GradientStop::new(0.0, Color::from_rgba8(180, 130, 86, 255)),
            GradientStop::new(1.0, Color::from_rgba8(120, 82, 48, 255)),
        ],
    );
}

fn draw_cloud(pixmap: &mut Pixmap, cx: f32, cy: f32, scale: f32) {
    let mut paint = Paint::default();
    paint.set_color(Color::from_rgba8(255, 255, 255, 215));
    paint.anti_alias = true;
    let puffs = [(-75.0, 16.0, 54.0), (-15.0, -14.0, 72.0), (54.0, -6.0, 62.0), (105.0, 20.0, 44.0)];
    for (ox, oy, r) in puffs {
        if let Some(p) = PathBuilder::from_circle(cx + ox * scale, cy + oy * scale, r * scale) {
            pixmap.fill_path(&p, &paint, FillRule::Winding, Transform::identity(), None);
        }
    }
}

fn draw_hill_layer(
    pixmap: &mut Pixmap,
    w: f32,
    h: f32,
    base_y: f32,
    amp: f32,
    shift_x: f32,
    color: Color,
) {
    let mut pb = PathBuilder::new();
    pb.move_to(-120.0, h);
    pb.line_to(-120.0, base_y);
    pb.cubic_to(
        w * 0.25 + shift_x,
        base_y - amp,
        w * 0.55 + shift_x,
        base_y + amp * 0.4,
        w * 0.78 + shift_x,
        base_y - amp * 0.75,
    );
    pb.line_to(w + 120.0, base_y + 40.0);
    pb.line_to(w + 120.0, h);
    pb.close();

    if let Some(path) = pb.finish() {
        let mut paint = Paint::default();
        paint.set_color(color);
        paint.anti_alias = true;
        pixmap.fill_path(&path, &paint, FillRule::Winding, Transform::identity(), None);
    }
}
