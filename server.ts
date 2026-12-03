import express from 'express';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { WebSocket, WebSocketServer } from 'ws';
import {
  MP_HUMAN_SPEED,
  MP_MAP_WEIGHTS,
  MP_TRINKET_WEIGHTS,
  ROOM_EMOTES,
  VALID_BOAT_IDS,
  VALID_FISH_COLORS,
  VALID_MAP_IDS,
  sanitizePlayerName,
  sanitizeRoomCode,
} from './src/game/mpShared.ts';
import type {
  BoatId,
  FishColorId,
  HumanRarity,
  LeaderboardEntry,
  LeaderboardSortKey,
  MapId,
  RemotePlayerState,
  RoomHumanState,
  RoomSummary,
  RoomTrinketState,
  TrinketId,
  WeatherType,
} from './src/game/types.ts';

const PORT = Number(process.env.PORT) || 3000;
const MAX_LEADERBOARD_ENTRIES = 100;
const DATA_DIR = path.resolve(process.cwd(), 'data');
const LEADERBOARD_FILE = path.resolve(DATA_DIR, 'leaderboard.json');

// Safe path boundary verification
if (!LEADERBOARD_FILE.startsWith(DATA_DIR + path.sep)) {
  throw new Error('Invalid leaderboard data path configuration');
}

const HARBOR_SLOTS: Array<[number, number]> = [
  [0, -14],
  [18, -10],
  [-18, -10],
  [22, 8],
  [-22, 8],
  [12, 22],
  [-12, 22],
  [0, -28],
];

interface ServerPlayer {
  id: string;
  ws: WebSocket;
  isAlive: boolean;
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
  slotIndex: number;
  boatAnchorX: number;
  boatAnchorZ: number;
}

interface GameRoom {
  code: string;
  name: string;
  mapId: MapId;
  isPublic: boolean;
  maxPlayers: number;
  players: Map<string, ServerPlayer>;
  humans: Map<number, RoomHumanState>;
  trinkets: Map<number, RoomTrinketState>;
  nextEntityId: number;
  weather: WeatherType;
  weatherTimer: number;
  spawnTimer: number;
  trinketTimer: number;
  tickCount: number;
  intervalId: NodeJS.Timeout | null;
}

// ============================================================================
// Persistent Server Leaderboard Store
// ============================================================================

let leaderboardEntries: LeaderboardEntry[] = [];
let writeQueue: Promise<void> = Promise.resolve();

async function loadLeaderboardFromDisk(): Promise<void> {
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    const raw = await fs.readFile(LEADERBOARD_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      leaderboardEntries = parsed
        .filter((e): e is LeaderboardEntry => Boolean(e && typeof e.playerId === 'string'))
        .slice(0, MAX_LEADERBOARD_ENTRIES);
    }
  } catch {
    leaderboardEntries = [];
  }
}

function scheduleLeaderboardWrite(): void {
  const snapshot = JSON.stringify(leaderboardEntries, null, 2);
  writeQueue = writeQueue
    .then(async () => {
      await fs.mkdir(DATA_DIR, { recursive: true });
      const tmpPath = path.resolve(DATA_DIR, `leaderboard.${Date.now()}.tmp`);
      if (!tmpPath.startsWith(DATA_DIR + path.sep)) return;
      await fs.writeFile(tmpPath, snapshot, 'utf8');
      await fs.rename(tmpPath, LEADERBOARD_FILE);
    })
    .catch(() => {
      // Keep running smoothly if disk is read-only
    });
}

function clampInt(val: unknown, min: number, max: number, fallback = min): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, Math.round(num)));
}

function sanitizePlayerId(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
  return cleaned.length >= 4 ? cleaned : null;
}

function sortLeaderboard(entries: LeaderboardEntry[], sortBy: LeaderboardSortKey): LeaderboardEntry[] {
  return [...entries].sort((a, b) => {
    if (sortBy === 'catches') return b.totalHumansCaught - a.totalHumansCaught || b.totalCoinsEarned - a.totalCoinsEarned;
    if (sortBy === 'level') return b.level - a.level || b.totalCoinsEarned - a.totalCoinsEarned;
    if (sortBy === 'haul') return b.maxSingleDelivery - a.maxSingleDelivery || b.totalCoinsEarned - a.totalCoinsEarned;
    return b.totalCoinsEarned - a.totalCoinsEarned || b.totalHumansCaught - a.totalHumansCaught;
  });
}

