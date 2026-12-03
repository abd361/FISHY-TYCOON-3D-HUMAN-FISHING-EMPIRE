import type {
  AchievementDef,
  BoatDef,
  BoatId,
  HumanRarity,
  HumanTypeDef,
  MapDef,
  MapId,
  SaveState,
  TrinketDef,
  TrinketId,
  UpgradeDef,
  UpgradeId,
  WorkerDef,
  WorkerId,
} from './types';

export const UPGRADES: UpgradeDef[] = [
  {
    id: 'rodPower',
    name: 'Fishing Rod Power',
    description: 'Throws nets farther and reels in humans faster.',
    icon: '🎣',
    baseCost: 40,
    costScale: 1.48,
    maxLevel: 25,
    effectLabel: (lvl) => `${(14 + lvl * 1.4).toFixed(1)}m cast range`,
  },
  {
    id: 'netSize',
    name: 'Net Size',
    description: 'Expands net capture radius to scoop multiple humans.',
    icon: '🕸️',
    baseCost: 55,
    costScale: 1.52,
    maxLevel: 20,
    effectLabel: (lvl) => `${(3.6 + lvl * 0.42).toFixed(1)}m net radius`,
  },
  {
    id: 'netCapacity',
    name: 'Net Capacity',
    description: 'Hold more squirming humans in your net per trip.',
    icon: '🧺',
    baseCost: 60,
    costScale: 1.55,
    maxLevel: 25,
    effectLabel: (lvl) => `${3 + lvl * 2} humans / net`,
  },
  {
    id: 'fishingSpeed',
    name: 'Fishing Speed',
    description: 'Reduces net throw cooldown for rapid catching.',
    icon: '⚡',
    baseCost: 50,
    costScale: 1.5,
    maxLevel: 20,
    effectLabel: (lvl) => `${Math.max(0.28, 1.05 - lvl * 0.038).toFixed(2)}s cooldown`,
  },
  {
    id: 'boatSpeed',
    name: 'Swim & Boat Speed',
    description: 'Boosts fish swim velocity and boat drop-off range.',
    icon: '🚤',
    baseCost: 45,
    costScale: 1.45,
    maxLevel: 20,
    effectLabel: (lvl) => `+${lvl * 10}% speed`,
  },
  {
    id: 'storageCapacity',
    name: 'Boat Storage Hold',
    description: 'Grants extra value bonus when delivering full nets.',
    icon: '📦',
    baseCost: 75,
    costScale: 1.52,
    maxLevel: 20,
    effectLabel: (lvl) => `+${lvl * 8}% haul bonus`,
  },
  {
    id: 'workerProductivity',
    name: 'Worker Productivity',
    description: 'Makes all hired worker fish swim & catch faster.',
    icon: '🐟',
    baseCost: 110,
    costScale: 1.58,
    maxLevel: 20,
    effectLabel: (lvl) => `${(1 + lvl * 0.16).toFixed(2)}x worker rate`,
  },
  {
    id: 'incomeMultiplier',
    name: 'Income Multiplier',
    description: 'Increases coin value of every human sold at your boat.',
    icon: '💰',
    baseCost: 120,
    costScale: 1.65,
    maxLevel: 25,
    effectLabel: (lvl) => `${(1 + lvl * 0.22).toFixed(2)}x coins`,
  },
];

export const BOATS: BoatDef[] = [
  {
    id: 'wooden',
    name: 'Wooden Fishing Boat',
    description: 'A humble creaky skiff with a trusty bucket and lantern.',
    cost: 0,
    speedBonus: 1.0,
    storageBonus: 1.0,
    incomeBonus: 1.0,
    accentColor: '#c27c43',
  },
  {
    id: 'speedboat',
    name: 'Turbo Speed Boat',
    description: 'Twin outboard engines and aerodynamic hull for fast hauls.',
    cost: 650,
    speedBonus: 1.18,
    storageBonus: 1.15,
    incomeBonus: 1.25,
    accentColor: '#ef4444',
  },
  {
    id: 'industrial',
    name: 'Industrial Fishing Ship',
    description: 'Heavy-duty trawler crane and massive chilled human hold.',
    cost: 3200,
    speedBonus: 1.32,
    storageBonus: 1.35,
    incomeBonus: 1.6,
    accentColor: '#f59e0b',
  },
  {
    id: 'yacht',
    name: 'Luxury Fishing Yacht',
    description: 'Triple-deck ocean palace where VIP humans become VIP profit.',
    cost: 14000,
    speedBonus: 1.5,
    storageBonus: 1.65,
    incomeBonus: 2.2,
    accentColor: '#38bdf8',
  },
  {
    id: 'golden',
    name: 'Legendary Golden Ship',
    description: 'Solid 24K brushed gold galleon of the Supreme Fish Emperor.',
    cost: 65000,
    speedBonus: 1.75,
    storageBonus: 2.0,
    incomeBonus: 3.25,
    accentColor: '#facc15',
  },
];

