import React, { useRef, useState } from 'react';
import {
  Award,
  ChevronDown,
  ChevronUp,
  CloudLightning,
  CloudRain,
  Coins,
  Compass,
  Gift,
  Pause,
  Settings,
  Ship,
  Sparkles,
  Sun,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  Wrench,
  Zap,
} from 'lucide-react';
import {
  BOATS,
  MAPS,
  TRINKETS,
  UPGRADES,
  WORKERS,
  getMapDef,
  getTrinketDef,
  getUpgradeCost,
  getWorkerCost,
  xpRequiredForLevel,
} from '../game/data';
import { ROOM_EMOTES } from '../game/mpShared';
import { canClaimDailyReward } from '../game/storage';
import type { ConnectionStatus } from '../game/multiplayer';
import type {
  BoatId,
  FloatingNotice,
  HudSnapshot,
  MapId,
  RoomSummary,
  SaveState,
  TrinketId,
  UpgradeId,
  WorkerId,
} from '../game/types';

export type DockTab = 'upgrades' | 'workers' | 'boats' | 'maps' | 'trinkets';

interface GameHUDProps {
  saveState: SaveState;
  hud: HudSnapshot;
  nowMs: number;
  notices: FloatingNotice[];
  dockOpen: boolean;
  activeTab: DockTab;
  activeRoom: RoomSummary | null;
  roomPlayerCount: number;
  connectionStatus: ConnectionStatus;
  onSetDockOpen: (open: boolean) => void;
  onSetActiveTab: (tab: DockTab) => void;
  onBuyUpgrade: (id: UpgradeId) => void;
  onHireWorker: (id: WorkerId) => void;
  onSelectOrBuyBoat: (id: BoatId) => void;
  onSelectOrUnlockMap: (id: MapId) => void;
  onActivateTrinket: (id: TrinketId) => void;
  onThrowNet: () => void;
  onDash: () => void;
  onJoystickMove: (x: number, y: number) => void;
  onPause: () => void;
  onOpenSettings: () => void;
  onOpenAchievements: () => void;
  onOpenDaily: () => void;
  onOpenMultiplayer: () => void;
  onOpenLeaderboard: () => void;
  onSendEmote: (emote: string) => void;
  onToggleMute: () => void;
}

