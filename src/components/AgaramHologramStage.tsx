import React, { useEffect, useMemo, useRef, useState } from "react";
import { Mic, Settings, Volume2, VolumeX, Square, Play, Send, Hand, Sparkles } from "lucide-react";

export interface StageChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  timestamp: string;
}

export type StageMode = "idle" | "listening" | "thinking" | "speaking";

interface AgaramHologramStageProps {
  mode: StageMode;
  liveActive: boolean;
  latestReply: string;
  transcript: string;
  messages: StageChatMessage[];
  inputText: string;
  isMuted: boolean;
  isLoading: boolean;
  voices: SpeechSynthesisVoice[];
  selectedVoiceURI: string;
  aiVoiceName: string;
  useNaturalTts: boolean;
  hasTamilVoice: boolean;
  greetingPlaying: boolean;
  onInputChange: (val: string) => void;
  onAskSubmit: (text?: string) => void;
  onToggleLiveMic: () => void;
  onStopAll: () => void;
  onToggleMute: () => void;
  onPlayGreeting: () => void;
  onSelectVoice: (uri: string) => void;
  onSelectAiVoice: (voice: string) => void;
  onToggleNaturalTts: () => void;
  onTestVoice: () => void;
}

const NATURAL_AI_VOICES = [
  { id: "Kore", label: "Kore — மென்மையான, தெளிவான தமிழ் ஆசான் (பரிந்துரை)" },
  { id: "Zephyr", label: "Zephyr — உற்சாகமான, நட்பான குரல்" },
  { id: "Puck", label: "Puck — இயல்பான, இனிமையான ஆண் குரல்" },
  { id: "Charon", label: "Charon — அமைதியான, கம்பீரமான ஆண் குரல்" },
  { id: "Fenrir", label: "Fenrir — ஆழமான ஆண் குரல்" },
];

const EQ_BARS = [
  14, 24, 34, 20, 42, 28, 18, 38, 26, 46, 22, 36, 30, 44, 20, 34, 26, 40, 18, 28, 22, 16,
];

function getGreetingHeading(): string {
  const h = new Date().getHours();
  if (h < 12) return "காலை வணக்கம்";
  if (h < 16) return "மதிய வணக்கம்";
  if (h < 20) return "மாலை வணக்கம்";
  return "வணக்கம்";
}

const THEME_BY_MODE: Record<
  StageMode,
  {
    primary: string;
    secondary: string;
    glow: string;
    ringColor: string;
    borderClass: string;
    badgeBg: string;
    badgeText: string;
    label: string;
  }
> = {
  idle: {
    primary: "#38bdf8",
    secondary: "#f59e0b",
    glow: "rgba(56, 189, 248, 0.55)",
    ringColor: "rgba(56, 189, 248, 0.72)",
    borderClass: "border-cyan-400/40",
    badgeBg: "bg-cyan-500/15 border-cyan-300/40",
    badgeText: "text-cyan-200",
    label: "பேச mic-ஐ தட்டுங்க",
  },
  listening: {
    primary: "#fbbf24",
    secondary: "#f97316",
    glow: "rgba(251, 191, 36, 0.7)",
    ringColor: "rgba(251, 191, 36, 0.85)",
    borderClass: "border-amber-400/80 shadow-[0_0_50px_rgba(251,191,36,0.28)]",
    badgeBg: "bg-amber-500/20 border-amber-300/60",
    badgeText: "text-amber-200",
    label: "👂 கேக்குறேன்… பேசுங்க பா",
  },
  thinking: {
    primary: "#a78bfa",
    secondary: "#38bdf8",
    glow: "rgba(167, 139, 250, 0.72)",
    ringColor: "rgba(167, 139, 250, 0.85)",
    borderClass: "border-violet-400/80 shadow-[0_0_50px_rgba(167,139,250,0.3)]",
    badgeBg: "bg-violet-500/20 border-violet-300/60",
    badgeText: "text-violet-200",
    label: "⚡ யோசிக்கிறேன்…",
  },
  speaking: {
    primary: "#2ee59d",
    secondary: "#38bdf8",
    glow: "rgba(46, 229, 157, 0.72)",
    ringColor: "rgba(46, 229, 157, 0.85)",
    borderClass: "border-emerald-400/80 shadow-[0_0_52px_rgba(46,229,157,0.3)]",
    badgeBg: "bg-emerald-500/20 border-emerald-300/60",
    badgeText: "text-emerald-200",
    label: "🗣 பேசுறேன்…",
  },
};