function upsertLeaderboardEntry(raw: Record<string, unknown>): { entry: LeaderboardEntry; rank: number } | null {
  const playerId = sanitizePlayerId(raw.playerId);
  if (!playerId) return null;

  const fishColor: FishColorId =
    typeof raw.fishColor === 'string' && VALID_FISH_COLORS.has(raw.fishColor as FishColorId)
      ? (raw.fishColor as FishColorId)
      : 'orange';
  const currentBoat: BoatId =
    typeof raw.currentBoat === 'string' && VALID_BOAT_IDS.has(raw.currentBoat as BoatId)
      ? (raw.currentBoat as BoatId)
      : 'wooden';
  const currentMap: MapId =
    typeof raw.currentMap === 'string' && VALID_MAP_IDS.has(raw.currentMap as MapId)
      ? (raw.currentMap as MapId)
      : 'starter';

  const existingIdx = leaderboardEntries.findIndex((e) => e.playerId === playerId);
  const existing = existingIdx >= 0 ? leaderboardEntries[existingIdx] : null;

  const nextEntry: LeaderboardEntry = {
    playerId,
    name: sanitizePlayerName(raw.name),
    fishColor,
    level: Math.max(existing?.level ?? 1, clampInt(raw.level, 1, 999, 1)),
    totalCoinsEarned: Math.max(existing?.totalCoinsEarned ?? 0, clampInt(raw.totalCoinsEarned, 0, 1_000_000_000, 0)),
    currentCoins: clampInt(raw.currentCoins, 0, 1_000_000_000, 0),
    totalHumansCaught: Math.max(existing?.totalHumansCaught ?? 0, clampInt(raw.totalHumansCaught, 0, 10_000_000, 0)),
    maxSingleDelivery: Math.max(existing?.maxSingleDelivery ?? 0, clampInt(raw.maxSingleDelivery, 0, 100_000_000, 0)),
    currentBoat,
    currentMap,
    updatedAt: Date.now(),
  };

  if (existingIdx >= 0) {
    leaderboardEntries[existingIdx] = nextEntry;
  } else {
    leaderboardEntries.push(nextEntry);
  }

  leaderboardEntries = sortLeaderboard(leaderboardEntries, 'coins').slice(0, MAX_LEADERBOARD_ENTRIES);
  scheduleLeaderboardWrite();

  const rank = leaderboardEntries.findIndex((e) => e.playerId === playerId) + 1;
  return { entry: nextEntry, rank };
}

// ============================================================================
// Authoritative Multiplayer Room Manager
// ============================================================================

const rooms = new Map<string, GameRoom>();

function createRoom(code: string, name: string, mapId: MapId, isPublic: boolean): GameRoom {
  const room: GameRoom = {
    code,
    name,
    mapId,
    isPublic,
    maxPlayers: 8,
    players: new Map(),
    humans: new Map(),
    trinkets: new Map(),
    nextEntityId: 1,
    weather: 'sunny',
    weatherTimer: 30,
    spawnTimer: 0,
    trinketTimer: 8,
    tickCount: 0,
    intervalId: null,
  };
  rooms.set(code, room);
  return room;
}

// Seed 3 public ocean lobbies
createRoom('REEF-1', 'Coral Bay Public Ocean', 'starter', true);
createRoom('TROPIC-1', 'Tiki Lagoon Public Ocean', 'tropical', true);
createRoom('ABYSS-1', 'Deep Sea Public Ocean', 'deepsea', true);

function rollRarityForMap(mapId: MapId): HumanRarity {
  const weights = MP_MAP_WEIGHTS[mapId] ?? MP_MAP_WEIGHTS.starter;
  const entries = Object.entries(weights) as Array<[HumanRarity, number]>;
  const total = entries.reduce((sum, [, w]) => sum + w, 0);
  let roll = Math.random() * total;
  for (const [rarity, weight] of entries) {
    roll -= weight;
    if (roll <= 0) return rarity;
  }
  return 'normal';
}

function rollRoomTrinketId(): TrinketId {
  const total = MP_TRINKET_WEIGHTS.reduce((sum, t) => sum + t.weight, 0);
  let r = Math.random() * total;
  for (const t of MP_TRINKET_WEIGHTS) {
    r -= t.weight;
    if (r <= 0) return t.id;
  }
  return 'clover_bobber';
}

