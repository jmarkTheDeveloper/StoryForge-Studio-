import React, { useEffect, useRef, useState } from "react";
import { Player } from "@remotion/player";
import {
  ArrowUp,
  Clapperboard,
  Film,
  FolderOpen,
  Home,
  Image as ImageIcon,
  Layers,
  Mic,
  Plus,
  Sparkles,
  Video,
} from "lucide-react";
import { StoryComposition } from "./remotion/StoryComposition";
import type { SceneTiming, StoryPlan } from "./remotion/types";

interface VideoEntry {
  name: string;
  path: string;
  url: string;
  size_kb: number;
}

const PRESETS = [
  "Explain how photosynthesis works in plant leaves",
  "How a lithium-ion battery stores and releases energy",
  "How mRNA vaccines train your immune system",
  "Why the sky turns red at sunset",
];

export function App() {
  const [tab, setTab] = useState<"studio" | "library">("studio");
  const [agentMode, setAgentMode] = useState<"director" | "codegen" | "veo">("codegen");
  const [prompt, setPrompt] = useState("");
  const [voice] = useState("en-US-AndrewNeural");
  const [refFile, setRefFile] = useState<File | null>(null);

  const [loadingPlan, setLoadingPlan] = useState(false);
  const [rendering, setRendering] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [plan, setPlan] = useState<StoryPlan | null>(null);
  const [timings, setTimings] = useState<SceneTiming[]>([]);
  const [renderedUrl, setRenderedUrl] = useState<string | null>(null);
  const [aiVideos, setAiVideos] = useState<VideoEntry[]>([]);
  const [selectedVideo, setSelectedVideo] = useState<VideoEntry | null>(null);
  const [aiVideosDir, setAiVideosDir] = useState<string>("");

  const fileInputRef = useRef<HTMLInputElement>(null);

  const refreshLibrary = async () => {
    try {
      const res = await fetch("/api/projects");
      if (res.ok) {
        const data = await res.json();
        const vids: VideoEntry[] = data.videos || [];
        setAiVideos(vids);
        setAiVideosDir(data.ai_videos_dir || "");
        if (vids.length > 0 && !selectedVideo) {
          setSelectedVideo(vids[0]);
        }
      }
    } catch {
      // Backend might be starting up
    }
  };

  useEffect(() => {
    refreshLibrary();
  }, []);

  const handleGeneratePlan = async () => {
    if (!prompt.trim()) return;
    setLoadingPlan(true);
    setError(null);
    setRenderedUrl(null);

    try {
      const form = new FormData();
      form.append("prompt", prompt.trim());
      form.append("voice", voice);

      if (agentMode === "codegen") {
        setStatusMsg("Writing bespoke Remotion TSX code, typechecking, & rendering MP4...");
        const res = await fetch("/api/generate-codegen", { method: "POST", body: form });
        const data = await res.json();
        if (!res.ok) throw new Error(data.detail || "Code-Gen render failed");
        setPlan(data.plan);
        setTimings([]);
        setRenderedUrl(data.project_mp4);
        setStatusMsg(`Saved bespoke Code-Gen video -> ${data.ai_videos_path}`);
        refreshLibrary();
        return;
      }

      if (agentMode === "veo") {
        setStatusMsg("Generating video in Google Cloud via Gemini Veo (zero local GPU)...");
        const res = await fetch("/api/generate-veo", { method: "POST", body: form });
        const data = await res.json();
        if (!res.ok) throw new Error(data.detail || "Gemini Veo failed");
        setRenderedUrl(data.project_mp4);
        setStatusMsg(`Saved Veo video -> ${data.ai_videos_path}`);
        refreshLibrary();
        return;
      }

      setStatusMsg("Directing storyboard & synthesizing neural voiceover...");
      form.append("style", "auto");
      form.append("duration_sec", "0");
      form.append("aspect_ratio", "auto");
      if (refFile) {
        form.append("reference", refFile);
      }

      const res = await fetch("/api/preview-plan", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || "Failed to generate storyboard");
      }
      setPlan(data.plan);
      setTimings(data.timings || []);
      setStatusMsg(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setStatusMsg(null);
    } finally {
      setLoadingPlan(false);
    }
  };

  const handleRenderMp4 = async () => {
    if (!plan) return;
    setRendering(true);
    setError(null);
    setStatusMsg("Rendering 1080x1920 Remotion video & mixing SFX + audio...");

    try {
      const res = await fetch("/api/render-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan, voice, trim_silence: true }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || "Render failed");
      }
      setRenderedUrl(data.project_mp4);
      setStatusMsg(`Saved to AI Videos -> ${data.ai_videos_path}`);
      refreshLibrary();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setStatusMsg(null);
    } finally {
      setRendering(false);
    }
  };

  const updateScene = (idx: number, field: "heading" | "narration", val: string) => {
    if (!plan) return;
    const next = { ...plan, scenes: [...plan.scenes] };
    next.scenes[idx] = { ...next.scenes[idx], [field]: val };
    setPlan(next);
  };

  const handleSceneImageUpload = async (idx: number, file: File) => {
    if (!plan) return;
    const form = new FormData();
    form.append("file", file);
    const res = await fetch("/api/upload-image", { method: "POST", body: form });
    if (!res.ok) return;
    const data = await res.json();
    const next = { ...plan, scenes: [...plan.scenes] };
    next.scenes[idx] = { ...next.scenes[idx], image_url: data.url };
    setPlan(next);
  };

  const totalFrames = plan
    ? Math.max(
        30,
        plan.scenes.reduce(
          (acc, s) => acc + Math.max(15, Math.round((s.duration_sec || 4) * (plan.fps || 30))),
          0
        )
      )
    : 120;

  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">SF</div>
          <span>StoryForge</span>
        </div>

        <button
          className={`nav-btn ${tab === "studio" ? "active" : ""}`}
          onClick={() => setTab("studio")}
        >
          <Home size={16} /> Home
        </button>

        <div>
          <div className="nav-section-label">AGENTS</div>
          <button
            className={`nav-btn ${agentMode === "codegen" ? "active" : ""}`}
            onClick={() => {
              setTab("studio");
              setAgentMode("codegen");
            }}
          >
            <Sparkles size={15} /> Code-Gen (Claude Style)
          </button>
          <button
            className={`nav-btn ${agentMode === "director" ? "active" : ""}`}
            onClick={() => {
              setTab("studio");
              setAgentMode("director");
            }}
          >
            <Clapperboard size={15} /> Director Mode
          </button>
          <button
            className={`nav-btn ${agentMode === "veo" ? "active" : ""}`}
            onClick={() => {
              setTab("studio");
              setAgentMode("veo");
            }}
          >
            <Video size={15} /> Gemini Veo
          </button>
        </div>

        <div>
          <div className="nav-section-label">TOOLS</div>
          <div className="nav-grid">
            <button className="nav-tile" onClick={() => setTab("studio")}>
              <Video size={14} /> Motion
            </button>
            <button className="nav-tile" onClick={() => setTab("studio")}>
              <ImageIcon size={14} /> 8-Bit
            </button>
            <button className="nav-tile" onClick={() => setTab("studio")}>
              <Layers size={14} /> Story
            </button>
            <button className="nav-tile" onClick={() => setTab("library")}>
              <Mic size={14} /> Audio
            </button>
          </div>
        </div>

        <div>
          <div className="nav-section-label">ASSETS</div>
          <button
            className={`nav-btn ${tab === "library" ? "active" : ""}`}
            onClick={() => {
              setTab("library");
              refreshLibrary();
            }}
          >
            <FolderOpen size={15} /> AI Videos ({aiVideos.length})
          </button>
        </div>
      </aside>

      <main className="main">
        {tab === "library" ? (
          <div style={{ width: "100%", maxWidth: 1040 }}>
            <h2 style={{ fontSize: 24, marginBottom: 8 }}>AI Videos Library</h2>
            <p style={{ color: "var(--muted)", fontSize: 13, marginBottom: 20 }}>
              Folder: {aiVideosDir || "Videos\\AI Videos"}
            </p>
            {aiVideos.length === 0 ? (
              <div className="panel">
                <p style={{ color: "var(--muted)", fontSize: 14 }}>No videos rendered yet.</p>
              </div>
            ) : (
              <div className="workspace-grid" style={{ marginTop: 0 }}>
                <div className="panel">
                  <div className="panel-title">
                    <span>{selectedVideo ? selectedVideo.name : "Select a video"}</span>
                  </div>
                  {selectedVideo && (
                    <video
                      key={selectedVideo.url}
                      src={selectedVideo.url}
                      controls
                      autoPlay
                      style={{
                        width: "100%",
                        maxHeight: 540,
                        borderRadius: 12,
                        background: "#000",
                      }}
                    />
                  )}
                </div>

                <div className="panel">
                  <div className="panel-title">
                    <span>All Videos</span>
                    <span style={{ color: "var(--muted)", fontSize: 12 }}>
                      {aiVideos.length} files
                    </span>
                  </div>
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))",
                      gap: 12,
                    }}
                  >
                    {aiVideos.map((v) => {
                      const active = selectedVideo?.name === v.name;
                      return (
                        <button
                          key={v.name}
                          onClick={() => setSelectedVideo(v)}
                          className="scene-item"
                          style={{
                            cursor: "pointer",
                            textAlign: "left",
                            borderColor: active
                              ? "rgba(255,255,255,0.35)"
                              : "var(--border)",
                            marginBottom: 0,
                          }}
                        >
                          <video
                            src={v.url}
                            muted
                            preload="metadata"
                            style={{
                              width: "100%",
                              height: 180,
                              objectFit: "cover",
                              borderRadius: 8,
                              background: "#000",
                              marginBottom: 8,
                            }}
                          />
                          <div
                            style={{
                              fontSize: 13,
                              fontWeight: 600,
                              color: "var(--text)",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {v.name}
                          </div>
                          <div style={{ fontSize: 11.5, color: "var(--muted)", marginTop: 2 }}>
                            {v.size_kb} KB
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>
        ) : (
          <>
            <div className="hero">
              <h1>What are we making today?</h1>

              <div className="mode-pills">
                <button
                  className={`mode-pill ${agentMode === "codegen" ? "active" : ""}`}
                  onClick={() => setAgentMode("codegen")}
                >
                  Code-Gen (Claude Style)
                </button>
                <button
                  className={`mode-pill ${agentMode === "director" ? "active" : ""}`}
                  onClick={() => setAgentMode("director")}
                >
                  Director Mode
                </button>
                <button
                  className={`mode-pill ${agentMode === "veo" ? "active" : ""}`}
                  onClick={() => setAgentMode("veo")}
                >
                  Gemini Veo
                </button>
              </div>

              <div className="prompt-card">
                <textarea
                  className="prompt-textarea"
                  placeholder="Describe the 45-second explainer or story you want to create..."
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                />

                <div className="prompt-toolbar">
                  <div className="toolbar-left">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      style={{ display: "none" }}
                      onChange={(e) => setRefFile(e.target.files?.[0] ?? null)}
                    />
                    <button
                      className="icon-btn"
                      title="Attach reference image to copy style"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <Plus size={16} />
                    </button>
                    {refFile && (
                      <span
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 6,
                          padding: "4px 10px",
                          borderRadius: 999,
                          background: "#1f1f27",
                          border: "1px solid var(--border)",
                          fontSize: 12,
                          color: "var(--text)",
                        }}
                      >
                        <ImageIcon size={12} />
                        {refFile.name}
                        <button
                          onClick={() => setRefFile(null)}
                          style={{
                            background: "transparent",
                            border: "none",
                            color: "var(--muted)",
                            cursor: "pointer",
                            fontSize: 13,
                            lineHeight: 1,
                          }}
                          title="Remove image"
                        >
                          ×
                        </button>
                      </span>
                    )}
                  </div>

                  <button
                    className="submit-btn"
                    disabled={loadingPlan || !prompt.trim()}
                    onClick={handleGeneratePlan}
                  >
                    {loadingPlan ? "Directing..." : "Create"}
                    <ArrowUp size={15} />
                  </button>
                </div>
              </div>

              <div className="presets">
                {PRESETS.map((p) => (
                  <button key={p} className="preset-chip" onClick={() => setPrompt(p)}>
                    {p}
                  </button>
                ))}
              </div>

              {statusMsg && <div className="status-banner">{statusMsg}</div>}
              {error && <div className="error-banner">{error}</div>}
            </div>

            {plan && (
              <div className="workspace-grid">
                <div className="panel">
                  <div className="panel-title">
                    <span>Live Preview ({plan.aspect_ratio || "16:9"})</span>
                    <button
                      className="submit-btn"
                      disabled={rendering}
                      onClick={handleRenderMp4}
                    >
                      {rendering ? "Rendering..." : "Render MP4"}
                    </button>
                  </div>

                  {renderedUrl ? (
                    <video
                      src={renderedUrl}
                      controls
                      style={{ width: "100%", borderRadius: 12, background: "#000" }}
                    />
                  ) : (
                    <Player
                      component={StoryComposition}
                      inputProps={{ plan, timings }}
                      durationInFrames={totalFrames}
                      compositionWidth={plan.aspect_ratio === "16:9" ? 1920 : 1080}
                      compositionHeight={plan.aspect_ratio === "16:9" ? 1080 : 1920}
                      fps={plan.fps || 30}
                      controls
                      style={{ width: "100%", borderRadius: 12, overflow: "hidden" }}
                    />
                  )}
                </div>

                <div className="panel">
                  <div className="panel-title">
                    <span>{plan.title}</span>
                    <span style={{ color: "var(--muted)", fontSize: 12 }}>
                      {plan.scenes.length} scenes
                    </span>
                  </div>
                  {plan.scenes.map((scene, idx) => (
                    <div key={scene.id || idx} className="scene-item">
                      <div
                        style={{
                          fontSize: 11,
                          color: "var(--muted)",
                          marginBottom: 4,
                          display: "flex",
                          justifyContent: "space-between",
                        }}
                      >
                        <span>
                          {scene.beat} · {scene.presenter?.pose || "presenter"}
                        </span>
                        <span>{scene.duration_sec}s</span>
                      </div>
                      <input
                        value={scene.heading}
                        onChange={(e) => updateScene(idx, "heading", e.target.value)}
                      />
                      <textarea
                        value={scene.narration}
                        onChange={(e) => updateScene(idx, "narration", e.target.value)}
                      />
                      <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 6 }}>
                        <label
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 5,
                            fontSize: 11.5,
                            color: "var(--muted)",
                            cursor: "pointer",
                            padding: "4px 9px",
                            borderRadius: 8,
                            border: "1px solid var(--border)",
                            background: "#181820",
                          }}
                        >
                          <ImageIcon size={12} />
                          {scene.image_url ? "Change Image" : "Add Image"}
                          <input
                            type="file"
                            accept="image/*"
                            style={{ display: "none" }}
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) handleSceneImageUpload(idx, f);
                            }}
                          />
                        </label>
                        {scene.image_url && (
                          <img
                            src={scene.image_url}
                            alt="Scene"
                            style={{ height: 24, borderRadius: 4, border: "1px solid var(--border)" }}
                          />
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