export const WORKERS: WorkerDef[] = [
  {
    id: 'shrimp',
    name: 'Shrimp Scout',
    role: 'Quick tiny netter near the boat',
    baseCost: 120,
    costScale: 1.32,
    catchInterval: 5.0,
    catchValueMult: 1.0,
    swimSpeed: 10,
    color: '#fb7185',
    unlockLevel: 1,
  },
  {
    id: 'tuna',
    name: 'Tuna Trawler',
    role: 'Reliable bluefin net operator',
    baseCost: 480,
    costScale: 1.35,
    catchInterval: 4.1,
    catchValueMult: 1.6,
    swimSpeed: 13,
    color: '#38bdf8',
    unlockLevel: 2,
  },
  {
    id: 'swordfish',
    name: 'Swordfish Striker',
    role: 'High-speed sniper net launcher',
    baseCost: 1800,
    costScale: 1.38,
    catchInterval: 3.3,
    catchValueMult: 2.7,
    swimSpeed: 16.5,
    color: '#818cf8',
    unlockLevel: 4,
  },
  {
    id: 'shark',
    name: 'Shark Tycoon',
    role: 'Intimidating pro with mega-nets',
    baseCost: 6500,
    costScale: 1.42,
    catchInterval: 2.6,
    catchValueMult: 4.8,
    swimSpeed: 18.5,
    color: '#64748b',
    unlockLevel: 6,
  },
  {
    id: 'koi',
    name: 'Golden Koi Mogul',
    role: 'Mythic fortune fish attracting golden catches',
    baseCost: 24000,
    costScale: 1.45,
    catchInterval: 2.0,
    catchValueMult: 9.0,
    swimSpeed: 21,
    color: '#fbbf24',
    unlockLevel: 9,
  },
];

export const MAPS: MapDef[] = [
  {
    id: 'starter',
    name: 'Starter Ocean',
    subtitle: 'Sunny Turquoise Bay',
    unlockCost: 0,
    unlockLevel: 1,
    valueMultiplier: 1.0,
    skyColor: 0x7dd3fc,
    fogColor: 0x93c5fd,
    waterColor: 0x0ea5e9,
    deepColor: 0x0369a1,
    seabedColor: 0xe6c78c,
    sunColor: 0xfff3d1,
    ambientSky: 0xbae6fd,
    ambientGround: 0x0c4a6e,
    humanWeights: { normal: 65, tourist: 25, rich: 8, golden: 2, legendary: 0 },
  },
  {
    id: 'tropical',
    name: 'Tropical Ocean',
    subtitle: 'Emerald Tiki Lagoon',
    unlockCost: 800,
    unlockLevel: 2,
    valueMultiplier: 1.75,
    skyColor: 0x67e8f9,
    fogColor: 0x5eead4,
    waterColor: 0x14b8a6,
    deepColor: 0x0f766e,
    seabedColor: 0xfde68a,
    sunColor: 0xffedd5,
    ambientSky: 0x99f6e4,
    ambientGround: 0x134e4a,
    humanWeights: { normal: 35, tourist: 42, rich: 16, golden: 6, legendary: 1 },
  },
  {
    id: 'deepsea',
    name: 'Deep Sea',
    subtitle: 'Bioluminescent Abyss',
    unlockCost: 3500,
    unlockLevel: 4,
    valueMultiplier: 3.0,
    skyColor: 0x1e1b4b,
    fogColor: 0x312e81,
    waterColor: 0x1d4ed8,
    deepColor: 0x0f172a,
    seabedColor: 0x1e293b,
    sunColor: 0xa5b4fc,
    ambientSky: 0x6366f1,
    ambientGround: 0x090d16,
    humanWeights: { normal: 20, tourist: 25, rich: 35, golden: 15, legendary: 5 },
  },
  {
    id: 'frozen',
    name: 'Frozen Ocean',
    subtitle: 'Glacial Aurora Fjords',
    unlockCost: 12000,
    unlockLevel: 6,
    valueMultiplier: 5.2,
    skyColor: 0xdbeafe,
    fogColor: 0xbfdbfe,
    waterColor: 0x0284c7,
    deepColor: 0x082f49,
    seabedColor: 0xcbd5e1,
    sunColor: 0xe0f2fe,
    ambientSky: 0xe0f2fe,
    ambientGround: 0x1e3a5f,
    humanWeights: { normal: 15, tourist: 22, rich: 35, golden: 20, legendary: 8 },
  },
  {
    id: 'treasure',
    name: 'Treasure Ocean',
    subtitle: 'Golden Pirate Archipelago',
    unlockCost: 45000,
    unlockLevel: 9,
    valueMultiplier: 9.5,
    skyColor: 0xfdba74,
    fogColor: 0xfed7aa,
    waterColor: 0x0d9488,
    deepColor: 0x115e59,
    seabedColor: 0xfcd34d,
    sunColor: 0xfef08a,
    ambientSky: 0xfef3c7,
    ambientGround: 0x78350f,
    humanWeights: { normal: 8, tourist: 14, rich: 32, golden: 30, legendary: 16 },
  },
];

