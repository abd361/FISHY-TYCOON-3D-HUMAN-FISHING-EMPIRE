import { useCallback, useEffect, useRef, useState } from 'react';
import { gameAudio } from './game/audio';
import {
  ACHIEVEMENTS,
  BOATS,
  DAILY_REWARDS,
  MAPS,
  TRINKET_DURATION_MS,
  UPGRADES,
  WORKERS,
  getTrinketDef,
  getUpgradeCost,
  getWorkerCost,
  xpRequiredForLevel,
} from './game/data';
import { FishyTycoonEngine } from './game/engine';
import {
  MultiplayerClient,
  fetchLeaderboard,
  fetchPublicRooms,
  submitLeaderboard,
  type ConnectionStatus,
} from './game/multiplayer';
import {
  canClaimDailyReward,
  getTodayKey,
  loadGameState,
  resetGameState,
  saveGameState,
} from './game/storage';
import type {
  BoatId,
  FishColorId,
  FloatingNotice,
  GameScreen,
  GameSettings,
  HudSnapshot,
  HumanRarity,
  LeaderboardEntry,
  LeaderboardSortKey,
  MapId,
  RemotePlayerState,
  RoomSummary,
  SaveState,
  TrinketId,
  UpgradeId,
  WorkerId,
} from './game/types';
import { GameHUD, type DockTab } from './components/GameHUD';
import {
  AchievementsModal,
  DailyRewardModal,
  PauseModal,
  SettingsModal,
} from './components/Modals';
import { LeaderboardModal, MultiplayerModal } from './components/MultiplayerModals';
import { TitleScreen } from './components/TitleScreen';

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<FishyTycoonEngine | null>(null);
  const mpClientRef = useRef<MultiplayerClient | null>(null);

  const [saveState, setSaveState] = useState<SaveState>(() => loadGameState());
  const saveRef = useRef<SaveState>(saveState);
  saveRef.current = saveState;

  const [screen, setScreen] = useState<GameScreen>('title');
  const screenRef = useRef<GameScreen>(screen);
  screenRef.current = screen;

  const [dockOpen, setDockOpen] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<DockTab>('upgrades');
  const [modal, setModal] = useState<'none' | 'settings' | 'achievements' | 'daily' | 'multiplayer' | 'leaderboard'>('none');
  const [notices, setNotices] = useState<FloatingNotice[]>([]);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const noticeIdRef = useRef(1);

  // Multiplayer & Leaderboard state
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>('offline');
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [activeRoom, setActiveRoom] = useState<RoomSummary | null>(null);
  const activeRoomRef = useRef<RoomSummary | null>(null);
  activeRoomRef.current = activeRoom;
  const [roomPlayers, setRoomPlayers] = useState<RemotePlayerState[]>([]);
  const [publicRooms, setPublicRooms] = useState<RoomSummary[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(false);

  const [leaderboardEntries, setLeaderboardEntries] = useState<LeaderboardEntry[]>([]);
  const [leaderboardSort, setLeaderboardSort] = useState<LeaderboardSortKey>('coins');
  const [loadingLeaderboard, setLoadingLeaderboard] = useState(false);

  const [hud, setHud] = useState<HudSnapshot>({
    netCount: 0,
    netCapacity: 3,
    netValueEstimate: 0,
    nearBoat: true,
    castCooldownPct: 0,
    dashCooldownPct: 0,
    comboCount: 0,
    weather: 'sunny',
  });

  const pushNotice = useCallback(
    (text: string, color: string, kind: FloatingNotice['kind']) => {
      const id = noticeIdRef.current++;
      setNotices((prev) => [...prev.slice(-3), { id, text, color, kind }]);
      window.setTimeout(() => {
        setNotices((prev) => prev.filter((n) => n.id !== id));
      }, 2200);
    },
    [],
  );

  // Achievement evaluator & Level-Up helper
  const applyProgression = useCallback(
    (draft: SaveState): SaveState => {
      let next = { ...draft };
      while (next.xp >= xpRequiredForLevel(next.level)) {
        next.xp -= xpRequiredForLevel(next.level);
        next.level += 1;
        gameAudio.playLevelUp();
        pushNotice(`LEVEL UP! Welcome to Level ${next.level}!`, '#38bdf8', 'level');
      }

      const newlyUnlocked: string[] = [];
      let bonusCoins = 0;
      for (const ach of ACHIEVEMENTS) {
        if (next.unlockedAchievements.includes(ach.id)) continue;
        const val = next.stats[ach.statKey] || 0;
        if (val >= ach.target) {
          newlyUnlocked.push(ach.id);
          bonusCoins += ach.rewardCoins;
          pushNotice(`Achievement: ${ach.name} (+${ach.rewardCoins})`, '#facc15', 'achievement');
        }
      }
      if (newlyUnlocked.length > 0) {
        gameAudio.playAchievement();
        next = {
          ...next,
          coins: next.coins + bonusCoins,
          unlockedAchievements: [...next.unlockedAchievements, ...newlyUnlocked],
          stats: {
            ...next.stats,
            totalCoinsEarned: next.stats.totalCoinsEarned + bonusCoins,
          },
        };
      }
      return next;
    },
    [pushNotice],
  );

  const commitSave = useCallback(
    (updater: (prev: SaveState) => SaveState, persistNow = false) => {
      setSaveState((prev) => {
        const updated = applyProgression(updater(prev));
        if (persistNow) saveGameState(updated);
        return updated;
      });
    },
    [applyProgression],
  );

  const syncScoreToLeaderboard = useCallback(async (stateSnapshot?: SaveState, sortKey: LeaderboardSortKey = leaderboardSort) => {
    const s = stateSnapshot ?? saveRef.current;
    setLoadingLeaderboard(true);
    await submitLeaderboard({
      playerId: s.playerId,
      name: s.playerName,
      fishColor: s.fishColor,
      level: s.level,
      totalCoinsEarned: s.stats.totalCoinsEarned,
      currentCoins: s.coins,
      totalHumansCaught: s.stats.totalHumansCaught,
      maxSingleDelivery: s.stats.maxSingleDelivery,
      currentBoat: s.currentBoat,
      currentMap: s.currentMap,
    });
    const res = await fetchLeaderboard(sortKey);
    setLeaderboardEntries(res.entries);
    setLoadingLeaderboard(false);
  }, [leaderboardSort]);

  const refreshRooms = useCallback(async () => {
    setLoadingRooms(true);
    const list = await fetchPublicRooms();
    setPublicRooms(list);
    setLoadingRooms(false);
  }, []);

  // Initialize Multiplayer WebSocket Client once
  useEffect(() => {
    const client = new MultiplayerClient({
      onStatusChange: (status, errText) => {
        setConnectionStatus(status);
        if (errText) {
          setConnectionError(errText);
          pushNotice(errText, '#fb7185', 'info');
        } else if (status === 'connected') {
          setConnectionError(null);
        } else if (status === 'offline') {
          setActiveRoom(null);
          setRoomPlayers([]);
        }
      },
      onRoomJoined: (data) => {
        setActiveRoom(data.room);
        setRoomPlayers(data.players);
        engineRef.current?.setMultiplayerMode(true, data.boatAnchorX, data.boatAnchorZ, data.room.mapId);
        engineRef.current?.syncMultiplayerInit(data.yourId, data.players, data.humans, data.trinkets, data.weather);
        gameAudio.unlock();
        setScreen('playing');
        setModal('none');
        pushNotice(`Joined ${data.room.name} (${data.players.length} Fish)`, '#22d3ee', 'info');
      },
      onPlayerJoined: (player) => {
        engineRef.current?.upsertRemotePlayer(player);
        setRoomPlayers((prev) => (prev.some((p) => p.id === player.id) ? prev : [...prev, player]));
        if (player.id !== saveRef.current.playerId) {
          pushNotice(`${player.name} swam into the ocean!`, '#38bdf8', 'info');
        }
      },
      onPlayerLeft: (playerId) => {
        engineRef.current?.removeRemotePlayer(playerId);
        setRoomPlayers((prev) => prev.filter((p) => p.id !== playerId));
      },
      onPlayersState: (players) => {
        engineRef.current?.syncRemotePlayers(players);
        setRoomPlayers(players);
      },
      onRemoteCast: ({ playerId, targetX, targetZ, radius }) => {
        engineRef.current?.spawnRemoteCast(playerId, targetX, targetZ, radius);
      },
      onHumansSync: (humans) => {
        engineRef.current?.syncRemoteHumans(humans);
      },
      onHumanSpawned: (human) => {
        engineRef.current?.spawnRemoteHuman(human);
      },
      onHumanCaught: ({ humanId, rarity, byPlayerId, byPlayerName }) => {
        engineRef.current?.resolveRemoteHumanCatch(humanId, rarity, byPlayerId, byPlayerName);
      },
      onTrinketSpawned: (trinket) => {
        engineRef.current?.spawnRemoteTrinket(trinket);
      },
      onTrinketCollected: ({ trinketId, trinketIdName, byPlayerId, byPlayerName }) => {
        engineRef.current?.resolveRemoteTrinketCollect(trinketId, trinketIdName, byPlayerId, byPlayerName);
      },
      onWeatherUpdate: (weather) => {
        engineRef.current?.setSyncedWeather(weather);
      },
      onEmote: ({ playerId, playerName, emote }) => {
        engineRef.current?.showRemoteEmote(playerId, emote);
        if (playerId !== saveRef.current.playerId) {
          pushNotice(`${playerName}: ${emote}`, '#fde047', 'info');
        }
      },
    });
    mpClientRef.current = client;
    return () => {
      client.disconnect();
      mpClientRef.current = null;
    };
  }, [pushNotice]);

  // Mount Three.js 3D Engine ONCE in isolated container
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const engine = new FishyTycoonEngine(mount, saveRef.current, {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onHumanCaught: (rarity: HumanRarity) => {
        commitSave((prev) => ({
          ...prev,
          stats: {
            ...prev.stats,
            totalHumansCaught: prev.stats.totalHumansCaught + 1,
            goldenCaught: prev.stats.goldenCaught + (rarity === 'golden' ? 1 : 0),
            legendaryCaught: prev.stats.legendaryCaught + (rarity === 'legendary' ? 1 : 0),
          },
        }));
      },
      onTrinketFound: (trinketId: TrinketId) => {
        const def = getTrinketDef(trinketId);
        const now = Date.now();
        let autoActivated = false;
        commitSave((prev) => {
          const existing = prev.activeTrinketBuffs[def.kind];
          if (!existing || existing.expiresAt <= now) {
            autoActivated = true;
            return {
              ...prev,
              activeTrinketBuffs: {
                ...prev.activeTrinketBuffs,
                [def.kind]: {
                  trinketId: def.id,
                  kind: def.kind,
                  multiplier: def.multiplier,
                  expiresAt: now + TRINKET_DURATION_MS,
                },
              },
            };
          }
          return {
            ...prev,
            trinkets: {
              ...prev.trinkets,
              [def.id]: (prev.trinkets[def.id] || 0) + 1,
            },
          };
        }, true);

        const kindText = def.kind === 'spawn' ? 'Human Spawns' : 'Coin Value';
        if (autoActivated) {
          pushNotice(
            `Lucky Trinket! ${def.icon} ${def.name} (${def.multiplier}x ${kindText} · 5:00)`,
            def.accentColor,
            'achievement',
          );
        } else {
          pushNotice(
            `Found ${def.icon} ${def.name}! Stored in Trinkets Pouch`,
            def.accentColor,
            'info',
          );
        }
      },
      onDelivery: (coinsEarned, xpEarned) => {
        let nextStateSnapshot: SaveState | undefined;
        setSaveState((prev) => {
          const updated = applyProgression({
            ...prev,
            coins: prev.coins + coinsEarned,
            xp: prev.xp + xpEarned,
            stats: {
              ...prev.stats,
              totalDeliveries: prev.stats.totalDeliveries + 1,
              totalCoinsEarned: prev.stats.totalCoinsEarned + coinsEarned,
              maxSingleDelivery: Math.max(prev.stats.maxSingleDelivery, coinsEarned),
            },
          });
          saveGameState(updated);
          nextStateSnapshot = updated;
          return updated;
        });
        if (nextStateSnapshot) {
          void submitLeaderboard({
            playerId: nextStateSnapshot.playerId,
            name: nextStateSnapshot.playerName,
            fishColor: nextStateSnapshot.fishColor,
            level: nextStateSnapshot.level,
            totalCoinsEarned: nextStateSnapshot.stats.totalCoinsEarned,
            currentCoins: nextStateSnapshot.coins,
            totalHumansCaught: nextStateSnapshot.stats.totalHumansCaught,
            maxSingleDelivery: nextStateSnapshot.stats.maxSingleDelivery,
            currentBoat: nextStateSnapshot.currentBoat,
            currentMap: nextStateSnapshot.currentMap,
          });
        }
      },
      onWorkerIncome: (coinsEarned) => {
        commitSave((prev) => ({
          ...prev,
          coins: prev.coins + coinsEarned,
          xp: prev.xp + Math.max(2, Math.round(coinsEarned * 0.08)),
          stats: {
            ...prev.stats,
            totalCoinsEarned: prev.stats.totalCoinsEarned + coinsEarned,
          },
        }));
      },
      onRequestDockModal: () => {
        setDockOpen((open) => !open);
      },
      onNotice: (text, color, kind) => pushNotice(text, color, kind),
      onLocalMove: (x, z, yaw, netCount, dashActive) => {
        mpClientRef.current?.sendMove(x, z, yaw, netCount, dashActive);
      },
      onLocalCast: (targetX, targetZ, radius) => {
        mpClientRef.current?.sendCast(targetX, targetZ, radius);
      },
      onTryCatchRemoteHuman: (humanId) => {
        mpClientRef.current?.sendCatchHuman(humanId);
      },
      onTryCollectRemoteTrinket: (trinketId) => {
        mpClientRef.current?.sendCollectTrinket(trinketId);
      },
    });

    engineRef.current = engine;
    gameAudio.applySettings(saveRef.current.settings);

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [applyProgression, commitSave, pushNotice]);

  // Sync state updates into Three.js engine & multiplayer room without recreating canvas
  useEffect(() => {
    engineRef.current?.updateSaveState(saveState);
    gameAudio.applySettings(saveState.settings);
    if (activeRoomRef.current) {
      mpClientRef.current?.sendStatsUpdate({
        name: saveState.playerName,
        fishColor: saveState.fishColor,
        level: saveState.level,
        coins: saveState.coins,
        totalCoinsEarned: saveState.stats.totalCoinsEarned,
        totalHumansCaught: saveState.stats.totalHumansCaught,
        currentBoat: saveState.currentBoat,
      });
    }
  }, [saveState]);

  useEffect(() => {
    engineRef.current?.setScreen(screen);
  }, [screen]);

  // Periodic localStorage autosave every 6 seconds
  useEffect(() => {
    const id = window.setInterval(() => {
      saveGameState(saveRef.current);
    }, 6000);
    return () => clearInterval(id);
  }, []);

  // 1-second timer for active 5-minute Lucky Trinket buff countdowns
  useEffect(() => {
    const id = window.setInterval(() => {
      const now = Date.now();
      setNowMs(now);
      const buffs = saveRef.current.activeTrinketBuffs;
      if (
        (buffs.spawn && buffs.spawn.expiresAt <= now) ||
        (buffs.coin && buffs.coin.expiresAt <= now)
      ) {
        setSaveState((prev) => ({
          ...prev,
          activeTrinketBuffs: {
            spawn: prev.activeTrinketBuffs.spawn && prev.activeTrinketBuffs.spawn.expiresAt > now
              ? prev.activeTrinketBuffs.spawn
              : null,
            coin: prev.activeTrinketBuffs.coin && prev.activeTrinketBuffs.coin.expiresAt > now
              ? prev.activeTrinketBuffs.coin
              : null,
          },
        }));
      }
    }, 1000);
    return () => clearInterval(id);
  }, []);

  // Global keyboard shortcuts (Enter/Space on Title, Esc Pause, H toggle dock)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        if (e.code === 'Escape' && modal !== 'none') {
          setModal('none');
        }
        return;
      }
      if (screenRef.current === 'title' && modal === 'none' && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        gameAudio.unlock();
        gameAudio.playButtonClick();
        setScreen('playing');
      } else if (e.code === 'Escape') {
        if (modal !== 'none') {
          setModal('none');
        } else if (screenRef.current === 'playing') {
          setScreen('paused');
        } else if (screenRef.current === 'paused') {
          setScreen('playing');
        }
      } else if (e.code === 'KeyH' && screenRef.current === 'playing' && modal === 'none') {
        setDockOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modal]);

  const handlePlay = () => {
    gameAudio.unlock();
    gameAudio.playButtonClick();
    setScreen('playing');
  };

  const handleOpenMultiplayer = () => {
    gameAudio.unlock();
    gameAudio.playButtonClick();
    setConnectionError(null);
    setModal('multiplayer');
    void refreshRooms();
  };

  const handleOpenLeaderboard = () => {
    gameAudio.unlock();
    gameAudio.playButtonClick();
    setModal('leaderboard');
    void syncScoreToLeaderboard(saveRef.current, leaderboardSort);
  };

  const handleChangeLeaderboardSort = async (sort: LeaderboardSortKey) => {
    setLeaderboardSort(sort);
    setLoadingLeaderboard(true);
    const res = await fetchLeaderboard(sort);
    setLeaderboardEntries(res.entries);
    setLoadingLeaderboard(false);
  };

  const handleUpdateProfile = (name: string, fishColor: FishColorId) => {
    commitSave(
      (prev) => ({
        ...prev,
        playerName: name,
        fishColor,
      }),
      true,
    );
  };

  const handleJoinRoom = (roomCode: string) => {
    const s = saveRef.current;
    setConnectionError(null);
    mpClientRef.current?.connectAndJoin({
      roomCode,
      playerId: s.playerId,
      name: s.playerName,
      fishColor: s.fishColor,
      level: s.level,
      coins: s.coins,
      totalCoinsEarned: s.stats.totalCoinsEarned,
      totalHumansCaught: s.stats.totalHumansCaught,
      currentBoat: s.currentBoat,
      mapId: s.currentMap,
    });
  };

  const handleLeaveRoom = () => {
    mpClientRef.current?.disconnect();
    setActiveRoom(null);
    setRoomPlayers([]);
    engineRef.current?.setMultiplayerMode(false);
    pushNotice('Returned to Solo Ocean', '#38bdf8', 'info');
  };

  const handleSendEmote = (emote: string) => {
    gameAudio.playButtonClick();
    mpClientRef.current?.sendEmote(emote);
  };

  const handleToggleMute = () => {
    gameAudio.unlock();
    const bothMuted = saveState.settings.musicMuted && saveState.settings.sfxMuted;
    const nextMuted = !bothMuted;
    commitSave(
      (prev) => ({
        ...prev,
        settings: {
          ...prev.settings,
          musicMuted: nextMuted,
          sfxMuted: nextMuted,
        },
      }),
      true,
    );
  };

  const handleUpdateSettings = (nextSettings: GameSettings) => {
    commitSave((prev) => ({ ...prev, settings: nextSettings }), true);
  };

  const handleResetSave = () => {
    if (activeRoom) {
      handleLeaveRoom();
    }
    const fresh = resetGameState();
    setSaveState(fresh);
    setScreen('title');
    pushNotice('Empire reset to fresh start!', '#38bdf8', 'info');
  };

  const handleBuyUpgrade = (id: UpgradeId) => {
    const def = UPGRADES.find((u) => u.id === id);
    if (!def) return;
    const lvl = saveState.upgrades[id] || 0;
    if (lvl >= def.maxLevel) return;
    const cost = getUpgradeCost(def, lvl);
    if (saveState.coins < cost) {
      gameAudio.playError();
      return;
    }
    gameAudio.playUpgrade();
    commitSave(
      (prev) => ({
        ...prev,
        coins: prev.coins - cost,
        upgrades: { ...prev.upgrades, [id]: lvl + 1 },
      }),
      true,
    );
    pushNotice(`${def.name} upgraded to Lv ${lvl + 1}!`, '#38bdf8', 'info');
  };

  const handleHireWorker = (id: WorkerId) => {
    const def = WORKERS.find((w) => w.id === id);
    if (!def || saveState.level < def.unlockLevel) return;
    const owned = saveState.workers[id] || 0;
    const cost = getWorkerCost(def, owned);
    if (saveState.coins < cost) {
      gameAudio.playError();
      return;
    }
    gameAudio.playUpgrade();
    commitSave(
      (prev) => ({
        ...prev,
        coins: prev.coins - cost,
        workers: { ...prev.workers, [id]: owned + 1 },
        stats: { ...prev.stats, workersHired: prev.stats.workersHired + 1 },
      }),
      true,
    );
    pushNotice(`Hired ${def.name}!`, '#4ade80', 'info');
  };

  const handleSelectOrBuyBoat = (id: BoatId) => {
    const def = BOATS.find((b) => b.id === id);
    if (!def) return;
    const owned = saveState.ownedBoats.includes(id);
    if (owned) {
      gameAudio.playButtonClick();
      commitSave((prev) => ({ ...prev, currentBoat: id }), true);
      pushNotice(`Equipped ${def.name}!`, '#38bdf8', 'info');
      return;
    }
    if (saveState.coins < def.cost) {
      gameAudio.playError();
      return;
    }
    gameAudio.playUpgrade();
    commitSave(
      (prev) => ({
        ...prev,
        coins: prev.coins - def.cost,
        ownedBoats: [...prev.ownedBoats, id],
        currentBoat: id,
        stats: { ...prev.stats, boatsOwned: prev.ownedBoats.length + 1 },
      }),
      true,
    );
    pushNotice(`Purchased ${def.name}!`, '#facc15', 'achievement');
  };

  const handleSelectOrUnlockMap = (id: MapId) => {
    const def = MAPS.find((m) => m.id === id);
    if (!def) return;
    const unlocked = saveState.unlockedMaps.includes(id);
    if (unlocked) {
      if (activeRoom) {
        pushNotice('Leave multiplayer room to change your solo ocean!', '#fbbf24', 'info');
        return;
      }
      gameAudio.playButtonClick();
      commitSave((prev) => ({ ...prev, currentMap: id }), true);
      pushNotice(`Sailed to ${def.name}!`, '#38bdf8', 'info');
      return;
    }
    if (saveState.level < def.unlockLevel || saveState.coins < def.unlockCost) {
      gameAudio.playError();
      return;
    }
    gameAudio.playLevelUp();
    commitSave(
      (prev) => ({
        ...prev,
        coins: prev.coins - def.unlockCost,
        unlockedMaps: [...prev.unlockedMaps, id],
        currentMap: activeRoom ? prev.currentMap : id,
        stats: { ...prev.stats, mapsUnlocked: prev.unlockedMaps.length + 1 },
      }),
      true,
    );
    pushNotice(`Unlocked ${def.name}!`, '#facc15', 'achievement');
  };

  const handleClaimDaily = () => {
    if (!canClaimDailyReward(saveState)) return;
    const idx = saveState.dailyStreak % DAILY_REWARDS.length;
    const reward = DAILY_REWARDS[idx];
    gameAudio.playDeliverCoins(4);
    commitSave(
      (prev) => ({
        ...prev,
        coins: prev.coins + reward,
        dailyStreak: prev.dailyStreak + 1,
        lastDailyClaimDate: getTodayKey(),
        stats: {
          ...prev.stats,
          totalCoinsEarned: prev.stats.totalCoinsEarned + reward,
        },
      }),
      true,
    );
    pushNotice(`Daily Reward Claimed: +${reward.toLocaleString()} Coins!`, '#facc15', 'coin');
  };

  const handleActivateTrinket = (id: TrinketId) => {
    const owned = saveState.trinkets[id] || 0;
    if (owned <= 0) {
      gameAudio.playError();
      return;
    }
    const def = getTrinketDef(id);
    const now = Date.now();
    gameAudio.playTrinketFound();
    commitSave(
      (prev) => ({
        ...prev,
        trinkets: {
          ...prev.trinkets,
          [id]: Math.max(0, (prev.trinkets[id] || 0) - 1),
        },
        activeTrinketBuffs: {
          ...prev.activeTrinketBuffs,
          [def.kind]: {
            trinketId: def.id,
            kind: def.kind,
            multiplier: def.multiplier,
            expiresAt: now + TRINKET_DURATION_MS,
          },
        },
      }),
      true,
    );
    setNowMs(now);
    const kindText = def.kind === 'spawn' ? 'Human Spawns' : 'Coin Value';
    pushNotice(`Activated ${def.icon} ${def.name} (${def.multiplier}x ${kindText} · 5:00)!`, def.accentColor, 'achievement');
  };

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-sky-950">
      {/* Isolated WebGL Viewport Container */}
      <div ref={canvasMountRef} className="absolute inset-0 h-full w-full" />

      {screen === 'title' && (
        <TitleScreen
          saveState={saveState}
          onPlay={handlePlay}
          onOpenMultiplayer={handleOpenMultiplayer}
          onOpenLeaderboard={handleOpenLeaderboard}
          onOpenSettings={() => setModal('settings')}
          onToggleMute={handleToggleMute}
        />
      )}

      {(screen === 'playing' || screen === 'paused') && (
        <GameHUD
          saveState={saveState}
          hud={hud}
          nowMs={nowMs}
          notices={notices}
          dockOpen={dockOpen}
          activeTab={activeTab}
          activeRoom={activeRoom}
          roomPlayerCount={roomPlayers.length}
          connectionStatus={connectionStatus}
          onSetDockOpen={setDockOpen}
          onSetActiveTab={setActiveTab}
          onBuyUpgrade={handleBuyUpgrade}
          onHireWorker={handleHireWorker}
          onSelectOrBuyBoat={handleSelectOrBuyBoat}
          onSelectOrUnlockMap={handleSelectOrUnlockMap}
          onActivateTrinket={handleActivateTrinket}
          onThrowNet={() => engineRef.current?.triggerCastFromUI()}
          onDash={() => engineRef.current?.triggerDash()}
          onJoystickMove={(x, y) => engineRef.current?.setJoystickVector(x, y)}
          onPause={() => setScreen('paused')}
          onOpenSettings={() => setModal('settings')}
          onOpenAchievements={() => setModal('achievements')}
          onOpenDaily={() => setModal('daily')}
          onOpenMultiplayer={handleOpenMultiplayer}
          onOpenLeaderboard={handleOpenLeaderboard}
          onSendEmote={handleSendEmote}
          onToggleMute={handleToggleMute}
        />
      )}

      {screen === 'paused' && modal === 'none' && (
        <PauseModal
          onClose={() => setScreen('playing')}
          onResume={() => setScreen('playing')}
          onOpenSettings={() => setModal('settings')}
          onSaveNow={() => {
            saveGameState(saveState);
            void syncScoreToLeaderboard(saveState, leaderboardSort);
            pushNotice('Game Saved & Synced!', '#4ade80', 'info');
            setScreen('playing');
          }}
          onReturnTitle={() => {
            saveGameState(saveState);
            if (activeRoom) {
              handleLeaveRoom();
            }
            setScreen('title');
          }}
        />
      )}

      {modal === 'settings' && (
        <SettingsModal
          onClose={() => setModal('none')}
          settings={saveState.settings}
          onUpdateSettings={handleUpdateSettings}
          onResetSave={handleResetSave}
        />
      )}

      {modal === 'achievements' && (
        <AchievementsModal onClose={() => setModal('none')} saveState={saveState} />
      )}

      {modal === 'daily' && (
        <DailyRewardModal
          onClose={() => setModal('none')}
          saveState={saveState}
          onClaim={handleClaimDaily}
        />
      )}

      {modal === 'multiplayer' && (
        <MultiplayerModal
          onClose={() => setModal('none')}
          saveState={saveState}
          connectionStatus={connectionStatus}
          connectionError={connectionError}
          activeRoom={activeRoom}
          roomPlayers={roomPlayers}
          publicRooms={publicRooms}
          loadingRooms={loadingRooms}
          onRefreshRooms={refreshRooms}
          onUpdateProfile={handleUpdateProfile}
          onJoinRoom={handleJoinRoom}
          onLeaveRoom={handleLeaveRoom}
          onSendEmote={handleSendEmote}
        />
      )}

      {modal === 'leaderboard' && (
        <LeaderboardModal
          onClose={() => setModal('none')}
          saveState={saveState}
          entries={leaderboardEntries}
          loading={loadingLeaderboard}
          sortKey={leaderboardSort}
          onChangeSort={handleChangeLeaderboardSort}
          onRefreshAndSubmit={() => syncScoreToLeaderboard(saveState, leaderboardSort)}
          activeRoom={activeRoom}
          roomPlayers={roomPlayers}
        />
      )}
    </div>
  );
}
