export type GameScreen = 'title' | 'playing' | 'paused';

export type HumanRarity = 'normal' | 'tourist' | 'rich' | 'golden' | 'legendary';

export type MapId = 'starter' | 'tropical' | 'deepsea' | 'frozen' | 'treasure';

export type BoatId = 'wooden' | 'speedboat' | 'industrial' | 'yacht' | 'golden';

export type WorkerId = 'shrimp' | 'tuna' | 'swordfish' | 'shark' | 'koi';

export type UpgradeId =
  | 'rodPower'
  | 'netSize'
  | 'netCapacity'
  | 'fishingSpeed'
  | 'boatSpeed'
  | 'storageCapacity'
  | 'workerProductivity'
  | 'incomeMultiplier';

export interface UpgradeDef {
  id: UpgradeId;
  name: string;
  description: string;
  icon: string;
  baseCost: number;
  costScale: number;
  maxLevel: number;
  effectLabel: (level: number) => string;
}

export interface BoatDef {
  id: BoatId;
  name: string;
  description: string;
  cost: number;
  speedBonus: number;
  storageBonus: number;
  incomeBonus: number;
  accentColor: string;
}

export interface WorkerDef {
  id: WorkerId;
  name: string;
  role: string;
  baseCost: number;
  costScale: number;
  catchInterval: number; // seconds per cycle
  catchValueMult: number;
  swimSpeed: number;
  color: string;
  unlockLevel: number;
}

export interface MapDef {
  id: MapId;
  name: string;
  subtitle: string;
  unlockCost: number;
  unlockLevel: number;
  valueMultiplier: number;
  skyColor: number;
  fogColor: number;
  waterColor: number;
  deepColor: number;
  seabedColor: number;
  sunColor: number;
  ambientSky: number;
  ambientGround: number;
  humanWeights: Record<HumanRarity, number>;
}

export interface HumanTypeDef {
  id: HumanRarity;
  label: string;
  baseValue: number;
  xpValue: number;
  swimSpeed: number;
  color: number;
  accent: number;
  radius: number;
}

export interface AchievementDef {
  id: string;
  name: string;
  description: string;
  rewardCoins: number;
  target: number;
  statKey: keyof PlayerStats;
}

export interface PlayerStats {
  totalHumansCaught: number;
  totalDeliveries: number;
  totalCoinsEarned: number;
  goldenCaught: number;
  legendaryCaught: number;
  workersHired: number;
  boatsOwned: number;
  mapsUnlocked: number;
  dashesUsed: number;
  maxSingleDelivery: number;
}

export interface GameSettings {
  musicMuted: boolean;
  sfxMuted: boolean;
  musicVolume: number;
  sfxVolume: number;
  cameraSensitivity: number;
  shadowsEnabled: boolean;
}

export type TrinketId = 'clover_bobber' | 'sirens_conch' | 'golden_hook' | 'emperors_pearl';

export type TrinketKind = 'spawn' | 'coin';

export interface TrinketDef {
  id: TrinketId;
  name: string;
  description: string;
  kind: TrinketKind;
  multiplier: number;
  durationMs: number;
  icon: string;
  color: number;
  accentColor: string;
  rarityWeight: number;
}

export interface ActiveTrinketBuff {
  trinketId: TrinketId;
  kind: TrinketKind;
  multiplier: number;
  expiresAt: number;
}

export type FishColorId = 'orange' | 'cyan' | 'emerald' | 'violet' | 'pink' | 'gold';

export interface SaveState {
  version: number;
  playerId: string;
  playerName: string;
  fishColor: FishColorId;
  coins: number;
  xp: number;
  level: number;
  currentMap: MapId;
  unlockedMaps: MapId[];
  currentBoat: BoatId;
  ownedBoats: BoatId[];
  upgrades: Record<UpgradeId, number>;
  workers: Record<WorkerId, number>;
  trinkets: Record<TrinketId, number>;
  activeTrinketBuffs: {
    spawn: ActiveTrinketBuff | null;
    coin: ActiveTrinketBuff | null;
  };
  unlockedAchievements: string[];
  stats: PlayerStats;
  dailyStreak: number;
  lastDailyClaimDate: string; // YYYY-MM-DD
  settings: GameSettings;
  lastSavedAt: number;
}

export type WeatherType = 'sunny' | 'rainy' | 'stormy';

export interface HudSnapshot {
  netCount: number;
  netCapacity: number;
  netValueEstimate: number;
  nearBoat: boolean;
  castCooldownPct: number;
  dashCooldownPct: number;
  comboCount: number;
  weather: WeatherType;
}

export interface FloatingNotice {
  id: number;
  text: string;
  color: string;
  kind: 'catch' | 'coin' | 'level' | 'achievement' | 'info';
}

export interface LeaderboardEntry {
  playerId: string;
  name: string;
  fishColor: FishColorId;
  level: number;
  totalCoinsEarned: number;
  currentCoins: number;
  totalHumansCaught: number;
  maxSingleDelivery: number;
  currentBoat: BoatId;
  currentMap: MapId;
  updatedAt: number;
}

export type LeaderboardSortKey = 'coins' | 'catches' | 'level' | 'haul';

export interface RemotePlayerState {
  id: string;
  name: string;
  fishColor: FishColorId;
  level: number;
  coins: number;
  totalCoinsEarned: number;
  totalHumansCaught: number;
  currentBoat: BoatId;
  x: number;
  z: number;
  yaw: number;
  netCount: number;
  dashActive: boolean;
  boatAnchorX: number;
  boatAnchorZ: number;
}

export interface RoomHumanState {
  id: number;
  rarity: HumanRarity;
  x: number;
  z: number;
  vx: number;
  vz: number;
}

export interface RoomTrinketState {
  id: number;
  trinketId: TrinketId;
  x: number;
  z: number;
}

export interface RoomSummary {
  code: string;
  name: string;
  mapId: MapId;
  playerCount: number;
  maxPlayers: number;
  weather: WeatherType;
}

export interface EmoteEvent {
  playerId: string;
  playerName: string;
  emote: string;
  timestamp: number;
}