function spawnRoomHuman(room: GameRoom, maxCount = 24): RoomHumanState | null {
  if (room.humans.size >= maxCount) return null;
  const rarity = rollRarityForMap(room.mapId);
  const a = Math.random() * Math.PI * 2;
  const r = 14 + Math.random() * 38;
  const x = Math.cos(a) * r;
  const z = Math.sin(a) * r;
  const dir = Math.random() * Math.PI * 2;
  const spd = MP_HUMAN_SPEED[rarity];
  const human: RoomHumanState = {
    id: room.nextEntityId++,
    rarity,
    x,
    z,
    vx: Math.cos(dir) * spd,
    vz: Math.sin(dir) * spd,
  };
  room.humans.set(human.id, human);
  return human;
}

function spawnRoomTrinket(room: GameRoom): RoomTrinketState | null {
  if (room.trinkets.size >= 2) return null;
  const a = Math.random() * Math.PI * 2;
  const r = 15 + Math.random() * 32;
  const trinket: RoomTrinketState = {
    id: room.nextEntityId++,
    trinketId: rollRoomTrinketId(),
    x: Math.cos(a) * r,
    z: Math.sin(a) * r,
  };
  room.trinkets.set(trinket.id, trinket);
  return trinket;
}

function serializePlayer(p: ServerPlayer): RemotePlayerState {
  return {
    id: p.id,
    name: p.name,
    fishColor: p.fishColor,
    level: p.level,
    coins: p.coins,
    totalCoinsEarned: p.totalCoinsEarned,
    totalHumansCaught: p.totalHumansCaught,
    currentBoat: p.currentBoat,
    x: p.x,
    z: p.z,
    yaw: p.yaw,
    netCount: p.netCount,
    dashActive: p.dashActive,
    boatAnchorX: p.boatAnchorX,
    boatAnchorZ: p.boatAnchorZ,
  };
}

function getRoomSummary(room: GameRoom): RoomSummary {
  return {
    code: room.code,
    name: room.name,
    mapId: room.mapId,
    playerCount: room.players.size,
    maxPlayers: room.maxPlayers,
    weather: room.weather,
  };
}

function sendJson(ws: WebSocket, payload: unknown): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcastRoom(room: GameRoom, payload: unknown, excludePlayerId?: string): void {
  const encoded = JSON.stringify(payload);
  for (const [pid, player] of room.players.entries()) {
    if (excludePlayerId && pid === excludePlayerId) continue;
    if (player.ws.readyState === WebSocket.OPEN) {
      player.ws.send(encoded);
    }
  }
}

