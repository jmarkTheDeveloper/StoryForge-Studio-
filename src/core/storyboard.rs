use std::path::PathBuf;

use serde::{Deserialize, Serialize};

/// Visual style preset for the generated video.
#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum StoryStyle {
    #[serde(rename = "8bit")]
    EightBit,
    Stickman,
    Documentary,
    Hybrid,
}

impl std::fmt::Display for StoryStyle {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            StoryStyle::EightBit => write!(f, "8bit"),
            StoryStyle::Stickman => write!(f, "stickman"),
            StoryStyle::Documentary => write!(f, "documentary"),
            StoryStyle::Hybrid => write!(f, "hybrid"),
        }
    }
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
pub struct Resolution {
    pub width: u32,
    pub height: u32,
}

/// Semantic environment preset rendered by `CartoonDocumentaryRenderer`.
#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq, Default)]
#[serde(rename_all = "snake_case")]
pub enum EnvironmentKind {
    #[default]
    IllustratedGreenGarden,
    ScienceLab,
    Forest,
    SpaceStation,
    ModernOffice,
}

/// Semantic character acting specification.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CharacterSpec {
    #[serde(default = "default_char_id")]
    pub id: String,
    #[serde(default = "default_pose")]
    pub pose: String,
    #[serde(default = "default_expr")]
    pub expression: String,
}

fn default_char_id() -> String {
    "main_presenter".to_string()
}
fn default_expr() -> String {
    "explaining".to_string()
}

/// Independently animated semantic scene object.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SceneObject {
    #[serde(rename = "type")]
    pub kind: String,
    #[serde(default = "default_action")]
    pub action: String,
    #[serde(default)]
    pub label: Option<String>,
    #[serde(default)]
    pub color: Option<String>,
}

fn default_action() -> String {
    "idle".to_string()
}

/// Camera framing & continuous movement specification.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CameraSpec {
    #[serde(default = "default_shot")]
    pub shot: String,
    #[serde(default = "default_movement")]
    pub movement: String,
}

fn default_shot() -> String {
    "medium".to_string()
}
fn default_movement() -> String {
    "slow_dolly_in".to_string()
}

/// Root storyboard document generated from a single prompt (supports V1 and V2).
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Storyboard {
    #[serde(default = "default_version")]
    pub version: u32,
    pub title: String,
    pub style: StoryStyle,
    #[serde(default)]
    pub resolution: Option<Resolution>,
    #[serde(default = "default_fps")]
    pub fps: u32,
    pub scenes: Vec<Scene>,
}

fn default_version() -> u32 {
    2
}

impl Storyboard {
    /// Validates structural integrity of a V1 or V2 storyboard before rendering.
    pub fn validate(&self) -> Result<(), String> {
        if self.title.trim().is_empty() {
            return Err("Storyboard title cannot be empty".into());
        }
        if self.fps == 0 || self.fps > 120 {
            return Err(format!("Invalid fps: {}", self.fps));
        }
        if self.scenes.is_empty() {
            return Err("Storyboard must contain at least one scene".into());
        }
        for (i, sc) in self.scenes.iter().enumerate() {
            if sc.duration_sec <= 0.0 || sc.duration_sec > 60.0 {
                return Err(format!("Scene {} has invalid duration {}", i, sc.duration_sec));
            }
        }
        Ok(())
    }
}

