import type {
  BoatId,
  EmoteEvent,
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
} from './types';

export type ConnectionStatus = 'offline' | 'connecting' | 'connected' | 'reconnecting';

export interface JoinRoomPayload {
  roomCode: string;
  playerId: string;
  name: string;
  fishColor: FishColorId;
  level: number;
  coins: number;
  totalCoinsEarned: number;
  totalHumansCaught: number;
  currentBoat: BoatId;
  mapId: MapId;
}

export interface RoomJoinedEvent {
  yourId: string;
  room: RoomSummary;
  boatAnchorX: number;
  boatAnchorZ: number;
  players: RemotePlayerState[];
  humans: RoomHumanState[];
  trinkets: RoomTrinketState[];
  weather: WeatherType;
}

export interface MultiplayerCallbacks {
  onStatusChange: (status: ConnectionStatus, errorText?: string) => void;
  onRoomJoined: (data: RoomJoinedEvent) => void;
  onPlayerJoined: (player: RemotePlayerState) => void;
  onPlayerLeft: (playerId: string) => void;
  onPlayersState: (players: RemotePlayerState[]) => void;
  onRemoteCast: (data: { playerId: string; targetX: number; targetZ: number; radius: number }) => void;
  onHumansSync: (humans: RoomHumanState[]) => void;
  onHumanSpawned: (human: RoomHumanState) => void;
  onHumanCaught: (data: { humanId: number; rarity: HumanRarity; byPlayerId: string | null; byPlayerName: string }) => void;
  onTrinketSpawned: (trinket: RoomTrinketState) => void;
  onTrinketCollected: (data: { trinketId: number; trinketIdName: TrinketId; byPlayerId: string; byPlayerName: string }) => void;
  onWeatherUpdate: (weather: WeatherType) => void;
  onEmote: (emote: EmoteEvent) => void;
}

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private callbacks: MultiplayerCallbacks;
  private joinPayload: JoinRoomPayload | null = null;
  private shouldStayConnected = false;
  private reconnectAttempts = 0;
  private reconnectTimer: number | null = null;
  private lastMoveSentAt = 0;

  constructor(callbacks: MultiplayerCallbacks) {
    this.callbacks = callbacks;
  }

  public connectAndJoin(payload: JoinRoomPayload): void {
    this.joinPayload = payload;
    this.shouldStayConnected = true;
    this.reconnectAttempts = 0;
    this.clearReconnectTimer();
    this.openSocket();
  }

  public updateJoinProfile(partial: Partial<JoinRoomPayload>): void {
    if (this.joinPayload) {
      this.joinPayload = { ...this.joinPayload, ...partial };
    }
  }

  public disconnect(): void {
    this.shouldStayConnected = false;
    this.clearReconnectTimer();
    if (this.ws) {
      try {
        if (this.ws.readyState === WebSocket.OPEN) {
          this.ws.send(JSON.stringify({ type: 'room:leave' }));
        }
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
    this.callbacks.onStatusChange('offline');
  }

  private clearReconnectTimer(): void {
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  private openSocket(): void {
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }

    if (!this.joinPayload) return;

    this.callbacks.onStatusChange(this.reconnectAttempts > 0 ? 'reconnecting' : 'connecting');

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${protocol}//${window.location.host}/ws`;
    const ws = new WebSocket(url);
    this.ws = ws;

    ws.onopen = () => {
      if (this.ws !== ws) return;
      this.reconnectAttempts = 0;
      this.callbacks.onStatusChange('connected');
      if (this.joinPayload) {
        this.send({ type: 'room:join', ...this.joinPayload });
      }
    };

    ws.onmessage = (event) => {
      if (this.ws !== ws) return;
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(event.data));
      } catch {
        return;
      }

      switch (msg.type) {
        case 'room:joined':
          this.callbacks.onRoomJoined(msg as unknown as RoomJoinedEvent);
          break;
        case 'player:joined':
          this.callbacks.onPlayerJoined(msg.player as RemotePlayerState);
          break;
        case 'player:left':
          this.callbacks.onPlayerLeft(String(msg.playerId || ''));
          break;
        case 'players:state':
          this.callbacks.onPlayersState((msg.players as RemotePlayerState[]) || []);
          break;
        case 'player:cast':
          this.callbacks.onRemoteCast({
            playerId: String(msg.playerId || ''),
            targetX: Number(msg.targetX) || 0,
            targetZ: Number(msg.targetZ) || 0,
            radius: Number(msg.radius) || 3.6,
          });
          break;
        case 'humans:sync':
          this.callbacks.onHumansSync((msg.humans as RoomHumanState[]) || []);
          break;
        case 'human:spawned':
          this.callbacks.onHumanSpawned(msg.human as RoomHumanState);
          break;
        case 'human:caught':
          this.callbacks.onHumanCaught({
            humanId: Number(msg.humanId),
            rarity: (msg.rarity as HumanRarity) || 'normal',
            byPlayerId: msg.byPlayerId ? String(msg.byPlayerId) : null,
            byPlayerName: String(msg.byPlayerName || 'Another Fisher'),
          });
          break;
        case 'trinket:spawned':
          this.callbacks.onTrinketSpawned(msg.trinket as RoomTrinketState);
          break;
        case 'trinket:collected':
          this.callbacks.onTrinketCollected({
            trinketId: Number(msg.trinketId),
            trinketIdName: msg.trinketIdName as TrinketId,
            byPlayerId: String(msg.byPlayerId || ''),
            byPlayerName: String(msg.byPlayerName || 'Fisher'),
          });
          break;
        case 'weather:update':
          this.callbacks.onWeatherUpdate((msg.weather as WeatherType) || 'sunny');
          break;
        case 'player:emote':
          this.callbacks.onEmote({
            playerId: String(msg.playerId || ''),
            playerName: String(msg.playerName || 'Fisher'),
            emote: String(msg.emote || ''),
            timestamp: Number(msg.timestamp) || Date.now(),
          });
          break;
        case 'error':
          this.callbacks.onStatusChange('offline', String(msg.message || 'Room error'));
          this.shouldStayConnected = false;
          break;
      }
    };

    ws.onclose = () => {
      if (this.ws !== ws) return;
      this.ws = null;
      if (!this.shouldStayConnected) {
        this.callbacks.onStatusChange('offline');
        return;
      }
      this.reconnectAttempts += 1;
      const delay = Math.min(5000, 900 * Math.pow(1.6, this.reconnectAttempts - 1));
      this.callbacks.onStatusChange('reconnecting');
      this.reconnectTimer = window.setTimeout(() => {
        if (this.shouldStayConnected) {
          this.openSocket();
        }
      }, delay);
    };

    ws.onerror = () => {
      // onclose will handle reconnect cleanly
    };
  }

  private send(payload: unknown): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  }

  public sendMove(x: number, z: number, yaw: number, netCount: number, dashActive: boolean): void {
    const now = performance.now();
    if (now - this.lastMoveSentAt < 85) return;
    this.lastMoveSentAt = now;
    this.send({ type: 'player:move', x, z, yaw, netCount, dashActive });
  }

  public sendCast(targetX: number, targetZ: number, radius: number): void {
    this.send({ type: 'player:cast', targetX, targetZ, radius });
  }

  public sendCatchHuman(humanId: number): void {
    this.send({ type: 'human:catch', humanId });
  }

  public sendCollectTrinket(trinketId: number): void {
    this.send({ type: 'trinket:collect', trinketId });
  }

  public sendStatsUpdate(stats: {
    name: string;
    fishColor: FishColorId;
    level: number;
    coins: number;
    totalCoinsEarned: number;
    totalHumansCaught: number;
    currentBoat: BoatId;
  }): void {
    this.updateJoinProfile(stats);
    this.send({ type: 'player:stats', ...stats });
  }

  public sendEmote(emote: string): void {
    this.send({ type: 'player:emote', emote });
  }
}

