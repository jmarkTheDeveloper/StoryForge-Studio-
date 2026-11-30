use std::io::Write;
use std::path::PathBuf;
use std::process::{Command, Stdio};

use anyhow::{bail, Context, Result};
use serde_json::{json, Value};

use crate::core::storyboard::{
    Banner, Callout, CameraSpec, CharacterSpec, Element, EnvironmentKind, Scene, SceneObject,
    StoryStyle, Storyboard, WellSpec,
};

/// Trait implemented by all storyboard directors (Gemini AI, JSON file, offline demo).
pub trait StoryDirector {
    fn direct(&self) -> Result<Storyboard>;
}

/// Generates a Storyboard from a single user prompt via Gemini REST API.
pub struct GeminiDirector {
    pub prompt: String,
    pub style: StoryStyle,
    pub model: String,
}

const SYSTEM_PROMPT: &str = r##"You are StoryForge Director, an expert cartoon documentary & animated explainer director.
Output ONLY valid JSON matching this schema:
{
  "title": "Short punchy title",
  "style": "documentary" | "stickman" | "8bit",
  "fps": 30,
  "scenes": [
    {
      "id": "scene_1",
      "duration_sec": 6.0,
      "beat": "HOOK" | "SETUP" | "MECHANISM" | "ANALOGY" | "PAYOFF",
      "heading": "Short 3-5 word title",
      "narration": "Engaging spoken narration (14-22 words).",
      "environment": "illustrated_green_garden" | "science_lab" | "forest" | "space_station" | "modern_office",
      "character": {
        "id": "main_presenter",
        "pose": "waving" | "pointing_up" | "pointing_right" | "crouching_inspect" | "explaining" | "celebrating",
        "expression": "explaining" | "happy" | "excited"
      },
      "objects": [
        { "type": "sun" | "plant" | "water" | "molecule" | "glucose", "action": "glowing" }
      ],
      "camera": {
        "shot": "wide" | "medium" | "close_up",
        "movement": "slow_dolly_in" | "pan_right" | "pan_left" | "crane_down" | "orbit_subtle"
      },
      "trigger_word": "keyword from narration"
    }
  ]
}
Create 5 to 7 punchy scenes totaling 30 to 45 seconds. Never start with boring 'Have you ever wondered...' questions."##;

impl StoryDirector for GeminiDirector {
    fn direct(&self) -> Result<Storyboard> {
        let api_key = load_gemini_api_key()?;

        let url = format!(
            "https://generativelanguage.googleapis.com/v1beta/models/{}:generateContent?key={api_key}",
            self.model
        );

        let user_msg = format!(
            "Create a {} style vertical short storyboard for this prompt:\n\"{}\"",
            self.style, self.prompt
        );

        let body = json!({
            "systemInstruction": { "parts": [{ "text": SYSTEM_PROMPT }] },
            "contents": [{ "role": "user", "parts": [{ "text": user_msg }] }],
            "generationConfig": { "temperature": 0.4, "responseMimeType": "application/json" }
        });

        let payload = serde_json::to_vec(&body)?;
        let mut child = Command::new("curl")
            .args([
                "-sS",
                "-X",
                "POST",
                "-H",
                "Content-Type: application/json",
                "--data-binary",
                "@-",
                &url,
            ])
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .spawn()
            .context("Failed to launch curl for Gemini API request")?;

        if let Some(stdin) = child.stdin.as_mut() {
            stdin.write_all(&payload)?;
        }

        let output = child.wait_with_output()?;
        if !output.status.success() {
            let err = String::from_utf8_lossy(&output.stderr);
            bail!("Gemini API HTTP request failed: {err}");
        }

        let response: Value = serde_json::from_slice(&output.stdout)
            .context("Failed to parse Gemini API JSON response")?;

        let raw_text = response["candidates"][0]["content"]["parts"][0]["text"]
            .as_str()
            .with_context(|| format!("Unexpected Gemini response: {response}"))?;

        let cleaned = strip_markdown_fences(raw_text);
        let sb: Storyboard = serde_json::from_str(cleaned).with_context(|| {
            format!("Gemini returned JSON that did not match Storyboard schema:\n{cleaned}")
        })?;

        if sb.scenes.is_empty() {
            bail!("Generated storyboard has 0 scenes");
        }
        Ok(sb)
    }
}

/// Loads an existing storyboard JSON file.
pub struct FileDirector {
    pub path: PathBuf,
}

impl StoryDirector for FileDirector {
    fn direct(&self) -> Result<Storyboard> {
        let raw = std::fs::read_to_string(&self.path)
            .with_context(|| format!("Failed to read {}", self.path.display()))?;
        let sb: Storyboard = serde_json::from_str(&raw)?;
        Ok(sb)
    }
}

/// Built-in offline demo director (supports both `documentary` and `8bit` styles).
pub struct DemoDirector {
    pub style: StoryStyle,
}