fn default_fps() -> u32 {
    30
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Scene {
    pub id: String,
    pub duration_sec: f32,
    #[serde(default = "default_bg")]
    pub background: String,
    #[serde(default)]
    pub beat: Option<String>,
    #[serde(default)]
    pub heading: Option<String>,
    #[serde(default)]
    pub narration: Option<String>,
    #[serde(default)]
    pub banner: Option<Banner>,
    /// Legacy 8-bit primitives (used by `Pixel8BitRenderer`).
    #[serde(default)]
    pub elements: Vec<Element>,
    #[serde(default)]
    pub callouts: Vec<Callout>,
    /// Semantic documentary scene fields (used by `CartoonDocumentaryRenderer`).
    #[serde(default)]
    pub environment: Option<EnvironmentKind>,
    #[serde(default)]
    pub character: Option<CharacterSpec>,
    #[serde(default)]
    pub objects: Vec<SceneObject>,
    #[serde(default)]
    pub camera: Option<CameraSpec>,
    #[serde(default)]
    pub trigger_word: Option<String>,
}

fn default_bg() -> String {
    "#0D1321".to_string()
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Banner {
    pub text: String,
    #[serde(default = "default_gold")]
    pub color: String,
    #[serde(default = "default_scale_2")]
    pub scale: u32,
}

fn default_gold() -> String {
    "#FFD166".to_string()
}

fn default_scale_2() -> u32 {
    2
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub enum Element {
    LabCard {
        x: i32,
        y: i32,
        wells: Vec<WellSpec>,
    },
    Dropper {
        start_x: i32,
        end_x: i32,
        y: i32,
        #[serde(default = "default_blood_red")]
        drop_color: String,
    },
    MicroscopeCells {
        cell_count: usize,
        clumped: bool,
        #[serde(default = "default_blood_red")]
        cell_color: String,
        #[serde(default = "default_cyan")]
        antibody_color: String,
    },
    Stickman {
        x: i32,
        y: i32,
        #[serde(default = "default_pose")]
        pose: String,
        #[serde(default = "default_white")]
        color: String,
        #[serde(default = "default_scale_2")]
        scale: u32,
    },
    Rect {
        x: i32,
        y: i32,
        w: i32,
        h: i32,
        color: String,
        #[serde(default)]
        filled: bool,
    },
}

fn default_blood_red() -> String {
    "#D62828".to_string()
}
fn default_cyan() -> String {
    "#4CC9F0".to_string()
}
fn default_pose() -> String {
    "idle".to_string()
}
fn default_white() -> String {
    "#F8F9FA".to_string()
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct WellSpec {
    pub label: String,
    pub filled: bool,
    pub clumped: bool,
    #[serde(default)]
    pub highlighted: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Callout {
    pub text: String,
    pub box_x: i32,
    pub box_y: i32,
    pub target_x: i32,
    pub target_y: i32,
    #[serde(default)]
    pub start_at: f32,
}

/// Word-level timestamp emitted by the Python Edge-TTS worker.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct WordTimestamp {
    pub word: String,
    pub start_ms: u64,
    pub end_ms: u64,
}

/// Per-scene audio + word-by-word caption timings.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SceneAudio {
    pub scene_index: usize,
    pub audio_path: PathBuf,
    pub words: Vec<WordTimestamp>,
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn deserializes_semantic_documentary_scene() {
        let json = r#"{
            "title": "Photosynthesis",
            "style": "documentary",
            "fps": 30,
            "scenes": [{
                "id": "sunlight_explanation",
                "duration_sec": 6.0,
                "environment": "illustrated_green_garden",
                "character": { "id": "main_presenter", "pose": "pointing_up", "expression": "explaining" },
                "objects": [
                    { "type": "sun", "action": "glowing" },
                    { "type": "plant", "action": "leaves_reacting_to_sunlight" }
                ],
                "camera": { "shot": "medium", "movement": "slow_dolly_in" }
            }]
        }"#;
        let sb: Storyboard = serde_json::from_str(json).expect("valid semantic storyboard");
        assert_eq!(sb.style, StoryStyle::Documentary);
        assert_eq!(sb.scenes[0].environment, Some(EnvironmentKind::IllustratedGreenGarden));
        assert_eq!(sb.scenes[0].objects.len(), 2);
        assert!(sb.validate().is_ok());
    }

    #[test]
    fn rejects_invalid_storyboard_with_zero_scenes() {
        let sb = Storyboard {
            version: 2,
            title: "Empty".into(),
            style: StoryStyle::Hybrid,
            resolution: None,
            fps: 30,
            scenes: vec![],
        };
        assert!(sb.validate().is_err());
    }
}
