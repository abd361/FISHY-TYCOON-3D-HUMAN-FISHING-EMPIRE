import type { BoatId, FishColorId, HumanRarity, MapId, TrinketId } from './types.ts';

export interface FishColorOption {
  id: FishColorId;
  label: string;
  hex: number;
  finHex: number;
  css: string;
}

export const FISH_COLORS: FishColorOption[] = [
  { id: 'orange', label: 'Clownfish Orange', hex: 0xff6b2b, finHex: 0xff9e3d, css: '#ff6b2b' },
  { id: 'cyan', label: 'Coral Cyan', hex: 0x06b6d4, finHex: 0x67e8f9, css: '#06b6d4' },
  { id: 'emerald', label: 'Reef Emerald', hex: 0x10b981, finHex: 0x6ee7b7, css: '#10b981' },
  { id: 'violet', label: 'Abyss Violet', hex: 0x8b5cf6, finHex: 0xc4b5fd, css: '#8b5cf6' },
  { id: 'pink', label: 'Bubblegum Pink', hex: 0xec4899, finHex: 0xf9a8d4, css: '#ec4899' },
  { id: 'gold', label: '24K Emperor', hex: 0xfacc15, finHex: 0xfef08a, css: '#facc15' },
];

export const VALID_FISH_COLORS = new Set<FishColorId>(FISH_COLORS.map((c) => c.id));
export const VALID_BOAT_IDS = new Set<BoatId>(['wooden', 'speedboat', 'industrial', 'yacht', 'golden']);
export const VALID_MAP_IDS = new Set<MapId>(['starter', 'tropical', 'deepsea', 'frozen', 'treasure']);

export const ROOM_EMOTES = ['🐟 Splash!', '🕸️ Nice Net!', '💰 Mega Haul!', '⚡ Turbo!', '👋 Ahoy!'];

export const MP_MAP_WEIGHTS: Record<MapId, Record<HumanRarity, number>> = {
  starter: { normal: 65, tourist: 25, rich: 8, golden: 2, legendary: 0 },
  tropical: { normal: 35, tourist: 42, rich: 16, golden: 6, legendary: 1 },
  deepsea: { normal: 20, tourist: 25, rich: 35, golden: 15, legendary: 5 },
  frozen: { normal: 15, tourist: 22, rich: 35, golden: 20, legendary: 8 },
  treasure: { normal: 8, tourist: 14, rich: 32, golden: 30, legendary: 16 },
};

export const MP_HUMAN_SPEED: Record<HumanRarity, number> = {
  normal: 2.0,
  tourist: 2.3,
  rich: 2.8,
  golden: 3.4,
  legendary: 4.0,
};

export const MP_TRINKET_WEIGHTS: Array<{ id: TrinketId; weight: number }> = [
  { id: 'clover_bobber', weight: 38 },
  { id: 'sirens_conch', weight: 18 },
  { id: 'golden_hook', weight: 32 },
  { id: 'emperors_pearl', weight: 12 },
];

export function sanitizePlayerName(raw: unknown): string {
  if (typeof raw !== 'string') return 'Captain Finn';
  const cleaned = raw.replace(/[\u0000-\u001F\u007F<>]/g, '').trim().slice(0, 18);
  return cleaned.length >= 2 ? cleaned : 'Captain Finn';
}

export function sanitizeRoomCode(raw: unknown): string {
  if (typeof raw !== 'string') return 'REEF-1';
  const cleaned = raw
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '')
    .slice(0, 12);
  return cleaned.length >= 3 ? cleaned : 'REEF-1';
}

export function getFishColorOption(id: FishColorId): FishColorOption {
  return FISH_COLORS.find((c) => c.id === id) ?? FISH_COLORS[0];
}
