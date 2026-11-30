export interface PresenterSpec {
  enabled: boolean;
  pose: "waving" | "pointing" | "explaining" | "celebrating";
  expression?: "happy" | "curious" | "excited";
}

export interface Prop3D {
  kind:
    | "sun"
    | "plant"
    | "water"
    | "molecule"
    | "crystal"
    | "rocket"
    | "planet"
    | "coffee"
    | "mug"
    | "clock"
    | "coin"
    | "screen"
    | "book"
    | "ring"
    | "box";
  label?: string;
  color?: string;
  position: [number, number, number];
  scale?: number;
  trigger_word?: string;
}

export interface StoryScene {
  id: string;
  beat: string;
  duration_sec: number;
  heading: string;
  subtitle?: string;
  narration: string;
  background?: string;
  environment?:
    | "illustrated_green_garden"
    | "science_lab"
    | "forest"
    | "space_station"
    | "modern_office";
  presenter?: PresenterSpec;
  image_url?: string;
  svg_illustration?: string;
  props_3d?: Prop3D[];
  camera_from?: [number, number, number];
  camera_to?: [number, number, number];
  camera?: "zoom_in" | "pan_up" | "steady";
  sfx?: string;
  trigger_word?: string;
}

export interface StoryPlan {
  title: string;
  aspect_ratio?: "16:9" | "9:16";
  style: string;
  palette: {
    bg: string;
    surface: string;
    accent: string;
    secondary: string;
    text: string;
  };
  fps: number;
  scenes: StoryScene[];
}

export interface WordTiming {
  word: string;
  start_ms: number;
  end_ms: number;
}

export interface SceneTiming {
  scene_id: string;
  audio_path: string;
  audio_url?: string;
  words: WordTiming[];
}

export interface StoryCompositionProps {
  plan: StoryPlan;
  timings: SceneTiming[];
}
