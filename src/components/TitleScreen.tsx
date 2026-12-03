import React from 'react';
import { Play, Settings, Volume2, VolumeX, Trophy, Users } from 'lucide-react';
import { FISH_COLORS } from '../game/mpShared';
import type { SaveState } from '../game/types';

interface TitleScreenProps {
  saveState: SaveState;
  onPlay: () => void;
  onOpenMultiplayer: () => void;
  onOpenLeaderboard: () => void;
  onOpenSettings: () => void;
  onToggleMute: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  saveState,
  onPlay,
  onOpenMultiplayer,
  onOpenLeaderboard,
  onOpenSettings,
  onToggleMute,
}) => {
  const isMuted = saveState.settings.musicMuted && saveState.settings.sfxMuted;
  const fishColorCss = FISH_COLORS.find((c) => c.id === saveState.fishColor)?.css ?? '#ff6b2b';

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-6 md:p-10">
      {/* Top Right Quick Utility Row */}
      <div className="flex items-center justify-between">
        <div className="pointer-events-auto flex items-center gap-2 rounded-xl border border-amber-300/40 bg-slate-950/85 px-3.5 py-2 shadow-lg">
          <span
            className="h-3 w-3 rounded-full border border-white/50"
            style={{ backgroundColor: fishColorCss }}
          />
          <span className="text-xs font-black text-white">{saveState.playerName}</span>
          <span className="text-slate-500">·</span>
          <Trophy className="h-4 w-4 text-amber-400" />
          <span className="text-xs font-bold tracking-wide text-amber-200 tabular-nums">
            LVL {saveState.level} · {saveState.coins.toLocaleString()} COINS
          </span>
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenLeaderboard}
            aria-label="Leaderboard"
            title="Global Leaderboard"
            className="flex h-10 items-center gap-1.5 rounded-xl border border-amber-300/40 bg-slate-950/85 px-3 text-xs font-black text-amber-300 shadow-lg transition hover:border-amber-300 hover:bg-slate-900"
          >
            <Trophy className="h-4 w-4" />
            <span className="hidden sm:inline">Ranks</span>
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-sky-300/30 bg-slate-950/85 text-sky-100 shadow-lg transition hover:border-sky-300 hover:bg-slate-900"
          >
            {isMuted ? <VolumeX className="h-5 w-5 text-rose-400" /> : <Volume2 className="h-5 w-5 text-sky-300" />}
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Settings"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-sky-300/30 bg-slate-950/85 text-sky-100 shadow-lg transition hover:border-sky-300 hover:bg-slate-900"
          >
            <Settings className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Left-aligned Hero Lockup leaving center/right 3D ocean scene clearly visible */}
      <div className="my-auto max-w-lg">
        <div className="mb-3 inline-flex items-center gap-2 rounded-lg border border-orange-400/50 bg-slate-950/85 px-3 py-1 text-xs font-extrabold uppercase tracking-widest text-orange-300">
          Reverse-Fishing 3D Simulator
        </div>

        {/* Bespoke Inline SVG Title Lockup */}
        <svg
          viewBox="0 0 540 165"
          className="mb-4 w-full max-w-[490px] drop-shadow-[0_6px_14px_rgba(0,0,0,0.65)]"
          role="img"
          aria-label="Fishy Tycoon 3D: Human Fishing Empire"
        >
          <defs>
            <linearGradient id="fishGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fb923c" />
              <stop offset="55%" stopColor="#facc15" />
              <stop offset="100%" stopColor="#f97316" />
            </linearGradient>
            <linearGradient id="subGrad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#38bdf8" />
              <stop offset="100%" stopColor="#a7f3d0" />
            </linearGradient>
          </defs>
          {/* Cartoon Fish & Hook Emblem */}
          <g transform="translate(10, 12)">
            <ellipse cx="42" cy="40" rx="28" ry="20" fill="#ff6b2b" stroke="#0f172a" strokeWidth="4" />
            <polygon points="14,40 0,24 0,56" fill="#ff9e3d" stroke="#0f172a" strokeWidth="4" strokeLinejoin="round" />
            {/* Fisherman Hat */}
            <ellipse cx="46" cy="18" rx="24" ry="5" fill="#facc15" stroke="#0f172a" strokeWidth="3.5" />
            <path d="M34 17 L37 5 L55 5 L58 17 Z" fill="#facc15" stroke="#0f172a" strokeWidth="3.5" />
            <rect x="35" y="12" width="22" height="4" fill="#ef4444" />
            {/* Eye */}
            <circle cx="56" cy="35" r="6" fill="#ffffff" stroke="#0f172a" strokeWidth="2.5" />
            <circle cx="58" cy="35" r="2.8" fill="#0f172a" />
          </g>
          <text
            x="96"
            y="68"
            fontFamily="system-ui, -apple-system, sans-serif"
            fontWeight="900"
            fontSize="50"
            letterSpacing="-1"
            fill="url(#fishGrad)"
            stroke="#0f172a"
            strokeWidth="8"
            paintOrder="stroke"
          >
            FISHY TYCOON 3D
          </text>
          <text
            x="98"
            y="108"
            fontFamily="system-ui, -apple-system, sans-serif"
            fontWeight="800"
            fontSize="24"
            letterSpacing="2.5"
            fill="url(#subGrad)"
            stroke="#0f172a"
            strokeWidth="6"
            paintOrder="stroke"
          >
            HUMAN FISHING EMPIRE
          </text>
          {/* Rope Underline */}
          <path d="M98 124 Q260 134 490 122" stroke="#fde047" strokeWidth="4" fill="none" strokeLinecap="round" strokeDasharray="10 6" />
        </svg>

        <p className="mb-6 max-w-md rounded-xl border border-sky-300/20 bg-slate-950/80 px-4 py-3 text-sm font-medium leading-relaxed text-sky-100 shadow-lg">
          Swim as a tiny fish with a fisherman hat, cast oversized nets to scoop floating humans, hire worker fish, and compete across the five oceans!
        </p>

        <div className="pointer-events-auto flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onPlay}
            className="group flex items-center gap-3 rounded-2xl border-2 border-amber-200 bg-gradient-to-b from-amber-400 to-orange-500 px-7 py-3.5 text-lg font-black tracking-wide text-slate-950 shadow-[0_7px_0_#9a3412] transition hover:brightness-110 active:translate-y-1 active:shadow-[0_3px_0_#9a3412]"
          >
            <Play className="h-5 w-5 fill-slate-950" />
            PLAY SOLO
          </button>

          <button
            type="button"
            onClick={onOpenMultiplayer}
            className="flex items-center gap-2.5 rounded-2xl border-2 border-cyan-300 bg-gradient-to-b from-cyan-400 to-sky-500 px-6 py-3.5 text-base font-black tracking-wide text-slate-950 shadow-[0_7px_0_#075985] transition hover:brightness-110 active:translate-y-1 active:shadow-[0_3px_0_#075985]"
          >
            <Users className="h-5 w-5" />
            MULTIPLAYER
          </button>

          <button
            type="button"
            onClick={onOpenLeaderboard}
            className="flex items-center gap-2 rounded-2xl border-2 border-amber-300/60 bg-slate-950/90 px-5 py-3.5 text-base font-black text-amber-300 shadow-lg transition hover:border-amber-300 hover:bg-slate-900"
          >
            <Trophy className="h-5 w-5" />
            LEADERBOARD
          </button>
        </div>
      </div>

      {/* Single Flat Control-Hint Line */}
      <div className="flex justify-center">
        <div className="rounded-xl border border-white/15 bg-slate-950/85 px-4 py-2 text-xs font-semibold tracking-wide text-sky-200 shadow-lg">
          WASD Swim · Click Throw Net · Space Turbo Dash · Drag Rotate Camera · Scroll Zoom · E Dock
        </div>
      </div>
    </div>
  );
};