function startRoomSimulation(room: GameRoom): void {
  if (room.intervalId) return;

  if (room.humans.size === 0) {
    for (let i = 0; i < 18; i++) spawnRoomHuman(room, 24);
  }
  if (room.trinkets.size === 0) {
    spawnRoomTrinket(room);
  }

  const dt = 0.1; // 10 Hz tick
  room.intervalId = setInterval(() => {
    if (room.players.size === 0) {
      stopRoomSimulation(room);
      return;
    }

    room.tickCount++;

    // 1. Authoritative Weather Cycle
    room.weatherTimer -= dt;
    if (room.weatherTimer <= 0) {
      if (room.weather === 'sunny') {
        room.weather = 'rainy';
        room.weatherTimer = 26;
      } else if (room.weather === 'rainy') {
        room.weather = 'stormy';
        room.weatherTimer = 24;
      } else {
        room.weather = 'sunny';
        room.weatherTimer = 32;
      }
      broadcastRoom(room, { type: 'weather:update', weather: room.weather });
    }

    // 2. Spawn & Move Wild Humans
    const spawnInterval = room.weather === 'stormy' ? 1.15 : room.weather === 'rainy' ? 1.45 : 1.7;
    const maxHumans = room.weather === 'stormy' ? 30 : room.weather === 'rainy' ? 26 : 24;
    room.spawnTimer += dt;
    if (room.spawnTimer >= spawnInterval) {
      room.spawnTimer = 0;
      const spawned = spawnRoomHuman(room, maxHumans);
      if (spawned) {
        broadcastRoom(room, { type: 'human:spawned', human: spawned });
      }
    }

    for (const h of room.humans.values()) {
      h.x += h.vx * dt;
      h.z += h.vz * dt;
      if (Math.hypot(h.x, h.z) > 51) {
        h.vx *= -1;
        h.vz *= -1;
        h.x = Math.max(-50, Math.min(50, h.x));
        h.z = Math.max(-50, Math.min(50, h.z));
      }
      for (const p of room.players.values()) {
        const dBoat = Math.hypot(h.x - p.boatAnchorX, h.z - p.boatAnchorZ);
        if (dBoat < 7.5 && dBoat > 0.01) {
          const ang = Math.atan2(h.z - p.boatAnchorZ, h.x - p.boatAnchorX);
          const spd = MP_HUMAN_SPEED[h.rarity];
          h.vx = Math.cos(ang) * spd;
          h.vz = Math.sin(ang) * spd;
        }
      }
    }

    // 3. Spawn Wild Trinkets periodically
    room.trinketTimer -= dt;
    if (room.trinketTimer <= 0) {
      room.trinketTimer = 24 + Math.random() * 10;
      const trinket = spawnRoomTrinket(room);
      if (trinket) {
        broadcastRoom(room, { type: 'trinket:spawned', trinket });
      }
    }

    // 4. Broadcast Player Positions (10Hz) & Humans Sync (5Hz)
    const playersSnapshot = Array.from(room.players.values()).map(serializePlayer);
    broadcastRoom(room, { type: 'players:state', players: playersSnapshot });

    if (room.tickCount % 2 === 0) {
      broadcastRoom(room, {
        type: 'humans:sync',
        humans: Array.from(room.humans.values()),
      });
    }
  }, 100);
}

function stopRoomSimulation(room: GameRoom): void {
  if (room.intervalId) {
    clearInterval(room.intervalId);
    room.intervalId = null;
  }
  if (!room.isPublic && room.players.size === 0) {
    rooms.delete(room.code);
  }
}

function pickHarborSlot(room: GameRoom): { slotIndex: number; x: number; z: number } {
  const used = new Set<number>();
  for (const p of room.players.values()) {
    used.add(p.slotIndex);
  }
  for (let i = 0; i < HARBOR_SLOTS.length; i++) {
    if (!used.has(i)) {
      return { slotIndex: i, x: HARBOR_SLOTS[i][0], z: HARBOR_SLOTS[i][1] };
    }
  }
  return { slotIndex: 0, x: HARBOR_SLOTS[0][0], z: HARBOR_SLOTS[0][1] };
}

// ============================================================================
// Express + WebSocket Server Bootstrap
// ============================================================================

