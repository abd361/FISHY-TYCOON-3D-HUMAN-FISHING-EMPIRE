import { createDefaultSaveState, generatePlayerId } from './data';
import { VALID_FISH_COLORS, sanitizePlayerName } from './mpShared';
import type { SaveState } from './types';

const STORAGE_KEY = 'fishy_tycoon_3d_save_v1';

export function loadGameState(): SaveState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultSaveState();
    const parsed = JSON.parse(raw) as Partial<SaveState>;
    const defaults = createDefaultSaveState();
    return {
      ...defaults,
      ...parsed,
      playerId: typeof parsed.playerId === 'string' && parsed.playerId.length >= 6 ? parsed.playerId : generatePlayerId(),
      playerName: sanitizePlayerName(parsed.playerName),
      fishColor: parsed.fishColor && VALID_FISH_COLORS.has(parsed.fishColor) ? parsed.fishColor : 'orange',
      upgrades: { ...defaults.upgrades, ...(parsed.upgrades || {}) },
      workers: { ...defaults.workers, ...(parsed.workers || {}) },
      trinkets: { ...defaults.trinkets, ...(parsed.trinkets || {}) },
      activeTrinketBuffs: {
        spawn:
          parsed.activeTrinketBuffs?.spawn && parsed.activeTrinketBuffs.spawn.expiresAt > Date.now()
            ? parsed.activeTrinketBuffs.spawn
            : null,
        coin:
          parsed.activeTrinketBuffs?.coin && parsed.activeTrinketBuffs.coin.expiresAt > Date.now()
            ? parsed.activeTrinketBuffs.coin
            : null,
      },
      stats: { ...defaults.stats, ...(parsed.stats || {}) },
      settings: { ...defaults.settings, ...(parsed.settings || {}) },
      unlockedMaps: Array.isArray(parsed.unlockedMaps) && parsed.unlockedMaps.length > 0
        ? parsed.unlockedMaps
        : defaults.unlockedMaps,
      ownedBoats: Array.isArray(parsed.ownedBoats) && parsed.ownedBoats.length > 0
        ? parsed.ownedBoats
        : defaults.ownedBoats,
      unlockedAchievements: Array.isArray(parsed.unlockedAchievements)
        ? parsed.unlockedAchievements
        : [],
    };
  } catch {
    return createDefaultSaveState();
  }
}

export function saveGameState(state: SaveState): void {
  try {
    const payload: SaveState = {
      ...state,
      lastSavedAt: Date.now(),
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore quota/storage errors gracefully
  }
}

export function resetGameState(): SaveState {
  const fresh = createDefaultSaveState();
  saveGameState(fresh);
  return fresh;
}

export function getTodayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function canClaimDailyReward(state: SaveState): boolean {
  return state.lastDailyClaimDate !== getTodayKey();
}
