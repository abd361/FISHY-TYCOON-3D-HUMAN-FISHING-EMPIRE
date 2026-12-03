import React, { useEffect, useState } from 'react';
import {
  Check,
  CloudLightning,
  CloudRain,
  Coins,
  Copy,
  Globe,
  RefreshCw,
  Sun,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { getBoatDef, getMapDef } from '../game/data';
import { FISH_COLORS, ROOM_EMOTES, sanitizePlayerName, sanitizeRoomCode } from '../game/mpShared';
import type { ConnectionStatus } from '../game/multiplayer';
import type {
  FishColorId,
  LeaderboardEntry,
  LeaderboardSortKey,
  RemotePlayerState,
  RoomSummary,
  SaveState,
} from '../game/types';

interface MultiplayerModalProps {
  onClose: () => void;
  saveState: SaveState;
  connectionStatus: ConnectionStatus;
  connectionError: string | null;
  activeRoom: RoomSummary | null;
  roomPlayers: RemotePlayerState[];
  publicRooms: RoomSummary[];
  loadingRooms: boolean;
  onRefreshRooms: () => void;
  onUpdateProfile: (name: string, fishColor: FishColorId) => void;
  onJoinRoom: (roomCode: string) => void;
  onLeaveRoom: () => void;
  onSendEmote: (emote: string) => void;
}

export const MultiplayerModal: React.FC<MultiplayerModalProps> = ({
  onClose,
  saveState,
  connectionStatus,
  connectionError,
  activeRoom,
  roomPlayers,
  publicRooms,
  loadingRooms,
  onRefreshRooms,
  onUpdateProfile,
  onJoinRoom,
  onLeaveRoom,
  onSendEmote,
}) => {
  const [nameInput, setNameInput] = useState(saveState.playerName);
  const [selectedColor, setSelectedColor] = useState<FishColorId>(saveState.fishColor);
  const [roomCodeInput, setRoomCodeInput] = useState('');
  const [copied, setCopied] = useState(false);

  const commitProfile = (nextName = nameInput, nextColor = selectedColor) => {
    const clean = sanitizePlayerName(nextName);
    setNameInput(clean);
    onUpdateProfile(clean, nextColor);
  };

  const handleCopyCode = async () => {
    if (!activeRoom) return;
    try {
      await navigator.clipboard.writeText(activeRoom.code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Ignore clipboard restrictions
    }
  };

  const handleRandomRoom = () => {
    const num = Math.floor(100 + Math.random() * 899);
    const code = `OCEAN-${num}`;
    setRoomCodeInput(code);
    commitProfile();
    onJoinRoom(code);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4">
      <div className="flex max-h-[88vh] w-full max-w-xl flex-col rounded-2xl border-2 border-cyan-400/45 bg-slate-900 p-5 shadow-2xl">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Users className="h-6 w-6 text-cyan-400" />
            <div>
              <h2 className="text-xl font-black text-white">Ocean Multiplayer</h2>
              <p className="text-xs font-medium text-sky-200/80">
                Fish together in shared 3D oceans or invite friends by room code
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-slate-800 p-1.5 text-slate-300 hover:bg-slate-700 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="tycoon-scroll flex-1 space-y-4 overflow-y-auto pr-1">
          {/* Fisher Profile */}
          <div className="rounded-xl border border-slate-700 bg-slate-800/85 p-3.5">
            <div className="mb-2 text-xs font-black uppercase tracking-wider text-sky-300">
              Your Fisher Identity
            </div>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <input
                type="text"
                maxLength={18}
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                onBlur={() => commitProfile()}
                placeholder="Captain Finn"
                className="flex-1 rounded-xl border border-slate-600 bg-slate-950 px-3 py-2 text-sm font-bold text-white outline-none focus:border-cyan-400"
              />
              <div className="flex items-center gap-1.5">
                {FISH_COLORS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    title={c.label}
                    onClick={() => {
                      setSelectedColor(c.id);
                      commitProfile(nameInput, c.id);
                    }}
                    className={`h-7 w-7 rounded-full border-2 transition ${
                      selectedColor === c.id ? 'scale-110 border-white shadow-md' : 'border-slate-900 opacity-75 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: c.css }}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Active Room Status */}
          {activeRoom && (
            <div className="rounded-xl border border-emerald-400/45 bg-emerald-950/35 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2 text-sm font-black text-emerald-300">
                    <span>Connected: {activeRoom.name}</span>
                    <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-xs text-white tabular-nums">
                      {roomPlayers.length}/{activeRoom.maxPlayers} Fish
                    </span>
                  </div>
                  <div className="mt-0.5 text-xs font-semibold text-emerald-100/80">
                    Code: <span className="font-black text-white">{activeRoom.code}</span> · Map:{' '}
                    {getMapDef(activeRoom.mapId).name}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1.5 text-xs font-bold text-sky-200 hover:bg-slate-700"
                  >
                    {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied ? 'Copied' : 'Copy Code'}
                  </button>
                  <button
                    type="button"
                    onClick={onLeaveRoom}
                    className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-black text-white hover:bg-rose-500"
                  >
                    Back to Solo
                  </button>
                </div>
              </div>

              {/* Quick Room Emotes */}
              <div className="mt-3 flex flex-wrap gap-1.5 border-t border-emerald-500/25 pt-2.5">
                {ROOM_EMOTES.map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => onSendEmote(em)}
                    className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs font-bold text-amber-200 hover:border-amber-300 hover:bg-slate-800"
                  >
                    {em}
                  </button>
                ))}
              </div>
            </div>
          )}

          {connectionError && (
            <div className="rounded-xl border border-rose-400/50 bg-rose-950/60 px-3.5 py-2 text-xs font-bold text-rose-200">
              {connectionError}
            </div>
          )}

          {/* Join / Create Custom Room */}
          <div className="rounded-xl border border-slate-700 bg-slate-800/85 p-3.5">
            <div className="mb-2 text-xs font-black uppercase tracking-wider text-amber-300">
              Join or Create Room by Code
            </div>
            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                maxLength={12}
                value={roomCodeInput}
                onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase())}
                placeholder="Enter code e.g. SHARK-77"
                className="min-w-[160px] flex-1 rounded-xl border border-slate-600 bg-slate-950 px-3 py-2 text-sm font-bold uppercase text-white outline-none focus:border-amber-400"
              />
              <button
                type="button"
                disabled={connectionStatus === 'connecting'}
                onClick={() => {
                  commitProfile();
                  onJoinRoom(sanitizeRoomCode(roomCodeInput || 'REEF-1'));
                }}
                className="rounded-xl bg-amber-400 px-4 py-2 text-xs font-black text-slate-950 hover:bg-amber-300 disabled:opacity-60"
              >
                {connectionStatus === 'connecting' ? 'Joining...' : 'Join / Create'}
              </button>
              <button
                type="button"
                disabled={connectionStatus === 'connecting'}
                onClick={handleRandomRoom}
                className="rounded-xl border border-cyan-400/40 bg-slate-900 px-3 py-2 text-xs font-bold text-cyan-200 hover:bg-slate-800"
              >
                New Private Room
              </button>
            </div>
          </div>

          {/* Public Ocean Lobbies */}
          <div className="rounded-xl border border-slate-700 bg-slate-800/85 p-3.5">
            <div className="mb-2.5 flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-cyan-300">
                <Globe className="h-4 w-4" />
                Public Oceans
              </div>
              <button
                type="button"
                onClick={onRefreshRooms}
                className="flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-bold text-sky-200 hover:bg-slate-700"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loadingRooms ? 'animate-spin' : ''}`} />
                Refresh
              </button>
            </div>

            <div className="space-y-2">
              {publicRooms.map((r) => {
                const isHere = activeRoom?.code === r.code;
                const full = r.playerCount >= r.maxPlayers && !isHere;
                return (
                  <div
                    key={r.code}
                    className={`flex items-center justify-between gap-3 rounded-xl border p-3 ${
                      isHere ? 'border-emerald-400/60 bg-emerald-950/30' : 'border-slate-700 bg-slate-900'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2 text-sm font-black text-white">
                        <span>{r.name}</span>
                        <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-bold text-cyan-300">
                          {r.code}
                        </span>
                      </div>
                      <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-300">
                        <span>{getMapDef(r.mapId).name}</span>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1 capitalize">
                          {r.weather === 'stormy' ? (
                            <CloudLightning className="h-3.5 w-3.5 text-amber-400" />
                          ) : r.weather === 'rainy' ? (
                            <CloudRain className="h-3.5 w-3.5 text-sky-400" />
                          ) : (
                            <Sun className="h-3.5 w-3.5 text-amber-300" />
                          )}
                          {r.weather}
                        </span>
                        <span>·</span>
                        <span className="font-bold text-emerald-300 tabular-nums">
                          {r.playerCount}/{r.maxPlayers} online
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={isHere || full || connectionStatus === 'connecting'}
                      onClick={() => {
                        commitProfile();
                        onJoinRoom(r.code);
                      }}
                      className={`shrink-0 rounded-xl px-4 py-2 text-xs font-black transition ${
                        isHere
                          ? 'bg-emerald-500/25 text-emerald-300'
                          : full
                            ? 'cursor-not-allowed bg-slate-800 text-slate-500'
                            : 'bg-sky-400 text-slate-950 hover:bg-sky-300'
                      }`}
                    >
                      {isHere ? 'Joined' : full ? 'Full' : 'Join Ocean'}
                    </button>
                  </div>
                );
              })}

              {publicRooms.length === 0 && (
                <div className="py-4 text-center text-xs font-semibold text-slate-400">
                  {loadingRooms ? 'Scanning oceans...' : 'No active public rooms yet — create one above!'}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

interface LeaderboardModalProps {
  onClose: () => void;
  saveState: SaveState;
  entries: LeaderboardEntry[];
  loading: boolean;
  sortKey: LeaderboardSortKey;
  onChangeSort: (sort: LeaderboardSortKey) => void;
  onRefreshAndSubmit: () => void;
  activeRoom: RoomSummary | null;
  roomPlayers: RemotePlayerState[];
}

export const LeaderboardModal: React.FC<LeaderboardModalProps> = ({
  onClose,
  saveState,
  entries,
  loading,
  sortKey,
  onChangeSort,
  onRefreshAndSubmit,
  activeRoom,
  roomPlayers,
}) => {
  const [tab, setTab] = useState<'global' | 'room'>(activeRoom ? 'room' : 'global');

  useEffect(() => {
    if (!activeRoom && tab === 'room') {
      setTab('global');
    }
  }, [activeRoom, tab]);

  const sortedRoomPlayers = [...roomPlayers].sort(
    (a, b) => b.totalCoinsEarned - a.totalCoinsEarned || b.totalHumansCaught - a.totalHumansCaught,
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4">
      <div className="flex max-h-[86vh] w-full max-w-2xl flex-col rounded-2xl border-2 border-amber-400/45 bg-slate-900 p-5 shadow-2xl">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Trophy className="h-6 w-6 text-amber-400" />
            <div>
              <h2 className="text-xl font-black text-white">Empire Leaderboard</h2>
              <p className="text-xs font-medium text-sky-200/80">
                Top human-catching fish moguls across the ocean
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onRefreshAndSubmit}
              className="flex items-center gap-1.5 rounded-xl border border-amber-300/40 bg-amber-400/15 px-3 py-1.5 text-xs font-black text-amber-300 hover:bg-amber-400/25"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Sync Score
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg bg-slate-800 p-1.5 text-slate-300 hover:bg-slate-700 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Scope Tabs (Global vs Live Room) */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTab('global')}
              className={`flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-black transition ${
                tab === 'global' ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              <Globe className="h-3.5 w-3.5" />
              Global Rankings
            </button>
            {activeRoom && (
              <button
                type="button"
                onClick={() => setTab('room')}
                className={`flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-black transition ${
                  tab === 'room' ? 'bg-cyan-400 text-slate-950' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                <Users className="h-3.5 w-3.5" />
                Live Room ({roomPlayers.length})
              </button>
            )}
          </div>

          {tab === 'global' && (
            <div className="flex items-center gap-1">
              {(
                [
                  { id: 'coins', label: 'Total Coins' },
                  { id: 'catches', label: 'Catches' },
                  { id: 'level', label: 'Level' },
                  { id: 'haul', label: 'Best Haul' },
                ] as const
              ).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onChangeSort(s.id)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-extrabold transition ${
                    sortKey === s.id
                      ? 'bg-sky-400 text-slate-950'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Table Body */}
        <div className="tycoon-scroll flex-1 space-y-2 overflow-y-auto pr-1">
          {tab === 'global' ? (
            entries.length > 0 ? (
              entries.map((entry, idx) => {
                const isMe = entry.playerId === saveState.playerId;
                const colorOpt = FISH_COLORS.find((c) => c.id === entry.fishColor) ?? FISH_COLORS[0];
                const boatName = getBoatDef(entry.currentBoat).name;
                return (
                  <div
                    key={entry.playerId}
                    className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 ${
                      isMe
                        ? 'border-amber-400 bg-amber-500/15'
                        : 'border-slate-700/80 bg-slate-800/80'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-black tabular-nums ${
                          idx === 0
                            ? 'bg-amber-400 text-slate-950'
                            : idx === 1
                              ? 'bg-slate-300 text-slate-950'
                              : idx === 2
                                ? 'bg-orange-400 text-slate-950'
                                : 'bg-slate-900 text-slate-300'
                        }`}
                      >
                        #{idx + 1}
                      </div>
                      <span
                        className="h-4 w-4 shrink-0 rounded-full border border-white/40"
                        style={{ backgroundColor: colorOpt.css }}
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 truncate text-sm font-black text-white">
                          <span className="truncate">{entry.name}</span>
                          {isMe && (
                            <span className="rounded bg-amber-400 px-1.5 py-0.5 text-[10px] font-black text-slate-950">
                              YOU
                            </span>
                          )}
                        </div>
                        <div className="truncate text-[11px] font-medium text-slate-300">
                          Lv {entry.level} · {boatName} · {entry.totalHumansCaught.toLocaleString()} Humans
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0 text-right">
                      <div className="flex items-center justify-end gap-1 text-sm font-black text-amber-300 tabular-nums">
                        <Coins className="h-3.5 w-3.5 text-amber-400" />
                        {sortKey === 'catches'
                          ? `${entry.totalHumansCaught.toLocaleString()} caught`
                          : sortKey === 'level'
                            ? `Level ${entry.level}`
                            : sortKey === 'haul'
                              ? `${entry.maxSingleDelivery.toLocaleString()} haul`
                              : entry.totalCoinsEarned.toLocaleString()}
                      </div>
                      <div className="text-[10px] font-semibold text-slate-400 tabular-nums">
                        {sortKey === 'coins'
                          ? `Best haul ${entry.maxSingleDelivery.toLocaleString()}`
                          : `${entry.totalCoinsEarned.toLocaleString()} total coins`}
                      </div>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="rounded-xl border border-slate-700 bg-slate-800/60 p-8 text-center">
                <Trophy className="mx-auto mb-2 h-8 w-8 text-amber-400/70" />
                <div className="text-sm font-bold text-white">
                  {loading ? 'Loading Empire Rankings...' : 'No scores recorded yet'}
                </div>
                <div className="mt-1 text-xs text-slate-300">
                  Click Sync Score or deliver a haul of humans to claim the #1 spot!
                </div>
              </div>
            )
          ) : (
            sortedRoomPlayers.map((rp, idx) => {
              const isMe = rp.id === saveState.playerId;
              const colorOpt = FISH_COLORS.find((c) => c.id === rp.fishColor) ?? FISH_COLORS[0];
              return (
                <div
                  key={rp.id}
                  className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 ${
                    isMe ? 'border-cyan-400 bg-cyan-500/15' : 'border-slate-700/80 bg-slate-800/80'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-xs font-black text-cyan-300 tabular-nums">
                      #{idx + 1}
                    </div>
                    <span
                      className="h-4 w-4 shrink-0 rounded-full border border-white/40"
                      style={{ backgroundColor: colorOpt.css }}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 truncate text-sm font-black text-white">
                        <span className="truncate">{rp.name}</span>
                        {isMe && (
                          <span className="rounded bg-cyan-400 px-1.5 py-0.5 text-[10px] font-black text-slate-950">
                            YOU
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] font-medium text-slate-300">
                        Lv {rp.level} · {getBoatDef(rp.currentBoat).name} · {rp.totalHumansCaught.toLocaleString()} Humans
                      </div>
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="flex items-center justify-end gap-1 text-sm font-black text-amber-300 tabular-nums">
                      <Coins className="h-3.5 w-3.5 text-amber-400" />
                      {rp.totalCoinsEarned.toLocaleString()}
                    </div>
                    <div className="text-[10px] font-semibold text-slate-400 tabular-nums">
                      Wallet {rp.coins.toLocaleString()}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
