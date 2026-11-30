use std::path::PathBuf;

use serde::{Deserialize, Serialize};

/// Visual style preset for the generated video.
#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum StoryStyle {
    #[serde(rename = "8bit")]
    EightBit,
    Stickman,
}

impl std::fmt::Display for StoryStyle {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            StoryStyle::EightBit => write!(f, "8bit"),
            StoryStyle::Stickman => write!(f, "stickman"),
        }
    }
}

/// Root storyboard document generated from a single prompt.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Storyboard {
    pub title: String,
    pub style: StoryStyle,
    #[serde(default = "default_fps")]
    pub fps: u32,
    pub scenes: Vec<Scene>,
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
    pub narration: Option<String>,
    #[serde(default)]
    pub banner: Option<Banner>,
    #[serde(default)]
    pub elements: Vec<Element>,
    #[serde(default)]
    pub callouts: Vec<Callout>,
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