function formatCountdown(msRemaining: number): string {
  const totalSec = Math.max(0, Math.ceil(msRemaining / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  saveState,
  hud,
  nowMs,
  notices,
  dockOpen,
  activeTab,
  activeRoom,
  roomPlayerCount,
  connectionStatus,
  onSetDockOpen,
  onSetActiveTab,
  onBuyUpgrade,
  onHireWorker,
  onSelectOrBuyBoat,
  onSelectOrUnlockMap,
  onActivateTrinket,
  onThrowNet,
  onDash,
  onJoystickMove,
  onPause,
  onOpenSettings,
  onOpenAchievements,
  onOpenDaily,
  onOpenMultiplayer,
  onOpenLeaderboard,
  onSendEmote,
  onToggleMute,
}) => {
  const xpNeeded = xpRequiredForLevel(saveState.level);
  const xpPct = Math.min(100, Math.round((saveState.xp / Math.max(1, xpNeeded)) * 100));
  const currentMap = getMapDef(saveState.currentMap);
  const isMuted = saveState.settings.musicMuted && saveState.settings.sfxMuted;
  const dailyReady = canClaimDailyReward(saveState);
  const totalStoredTrinkets = Object.values(saveState.trinkets || {}).reduce((a, b) => a + b, 0);
  const spawnBuff = saveState.activeTrinketBuffs?.spawn && saveState.activeTrinketBuffs.spawn.expiresAt > nowMs
    ? saveState.activeTrinketBuffs.spawn
    : null;
  const coinBuff = saveState.activeTrinketBuffs?.coin && saveState.activeTrinketBuffs.coin.expiresAt > nowMs
    ? saveState.activeTrinketBuffs.coin
    : null;

  // Virtual Joystick State for Touch / Mobile
  const joyBaseRef = useRef<HTMLDivElement | null>(null);
  const [joyKnob, setJoyKnob] = useState({ x: 0, y: 0 });
  const joyActiveRef = useRef(false);

  const handleJoyPointer = (clientX: number, clientY: number) => {
    const el = joyBaseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.36;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setJoyKnob({ x: dx, y: dy });
    onJoystickMove(dx / maxR, dy / maxR);
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-3 md:p-4">
      {/* TOP PERIMETER CLUSTER */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        {/* Left: Money + Level/XP + Net Cargo */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-2">
          {/* Coins */}
          <div className="flex items-center gap-2 rounded-xl border border-amber-300/40 bg-slate-950/90 px-3.5 py-2 shadow-lg">
            <Coins className="h-5 w-5 text-amber-400" />
            <span className="text-base font-black text-amber-300 tabular-nums md:text-lg">
              {saveState.coins.toLocaleString()}
            </span>
          </div>

          {/* Level & XP Bar */}
          <div className="flex min-w-[140px] flex-col rounded-xl border border-sky-300/30 bg-slate-950/90 px-3 py-1.5 shadow-lg">
            <div className="flex items-center justify-between text-[11px] font-black text-sky-200">
              <span>LVL {saveState.level}</span>
              <span className="text-sky-300/80 tabular-nums">
                {saveState.xp}/{xpNeeded}
              </span>
            </div>
            <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-800">
              <div className="h-full bg-gradient-to-r from-sky-400 to-emerald-400 transition-all duration-200" style={{ width: `${xpPct}%` }} />
            </div>
          </div>

          {/* Net Capacity & Boat Alert */}
          <div
            className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-black shadow-lg ${
              hud.netCount >= hud.netCapacity
                ? 'border-amber-400 bg-orange-950/95 text-amber-200'
                : 'border-emerald-400/40 bg-slate-950/90 text-emerald-200'
            }`}
          >
            <span>NET:</span>
            <span className="text-sm tabular-nums">
              {hud.netCount} / {hud.netCapacity}
            </span>
            {hud.netCount > 0 && (
              <span className="text-[11px] font-bold text-amber-300 tabular-nums">
                (~{hud.netValueEstimate.toLocaleString()})
              </span>
            )}
          </div>

          {/* Active Lucky Trinket 5-Minute Buffs */}
          {spawnBuff && (
            <button
              type="button"
              onClick={() => {
                onSetActiveTab('trinkets');
                onSetDockOpen(true);
              }}
              className="flex items-center gap-1.5 rounded-xl border border-emerald-400/50 bg-slate-950/90 px-2.5 py-2 text-xs font-black text-emerald-300 shadow-lg"
            >
              <span>{getTrinketDef(spawnBuff.trinketId).icon}</span>
              <span>{spawnBuff.multiplier}x Spawns</span>
              <span className="text-white/90 tabular-nums">{formatCountdown(spawnBuff.expiresAt - nowMs)}</span>
            </button>
          )}
          {coinBuff && (
            <button
              type="button"
              onClick={() => {
                onSetActiveTab('trinkets');
                onSetDockOpen(true);
              }}
              className="flex items-center gap-1.5 rounded-xl border border-amber-400/50 bg-slate-950/90 px-2.5 py-2 text-xs font-black text-amber-300 shadow-lg"
            >
              <span>{getTrinketDef(coinBuff.trinketId).icon}</span>
              <span>{coinBuff.multiplier}x Coins</span>
              <span className="text-white/90 tabular-nums">{formatCountdown(coinBuff.expiresAt - nowMs)}</span>
            </button>
          )}
        </div>

        {/* Right: Multiplayer + Weather + Map + Utility Buttons */}
        <div className="pointer-events-auto flex flex-col items-end gap-1.5">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenMultiplayer}
              title="Multiplayer Ocean Rooms"
              className={`flex items-center gap-1.5 rounded-xl border bg-slate-950/90 px-3 py-2 text-xs font-black shadow-lg transition ${
                activeRoom
                  ? 'border-emerald-400/60 text-emerald-300 hover:border-emerald-300'
                  : 'border-cyan-400/40 text-cyan-200 hover:border-cyan-300'
              }`}
            >
              <Users className="h-4 w-4" />
              {activeRoom ? (
                <span className="tabular-nums">
                  {activeRoom.code} · {roomPlayerCount} Fish
                </span>
              ) : connectionStatus === 'reconnecting' ? (
                <span>Reconnecting...</span>
              ) : (
                <span>Multiplayer</span>
              )}
            </button>

            <button
              type="button"
              onClick={onOpenLeaderboard}
              title="Leaderboard"
              className="flex h-9 items-center gap-1.5 rounded-xl border border-amber-300/40 bg-slate-950/90 px-2.5 text-xs font-black text-amber-300 shadow-lg transition hover:border-amber-300"
            >
              <Trophy className="h-4 w-4" />
              <span className="hidden md:inline">Ranks</span>
            </button>

            <div
              className={`hidden items-center gap-1.5 rounded-xl border bg-slate-950/90 px-3 py-2 text-xs font-extrabold shadow-lg sm:flex ${
                hud.weather === 'stormy'
                  ? 'border-amber-400/60 text-amber-300'
                  : hud.weather === 'rainy'
                    ? 'border-sky-400/50 text-sky-200'
                    : 'border-amber-300/35 text-amber-200'
              }`}
              title={
                hud.weather === 'stormy'
                  ? 'Stormy: Rough seas & faster human spawns'
                  : hud.weather === 'rainy'
                    ? 'Rainy: Brisk ocean swells'
                    : 'Sunny: Calm seas'
              }
            >
              {hud.weather === 'stormy' ? (
                <CloudLightning className="h-4 w-4 text-amber-400" />
              ) : hud.weather === 'rainy' ? (
                <CloudRain className="h-4 w-4 text-sky-400" />
              ) : (
                <Sun className="h-4 w-4 text-amber-300" />
              )}
              <span className="capitalize">{hud.weather}</span>
              {hud.weather === 'stormy' && <span className="text-[10px] text-emerald-300">+Spawn</span>}
            </div>

            <button
              type="button"
              onClick={() => {
                onSetActiveTab('maps');
                onSetDockOpen(true);
              }}
              className="hidden items-center gap-1.5 rounded-xl border border-cyan-300/35 bg-slate-950/90 px-3 py-2 text-xs font-extrabold text-cyan-200 shadow-lg hover:border-cyan-300 sm:flex"
            >
              <Compass className="h-4 w-4 text-cyan-400" />
              {(activeRoom ? getMapDef(activeRoom.mapId) : currentMap).name} ({currentMap.valueMultiplier}x)
            </button>

            <button
              type="button"
              onClick={onOpenDaily}
              title="Daily Rewards"
              className={`relative flex h-9 w-9 items-center justify-center rounded-xl border bg-slate-950/90 shadow-lg transition ${
                dailyReady ? 'border-amber-300 text-amber-300' : 'border-sky-300/25 text-sky-200 hover:border-sky-300'
              }`}
            >
              <Gift className="h-4 w-4" />
              {dailyReady && (
                <span className="absolute -right-1 -top-1 rounded bg-amber-400 px-1 text-[9px] font-black text-slate-950">
                  !
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={onOpenAchievements}
              title="Achievements"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-sky-300/25 bg-slate-950/90 text-amber-300 shadow-lg transition hover:border-amber-300"
            >
              <Award className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              title={isMuted ? 'Unmute' : 'Mute'}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-sky-300/25 bg-slate-950/90 text-sky-200 shadow-lg transition hover:border-sky-300"
            >
              {isMuted ? <VolumeX className="h-4 w-4 text-rose-400" /> : <Volume2 className="h-4 w-4 text-sky-300" />}
            </button>

            <button
              type="button"
              onClick={onOpenSettings}
              title="Settings"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-sky-300/25 bg-slate-950/90 text-sky-200 shadow-lg transition hover:border-sky-300"
            >
              <Settings className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={onPause}
              title="Pause (Esc)"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-sky-300/25 bg-slate-950/90 text-white shadow-lg transition hover:border-white"
            >
              <Pause className="h-4 w-4" />
            </button>
          </div>

          {activeRoom && (
            <div className="hidden items-center gap-1 rounded-xl border border-cyan-400/25 bg-slate-950/85 px-2 py-1 shadow-lg sm:flex">
              {ROOM_EMOTES.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => onSendEmote(em)}
                  className="rounded-lg px-2 py-0.5 text-[11px] font-bold text-amber-200 hover:bg-slate-800"
                >
                  {em}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* FLOATING NON-BLOCKING CATCH / COIN NOTICES */}
      <div className="pointer-events-none fixed left-1/2 top-20 z-30 flex -translate-x-1/2 flex-col items-center gap-1.5">
        {hud.netCount >= hud.netCapacity && (
          <div className="rounded-lg border border-amber-300 bg-amber-500 px-3 py-1 text-xs font-black text-slate-950 shadow-lg">
            NET FULL! SWIM TO GREEN BOAT RING TO SELL
          </div>
        )}
        {notices.map((n) => (
          <div
            key={n.id}
            className="rounded-lg border border-white/20 bg-slate-950/90 px-3 py-1 text-xs font-black shadow-lg"
            style={{ color: n.color }}
          >
            {n.text}
          </div>
        ))}
      </div>

      {/* BOTTOM AREA: MOBILE JOYSTICK + ACTION BUTTONS + COLLAPSIBLE TYCOON DOCK */}
      <div className="relative flex flex-col items-center">
        {/* Left Virtual Joystick (compact, touch-ready) */}
        <div
          ref={joyBaseRef}
          onPointerDown={(e) => {
            e.stopPropagation();
            joyActiveRef.current = true;
            (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
            handleJoyPointer(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (!joyActiveRef.current) return;
            handleJoyPointer(e.clientX, e.clientY);
          }}
          onPointerUp={(e) => {
            joyActiveRef.current = false;
            setJoyKnob({ x: 0, y: 0 });
            onJoystickMove(0, 0);
            try {
              (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
            } catch {
              // Ignore
            }
          }}
          className="pointer-events-auto fixed bottom-4 left-4 z-30 flex h-24 w-24 items-center justify-center rounded-full border-2 border-sky-300/35 bg-slate-950/75 shadow-xl md:hidden"
        >
          <div
            className="h-10 w-10 rounded-full border-2 border-amber-200 bg-gradient-to-b from-orange-400 to-orange-600 shadow"
            style={{ transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)` }}
          />
        </div>

        {/* Right Quick Action Buttons (Throw Net + Dash) */}
        <div className="pointer-events-auto fixed bottom-4 right-4 z-30 flex items-center gap-2">
          <button
            type="button"
            onClick={onDash}
            disabled={hud.dashCooldownPct > 0}
            className="relative flex h-12 items-center gap-1.5 overflow-hidden rounded-2xl border-2 border-cyan-300/60 bg-slate-950/90 px-3.5 text-xs font-black text-cyan-200 shadow-xl transition hover:border-cyan-300 disabled:opacity-60"
          >
            <Zap className="h-4 w-4 text-cyan-400" />
            <span>DASH</span>
            {hud.dashCooldownPct > 0 && (
              <div
                className="absolute inset-x-0 bottom-0 bg-cyan-400/25"
                style={{ height: `${Math.round(hud.dashCooldownPct * 100)}%` }}
              />
            )}
          </button>

          <button
            type="button"
            onClick={onThrowNet}
            className="relative flex h-14 items-center gap-2 overflow-hidden rounded-2xl border-2 border-amber-200 bg-gradient-to-b from-amber-400 to-orange-500 px-5 text-sm font-black text-slate-950 shadow-[0_5px_0_#9a3412] transition hover:brightness-110 active:translate-y-0.5"
          >
            <span>THROW NET</span>
            {hud.castCooldownPct > 0 && (
              <div
                className="absolute inset-0 bg-slate-950/45"
                style={{ transform: `scaleX(${hud.castCooldownPct})`, transformOrigin: 'left' }}
              />
            )}
          </button>
        </div>

        {/* COLLAPSIBLE BOTTOM TYCOON DOCK */}
        <div className="pointer-events-auto flex w-full max-w-[920px] flex-col items-center">
          {/* Collapse / Expand Toggle + Tab Bar */}
          <div className="flex items-center gap-1.5 rounded-t-2xl border border-b-0 border-sky-300/30 bg-slate-950/95 px-2.5 py-1.5 shadow-xl">
            <button
              type="button"
              onClick={() => onSetDockOpen(!dockOpen)}
              className="flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1 text-[11px] font-black text-sky-200 hover:bg-slate-700"
              title="Toggle Dock (H)"
            >
              {dockOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
              {dockOpen ? 'Hide' : 'Empire'}
            </button>

            {(
              [
                { id: 'upgrades', label: 'Upgrades', icon: Wrench, badge: 0 },
                { id: 'workers', label: 'Workers', icon: Users, badge: 0 },
                { id: 'boats', label: 'Boats', icon: Ship, badge: 0 },
                { id: 'maps', label: 'Maps', icon: Compass, badge: 0 },
                { id: 'trinkets', label: 'Trinkets', icon: Sparkles, badge: totalStoredTrinkets },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              const active = dockOpen && activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    onSetActiveTab(t.id);
                    onSetDockOpen(true);
                  }}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-extrabold transition ${
                    active
                      ? 'bg-sky-400 text-slate-950'
                      : 'bg-slate-900 text-sky-100 hover:bg-slate-800'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{t.label}</span>
                  {t.badge > 0 && (
                    <span className="rounded bg-amber-400 px-1.5 py-0.5 text-[10px] font-black text-slate-950 tabular-nums">
                      {t.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Expandable Horizontal Shelf */}
          {dockOpen && (
            <div className="tycoon-scroll w-full overflow-x-auto rounded-2xl border border-sky-300/35 bg-slate-950/95 p-3 shadow-2xl">
              {activeTab === 'upgrades' && (
                <div className="flex gap-2.5">
                  {UPGRADES.map((u) => {
                    const lvl = saveState.upgrades[u.id] || 0;
                    const maxed = lvl >= u.maxLevel;
                    const cost = getUpgradeCost(u, lvl);
                    const canAfford = saveState.coins >= cost && !maxed;
                    return (
                      <div
                        key={u.id}
                        className="flex w-48 shrink-0 flex-col justify-between rounded-xl border border-slate-700 bg-slate-900 p-2.5"
                      >
                        <div>
                          <div className="flex items-center justify-between">
                            <span className="text-sm font-black text-white">
                              {u.icon} {u.name}
                            </span>
                            <span className="rounded bg-sky-500/20 px-1.5 py-0.5 text-[10px] font-black text-sky-300 tabular-nums">
                              Lv {lvl}/{u.maxLevel}
                            </span>
                          </div>
                          <p className="mt-1 text-[11px] leading-tight text-slate-300">{u.description}</p>
                          <div className="mt-1.5 text-[11px] font-bold text-emerald-300">{u.effectLabel(lvl)}</div>
                        </div>
                        <button
                          type="button"
                          disabled={!canAfford}
                          onClick={() => onBuyUpgrade(u.id)}
                          className={`mt-2 w-full rounded-lg py-1.5 text-xs font-black tabular-nums transition ${
                            maxed
                              ? 'bg-emerald-900/60 text-emerald-300'
                              : canAfford
                                ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                                : 'cursor-not-allowed bg-slate-800 text-slate-500'
                          }`}
                        >
                          {maxed ? 'MAXED' : `Buy · ${cost.toLocaleString()}`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {activeTab === 'workers' && (
                <div className="flex gap-2.5">
                  {WORKERS.map((w) => {
                    const owned = saveState.workers[w.id] || 0;
                    const cost = getWorkerCost(w, owned);
                    const unlocked = saveState.level >= w.unlockLevel;
                    const canAfford = unlocked && saveState.coins >= cost;
                    return (
                      <div
                        key={w.id}
                        className="flex w-52 shrink-0 flex-col justify-between rounded-xl border border-slate-700 bg-slate-900 p-2.5"
                      >
                        <div>
                          <div className="flex items-center justify-between">
                            <span className="text-sm font-black text-white">{w.name}</span>
                            <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-black text-emerald-300 tabular-nums">
                              x{owned}
                            </span>
                          </div>
                          <p className="mt-1 text-[11px] text-slate-300">{w.role}</p>
                          <div className="mt-1.5 text-[11px] font-bold text-amber-300">
                            {w.catchValueMult}x Haul · {w.catchInterval}s cycle
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={!canAfford}
                          onClick={() => onHireWorker(w.id)}
                          className={`mt-2 w-full rounded-lg py-1.5 text-xs font-black tabular-nums transition ${
                            !unlocked
                              ? 'cursor-not-allowed bg-slate-800 text-slate-400'
                              : canAfford
                                ? 'bg-emerald-400 text-slate-950 hover:bg-emerald-300'
                                : 'cursor-not-allowed bg-slate-800 text-slate-500'
                          }`}
                        >
                          {!unlocked ? `Unlock Lv ${w.unlockLevel}` : `Hire · ${cost.toLocaleString()}`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {activeTab === 'boats' && (
                <div className="flex gap-2.5">
                  {BOATS.map((b) => {
                    const owned = saveState.ownedBoats.includes(b.id);
                    const equipped = saveState.currentBoat === b.id;
                    const canAfford = saveState.coins >= b.cost;
                    return (
                      <div
                        key={b.id}
                        className={`flex w-52 shrink-0 flex-col justify-between rounded-xl border p-2.5 ${
                          equipped ? 'border-amber-400 bg-slate-800' : 'border-slate-700 bg-slate-900'
                        }`}
                      >
                        <div>
                          <div className="text-sm font-black text-white">{b.name}</div>
                          <p className="mt-1 text-[11px] text-slate-300">{b.description}</p>
                          <div className="mt-1.5 text-[11px] font-bold text-sky-300">
                            {b.speedBonus}x Speed · {b.incomeBonus}x Coins
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={!owned && !canAfford}
                          onClick={() => onSelectOrBuyBoat(b.id)}
                          className={`mt-2 w-full rounded-lg py-1.5 text-xs font-black tabular-nums transition ${
                            equipped
                              ? 'bg-emerald-500/25 text-emerald-300'
                              : owned
                                ? 'bg-sky-400 text-slate-950 hover:bg-sky-300'
                                : canAfford
                                  ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                                  : 'cursor-not-allowed bg-slate-800 text-slate-500'
                          }`}
                        >
                          {equipped ? 'ACTIVE BOAT' : owned ? 'Equip Boat' : `Buy · ${b.cost.toLocaleString()}`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {activeTab === 'maps' && (
                <div className="flex gap-2.5">
                  {MAPS.map((m) => {
                    const unlocked = saveState.unlockedMaps.includes(m.id);
                    const active = saveState.currentMap === m.id;
                    const levelMet = saveState.level >= m.unlockLevel;
                    const canUnlock = !unlocked && levelMet && saveState.coins >= m.unlockCost;
                    return (
                      <div
                        key={m.id}
                        className={`flex w-52 shrink-0 flex-col justify-between rounded-xl border p-2.5 ${
                          active ? 'border-cyan-400 bg-slate-800' : 'border-slate-700 bg-slate-900'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between">
                            <span className="text-sm font-black text-white">{m.name}</span>
                            <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-black text-amber-300">
                              {m.valueMultiplier}x
                            </span>
                          </div>
                          <div className="text-[11px] font-semibold text-cyan-300">{m.subtitle}</div>
                          <p className="mt-1 text-[11px] text-slate-400">
                            Requires Level {m.unlockLevel}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={active || (!unlocked && !canUnlock)}
                          onClick={() => onSelectOrUnlockMap(m.id)}
                          className={`mt-2 w-full rounded-lg py-1.5 text-xs font-black tabular-nums transition ${
                            active
                              ? 'bg-cyan-500/25 text-cyan-200'
                              : unlocked
                                ? 'bg-sky-400 text-slate-950 hover:bg-sky-300'
                                : !levelMet
                                  ? 'cursor-not-allowed bg-slate-800 text-slate-400'
                                  : canUnlock
                                    ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                                    : 'cursor-not-allowed bg-slate-800 text-slate-500'
                          }`}
                        >
                          {active
                            ? 'CURRENT OCEAN'
                            : unlocked
                              ? 'Sail Here'
                              : !levelMet
                                ? `Need Lv ${m.unlockLevel}`
                                : `Unlock · ${m.unlockCost.toLocaleString()}`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {activeTab === 'trinkets' && (
                <div className="flex gap-2.5">
                  {TRINKETS.map((t) => {
                    const owned = saveState.trinkets?.[t.id] || 0;
                    const activeBuff = saveState.activeTrinketBuffs?.[t.kind];
                    const isThisActive = activeBuff && activeBuff.trinketId === t.id && activeBuff.expiresAt > nowMs;
                    return (
                      <div
                        key={t.id}
                        className={`flex w-52 shrink-0 flex-col justify-between rounded-xl border p-2.5 ${
                          isThisActive ? 'border-amber-400 bg-slate-800' : 'border-slate-700 bg-slate-900'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between">
                            <span className="text-sm font-black text-white">
                              {t.icon} {t.name}
                            </span>
                            <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-black text-amber-300 tabular-nums">
                              x{owned}
                            </span>
                          </div>
                          <p className="mt-1 text-[11px] leading-tight text-slate-300">{t.description}</p>
                          <div className="mt-1.5 text-[11px] font-bold text-emerald-300 tabular-nums">
                            {isThisActive
                              ? `Active · ${formatCountdown(activeBuff.expiresAt - nowMs)}`
                              : `${t.multiplier}x ${t.kind === 'spawn' ? 'Spawns' : 'Coins'} · 5:00`}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={owned <= 0}
                          onClick={() => onActivateTrinket(t.id)}
                          className={`mt-2 w-full rounded-lg py-1.5 text-xs font-black transition ${
                            owned > 0
                              ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                              : 'cursor-not-allowed bg-slate-800 text-slate-500'
                          }`}
                        >
                          {owned > 0 ? 'Activate (5:00)' : 'Find While Fishing'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