export default function AgaramHologramStage({
  mode,
  liveActive,
  latestReply,
  transcript,
  messages,
  inputText,
  isMuted,
  isLoading,
  voices,
  selectedVoiceURI,
  aiVoiceName,
  useNaturalTts,
  hasTamilVoice,
  greetingPlaying,
  onInputChange,
  onAskSubmit,
  onToggleLiveMic,
  onStopAll,
  onToggleMute,
  onPlayGreeting,
  onSelectVoice,
  onSelectAiVoice,
  onToggleNaturalTts,
  onTestVoice,
}: AgaramHologramStageProps) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [displayedReply, setDisplayedReply] = useState(latestReply);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const threadEndRef = useRef<HTMLDivElement | null>(null);
  const modeRef = useRef<StageMode>(mode);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  const theme = THEME_BY_MODE[mode];

  // Fast, smooth progressive text reveal for lively AI feel
  useEffect(() => {
    if (!latestReply) {
      setDisplayedReply("");
      return;
    }
    if (latestReply.length < 18) {
      setDisplayedReply(latestReply);
      return;
    }
    let idx = 0;
    const step = Math.max(4, Math.ceil(latestReply.length / 26));
    setDisplayedReply("");
    const timer = window.setInterval(() => {
      idx = Math.min(latestReply.length, idx + step);
      setDisplayedReply(latestReply.slice(0, idx));
      if (idx >= latestReply.length) window.clearInterval(timer);
    }, 18);
    return () => window.clearInterval(timer);
  }, [latestReply]);

  // Multi-depth neural constellation particle canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId = 0;
    const setSize = () => {
      canvas.width = canvas.offsetWidth || 960;
      canvas.height = canvas.offsetHeight || 520;
    };
    setSize();
    window.addEventListener("resize", setSize);

    const nodes = Array.from({ length: 58 }, (_, i) => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      vx: (Math.random() - 0.5) * 0.35,
      vy: -0.18 - Math.random() * 0.38,
      r: 0.9 + Math.random() * 2.1,
      gold: i % 6 === 0,
      phase: Math.random() * Math.PI * 2,
    }));

    const render = (t: number) => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const m = modeRef.current;
      const speedMul = m === "thinking" ? 2.4 : m === "speaking" ? 1.7 : m === "listening" ? 1.45 : 1;
      const rgb =
        m === "listening"
          ? "251, 191, 36"
          : m === "thinking"
          ? "167, 139, 250"
          : m === "speaking"
          ? "46, 229, 157"
          : "56, 189, 248";

      // Draw faint neural connections
      ctx.lineWidth = 0.65;
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const dist2 = dx * dx + dy * dy;
          if (dist2 < 10500) {
            const alpha = (1 - dist2 / 10500) * 0.2;
            ctx.strokeStyle = `rgba(${rgb}, ${alpha})`;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }

      // Draw glowing rising sparks
      for (const n of nodes) {
        n.x += n.vx * speedMul;
        n.y += n.vy * speedMul;
        if (n.y < -8) {
          n.y = h + 8;
          n.x = Math.random() * w;
        }
        if (n.x < -8) n.x = w + 8;
        if (n.x > w + 8) n.x = -8;
        const twinkle = 0.45 + 0.55 * Math.sin(t * 0.003 + n.phase);
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
        ctx.fillStyle = n.gold
          ? `rgba(255, 212, 92, ${twinkle * 0.85})`
          : `rgba(${rgb}, ${twinkle * 0.8})`;
        ctx.fill();
      }

      animId = window.requestAnimationFrame(render);
    };

    animId = window.requestAnimationFrame(render);
    return () => {
      window.removeEventListener("resize", setSize);
      window.cancelAnimationFrame(animId);
    };
  }, []);

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  const modeClass =
    mode === "listening"
      ? "agaram-holo-listening"
      : mode === "thinking"
      ? "agaram-holo-thinking"
      : mode === "speaking"
      ? "agaram-holo-speaking"
      : "";

  const tickAngles = useMemo(() => Array.from({ length: 24 }, (_, i) => i * 15), []);

  return (
    <div className="space-y-3">
      {/* Cinema-Grade Holographic AI Mentor Stage */}
      <section
        className={`agaram-holo-stage relative overflow-hidden rounded-[30px] border px-5 py-7 text-sky-50 shadow-[0_24px_70px_-18px_rgba(2,12,38,0.9)] transition-all duration-500 md:px-10 md:py-9 ${theme.borderClass} ${modeClass}`}
        style={{
          background:
            "radial-gradient(640px 440px at 26% 45%, rgba(0, 175, 255, 0.24), transparent 65%), radial-gradient(520px 380px at 92% 95%, rgba(30, 64, 175, 0.34), transparent 65%), linear-gradient(130deg, #01040c 0%, #030d24 52%, #061b40 100%)",
        }}
      >
        {/* Ambient Full-Stage Neural Particle Canvas */}
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-90"
        />

        {/* Subtle Corner Sci-Fi Framing Brackets */}
        <div className="pointer-events-none absolute top-4 left-4 h-7 w-7 rounded-tl-lg border-t-2 border-l-2 border-cyan-400/50" />
        <div className="pointer-events-none absolute bottom-4 left-4 h-7 w-7 rounded-bl-lg border-b-2 border-l-2 border-cyan-400/50" />
        <div className="pointer-events-none absolute bottom-4 right-4 h-7 w-7 rounded-br-lg border-r-2 border-b-2 border-amber-300/50" />

        {/* Top-right ⚙ Gear Button */}
        <button
          type="button"
          onClick={() => setSettingsOpen((prev) => !prev)}
          aria-label="குரல் settings"
          title="குரல் settings"
          className={`absolute top-4 right-4 z-30 flex h-10 w-10 items-center justify-center rounded-full border border-cyan-300/45 bg-slate-950/70 text-cyan-200 backdrop-blur-md transition hover:border-amber-300 hover:bg-sky-900/80 ${
            settingsOpen ? "rotate-45 border-amber-300 text-amber-200" : ""
          }`}
        >
          <Settings className="h-5 w-5" />
        </button>

        <div className="relative z-10 flex flex-col items-center gap-8 lg:flex-row lg:gap-12">
          {/* LEFT: Photorealistic Floating Hologram Digital Human + 3D Projector Pedestal */}
          <div className="relative flex w-full max-w-[350px] shrink-0 flex-col items-center">
            <div className="relative flex h-[340px] w-[340px] max-w-full items-center justify-center">
              {/* Dynamic Outer Glow Aura */}
              <div
                className="pointer-events-none absolute inset-6 rounded-full blur-3xl transition-colors duration-500"
                style={{ background: theme.glow, opacity: mode === "idle" ? 0.42 : 0.65 }}
              />

              {/* Expanding Sonar Ripples (active while listening/speaking/thinking) */}
              {mode !== "idle" && (
                <>
                  <div
                    className="agaram-holo-sonar-ring pointer-events-none absolute h-56 w-56 rounded-full border-2"
                    style={{ borderColor: theme.ringColor }}
                  />
                  <div
                    className="agaram-holo-sonar-ring pointer-events-none absolute h-56 w-56 rounded-full border"
                    style={{ borderColor: theme.secondary, animationDelay: "0.9s" }}
                  />
                </>
              )}

              {/* Counter-Rotating JARVIS-Style Concentric HUD Rings */}
              <svg
                viewBox="0 0 320 320"
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
              >
                <g className="agaram-holo-ring-cw" style={{ transformOrigin: "160px 160px" }}>
                  <circle
                    cx="160"
                    cy="160"
                    r="142"
                    fill="none"
                    stroke={theme.primary}
                    strokeWidth="1.4"
                    strokeDasharray="16 10 4 10"
                    opacity="0.72"
                  />
                  {tickAngles.map((deg) => (
                    <line
                      key={deg}
                      x1="160"
                      y1="22"
                      x2="160"
                      y2={deg % 45 === 0 ? "31" : "27"}
                      stroke={deg % 90 === 0 ? "#fcd34d" : theme.primary}
                      strokeWidth={deg % 90 === 0 ? "2" : "1"}
                      opacity="0.7"
                      transform={`rotate(${deg} 160 160)`}
                    />
                  ))}
                </g>

                <g className="agaram-holo-ring-ccw" style={{ transformOrigin: "160px 160px" }}>
                  <circle
                    cx="160"
                    cy="160"
                    r="126"
                    fill="none"
                    stroke={theme.secondary}
                    strokeWidth="1.2"
                    strokeDasharray="5 12"
                    opacity="0.62"
                  />
                  <circle
                    cx="160"
                    cy="160"
                    r="116"
                    fill="none"
                    stroke={theme.primary}
                    strokeWidth="0.9"
                    strokeDasharray="44 18"
                    opacity="0.45"
                  />
                </g>
              </svg>

              {/* Orbiting Glowing "அ" Tamil Emblem */}
              <div
                aria-hidden="true"
                className="agaram-holo-orbit-emblem pointer-events-none absolute z-20 flex h-9 w-9 items-center justify-center rounded-full border bg-slate-950/85 text-sm font-black shadow-lg backdrop-blur"
                style={{
                  borderColor: theme.primary,
                  color: "#fef08a",
                  boxShadow: `0 0 18px ${theme.glow}`,
                }}
              >
                அ
              </div>

              {/* Photorealistic Holographic Portrait (blends seamlessly on deep dark stage) */}
              <div className="agaram-holo-avatar-float relative z-10 h-[288px] w-[224px] overflow-hidden rounded-full border border-cyan-300/25 shadow-[0_0_45px_rgba(0,180,255,0.28)]">
                <img
                  src="/assets/agaram-holo-avatar.jpg"
                  alt="அகரம் தினேஷ் AI Hologram Assistant"
                  className="h-full w-full object-cover object-top mix-blend-screen brightness-110 contrast-110 select-none"
                  draggable={false}
                />

                {/* Soft bottom radial melt mask so portrait floats seamlessly */}
                <div
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background:
                      "radial-gradient(ellipse 68% 66% at 50% 42%, transparent 52%, rgba(2, 10, 28, 0.78) 92%, rgba(2, 10, 28, 1) 100%)",
                  }}
                />

                {/* State Color Tint Wash (Listening gold / Thinking violet / Speaking emerald) */}
                {mode !== "idle" && (
                  <div
                    className="pointer-events-none absolute inset-0 mix-blend-color transition-opacity duration-500"
                    style={{
                      background: `radial-gradient(circle at 50% 45%, ${theme.primary}, transparent 78%)`,
                      opacity: 0.42,
                    }}
                  />
                )}

                {/* Subtle Speaking Voice Aura around lower face/throat */}
                <div
                  className="agaram-holo-mouth-aura pointer-events-none absolute bottom-[34%] left-1/2 h-9 w-16 -translate-x-1/2 rounded-full blur-md transition-opacity duration-200"
                  style={{
                    background: theme.primary,
                    opacity: mode === "speaking" ? 0.5 : 0,
                  }}
                />

                {/* Sweeping Holographic Scan Laser Bar */}
                <div
                  className="agaram-holo-scanbar pointer-events-none absolute inset-x-0 top-0 h-14"
                  style={{
                    background: `linear-gradient(180deg, transparent 0%, ${theme.glow} 52%, transparent 100%)`,
                  }}
                />
              </div>
            </div>

            {/* Volumetric Upward Beam + 3D Perspective Projection Base Pedestal */}
            <div className="relative -mt-6 flex w-full flex-col items-center">
              <div
                className="agaram-holo-beam pointer-events-none h-10 w-60 rounded-t-full blur-xl"
                style={{
                  background: `linear-gradient(180deg, transparent 0%, ${theme.glow} 100%)`,
                }}
              />
              <div className="relative flex h-9 w-64 items-center justify-center">
                <div
                  className="absolute inset-0 rounded-[100%] border-2 opacity-80"
                  style={{
                    borderColor: theme.primary,
                    boxShadow: `0 0 28px ${theme.glow}, inset 0 0 18px ${theme.glow}`,
                  }}
                />
                <div
                  className="absolute inset-x-5 inset-y-1.5 rounded-[100%] border opacity-75"
                  style={{ borderColor: "#fcd34d" }}
                />
                <div
                  className="absolute inset-x-12 inset-y-2.5 rounded-[100%] opacity-80 blur-sm"
                  style={{ background: theme.primary }}
                />
              </div>

              {/* 22-Bar Live Voice Equalizer Strip */}
              <div className="mt-3 flex h-8 items-center justify-center gap-1">
                {EQ_BARS.map((h, i) => (
                  <span
                    key={i}
                    className="agaram-holo-eq-bar w-1 rounded-full"
                    style={{
                      height: `${mode === "speaking" ? h : Math.round(h * 0.42)}px`,
                      background:
                        i % 4 === 0
                          ? `linear-gradient(180deg, #fde68a, ${theme.primary})`
                          : theme.primary,
                      animationDelay: `${(i * 0.06).toFixed(2)}s`,
                    }}
                  />
                ))}
              </div>
            </div>

            <div className="mt-1 text-center">
              <div className="flex items-center justify-center gap-1.5 text-lg font-extrabold tracking-wide text-white drop-shadow-[0_0_16px_rgba(56,189,248,0.8)]">
                <Sparkles className="h-4 w-4 text-amber-300" />
                அகரம் AI Assistant
              </div>
              <div className="text-xs font-semibold text-cyan-200/85">
                Agaram Dhines Digital Human • நேரடி தமிழ் துணை
              </div>
            </div>
          </div>

          {/* RIGHT: Clean Greeting + Live Animated Speech Bubble + Single Glowing Mic */}
          <div className="w-full flex-1 text-center lg:text-left">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-bold tracking-wide text-amber-300 backdrop-blur">
              <span
                className="h-2 w-2 rounded-full"
                style={{
                  backgroundColor: theme.primary,
                  boxShadow: `0 0 10px ${theme.primary}`,
                }}
              />
              வேகமான நேரடி AI உரையாடல்
            </div>

            <h2 className="mt-3 text-3xl font-black tracking-tight text-white drop-shadow-[0_0_26px_rgba(56,189,248,0.65)] md:text-4xl">
              {getGreetingHeading()} பா
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-sky-100/85 md:text-base">
              நான் <b className="text-amber-300">அகரம் தினேஷ் AI Assistant</b> — உடனடியாகத்
              தமிழில் பேசி, வகுப்பு, மாணவர், கட்டணம், வருகை &amp; தமிழ் இலக்கணம் அனைத்திலும் உதவுவேன்.
            </p>

            {/* Frosted Glass Glowing Speech Bubble */}
            <div
              aria-live="polite"
              className="relative mt-5 min-h-[84px] rounded-2xl border bg-slate-950/65 px-5 py-4 text-left text-sm leading-relaxed whitespace-pre-wrap text-sky-50 backdrop-blur-md transition-colors duration-300 md:text-base"
              style={{
                borderColor: theme.ringColor,
                boxShadow: `0 0 28px -6px ${theme.glow}, inset 0 0 22px rgba(56,189,248,0.08)`,
              }}
            >
              {displayedReply}
              {displayedReply.length < latestReply.length && (
                <span className="ml-0.5 inline-block h-4 w-1.5 animate-pulse bg-cyan-300 align-middle" />
              )}
            </div>

            {/* ONE Glowing Animated Round Mic Button + Live Status Pill */}
            <div className="mt-6 flex flex-col items-center gap-3">
              <div className="relative flex items-center justify-center">
                {liveActive && (
                  <span
                    className="agaram-holo-sonar-ring pointer-events-none absolute h-20 w-20 rounded-full border-2"
                    style={{ borderColor: theme.primary }}
                  />
                )}
                <button
                  type="button"
                  onClick={onToggleLiveMic}
                  aria-pressed={liveActive}
                  aria-label="பேசத் தொடங்கு / Tap to talk"
                  title="பேசத் தொடங்கு / Tap to talk"
                  className={`relative z-10 flex h-16 w-16 items-center justify-center rounded-full border-2 transition hover:scale-105 active:scale-95 ${
                    liveActive
                      ? "agaram-mic-pulse border-amber-200 bg-gradient-to-br from-amber-400 to-orange-600 text-white"
                      : "border-cyan-200/85 bg-gradient-to-br from-cyan-400/80 to-blue-700 text-white shadow-[0_0_0_7px_rgba(56,189,248,0.14),0_0_32px_rgba(56,189,248,0.6)]"
                  }`}
                >
                  <Mic className="h-7 w-7" />
                </button>
              </div>

              <div
                aria-live="polite"
                className={`rounded-full border px-4 py-1 text-xs font-bold backdrop-blur ${theme.badgeBg} ${theme.badgeText}`}
              >
                {liveActive && mode === "idle" ? "தொடர் உரையாடல் தயாராக உள்ளது" : theme.label}
              </div>
            </div>

            {/* Live Spoken Transcript */}
            {transcript && (
              <div
                aria-live="polite"
                className="mt-3 rounded-xl border border-dashed border-amber-300/75 bg-slate-950/60 px-4 py-2 text-center text-sm text-white lg:text-left"
              >
                நீங்க சொன்னது: <b className="text-amber-300">{transcript}</b>
              </div>
            )}

            {/* Gear Voice Settings Drawer */}
            {settingsOpen && (
              <div className="mt-4 space-y-3 rounded-2xl border border-cyan-300/35 bg-slate-950/80 p-4 text-left backdrop-blur-md">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={onPlayGreeting}
                    disabled={greetingPlaying}
                    className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-amber-300 to-amber-500 px-4 py-2 text-xs font-extrabold text-slate-950 shadow transition hover:brightness-105 disabled:opacity-60"
                  >
                    <Hand className="h-4 w-4" />
                    {greetingPlaying ? "வணக்கம் ஒலிக்கிறது…" : "என் குரலில் வணக்கம்"}
                  </button>
                  <button
                    type="button"
                    onClick={onToggleMute}
                    aria-pressed={isMuted}
                    className="inline-flex items-center gap-2 rounded-full border border-cyan-300/40 bg-sky-950/70 px-4 py-2 text-xs font-bold text-cyan-100 hover:bg-sky-900"
                  >
                    {isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                    குரல்: {isMuted ? "Off" : "On"}
                  </button>
                  <button
                    type="button"
                    onClick={onStopAll}
                    className="inline-flex items-center gap-2 rounded-full border border-rose-400/50 bg-rose-950/60 px-4 py-2 text-xs font-bold text-rose-100 hover:bg-rose-900"
                  >
                    <Square className="h-3.5 w-3.5" />
                    நிறுத்து
                  </button>
                </div>

                {/* Natural Studio AI Tamil Voice Selector (Default) */}
                <div className="space-y-2 rounded-xl border border-emerald-400/35 bg-emerald-950/35 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-emerald-300">
                      ✨ இயற்கை தமிழ் AI குரல் (மனிதக் குரல் போல)
                    </span>
                    <button
                      type="button"
                      onClick={onToggleNaturalTts}
                      className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                        useNaturalTts
                          ? "bg-emerald-500 text-slate-950"
                          : "border border-slate-500 bg-slate-800 text-slate-200"
                      }`}
                    >
                      {useNaturalTts ? "இயக்கத்தில் (On)" : "Browser குரல்"}
                    </button>
                  </div>

                  {useNaturalTts && (
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        id="agaramAiVoiceSelect"
                        value={aiVoiceName}
                        onChange={(e) => onSelectAiVoice(e.target.value)}
                        className="min-w-[210px] flex-1 rounded-full border border-emerald-300/50 bg-slate-900 px-3 py-1.5 text-xs text-sky-50 focus:border-amber-300 focus:outline-none"
                      >
                        {NATURAL_AI_VOICES.map((v) => (
                          <option key={v.id} value={v.id}>
                            {v.label}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={onTestVoice}
                        className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500 px-3.5 py-1.5 text-xs font-extrabold text-slate-950 hover:bg-emerald-400"
                      >
                        <Play className="h-3.5 w-3.5" />
                        குரல் test
                      </button>
                    </div>
                  )}
                </div>

                {/* Browser Fallback Voice Selector */}
                {!useNaturalTts && (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <label htmlFor="agaramVoiceSelect" className="text-xs font-bold text-cyan-200">
                      Browser குரல்:
                    </label>
                    <select
                      id="agaramVoiceSelect"
                      value={selectedVoiceURI}
                      onChange={(e) => onSelectVoice(e.target.value)}
                      className="min-w-[200px] flex-1 rounded-full border border-cyan-300/50 bg-slate-900 px-3 py-1.5 text-xs text-sky-50 focus:border-amber-300 focus:outline-none"
                    >
                      {voices.length === 0 && <option value="">குரல்கள் ஏற்றப்படுகின்றன…</option>}
                      {voices.map((v) => {
                        const isTa = /^ta/i.test(v.lang) || /tamil/i.test(v.name);
                        return (
                          <option key={v.voiceURI} value={v.voiceURI}>
                            {isTa ? "★ தமிழ் — " : ""}
                            {v.name} ({v.lang})
                          </option>
                        );
                      })}
                    </select>
                    <button
                      type="button"
                      onClick={onTestVoice}
                      className="inline-flex items-center gap-1.5 rounded-full border border-cyan-300/40 bg-sky-900/70 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-sky-800"
                    >
                      <Play className="h-3.5 w-3.5" />
                      குரல் test
                    </button>
                  </div>
                )}

                {!useNaturalTts && !hasTamilVoice && voices.length > 0 && (
                  <div className="rounded-xl border border-amber-400/70 bg-amber-950/60 p-3 text-xs leading-relaxed text-amber-100">
                    <b className="text-amber-300">உங்கள் சாதனத்தில் தமிழ் குரல் இல்லை பா</b> —
                    மேலே உள்ள <b>“இயற்கை தமிழ் AI குரல்”</b>-ஐ On பண்ணினா உடனே தெளிவான தமிழ் குரல்
                    கிடைக்கும்!
                  </div>
                )}

                <div className="rounded-xl border border-cyan-400/35 bg-sky-950/50 p-3 text-xs leading-relaxed text-sky-100/90">
                  <b className="text-amber-300">என் குரல் / My voice:</b> “என் குரலில் வணக்கம்”
                  button அழுத்தினால் நீங்க record பண்ணின உண்மையான குரல் ஒலிக்கும். மற்ற பதில்கள்
                  இயற்கை தமிழ் AI குரலில் பேசும்.
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Collapsible Conversation Drawer + Fast Type-to-Ask Fallback */}
      <details className="rounded-2xl border border-slate-200 bg-white px-4 py-2 shadow-sm">
        <summary className="cursor-pointer py-1.5 text-sm font-bold text-slate-800 select-none">
          உரையாடல் / Conversation ({messages.length})
        </summary>
        <div className="mt-2 max-h-72 space-y-2.5 overflow-y-auto pr-1">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${
                  m.role === "user"
                    ? "rounded-br-sm bg-slate-900 text-white"
                    : "rounded-bl-sm border border-sky-100 bg-sky-50 text-slate-800"
                }`}
              >
                {m.text}
              </div>
            </div>
          ))}
          <div ref={threadEndRef} />
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onAskSubmit();
          }}
          className="mt-3 mb-2 flex gap-2"
        >
          <input
            type="text"
            value={inputText}
            onChange={(e) => onInputChange(e.target.value)}
            placeholder="தமிழில் அல்லது Tanglish-இல் தட்டச்சு செய்து கேளுங்க…"
            aria-label="Agent-கிட்ட கேளுங்க"
            className="flex-1 rounded-full border border-slate-300 bg-slate-50 px-4 py-2 text-sm text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
          />
          <button
            type="submit"
            disabled={isLoading || !inputText.trim()}
            className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-blue-600 to-indigo-600 px-5 py-2 text-sm font-bold text-white shadow transition hover:brightness-105 disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
            கேள்
          </button>
        </form>
      </details>
    </div>
  );
}