export const HUMAN_TYPES: Record<HumanRarity, HumanTypeDef> = {
  normal: {
    id: 'normal',
    label: 'Swimmer',
    baseValue: 20,
    xpValue: 12,
    swimSpeed: 2.0,
    color: 0x3b82f6,
    accent: 0x93c5fd,
    radius: 1.0,
  },
  tourist: {
    id: 'tourist',
    label: 'Beach Tourist',
    baseValue: 45,
    xpValue: 24,
    swimSpeed: 2.3,
    color: 0xf97316,
    accent: 0xfef08a,
    radius: 1.05,
  },
  rich: {
    id: 'rich',
    label: 'Rich VIP',
    baseValue: 115,
    xpValue: 48,
    swimSpeed: 2.8,
    color: 0x8b5cf6,
    accent: 0xfde047,
    radius: 1.1,
  },
  golden: {
    id: 'golden',
    label: 'Golden Human',
    baseValue: 320,
    xpValue: 110,
    swimSpeed: 3.4,
    color: 0xfacc15,
    accent: 0xffffff,
    radius: 1.15,
  },
  legendary: {
    id: 'legendary',
    label: 'Legendary Billionaire',
    baseValue: 950,
    xpValue: 260,
    swimSpeed: 4.0,
    color: 0xec4899,
    accent: 0x38bdf8,
    radius: 1.25,
  },
};

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first_catch',
    name: 'Hook, Line & Human',
    description: 'Catch your very first human in a net.',
    rewardCoins: 75,
    target: 1,
    statKey: 'totalHumansCaught',
  },
  {
    id: 'net_pro',
    name: 'Human Wrangler',
    description: 'Catch 25 humans total.',
    rewardCoins: 350,
    target: 25,
    statKey: 'totalHumansCaught',
  },
  {
    id: 'catch_century',
    name: 'Century Fisherfish',
    description: 'Catch 100 humans total.',
    rewardCoins: 1800,
    target: 100,
    statKey: 'totalHumansCaught',
  },
  {
    id: 'gold_rush',
    name: '24K Catch',
    description: 'Catch 5 Golden Humans.',
    rewardCoins: 1200,
    target: 5,
    statKey: 'goldenCaught',
  },
  {
    id: 'legend_hunter',
    name: 'Billionaire Collector',
    description: 'Catch 3 Legendary Humans.',
    rewardCoins: 5000,
    target: 3,
    statKey: 'legendaryCaught',
  },
  {
    id: 'first_crew',
    name: 'Fin-tastic Boss',
    description: 'Hire 3 worker fish to automate your empire.',
    rewardCoins: 500,
    target: 3,
    statKey: 'workersHired',
  },
  {
    id: 'fleet_admiral',
    name: 'Boat Mogul',
    description: 'Own 3 different fishing boats.',
    rewardCoins: 2500,
    target: 3,
    statKey: 'boatsOwned',
  },
  {
    id: 'world_traveler',
    name: 'Seven Seas Explorer',
    description: 'Unlock 3 ocean maps.',
    rewardCoins: 3000,
    target: 3,
    statKey: 'mapsUnlocked',
  },
  {
    id: 'big_haul',
    name: 'Mega Haul',
    description: 'Earn 1,500+ coins in a single boat delivery.',
    rewardCoins: 2000,
    target: 1500,
    statKey: 'maxSingleDelivery',
  },
  {
    id: 'tycoon_king',
    name: 'Ocean Tycoon Emperor',
    description: 'Earn 50,000 total coins across your empire.',
    rewardCoins: 10000,
    target: 50000,
    statKey: 'totalCoinsEarned',
  },
];

export const DAILY_REWARDS = [150, 300, 550, 900, 1500, 2500, 5000];

export const TRINKET_DURATION_MS = 5 * 60 * 1000; // 5 minutes

