import React, { useState } from 'react';
import { X, Volume2, VolumeX, RotateCcw, Award, Gift, Play, Save, Home, CheckCircle2 } from 'lucide-react';
import { ACHIEVEMENTS, DAILY_REWARDS } from '../game/data';
import { canClaimDailyReward } from '../game/storage';
import type { GameSettings, SaveState } from '../game/types';

interface ModalProps {
  onClose: () => void;
}

export const PauseModal: React.FC<
  ModalProps & {
    onResume: () => void;
    onOpenSettings: () => void;
    onSaveNow: () => void;
    onReturnTitle: () => void;
  }
> = ({ onResume, onOpenSettings, onSaveNow, onReturnTitle }) => (
  <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/70 p-4">
    <div className="w-full max-w-sm rounded-2xl border-2 border-sky-400/40 bg-slate-900 p-6 shadow-2xl">
      <h2 className="mb-1 text-center text-2xl font-black text-amber-300">GAME PAUSED</h2>
      <p className="mb-5 text-center text-xs font-medium text-sky-200/80">Your human-fishing empire is waiting</p>

      <div className="flex flex-col gap-2.5">
        <button
          type="button"
          onClick={onResume}
          className="flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 font-extrabold text-slate-950 transition hover:bg-emerald-400"
        >
          <Play className="h-5 w-5 fill-slate-950" /> Resume Fishing
        </button>
        <button
          type="button"
          onClick={onSaveNow}
          className="flex items-center justify-center gap-2 rounded-xl border border-sky-400/30 bg-slate-800 px-4 py-2.5 font-bold text-sky-100 transition hover:bg-slate-700"
        >
          <Save className="h-4 w-4 text-sky-300" /> Save Progress
        </button>
        <button
          type="button"
          onClick={onOpenSettings}
          className="flex items-center justify-center gap-2 rounded-xl border border-sky-400/30 bg-slate-800 px-4 py-2.5 font-bold text-sky-100 transition hover:bg-slate-700"
        >
          Settings & Audio
        </button>
        <button
          type="button"
          onClick={onReturnTitle}
          className="flex items-center justify-center gap-2 rounded-xl border border-rose-400/30 bg-slate-800 px-4 py-2.5 font-bold text-rose-200 transition hover:bg-rose-950/60"
        >
          <Home className="h-4 w-4" /> Main Menu
        </button>
      </div>
    </div>
  </div>
);

export const SettingsModal: React.FC<
  ModalProps & {
    settings: GameSettings;
    onUpdateSettings: (next: GameSettings) => void;
    onResetSave: () => void;
  }
