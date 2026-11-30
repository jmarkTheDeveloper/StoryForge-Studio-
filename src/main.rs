mod audio;
mod core;
mod directors;
mod renderers;
mod video;

use std::path::PathBuf;

use anyhow::Result;
use clap::{Parser, Subcommand, ValueEnum};

use crate::audio::{PythonEdgeTtsEngine, TtsEngine, WindowsSapiTtsEngine};
use crate::core::pipeline::StoryPipeline;
use crate::core::storyboard::StoryStyle;
use crate::directors::{DemoDirector, FileDirector, GeminiDirector, StoryDirector};
use crate::renderers::cartoon::CartoonDocumentaryRenderer;
use crate::renderers::pixel8bit::Pixel8BitRenderer;
use crate::renderers::FrameRenderer;
use crate::video::FfmpegEncoder;

#[derive(Parser)]
#[command(
    name = "storyforge",
    version,
    about = "High-precision Rust + Python OOP CLI for AI storytelling & cartoon documentary videos"
)]
struct Cli {
    #[command(subcommand)]
    command: Commands,
}

#[derive(Clone, ValueEnum)]
enum CliStyle {
    #[value(name = "8bit")]
    EightBit,
    #[value(name = "stickman")]
    Stickman,
    #[value(name = "documentary")]
    Documentary,
    #[value(name = "hybrid")]
    Hybrid,
}

impl From<CliStyle> for StoryStyle {
    fn from(s: CliStyle) -> Self {
        match s {
            CliStyle::EightBit => StoryStyle::EightBit,
            CliStyle::Stickman => StoryStyle::Stickman,
            CliStyle::Documentary => StoryStyle::Documentary,
            CliStyle::Hybrid => StoryStyle::Hybrid,
        }
    }
}

#[derive(Clone, ValueEnum)]
enum TtsMode {
    Edge,
    Sapi,
    None,
}

#[derive(Subcommand)]
enum Commands {
    /// Generate a storyboard from a single prompt (via Gemini) and render it to MP4.
    Generate {
        prompt: String,
        #[arg(long, value_enum, default_value = "documentary")]
        style: CliStyle,
        #[arg(long, default_value = "gemini-3.5-flash-lite")]
        model: String,
        #[arg(short, long, default_value = "output/latest")]
        out: PathBuf,
        #[arg(long, value_enum, default_value = "edge")]
        tts: TtsMode,
        #[arg(long, default_value = "en-US-AndrewNeural")]
        voice: String,
        #[arg(long)]
        save_frames: bool,
    },
    /// Render an existing storyboard.json file.
    Render {
        storyboard: PathBuf,
        #[arg(short, long, default_value = "output/rendered")]
        out: PathBuf,
        #[arg(long, value_enum, default_value = "edge")]
        tts: TtsMode,
        #[arg(long, default_value = "en-US-AndrewNeural")]
        voice: String,
        #[arg(long)]
        save_frames: bool,
    },
    /// Run the built-in offline demo (supports --style 8bit or --style documentary).
    Demo {
        #[arg(long, value_enum, default_value = "documentary")]
        style: CliStyle,
        #[arg(short, long, default_value = "output/demo")]
        out: PathBuf,
        #[arg(long, value_enum, default_value = "edge")]
        tts: TtsMode,
        #[arg(long, default_value = "en-US-AndrewNeural")]
        voice: String,
        #[arg(long)]
        save_frames: bool,
    },
}

fn main() -> Result<()> {
    let cli = Cli::parse();

    match cli.command {
        Commands::Generate {
            prompt,
            style,
            model,
            out,
            tts,
            voice,
            save_frames,
        } => {
            let story_style: StoryStyle = style.into();
            let director = GeminiDirector {
                prompt,
                style: story_style,
                model,
            };
            run_with_director(&director, story_style, &out, tts, voice, save_frames)
        }
        Commands::Render {
            storyboard,
            out,
            tts,
            voice,
            save_frames,
        } => {
            let director = FileDirector { path: storyboard };
            let sb = director.direct()?;
            let story_style = sb.style;
            run_with_director(&director, story_style, &out, tts, voice, save_frames)
        }
        Commands::Demo {
            style,
            out,
            tts,
            voice,
            save_frames,
        } => {
            let story_style: StoryStyle = style.into();
            let director = DemoDirector { style: story_style };
            run_with_director(&director, story_style, &out, tts, voice, save_frames)
        }
    }
}

fn run_with_director(
    director: &dyn StoryDirector,
    style: StoryStyle,
    out: &PathBuf,
    tts_mode: TtsMode,
    voice: String,
    save_frames: bool,
) -> Result<()> {
    let edge = PythonEdgeTtsEngine {
        voice,
        rate: "+4%".into(),
    };
    let sapi = WindowsSapiTtsEngine;
    let tts_ref: Option<&dyn TtsEngine> = match tts_mode {
        TtsMode::Edge => Some(&edge),
        TtsMode::Sapi => Some(&sapi),
        TtsMode::None => None,
    };

    let pixel_renderer = Pixel8BitRenderer;
    let cartoon_renderer = CartoonDocumentaryRenderer;
    let renderer: &dyn FrameRenderer = match style {
        StoryStyle::EightBit => &pixel_renderer,
        StoryStyle::Stickman | StoryStyle::Documentary | StoryStyle::Hybrid => &cartoon_renderer,
    };

    let encoder = FfmpegEncoder;

    let pipeline = StoryPipeline {
        director,
        tts: tts_ref,
        renderer,
        encoder: &encoder,
    };
    pipeline.execute(out, save_frames)
}