impl StoryDirector for DemoDirector {
    fn direct(&self) -> Result<Storyboard> {
        if self.style != StoryStyle::EightBit {
            return Ok(demo_documentary_storyboard());
        }
        let wells_empty = vec![
            WellSpec { label: "ANTI-A".into(), filled: false, clumped: false, highlighted: false },
            WellSpec { label: "ANTI-B".into(), filled: false, clumped: false, highlighted: false },
            WellSpec { label: "ANTI-D".into(), filled: false, clumped: false, highlighted: false },
            WellSpec { label: "CTRL".into(), filled: false, clumped: false, highlighted: false },
        ];
        let wells_result = vec![
            WellSpec { label: "ANTI-A".into(), filled: true, clumped: true, highlighted: true },
            WellSpec { label: "ANTI-B".into(), filled: true, clumped: false, highlighted: false },
            WellSpec { label: "ANTI-D".into(), filled: true, clumped: false, highlighted: false },
            WellSpec { label: "CTRL".into(), filled: true, clumped: false, highlighted: false },
        ];

        Ok(Storyboard {
            title: "How Blood Type Cards Work (8-Bit)".into(),
            style: StoryStyle::EightBit,
            fps: 30,
            scenes: vec![
                Scene {
                    id: "card_setup".into(),
                    duration_sec: 3.0,
                    background: "#0D1321".into(),
                    narration: Some("A blood typing card has four test wells.".into()),
                    banner: Some(Banner {
                        text: "BLOOD TYPE TEST".into(),
                        color: "#FFD166".into(),
                        scale: 2,
                    }),
                    elements: vec![Element::LabCard {
                        x: 20,
                        y: 170,
                        wells: wells_empty.clone(),
                    }],
                    callouts: vec![Callout {
                        text: "4 REAGENT WELLS".into(),
                        box_x: 28,
                        box_y: 110,
                        target_x: 68,
                        target_y: 195,
                        start_at: 0.15,
                    }],
                    beat: None,
                    heading: None,
                    environment: None,
                    character: None,
                    objects: vec![],
                    camera: None,
                    trigger_word: None,
                },
                Scene {
                    id: "add_blood".into(),
                    duration_sec: 3.5,
                    background: "#0D1321".into(),
                    narration: Some("Four drops from the same blood sample are added.".into()),
                    banner: None,
                    elements: vec![
                        Element::LabCard { x: 20, y: 170, wells: wells_empty },
                        Element::Dropper {
                            start_x: 45,
                            end_x: 215,
                            y: 95,
                            drop_color: "#D62828".into(),
                        },
                    ],
                    callouts: vec![Callout {
                        text: "SAME BLOOD SAMPLE".into(),
                        box_x: 25,
                        box_y: 335,
                        target_x: 135,
                        target_y: 235,
                        start_at: 0.1,
                    }],
                    beat: None,
                    heading: None,
                    environment: None,
                    character: None,
                    objects: vec![],
                    camera: None,
                    trigger_word: None,
                },
                Scene {
                    id: "microscopic_clump".into(),
                    duration_sec: 4.5,
                    background: "#3B0A14".into(),
                    narration: Some(
                        "Inside Anti-A, antibodies bridge red blood cells and clump them together."
                            .into(),
                    ),
                    banner: Some(Banner {
                        text: "MICROSCOPIC VIEW".into(),
                        color: "#4CC9F0".into(),
                        scale: 1,
                    }),
                    elements: vec![Element::MicroscopeCells {
                        cell_count: 14,
                        clumped: true,
                        cell_color: "#E63946".into(),
                        antibody_color: "#4CC9F0".into(),
                    }],
                    callouts: vec![
                        Callout {
                            text: "RED BLOOD CELL".into(),
                            box_x: 18,
                            box_y: 80,
                            target_x: 115,
                            target_y: 180,
                            start_at: 0.1,
                        },
                        Callout {
                            text: "ANTIBODY BRIDGE".into(),
                            box_x: 95,
                            box_y: 375,
                            target_x: 145,
                            target_y: 245,
                            start_at: 0.35,
                        },
                    ],
                    beat: None,
                    heading: None,
                    environment: None,
                    character: None,
                    objects: vec![],
                    camera: None,
                    trigger_word: None,
                },
                Scene {
                    id: "result_reveal".into(),
                    duration_sec: 4.0,
                    background: "#0D1321".into(),
                    narration: Some("Anti-A clumped grainy, so this blood type is A.".into()),
                    banner: Some(Banner {
                        text: "BLOOD TYPE: A".into(),
                        color: "#FFD166".into(),
                        scale: 2,
                    }),
                    elements: vec![Element::LabCard {
                        x: 20,
                        y: 170,
                        wells: wells_result,
                    }],
                    callouts: vec![
                        Callout {
                            text: "CLUMPS = GRAINY".into(),
                            box_x: 16,
                            box_y: 112,
                            target_x: 50,
                            target_y: 205,
                            start_at: 0.1,
                        },
                        Callout {
                            text: "OTHERS = SMOOTH".into(),
                            box_x: 96,
                            box_y: 335,
                            target_x: 165,
                            target_y: 245,
                            start_at: 0.35,
                        },
                    ],
                    beat: None,
                    heading: None,
                    environment: None,
                    character: None,
                    objects: vec![],
                    camera: None,
                    trigger_word: None,
                },
            ],
        })
    }
}