> = ({ onClose, settings, onUpdateSettings, onResetSave }) => {
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4">
      <div className="w-full max-w-md rounded-2xl border-2 border-sky-400/40 bg-slate-900 p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-black text-white">Settings</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-slate-800 p-1.5 text-slate-300 hover:bg-slate-700 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4">
          <div className="rounded-xl bg-slate-800/90 p-3.5">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-sm font-bold text-sky-100">Music Volume</span>
              <button
                type="button"
                onClick={() => onUpdateSettings({ ...settings, musicMuted: !settings.musicMuted })}
                className="flex items-center gap-1 rounded-lg bg-slate-700 px-2.5 py-1 text-xs font-bold text-white"
              >
                {settings.musicMuted ? <VolumeX className="h-3.5 w-3.5 text-rose-400" /> : <Volume2 className="h-3.5 w-3.5 text-emerald-400" />}
                {settings.musicMuted ? 'Muted' : 'On'}
              </button>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.musicVolume}
              onChange={(e) => onUpdateSettings({ ...settings, musicVolume: Number(e.target.value) })}
              className="w-full accent-sky-400"
            />
          </div>

          <div className="rounded-xl bg-slate-800/90 p-3.5">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-sm font-bold text-sky-100">Sound Effects Volume</span>
              <button
                type="button"
                onClick={() => onUpdateSettings({ ...settings, sfxMuted: !settings.sfxMuted })}
                className="flex items-center gap-1 rounded-lg bg-slate-700 px-2.5 py-1 text-xs font-bold text-white"
              >
                {settings.sfxMuted ? <VolumeX className="h-3.5 w-3.5 text-rose-400" /> : <Volume2 className="h-3.5 w-3.5 text-emerald-400" />}
                {settings.sfxMuted ? 'Muted' : 'On'}
              </button>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.sfxVolume}
              onChange={(e) => onUpdateSettings({ ...settings, sfxVolume: Number(e.target.value) })}
              className="w-full accent-amber-400"
            />
          </div>

          <div className="rounded-xl bg-slate-800/90 p-3.5">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-sm font-bold text-sky-100">Camera Sensitivity</span>
              <span className="text-xs font-bold text-sky-300 tabular-nums">{settings.cameraSensitivity.toFixed(1)}x</span>
            </div>
            <input
              type="range"
              min={0.4}
              max={2.0}
              step={0.1}
              value={settings.cameraSensitivity}
              onChange={(e) => onUpdateSettings({ ...settings, cameraSensitivity: Number(e.target.value) })}
              className="w-full accent-sky-400"
            />
          </div>

          <label className="flex cursor-pointer items-center justify-between rounded-xl bg-slate-800/90 p-3.5">
            <span className="text-sm font-bold text-sky-100">Dynamic 3D Shadows</span>
            <input
              type="checkbox"
              checked={settings.shadowsEnabled}
              onChange={(e) => onUpdateSettings({ ...settings, shadowsEnabled: e.target.checked })}
              className="h-5 w-5 accent-emerald-400"
            />
          </label>

          <div className="border-t border-slate-700 pt-3">
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-rose-500/40 bg-rose-950/40 px-4 py-2.5 text-sm font-bold text-rose-300 hover:bg-rose-900/50"
              >
                <RotateCcw className="h-4 w-4" /> Reset Saved Empire
              </button>
            ) : (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onResetSave();
                    setConfirmReset(false);
                    onClose();
                  }}
                  className="flex-1 rounded-xl bg-rose-600 px-3 py-2 text-xs font-black text-white hover:bg-rose-500"
                >
                  Confirm Wipe Save
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="flex-1 rounded-xl bg-slate-700 px-3 py-2 text-xs font-bold text-white"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export const AchievementsModal: React.FC<ModalProps & { saveState: SaveState }> = ({ onClose, saveState }) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4">
    <div className="flex max-h-[82vh] w-full max-w-lg flex-col rounded-2xl border-2 border-amber-400/40 bg-slate-900 p-5 shadow-2xl">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Award className="h-6 w-6 text-amber-400" />
          <h2 className="text-xl font-black text-white">Achievements</h2>
        </div>
        <button type="button" onClick={onClose} className="rounded-lg bg-slate-800 p-1.5 text-slate-300 hover:text-white">
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="tycoon-scroll flex-1 space-y-2.5 overflow-y-auto pr-1">
        {ACHIEVEMENTS.map((ach) => {
          const unlocked = saveState.unlockedAchievements.includes(ach.id);
          const cur = Math.min(ach.target, saveState.stats[ach.statKey] || 0);
          const pct = Math.round((cur / ach.target) * 100);
          return (
            <div
              key={ach.id}
              className={`rounded-xl border p-3 ${
                unlocked ? 'border-emerald-400/50 bg-emerald-950/40' : 'border-slate-700 bg-slate-800/80'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5 font-extrabold text-white">
                    {unlocked && <CheckCircle2 className="h-4 w-4 text-emerald-400" />}
                    {ach.name}
                  </div>
                  <div className="text-xs text-slate-300">{ach.description}</div>
                </div>
                <div className="shrink-0 rounded-lg bg-amber-500/20 px-2.5 py-1 text-xs font-black text-amber-300 tabular-nums">
                  +{ach.rewardCoins.toLocaleString()}
                </div>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-950">
                <div
                  className={`h-full ${unlocked ? 'bg-emerald-400' : 'bg-sky-400'}`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  </div>
);

export const DailyRewardModal: React.FC<
  ModalProps & {
    saveState: SaveState;
    onClaim: () => void;
  }
> = ({ onClose, saveState, onClaim }) => {
  const claimable = canClaimDailyReward(saveState);
  const currentDayIdx = saveState.dailyStreak % DAILY_REWARDS.length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4">
      <div className="w-full max-w-md rounded-2xl border-2 border-amber-400/50 bg-slate-900 p-6 shadow-2xl">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Gift className="h-6 w-6 text-amber-400" />
            <h2 className="text-xl font-black text-white">Daily Empire Rewards</h2>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg bg-slate-800 p-1.5 text-slate-300 hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mb-4 text-xs font-medium text-sky-200/80">
          Log in every day to grow your coin bonus! Streak: {saveState.dailyStreak} days
        </p>

        <div className="mb-5 grid grid-cols-4 gap-2">
          {DAILY_REWARDS.map((amt, idx) => {
            const isToday = idx === currentDayIdx;
            const isPast = idx < currentDayIdx;
            return (
              <div
                key={idx}
                className={`flex flex-col items-center rounded-xl border p-2.5 text-center ${
                  isToday && claimable
                    ? 'border-amber-300 bg-amber-500/20'
                    : isPast
                      ? 'border-emerald-500/40 bg-emerald-950/30 opacity-70'
                      : 'border-slate-700 bg-slate-800/80'
                } ${idx === 6 ? 'col-span-2' : ''}`}
              >
                <span className="text-[10px] font-bold uppercase text-slate-300">Day {idx + 1}</span>
                <span className="mt-1 text-sm font-black text-amber-300 tabular-nums">+{amt.toLocaleString()}</span>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          disabled={!claimable}
          onClick={onClaim}
          className={`w-full rounded-xl py-3 font-black transition ${
            claimable
              ? 'bg-gradient-to-b from-amber-400 to-orange-500 text-slate-950 hover:brightness-110'
              : 'cursor-not-allowed bg-slate-800 text-slate-400'
          }`}
        >
          {claimable ? `Claim +${DAILY_REWARDS[currentDayIdx].toLocaleString()} Coins!` : 'Already Claimed Today — Come Back Tomorrow!'}
        </button>
      </div>
    </div>
  );
};