export const TRINKETS: TrinketDef[] = [
  {
    id: 'clover_bobber',
    name: 'Lucky Clover Bobber',
    description: 'Boosts human ocean spawn rate by 1.5x for 5 minutes.',
    kind: 'spawn',
    multiplier: 1.5,
    durationMs: TRINKET_DURATION_MS,
    icon: '🍀',
    color: 0x22c55e,
    accentColor: '#4ade80',
    rarityWeight: 38,
  },
  {
    id: 'sirens_conch',
    name: "Siren's Conch",
    description: 'Doubles human spawn rate (2.0x) across the ocean for 5 minutes.',
    kind: 'spawn',
    multiplier: 2.0,
    durationMs: TRINKET_DURATION_MS,
    icon: '🐚',
    color: 0x06b6d4,
    accentColor: '#22d3ee',
    rarityWeight: 18,
  },
  {
    id: 'golden_hook',
    name: 'Golden Hook Charm',
    description: 'Increases all human coin payouts by 1.5x for 5 minutes.',
    kind: 'coin',
    multiplier: 1.5,
    durationMs: TRINKET_DURATION_MS,
    icon: '🪝',
    color: 0xfacc15,
    accentColor: '#fde047',
    rarityWeight: 32,
  },
  {
    id: 'emperors_pearl',
    name: "Emperor's Pearl",
    description: 'Doubles all coin values (2.0x) from catches & workers for 5 minutes.',
    kind: 'coin',
    multiplier: 2.0,
    durationMs: TRINKET_DURATION_MS,
    icon: '🦪',
    color: 0xf472b6,
    accentColor: '#f472b6',
    rarityWeight: 12,
  },
];

export function xpRequiredForLevel(level: number): number {
  return Math.floor(80 * Math.pow(1.32, level - 1));
}

export function getUpgradeCost(def: UpgradeDef, currentLevel: number): number {
  return Math.floor(def.baseCost * Math.pow(def.costScale, currentLevel));
}

export function getWorkerCost(def: WorkerDef, ownedCount: number): number {
  return Math.floor(def.baseCost * Math.pow(def.costScale, ownedCount));
}

export function generatePlayerId(): string {
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `FISH-${Date.now().toString(36).slice(-4).toUpperCase()}-${rand}`;
}

export function createDefaultSaveState(): SaveState {
  const upgrades: Record<UpgradeId, number> = {
    rodPower: 0,
    netSize: 0,
    netCapacity: 0,
    fishingSpeed: 0,
    boatSpeed: 0,
    storageCapacity: 0,
    workerProductivity: 0,
    incomeMultiplier: 0,
  };
  const workers: Record<WorkerId, number> = {
    shrimp: 0,
    tuna: 0,
    swordfish: 0,
    shark: 0,
    koi: 0,
  };
  const trinkets: Record<TrinketId, number> = {
    clover_bobber: 0,
    sirens_conch: 0,
    golden_hook: 0,
    emperors_pearl: 0,
  };
  return {
    version: 1,
    playerId: generatePlayerId(),
    playerName: `Captain Finn`,
    fishColor: 'orange',
    coins: 100,
    xp: 0,
    level: 1,
    currentMap: 'starter',
    unlockedMaps: ['starter'],
    currentBoat: 'wooden',
    ownedBoats: ['wooden'],
    upgrades,
    workers,
    trinkets,
    activeTrinketBuffs: {
      spawn: null,
      coin: null,
    },
    unlockedAchievements: [],
    stats: {
      totalHumansCaught: 0,
      totalDeliveries: 0,
      totalCoinsEarned: 100,
      goldenCaught: 0,
      legendaryCaught: 0,
      workersHired: 0,
      boatsOwned: 1,
      mapsUnlocked: 1,
      dashesUsed: 0,
      maxSingleDelivery: 0,
    },
    dailyStreak: 0,
    lastDailyClaimDate: '',
    settings: {
      musicMuted: false,
      sfxMuted: false,
      musicVolume: 0.38,
      sfxVolume: 0.72,
      cameraSensitivity: 1.0,
      shadowsEnabled: true,
    },
    lastSavedAt: Date.now(),
  };
}

export function getBoatDef(id: BoatId): BoatDef {
  return BOATS.find((b) => b.id === id) ?? BOATS[0];
}

export function getMapDef(id: MapId): MapDef {
  return MAPS.find((m) => m.id === id) ?? MAPS[0];
}

export function getUpgradeDef(id: UpgradeId): UpgradeDef {
  return UPGRADES.find((u) => u.id === id) ?? UPGRADES[0];
}

export function getWorkerDef(id: WorkerId): WorkerDef {
  return WORKERS.find((w) => w.id === id) ?? WORKERS[0];
}

export function getTrinketDef(id: TrinketId): TrinketDef {
  return TRINKETS.find((t) => t.id === id) ?? TRINKETS[0];
}

export function rollRandomTrinket(): TrinketDef {
  const total = TRINKETS.reduce((sum, t) => sum + t.rarityWeight, 0);
  let r = Math.random() * total;
  for (const t of TRINKETS) {
    r -= t.rarityWeight;
    if (r <= 0) return t;
  }
  return TRINKETS[0];
}