fn demo_documentary_storyboard() -> Storyboard {
    let mk_scene = |id: &str,
                    dur: f32,
                    beat: &str,
                    heading: &str,
                    narration: &str,
                    env: EnvironmentKind,
                    pose: &str,
                    expr: &str,
                    objects: Vec<SceneObject>,
                    shot: &str,
                    movement: &str| Scene {
        id: id.into(),
        duration_sec: dur,
        background: "#60A5FA".into(),
        beat: Some(beat.into()),
        heading: Some(heading.into()),
        narration: Some(narration.into()),
        banner: None,
        elements: vec![],
        callouts: vec![],
        environment: Some(env),
        character: Some(CharacterSpec {
            id: "main_presenter".into(),
            pose: pose.into(),
            expression: expr.into(),
        }),
        objects,
        camera: Some(CameraSpec {
            shot: shot.into(),
            movement: movement.into(),
        }),
        trigger_word: None,
    };

    Storyboard {
        title: "How Plants Cook Sunlight".into(),
        style: StoryStyle::Documentary,
        fps: 30,
        scenes: vec![
            mk_scene(
                "hook_garden",
                5.5,
                "HOOK",
                "Plants Are Solar Kitchens",
                "Every green leaf is a microscopic solar kitchen turning raw sunlight into real sugar.",
                EnvironmentKind::IllustratedGreenGarden,
                "waving",
                "happy",
                vec![
                    SceneObject { kind: "sun".into(), action: "glowing".into(), label: None, color: None },
                    SceneObject { kind: "plant".into(), action: "swaying".into(), label: None, color: None },
                ],
                "wide",
                "slow_dolly_in",
            ),
            mk_scene(
                "sunlight_up",
                5.5,
                "SETUP",
                "Catching Raw Sunlight",
                "Chlorophyll inside each leaf traps golden photons streaming straight down from the sun.",
                EnvironmentKind::IllustratedGreenGarden,
                "pointing_up",
                "excited",
                vec![
                    SceneObject { kind: "sun".into(), action: "glowing".into(), label: None, color: None },
                    SceneObject { kind: "plant".into(), action: "reacting".into(), label: None, color: None },
                ],
                "medium",
                "pan_right",
            ),
            mk_scene(
                "water_roots",
                5.5,
                "MECHANISM",
                "Drinking From Soil",
                "Underground roots pull fresh water upward while tiny leaf pores inhale carbon dioxide.",
                EnvironmentKind::Forest,
                "crouching_inspect",
                "explaining",
                vec![
                    SceneObject { kind: "plant".into(), action: "swaying".into(), label: None, color: None },
                    SceneObject { kind: "water".into(), action: "flowing".into(), label: None, color: None },
                ],
                "medium",
                "crane_down",
            ),
            mk_scene(
                "glucose_lab",
                5.5,
                "ANALOGY",
                "Baking Sweet Glucose",
                "Sunlight snaps water and carbon dioxide apart, rebuilding them into sweet glucose energy.",
                EnvironmentKind::ScienceLab,
                "explaining",
                "explaining",
                vec![
                    SceneObject { kind: "glucose".into(), action: "rotating".into(), label: None, color: None },
                    SceneObject { kind: "molecule".into(), action: "orbiting".into(), label: None, color: None },
                ],
                "close_up",
                "orbit_subtle",
            ),
            mk_scene(
                "oxygen_payoff",
                5.0,
                "PAYOFF",
                "Fresh Oxygen Release",
                "And the leftover byproduct? Fresh oxygen released straight back into the air we breathe.",
                EnvironmentKind::IllustratedGreenGarden,
                "celebrating",
                "excited",
                vec![
                    SceneObject { kind: "plant".into(), action: "swaying".into(), label: None, color: None },
                    SceneObject { kind: "molecule".into(), action: "floating".into(), label: None, color: None },
                ],
                "wide",
                "pan_left",
            ),
        ],
    }
}

fn load_gemini_api_key() -> Result<String> {
    if let Ok(val) = std::env::var("GEMINI_API_KEY") {
        let trimmed = val.trim();
        if !trimmed.is_empty() {
            return Ok(trimmed.to_string());
        }
    }
    if let Ok(content) = std::fs::read_to_string(".env") {
        for line in content.lines() {
            let line = line.trim();
            if line.is_empty() || line.starts_with('#') {
                continue;
            }
            if let Some(val) = line.strip_prefix("GEMINI_API_KEY=") {
                let cleaned = val.trim().trim_matches('"').trim_matches('\'');
                if !cleaned.is_empty() {
                    return Ok(cleaned.to_string());
                }
            }
        }
    }
    bail!("GEMINI_API_KEY not found in environment or .env file")
}

fn strip_markdown_fences(s: &str) -> &str {
    let trimmed = s.trim();
    if let Some(rest) = trimmed.strip_prefix("```json") {
        rest.trim().strip_suffix("```").unwrap_or(rest).trim()
    } else if let Some(rest) = trimmed.strip_prefix("```") {
        rest.trim().strip_suffix("```").unwrap_or(rest).trim()
    } else {
        trimmed
    }
}