export async function fetchPublicRooms(): Promise<RoomSummary[]> {
  try {
    const res = await fetch('/api/rooms');
    if (!res.ok) return [];
    const data = (await res.json()) as { rooms?: RoomSummary[] };
    return Array.isArray(data.rooms) ? data.rooms : [];
  } catch {
    return [];
  }
}

export async function fetchLeaderboard(
  sort: LeaderboardSortKey = 'coins',
): Promise<{ entries: LeaderboardEntry[]; totalPlayers: number }> {
  try {
    const res = await fetch(`/api/leaderboard?sort=${encodeURIComponent(sort)}`);
    if (!res.ok) return { entries: [], totalPlayers: 0 };
    const data = (await res.json()) as { entries?: LeaderboardEntry[]; totalPlayers?: number };
    return {
      entries: Array.isArray(data.entries) ? data.entries : [],
      totalPlayers: Number(data.totalPlayers) || 0,
    };
  } catch {
    return { entries: [], totalPlayers: 0 };
  }
}

export async function submitLeaderboard(
  entry: Omit<LeaderboardEntry, 'updatedAt'>,
): Promise<{ ok: boolean; rank: number; entries: LeaderboardEntry[] } | null> {
  try {
    const res = await fetch('/api/leaderboard', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(entry),
    });
    if (!res.ok) return null;
    return (await res.json()) as { ok: boolean; rank: number; entries: LeaderboardEntry[] };
  } catch {
    return null;
  }
}