async function startServer(): Promise<void> {
  await loadLeaderboardFromDisk();

  const app = express();
  app.use(express.json({ limit: '32kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size, leaderboardCount: leaderboardEntries.length });
  });

  app.get('/api/rooms', (_req, res) => {
    const list: RoomSummary[] = [];
    for (const r of rooms.values()) {
      if (r.isPublic || r.players.size > 0) {
        list.push(getRoomSummary(r));
      }
    }
    list.sort((a, b) => b.playerCount - a.playerCount);
    res.json({ rooms: list });
  });

  app.get('/api/leaderboard', (req, res) => {
    const sortParam = String(req.query.sort || 'coins');
    const sortKey: LeaderboardSortKey =
      sortParam === 'catches' || sortParam === 'level' || sortParam === 'haul' ? sortParam : 'coins';
    const sorted = sortLeaderboard(leaderboardEntries, sortKey).slice(0, 50);
    res.json({ entries: sorted, totalPlayers: leaderboardEntries.length });
  });

  app.post('/api/leaderboard', (req, res) => {
    if (!req.body || typeof req.body !== 'object') {
      res.status(400).json({ error: 'Invalid leaderboard payload' });
      return;
    }
    const result = upsertLeaderboardEntry(req.body as Record<string, unknown>);
    if (!result) {
      res.status(400).json({ error: 'Missing or invalid playerId' });
      return;
    }
    res.json({
      ok: true,
      rank: result.rank,
      entry: result.entry,
      entries: leaderboardEntries.slice(0, 50),
    });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 16 * 1024 });

  wss.on('connection', (ws) => {
    let activeRoom: GameRoom | null = null;
    let activePlayer: ServerPlayer | null = null;
    let alive = true;

    ws.on('pong', () => {
      alive = true;
      if (activePlayer) activePlayer.isAlive = true;
    });

    const leaveCurrentRoom = () => {
      if (activeRoom && activePlayer) {
        activeRoom.players.delete(activePlayer.id);
        broadcastRoom(activeRoom, { type: 'player:left', playerId: activePlayer.id });
        if (activeRoom.players.size === 0) {
          stopRoomSimulation(activeRoom);
        }
      }
      activeRoom = null;
      activePlayer = null;
    };

    ws.on('message', (rawBuf) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(rawBuf.toString());
        if (!msg || typeof msg !== 'object') return;
      } catch {
        return;
      }

      const type = msg.type;
      if (typeof type !== 'string') return;

      if (type === 'room:join') {
        const pid = sanitizePlayerId(msg.playerId);
        if (!pid) {
          sendJson(ws, { type: 'error', message: 'Invalid player ID' });
          return;
        }

        leaveCurrentRoom();

        const roomCode = sanitizeRoomCode(msg.roomCode);
        const requestedMap: MapId =
          typeof msg.mapId === 'string' && VALID_MAP_IDS.has(msg.mapId as MapId)
            ? (msg.mapId as MapId)
            : 'starter';

        let room = rooms.get(roomCode);
        if (!room) {
          room = createRoom(roomCode, `Ocean ${roomCode}`, requestedMap, false);
        }

        // Evict stale duplicate connection with same playerId if any
        const existingPlayer = room.players.get(pid);
        if (existingPlayer) {
          room.players.delete(pid);
          if (existingPlayer.ws !== ws) {
            try {
              existingPlayer.ws.close();
            } catch {
              // ignore
            }
          }
        }

        if (room.players.size >= room.maxPlayers) {
          sendJson(ws, { type: 'error', message: `Room ${roomCode} is full (${room.maxPlayers} players max).` });
          return;
        }

        const slot = pickHarborSlot(room);
        const fishColor: FishColorId =
          typeof msg.fishColor === 'string' && VALID_FISH_COLORS.has(msg.fishColor as FishColorId)
            ? (msg.fishColor as FishColorId)
            : 'orange';
        const currentBoat: BoatId =
          typeof msg.currentBoat === 'string' && VALID_BOAT_IDS.has(msg.currentBoat as BoatId)
            ? (msg.currentBoat as BoatId)
            : 'wooden';

        const player: ServerPlayer = {
          id: pid,
          ws,
          isAlive: alive,
          name: sanitizePlayerName(msg.name),
          fishColor,
          level: clampInt(msg.level, 1, 999, 1),
          coins: clampInt(msg.coins, 0, 1_000_000_000, 100),
          totalCoinsEarned: clampInt(msg.totalCoinsEarned, 0, 1_000_000_000, 100),
          totalHumansCaught: clampInt(msg.totalHumansCaught, 0, 10_000_000, 0),
          currentBoat,
          x: slot.x,
          z: slot.z + 5.5,
          yaw: 0,
          netCount: 0,
          dashActive: false,
          slotIndex: slot.slotIndex,
          boatAnchorX: slot.x,
          boatAnchorZ: slot.z,
        };

        room.players.set(pid, player);
        activeRoom = room;
        activePlayer = player;
        startRoomSimulation(room);

        sendJson(ws, {
          type: 'room:joined',
          yourId: pid,
          room: getRoomSummary(room),
          boatAnchorX: slot.x,
          boatAnchorZ: slot.z,
          players: Array.from(room.players.values()).map(serializePlayer),
          humans: Array.from(room.humans.values()),
          trinkets: Array.from(room.trinkets.values()),
          weather: room.weather,
        });

        broadcastRoom(room, { type: 'player:joined', player: serializePlayer(player) }, pid);
        return;
      }

      if (!activeRoom || !activePlayer) return;

      if (type === 'room:leave') {
        leaveCurrentRoom();
        return;
      }

      if (type === 'player:move') {
        const x = Number(msg.x);
        const z = Number(msg.z);
        const yaw = Number(msg.yaw);
        if (Number.isFinite(x) && Number.isFinite(z) && Number.isFinite(yaw)) {
          activePlayer.x = Math.max(-55, Math.min(55, x));
          activePlayer.z = Math.max(-55, Math.min(55, z));
          activePlayer.yaw = yaw;
          activePlayer.netCount = clampInt(msg.netCount, 0, 100, 0);
          activePlayer.dashActive = Boolean(msg.dashActive);
        }
        return;
      }

      if (type === 'player:cast') {
        const targetX = Number(msg.targetX);
        const targetZ = Number(msg.targetZ);
        const radius = Number(msg.radius);
        if (Number.isFinite(targetX) && Number.isFinite(targetZ) && Number.isFinite(radius)) {
          broadcastRoom(
            activeRoom,
            {
              type: 'player:cast',
              playerId: activePlayer.id,
              targetX: Math.max(-55, Math.min(55, targetX)),
              targetZ: Math.max(-55, Math.min(55, targetZ)),
              radius: Math.max(2, Math.min(18, radius)),
            },
            activePlayer.id,
          );
        }
        return;
      }

      if (type === 'human:catch') {
        const humanId = clampInt(msg.humanId, 1, 1_000_000_000, -1);
        const human = activeRoom.humans.get(humanId);
        if (human) {
          activeRoom.humans.delete(humanId);
          activePlayer.totalHumansCaught += 1;
          broadcastRoom(activeRoom, {
            type: 'human:caught',
            humanId,
            rarity: human.rarity,
            byPlayerId: activePlayer.id,
            byPlayerName: activePlayer.name,
          });
        } else {
          sendJson(ws, {
            type: 'human:caught',
            humanId,
            rarity: 'normal',
            byPlayerId: null,
            byPlayerName: 'Another Fisher',
          });
        }
        return;
      }

      if (type === 'trinket:collect') {
        const trinketId = clampInt(msg.trinketId, 1, 1_000_000_000, -1);
        const trinket = activeRoom.trinkets.get(trinketId);
        if (trinket) {
          activeRoom.trinkets.delete(trinketId);
          broadcastRoom(activeRoom, {
            type: 'trinket:collected',
            trinketId,
            trinketIdName: trinket.trinketId,
            byPlayerId: activePlayer.id,
            byPlayerName: activePlayer.name,
          });
        }
        return;
      }

      if (type === 'player:stats') {
        activePlayer.name = sanitizePlayerName(msg.name ?? activePlayer.name);
        if (typeof msg.fishColor === 'string' && VALID_FISH_COLORS.has(msg.fishColor as FishColorId)) {
          activePlayer.fishColor = msg.fishColor as FishColorId;
        }
        if (typeof msg.currentBoat === 'string' && VALID_BOAT_IDS.has(msg.currentBoat as BoatId)) {
          activePlayer.currentBoat = msg.currentBoat as BoatId;
        }
        activePlayer.level = clampInt(msg.level, 1, 999, activePlayer.level);
        activePlayer.coins = clampInt(msg.coins, 0, 1_000_000_000, activePlayer.coins);
        activePlayer.totalCoinsEarned = Math.max(
          activePlayer.totalCoinsEarned,
          clampInt(msg.totalCoinsEarned, 0, 1_000_000_000, activePlayer.totalCoinsEarned),
        );
        activePlayer.totalHumansCaught = Math.max(
          activePlayer.totalHumansCaught,
          clampInt(msg.totalHumansCaught, 0, 10_000_000, activePlayer.totalHumansCaught),
        );
        return;
      }

      if (type === 'player:emote') {
        const rawEmote = typeof msg.emote === 'string' ? msg.emote.slice(0, 24) : '';
        const allowed = ROOM_EMOTES.includes(rawEmote) ? rawEmote : ROOM_EMOTES[0];
        broadcastRoom(activeRoom, {
          type: 'player:emote',
          playerId: activePlayer.id,
          playerName: activePlayer.name,
          emote: allowed,
          timestamp: Date.now(),
        });
      }
    });

    ws.on('close', leaveCurrentRoom);
    ws.on('error', leaveCurrentRoom);

    const pingTimer = setInterval(() => {
      if (!alive) {
        clearInterval(pingTimer);
        ws.terminate();
        return;
      }
      alive = false;
      ws.ping();
    }, 25000);

    ws.on('close', () => clearInterval(pingTimer));
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Fishy Tycoon 3D server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
