import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  BOATS,
  HUMAN_TYPES,
  MAPS,
  WORKERS,
  getBoatDef,
  getMapDef,
  rollRandomTrinket,
} from './data';
import {
  createContactShadowTexture,
  createNetGridTexture,
  createStylizedWaterMaterial,
  createWaterCausticTexture,
  createWoodPlankTexture,
  type WaterMaterialHandle,
} from './materials';
import {
  buildMapScenery,
  createBoatModel,
  createHumanModel,
  createNameplateSprite,
  createPlayerFish,
  createTrinketModel,
  createWorkerFishModel,
  type BoatRig,
  type HumanRig,
  type PlayerFishRig,
  type TrinketRig,
  type WorkerFishRig,
} from './models';
import { getFishColorOption } from './mpShared';
import { gameAudio } from './audio';
import type {
  BoatId,
  FishColorId,
  GameScreen,
  HudSnapshot,
  HumanRarity,
  MapId,
  RemotePlayerState,
  RoomHumanState,
  RoomTrinketState,
  SaveState,
  TrinketId,
  WeatherType,
  WorkerId,
} from './types';

// Reusable scratch math objects (Zero GC inside render loop)
const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _vec3C = new THREE.Vector3();
const _planeY0 = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _ndc = new THREE.Vector2();
const _colorA = new THREE.Color();
const _colorB = new THREE.Color();
const _rainSky = new THREE.Color(0x64748b);
const _rainFog = new THREE.Color(0x475569);
const _stormSky = new THREE.Color(0x1e293b);
const _stormFog = new THREE.Color(0x0f172a);
const _flashColor = new THREE.Color(0xe0f2fe);

interface WildHuman {
  id: number;
  rarity: HumanRarity;
  rig: HumanRig;
  x: number;
  z: number;
  vx: number;
  vz: number;
  phase: number;
  state: 'floating' | 'reeling' | 'captured';
  reelProgress: number;
  reelStart: THREE.Vector3;
  panickedTimer: number;
}

interface ThrownNet {
  active: boolean;
  mesh: THREE.Group;
  ringMesh: THREE.Mesh;
  line: THREE.Line;
  start: THREE.Vector3;
  target: THREE.Vector3;
  elapsed: number;
  duration: number;
  radius: number;
}

interface WorkerAgent {
  workerId: WorkerId;
  rig: WorkerFishRig;
  x: number;
  z: number;
  yaw: number;
  timer: number;
  carryingValue: number;
  targetHumanPos: THREE.Vector3;
  state: 'seeking' | 'returning';
  phase: number;
}

interface Particle {
  mesh: THREE.Mesh;
  active: boolean;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  gravity: number;
  baseScale: number;
}

interface FlyingCoin {
  mesh: THREE.Mesh;
  active: boolean;
  start: THREE.Vector3;
  end: THREE.Vector3;
  t: number;
  duration: number;
}

interface WildTrinket {
  id: number;
  trinketId: TrinketId;
  rig: TrinketRig;
  x: number;
  z: number;
  phase: number;
  pendingCollect?: boolean;
}

interface RemotePlayerAgent {
  state: RemotePlayerState;
  rig: PlayerFishRig;
  boatRig: BoatRig;
  boatId: BoatId;
  fishColor: FishColorId;
  nameplate: THREE.Sprite;
  labelKey: string;
  emoteText: string;
  emoteExpiresAt: number;
  x: number;
  z: number;
  yaw: number;
  swimCycle: number;
}

interface RemoteThrownNet {
  mesh: THREE.Group;
  start: THREE.Vector3;
  target: THREE.Vector3;
  elapsed: number;
  duration: number;
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onHumanCaught: (rarity: HumanRarity) => void;
  onTrinketFound: (trinketId: TrinketId) => void;
  onDelivery: (coinsEarned: number, xpEarned: number, count: number) => void;
  onWorkerIncome: (coinsEarned: number, workerName: string) => void;
  onRequestDockModal: () => void;
  onNotice: (text: string, color: string, kind: 'catch' | 'coin' | 'level' | 'achievement' | 'info') => void;
  onLocalMove?: (x: number, z: number, yaw: number, netCount: number, dashActive: boolean) => void;
  onLocalCast?: (targetX: number, targetZ: number, radius: number) => void;
  onTryCatchRemoteHuman?: (humanId: number) => void;
  onTryCollectRemoteTrinket?: (trinketId: number) => void;
}

export class FishyTycoonEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private waterHandle: WaterMaterialHandle;
  private waterMesh: THREE.Mesh;
  private causticTex: THREE.CanvasTexture;
  private woodTex: THREE.CanvasTexture;
  private netTex: THREE.CanvasTexture;
  private shadowTex: THREE.CanvasTexture;

  private mapSceneryGroup: THREE.Group | null = null;
  private playerRig: PlayerFishRig;
  private playerShadow: THREE.Mesh;
  private boatRig: BoatRig | null = null;
  private boatPos = new THREE.Vector3(0, 0, -14);

  private thrownNet: ThrownNet;
  private wildHumans: WildHuman[] = [];
  private capturedHumans: WildHuman[] = [];
  private wildTrinkets: WildTrinket[] = [];
  private workers: WorkerAgent[] = [];
  private particles: Particle[] = [];
  private flyingCoins: FlyingCoin[] = [];

  // Multiplayer State
  private multiplayerMode = false;
  private localPlayerId: string;
  private remotePlayers = new Map<string, RemotePlayerAgent>();
  private remoteNets: RemoteThrownNet[] = [];

  private nextHumanId = 1;
  private spawnTimer = 0;
  private trinketSpawnTimer = 8;
  private hudThrottle = 0;

  // Player kinematic state
  private playerPos = new THREE.Vector3(0, 0.25, 0);
  private playerVel = new THREE.Vector3();
  private playerYaw = 0;
  private swimCycle = 0;
  private blinkTimer = 3.2;
  private castCooldown = 0;
  private dashCooldown = 0;
  private dashActiveTimer = 0;
  private comboCount = 0;
  private comboTimer = 0;

  // Camera state
  private camYaw = 0;
  private camPitch = 0.56;
  private camDistance = 20;
  private camTargetPos = new THREE.Vector3();
  private camShake = 0;
  private isDraggingCam = false;
  private dragMoved = false;
  private pointerDownPos = { x: 0, y: 0 };
  private lastPointerPos = { x: 0, y: 0 };

  // Input state
  private keys = new Set<string>();
  private joystickVec = new THREE.Vector2(0, 0);
  private raycaster = new THREE.Raycaster();

  // Loop & State
  private screen: GameScreen = 'title';
  private saveState: SaveState;
  private clock = new THREE.Clock();
  private elapsed = 0;
  private frameId = 0;
  private disposed = false;

  // Dynamic Weather System
  private weather: WeatherType = 'sunny';
  private weatherTimer = 28;
  private weatherFactor = 0; // 0 = sunny, 0.55 = rainy, 1.15 = stormy
  private rainIntensity = 0;
  private lightningTimer = 5;
  private lightningFlash = 0;
  private rainLines!: THREE.LineSegments;
  private rainCoords!: Float32Array;
  private readonly rainCount = 320;
  private baseSkyColor = new THREE.Color(0x7dd3fc);
  private baseFogColor = new THREE.Color(0x93c5fd);
  private baseSunColor = new THREE.Color(0xfff3d1);

  // Shared Geometries & Materials for pools
  private splashGeo = new THREE.SphereGeometry(0.24, 6, 6);
  private splashMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.85 });
  private goldSparkMat = new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.95 });
  private coinGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.12, 12);
  private coinMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xb45309,
    emissiveIntensity: 0.35,
    metalness: 0.92,
    roughness: 0.16,
  });

  // Bound event listeners
  private onResizeBound: () => void;
  private onKeyDownBound: (e: KeyboardEvent) => void;
  private onKeyUpBound: (e: KeyboardEvent) => void;
  private onBlurBound: () => void;
  private onPointerDownBound: (e: PointerEvent) => void;
  private onPointerMoveBound: (e: PointerEvent) => void;
  private onPointerUpBound: (e: PointerEvent) => void;
  private onWheelBound: (e: WheelEvent) => void;
  private onContextMenuBound: (e: MouseEvent) => void;

  constructor(container: HTMLElement, initialSave: SaveState, callbacks: EngineCallbacks) {
    this.container = container;
    this.saveState = initialSave;
    this.localPlayerId = initialSave.playerId;
    this.callbacks = callbacks;

    // 1. Software WebGL probe
    this.isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    // 2. Renderer setup
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && initialSave.settings.shadowsEnabled;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    container.appendChild(this.renderer.domElement);

    // 3. Scene, Camera, Studio Environment Map
    this.scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(54, w / Math.max(1, h), 0.25, 420);
    this.camera.position.set(0, 12, 22);

    // 4. Lighting Rig (Warm Sun Key + Cool Sky/Ocean Hemisphere Fill)
    this.hemiLight = new THREE.HemisphereLight(0xbae6fd, 0x0c4a6e, 0.85);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff3d1, 1.85);
    this.sunLight.position.set(32, 48, 28);
    this.sunLight.castShadow = !this.isSoftwareGl && initialSave.settings.shadowsEnabled;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 140;
    const d = 46;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // 5. Procedural Textures & Stylized Water Surface
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.causticTex = createWaterCausticTexture(maxAniso);
    this.woodTex = createWoodPlankTexture(maxAniso);
    this.netTex = createNetGridTexture(maxAniso);
    this.shadowTex = createContactShadowTexture();

    const startMap = getMapDef(initialSave.currentMap);
    this.waterHandle = createStylizedWaterMaterial(this.causticTex, startMap.waterColor, startMap.deepColor);
    const waterGeo = new THREE.PlaneGeometry(340, 340, 64, 64);
    waterGeo.rotateX(-Math.PI / 2);
    this.waterMesh = new THREE.Mesh(waterGeo, this.waterHandle.material);
    this.waterMesh.receiveShadow = true;
    this.scene.add(this.waterMesh);

    // 6. Player Fish + Contact Shadow
    this.playerRig = createPlayerFish(initialSave.fishColor);
    this.playerRig.root.position.copy(this.playerPos);
    this.scene.add(this.playerRig.root);

    this.playerShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 2.6),
      new THREE.MeshBasicMaterial({
        map: this.shadowTex,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      }),
    );
    this.playerShadow.rotation.x = -Math.PI / 2;
    this.playerShadow.position.set(0, -0.35, 0);
    this.scene.add(this.playerShadow);

    // 7. Thrown Fishing Net Projectile + Fishing Line
    this.thrownNet = this.createThrownNetObject();

    // 8. Pooled Particles & Flying Coins & 3D Rain System
    this.initPools();
    this.initRainSystem();

    // 9. Build Active Map, Boat, Humans, and Worker Fish
    this.applyMap(initialSave.currentMap);
    this.applyBoat(initialSave.currentBoat);
    this.syncWorkers(initialSave.workers);
    this.populateInitialHumans();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // 10. Event Bindings
    this.onResizeBound = this.handleResize.bind(this);
    this.onKeyDownBound = this.handleKeyDown.bind(this);
    this.onKeyUpBound = this.handleKeyUp.bind(this);
    this.onBlurBound = this.handleBlur.bind(this);
    this.onPointerDownBound = this.handlePointerDown.bind(this);
    this.onPointerMoveBound = this.handlePointerMove.bind(this);
    this.onPointerUpBound = this.handlePointerUp.bind(this);
    this.onWheelBound = this.handleWheel.bind(this);
    this.onContextMenuBound = (e: MouseEvent) => e.preventDefault();

    window.addEventListener('resize', this.onResizeBound);
    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    window.addEventListener('blur', this.onBlurBound);

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDownBound);
    window.addEventListener('pointermove', this.onPointerMoveBound);
    window.addEventListener('pointerup', this.onPointerUpBound);
    dom.addEventListener('wheel', this.onWheelBound, { passive: false });
    dom.addEventListener('contextmenu', this.onContextMenuBound);

    // Start loop
    this.tick();
  }

  private createThrownNetObject(): ThrownNet {
    const mesh = new THREE.Group();
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(1, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.65),
      new THREE.MeshStandardMaterial({
        map: this.netTex,
        color: 0xfef3c7,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        alphaTest: 0.15,
        roughness: 0.75,
      }),
    );
    mesh.add(dome);

    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(1, 0.055, 8, 24),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4 }),
    );
    rim.rotation.x = Math.PI / 2;
    mesh.add(rim);

    // Aiming indicator ring on water
    const ringGeo = new THREE.RingGeometry(0.88, 1.0, 28);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMesh = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );

    const lineGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(),
      new THREE.Vector3(),
    ]);
    const line = new THREE.Line(
      lineGeo,
      new THREE.LineBasicMaterial({ color: 0xfef9c3, transparent: true, opacity: 0.8 }),
    );

    mesh.visible = false;
    ringMesh.visible = false;
    line.visible = false;
    this.scene.add(mesh, ringMesh, line);

    return {
      active: false,
      mesh,
      ringMesh,
      line,
      start: new THREE.Vector3(),
      target: new THREE.Vector3(),
      elapsed: 0,
      duration: 0.45,
      radius: 3.6,
    };
  }

  private initPools(): void {
    for (let i = 0; i < 64; i++) {
      const m = new THREE.Mesh(this.splashGeo, i % 3 === 0 ? this.goldSparkMat : this.splashMat);
      m.visible = false;
      this.scene.add(m);
      this.particles.push({
        mesh: m,
        active: false,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.6,
        gravity: 16,
        baseScale: 1,
      });
    }

    this.coinGeo.rotateX(Math.PI / 2);
    for (let i = 0; i < 24; i++) {
      const c = new THREE.Mesh(this.coinGeo, this.coinMat);
      c.visible = false;
      this.scene.add(c);
      this.flyingCoins.push({
        mesh: c,
        active: false,
        start: new THREE.Vector3(),
        end: new THREE.Vector3(),
        t: 0,
        duration: 0.55,
      });
    }
  }

  private initRainSystem(): void {
    this.rainCoords = new Float32Array(this.rainCount * 6);
    for (let i = 0; i < this.rainCount; i++) {
      const rx = (Math.random() - 0.5) * 72;
      const ry = Math.random() * 28;
      const rz = (Math.random() - 0.5) * 72;
      const idx = i * 6;
      this.rainCoords[idx] = rx;
      this.rainCoords[idx + 1] = ry;
      this.rainCoords[idx + 2] = rz;
      this.rainCoords[idx + 3] = rx - 0.25;
      this.rainCoords[idx + 4] = ry - 1.35;
      this.rainCoords[idx + 5] = rz - 0.1;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.rainCoords, 3));
    const mat = new THREE.LineBasicMaterial({
      color: 0xcbd5e1,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    this.rainLines = new THREE.LineSegments(geo, mat);
    this.rainLines.frustumCulled = false;
    this.rainLines.visible = false;
    this.scene.add(this.rainLines);
  }

  public setScreen(screen: GameScreen): void {
    this.screen = screen;
    if (screen !== 'playing') {
      this.keys.clear();
      this.joystickVec.set(0, 0);
    }
  }

  public updateSaveState(save: SaveState): void {
    const mapChanged = save.currentMap !== this.saveState.currentMap;
    const boatChanged = save.currentBoat !== this.saveState.currentBoat;
    const shadowsChanged = save.settings.shadowsEnabled !== this.saveState.settings.shadowsEnabled;
    const colorChanged = save.fishColor !== this.saveState.fishColor;

    this.saveState = save;
    this.localPlayerId = save.playerId;

    if (colorChanged) {
      const opt = getFishColorOption(save.fishColor);
      this.playerRig.bodyMat.color.setHex(opt.hex);
      this.playerRig.bodyMat.roughness = save.fishColor === 'gold' ? 0.18 : 0.32;
      this.playerRig.bodyMat.metalness = save.fishColor === 'gold' ? 0.85 : 0.05;
      this.playerRig.finMat.color.setHex(opt.finHex);
    }

    if (shadowsChanged) {
      const enable = !this.isSoftwareGl && save.settings.shadowsEnabled;
      this.renderer.shadowMap.enabled = enable;
      this.sunLight.castShadow = enable;
    }

    if (mapChanged) {
      this.applyMap(save.currentMap);
    }
    if (boatChanged) {
      this.applyBoat(save.currentBoat);
    }
    this.syncWorkers(save.workers);
  }

  public setMultiplayerMode(enabled: boolean, anchorX = 0, anchorZ = -14, roomMapId?: MapId): void {
    this.multiplayerMode = enabled;
    this.boatPos.set(anchorX, 0, anchorZ);
    if (this.boatRig) {
      this.boatRig.root.position.copy(this.boatPos);
    }

    this.clearWildEntities();
    this.clearRemotePlayers();

    if (!enabled) {
      this.applyMap(this.saveState.currentMap);
    } else {
      if (roomMapId) {
        this.applyMap(roomMapId);
      }
      this.playerPos.set(anchorX, 0.25, anchorZ + 5.5);
      this.playerVel.set(0, 0, 0);
    }
  }

  private clearWildEntities(): void {
    for (const h of this.wildHumans) {
      this.scene.remove(h.rig.root);
      this.disposeGroup(h.rig.root);
    }
    this.wildHumans = [];
    for (const t of this.wildTrinkets) {
      this.scene.remove(t.rig.root);
      this.disposeGroup(t.rig.root);
    }
    this.wildTrinkets = [];
  }

  private clearRemotePlayers(): void {
    for (const agent of this.remotePlayers.values()) {
      this.disposeRemoteAgent(agent);
    }
    this.remotePlayers.clear();
    for (const rn of this.remoteNets) {
      this.scene.remove(rn.mesh);
      this.disposeGroup(rn.mesh);
    }
    this.remoteNets = [];
  }

  private disposeRemoteAgent(agent: RemotePlayerAgent): void {
    this.scene.remove(agent.rig.root);
    this.disposeGroup(agent.rig.root);
    this.scene.remove(agent.boatRig.root);
    this.disposeGroup(agent.boatRig.root);
    const mat = agent.nameplate.material as THREE.SpriteMaterial;
    mat.map?.dispose();
    mat.dispose();
  }

  public syncMultiplayerInit(
    yourId: string,
    players: RemotePlayerState[],
    humans: RoomHumanState[],
    trinkets: RoomTrinketState[],
    weather: WeatherType,
  ): void {
    this.localPlayerId = yourId;
    this.weather = weather;
    this.clearWildEntities();
    this.clearRemotePlayers();
    this.syncRemotePlayers(players);
    for (const h of humans) this.spawnRemoteHuman(h);
    for (const t of trinkets) this.spawnRemoteTrinket(t);
  }

  public syncRemotePlayers(players: RemotePlayerState[]): void {
    if (!this.multiplayerMode) return;
    const seen = new Set<string>();
    for (const p of players) {
      if (p.id === this.localPlayerId) continue;
      seen.add(p.id);
      this.upsertRemotePlayer(p);
    }
    for (const id of Array.from(this.remotePlayers.keys())) {
      if (!seen.has(id)) {
        this.removeRemotePlayer(id);
      }
    }
  }

  public upsertRemotePlayer(p: RemotePlayerState): void {
    if (!this.multiplayerMode || p.id === this.localPlayerId) return;
    const existing = this.remotePlayers.get(p.id);
    if (!existing) {
      const rig = createPlayerFish(p.fishColor);
      rig.root.position.set(p.x, 0.22, p.z);
      rig.root.rotation.y = p.yaw;

      const opt = getFishColorOption(p.fishColor);
      const nameplate = createNameplateSprite(p.name, p.level, opt.css);
      nameplate.position.set(0, 2.35, 0);
      rig.root.add(nameplate);
      this.scene.add(rig.root);

      const boatRig = createBoatModel(p.currentBoat, this.woodTex);
      boatRig.root.position.set(p.boatAnchorX, 0, p.boatAnchorZ);
      boatRig.dropoffRing.visible = false;
      boatRig.beaconBeam.visible = false;
      this.scene.add(boatRig.root);

      this.remotePlayers.set(p.id, {
        state: p,
        rig,
        boatRig,
        boatId: p.currentBoat,
        fishColor: p.fishColor,
        nameplate,
        labelKey: `${p.name}|${p.level}|${p.fishColor}|`,
        emoteText: '',
        emoteExpiresAt: 0,
        x: p.x,
        z: p.z,
        yaw: p.yaw,
        swimCycle: Math.random() * 6,
      });
      return;
    }

    existing.state = p;
    if (existing.boatId !== p.currentBoat) {
      this.scene.remove(existing.boatRig.root);
      this.disposeGroup(existing.boatRig.root);
      const nextBoat = createBoatModel(p.currentBoat, this.woodTex);
      nextBoat.root.position.set(p.boatAnchorX, 0, p.boatAnchorZ);
      nextBoat.dropoffRing.visible = false;
      nextBoat.beaconBeam.visible = false;
      this.scene.add(nextBoat.root);
      existing.boatRig = nextBoat;
      existing.boatId = p.currentBoat;
    }
    if (existing.fishColor !== p.fishColor) {
      const opt = getFishColorOption(p.fishColor);
      existing.rig.bodyMat.color.setHex(opt.hex);
      existing.rig.finMat.color.setHex(opt.finHex);
      existing.fishColor = p.fishColor;
    }

    const activeEmote = existing.emoteExpiresAt > Date.now() ? existing.emoteText : '';
    const nextKey = `${p.name}|${p.level}|${p.fishColor}|${activeEmote}`;
    if (nextKey !== existing.labelKey) {
      this.refreshRemoteNameplate(existing, p.name, p.level, p.fishColor, activeEmote || undefined);
      existing.labelKey = nextKey;
    }
  }

  private refreshRemoteNameplate(
    agent: RemotePlayerAgent,
    name: string,
    level: number,
    fishColor: FishColorId,
    emoteText?: string,
  ): void {
    const opt = getFishColorOption(fishColor);
    const oldMat = agent.nameplate.material as THREE.SpriteMaterial;
    oldMat.map?.dispose();
    oldMat.dispose();
    agent.rig.root.remove(agent.nameplate);

    const nextSprite = createNameplateSprite(name, level, opt.css, emoteText);
    nextSprite.position.set(0, 2.35, 0);
    agent.rig.root.add(nextSprite);
    agent.nameplate = nextSprite;
  }

  public removeRemotePlayer(playerId: string): void {
    const agent = this.remotePlayers.get(playerId);
    if (!agent) return;
    this.disposeRemoteAgent(agent);
    this.remotePlayers.delete(playerId);
  }

  public showRemoteEmote(playerId: string, emote: string): void {
    const agent = this.remotePlayers.get(playerId);
    if (!agent) return;
    agent.emoteText = emote;
    agent.emoteExpiresAt = Date.now() + 3400;
    const p = agent.state;
    agent.labelKey = `${p.name}|${p.level}|${p.fishColor}|${emote}`;
    this.refreshRemoteNameplate(agent, p.name, p.level, p.fishColor, emote);
  }

  public spawnRemoteCast(playerId: string, targetX: number, targetZ: number, radius: number): void {
    if (!this.multiplayerMode) return;
    const agent = this.remotePlayers.get(playerId);
    if (!agent) return;

    const start = new THREE.Vector3();
    agent.rig.rodTip.getWorldPosition(start);
    agent.rig.rodPivot.rotation.x = -0.55;

    const mesh = new THREE.Group();
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(1, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.65),
      new THREE.MeshStandardMaterial({
        map: this.netTex,
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
        alphaTest: 0.15,
      }),
    );
    mesh.add(dome);
    mesh.scale.setScalar(radius * 0.65);
    mesh.position.copy(start);
    this.scene.add(mesh);

    this.remoteNets.push({
      mesh,
      start,
      target: new THREE.Vector3(targetX, 0.2, targetZ),
      elapsed: 0,
      duration: 0.42,
    });
  }

  public spawnRemoteHuman(h: RoomHumanState): void {
    if (!this.multiplayerMode) return;
    if (this.wildHumans.some((existing) => existing.id === h.id)) return;
    const rig = createHumanModel(h.rarity);
    rig.root.position.set(h.x, 0.1, h.z);
    this.scene.add(rig.root);
    this.wildHumans.push({
      id: h.id,
      rarity: h.rarity,
      rig,
      x: h.x,
      z: h.z,
      vx: h.vx,
      vz: h.vz,
      phase: Math.random() * Math.PI * 2,
      state: 'floating',
      reelProgress: 0,
      reelStart: new THREE.Vector3(),
      panickedTimer: 0,
    });
  }

  public syncRemoteHumans(serverHumans: RoomHumanState[]): void {
    if (!this.multiplayerMode) return;
    const serverIds = new Set<number>();
    for (const sh of serverHumans) {
      serverIds.add(sh.id);
      const local = this.wildHumans.find((w) => w.id === sh.id);
      if (!local) {
        this.spawnRemoteHuman(sh);
      } else if (local.state === 'floating') {
        // Gently blend position and sync velocity
        local.x = THREE.MathUtils.lerp(local.x, sh.x, 0.35);
        local.z = THREE.MathUtils.lerp(local.z, sh.z, 0.35);
        local.vx = sh.vx;
        local.vz = sh.vz;
      }
    }
    for (let i = this.wildHumans.length - 1; i >= 0; i--) {
      const h = this.wildHumans[i];
      if (h.state === 'floating' && !serverIds.has(h.id)) {
        this.scene.remove(h.rig.root);
        this.disposeGroup(h.rig.root);
        this.wildHumans.splice(i, 1);
      }
    }
  }

  public resolveRemoteHumanCatch(
    humanId: number,
    rarity: HumanRarity,
    byPlayerId: string | null,
    byPlayerName: string,
  ): void {
    if (!this.multiplayerMode) return;
    const idx = this.wildHumans.findIndex((w) => w.id === humanId);

    if (byPlayerId === this.localPlayerId) {
      this.comboCount++;
      this.comboTimer = 4.5;
      gameAudio.playCatchHuman(rarity);
      this.callbacks.onHumanCaught(rarity);

      if (idx !== -1) {
        const h = this.wildHumans[idx];
        if (h.state !== 'reeling') {
          h.state = 'reeling';
          h.reelProgress = 0;
          h.reelStart.set(h.x, 0.1, h.z);
        }
        if (rarity === 'golden' || rarity === 'legendary') {
          this.spawnBurst(h.x, 0.8, h.z, 14, true);
          this.camShake = Math.max(this.camShake, 0.45);
          this.callbacks.onNotice(
            `Caught ${HUMAN_TYPES[rarity].label}!`,
            rarity === 'golden' ? '#facc15' : '#f472b6',
            'catch',
          );
        }
      }

      // Bonus Lucky Trinket catch chance in multiplayer too!
      const dropChance = 0.14 + (this.weather === 'stormy' ? 0.06 : 0) + (rarity === 'golden' || rarity === 'legendary' ? 0.08 : 0);
      if (Math.random() < dropChance) {
        const rolled = rollRandomTrinket();
        this.spawnBurst(this.playerPos.x, 1.0, this.playerPos.z, 16, true);
        gameAudio.playTrinketFound();
        this.callbacks.onTrinketFound(rolled.id);
      }
      return;
    }

    // Either another player caught it or optimistic catch lost the race
    if (idx !== -1) {
      const h = this.wildHumans[idx];
      if (h.state === 'reeling') {
        this.callbacks.onNotice(`Snagged first by ${byPlayerName}!`, '#94a3b8', 'info');
      } else {
        this.spawnBurst(h.x, 0.4, h.z, 8, false);
      }
      this.scene.remove(h.rig.root);
      this.disposeGroup(h.rig.root);
      this.wildHumans.splice(idx, 1);
    }
  }

  public spawnRemoteTrinket(t: RoomTrinketState): void {
    if (!this.multiplayerMode) return;
    if (this.wildTrinkets.some((w) => w.id === t.id)) return;
    const rig = createTrinketModel(t.trinketId);
    rig.root.position.set(t.x, 0.1, t.z);
    this.scene.add(rig.root);
    this.wildTrinkets.push({
      id: t.id,
      trinketId: t.trinketId,
      rig,
      x: t.x,
      z: t.z,
      phase: Math.random() * Math.PI * 2,
    });
  }

  public resolveRemoteTrinketCollect(
    trinketId: number,
    trinketIdName: TrinketId,
    byPlayerId: string,
    byPlayerName: string,
  ): void {
    if (!this.multiplayerMode) return;
    const idx = this.wildTrinkets.findIndex((w) => w.id === trinketId);
    if (idx !== -1) {
      const item = this.wildTrinkets[idx];
      this.wildTrinkets.splice(idx, 1);
      this.scene.remove(item.rig.root);
      this.disposeGroup(item.rig.root);
      this.spawnBurst(item.x, 1.0, item.z, 16, true);
    }
    if (byPlayerId === this.localPlayerId) {
      this.camShake = Math.max(this.camShake, 0.2);
      gameAudio.playTrinketFound();
      this.callbacks.onTrinketFound(trinketIdName);
    } else {
      this.callbacks.onNotice(`${byPlayerName} grabbed a Lucky Trinket!`, '#38bdf8', 'info');
    }
  }

  public setSyncedWeather(weather: WeatherType): void {
    if (this.weather === weather) return;
    this.weather = weather;
    if (weather === 'rainy') {
      this.callbacks.onNotice('Rainshower Rolling In!', '#93c5fd', 'info');
    } else if (weather === 'stormy') {
      this.lightningTimer = 2.5;
      this.callbacks.onNotice('Storm Front! More Humans Spawning!', '#facc15', 'info');
    } else {
      this.callbacks.onNotice('Clear Sunny Skies!', '#fde047', 'info');
    }
  }

  public setJoystickVector(x: number, y: number): void {
    this.joystickVec.set(x, y);
  }

  public triggerCastFromUI(): void {
    if (this.screen !== 'playing') return;
    // Cast ahead of the player fish
    const range = this.getCastRange();
    _vec3A.set(Math.sin(this.playerYaw), 0, Math.cos(this.playerYaw));
    const targetX = this.playerPos.x + _vec3A.x * (range * 0.62);
    const targetZ = this.playerPos.z + _vec3A.z * (range * 0.62);
    this.throwNetAt(targetX, targetZ);
  }

  public triggerDash(): void {
    if (this.screen !== 'playing') return;
    if (this.dashCooldown > 0) return;

    this.dashCooldown = 3.2;
    this.dashActiveTimer = 0.42;
    this.camShake = Math.max(this.camShake, 0.25);
    gameAudio.playDash();

    // Splash burst behind fish
    this.spawnBurst(this.playerPos.x, 0.3, this.playerPos.z, 14, false);

    // Shockwave pulls nearby humans slightly closer!
    for (const h of this.wildHumans) {
      if (h.state !== 'floating') continue;
      const dist = Math.hypot(h.x - this.playerPos.x, h.z - this.playerPos.z);
      if (dist < 10 && dist > 1.2) {
        h.x += (this.playerPos.x - h.x) * 0.28;
        h.z += (this.playerPos.z - h.z) * 0.28;
      }
    }
  }

  public applyMap(mapId: MapId): void {
    const def = getMapDef(mapId);
    this.baseSkyColor.setHex(def.skyColor);
    this.baseFogColor.setHex(def.fogColor);
    this.baseSunColor.setHex(def.sunColor);

    this.scene.background = this.baseSkyColor.clone();
    this.scene.fog = new THREE.FogExp2(def.fogColor, 0.0082);
    this.sunLight.color.copy(this.baseSunColor);
    this.hemiLight.color.setHex(def.ambientSky);
    this.hemiLight.groundColor.setHex(def.ambientGround);

    this.waterHandle.material.color.setHex(def.waterColor);
    this.waterHandle.uniforms.uDeepColor.value.setHex(def.deepColor);

    if (this.mapSceneryGroup) {
      this.scene.remove(this.mapSceneryGroup);
      this.disposeGroup(this.mapSceneryGroup);
    }
    this.mapSceneryGroup = buildMapScenery(mapId, def.seabedColor);
    this.scene.add(this.mapSceneryGroup);

    // Clear wild humans and floating trinkets, then respawn for the new map (in solo mode)
    this.clearWildEntities();
    if (!this.multiplayerMode) {
      this.populateInitialHumans();
      this.spawnWildTrinket();
    }
  }

  public applyBoat(boatId: BoatId): void {
    if (this.boatRig) {
      this.scene.remove(this.boatRig.root);
      this.disposeGroup(this.boatRig.root);
    }
    this.boatRig = createBoatModel(boatId, this.woodTex);
    this.boatRig.root.position.copy(this.boatPos);
    this.scene.add(this.boatRig.root);
  }

  private syncWorkers(workerCounts: Record<WorkerId, number>): void {
    // Desired visual workers (cap visual models per type at 5 so screen stays clean while scaling earnings)
    const desiredList: WorkerId[] = [];
    for (const def of WORKERS) {
      const count = workerCounts[def.id] || 0;
      const visualCount = Math.min(count, 4);
      for (let i = 0; i < visualCount; i++) {
        desiredList.push(def.id);
      }
    }

    // Rebuild if count changed
    if (desiredList.length === this.workers.length) {
      let same = true;
      for (let i = 0; i < desiredList.length; i++) {
        if (this.workers[i].workerId !== desiredList[i]) {
          same = false;
          break;
        }
      }
      if (same) return;
    }

    for (const w of this.workers) {
      this.scene.remove(w.rig.root);
    }
    this.workers = [];

    desiredList.forEach((wId, idx) => {
      const rig = createWorkerFishModel(wId);
      const angle = (idx / Math.max(1, desiredList.length)) * Math.PI * 2;
      const radius = 10 + (idx % 3) * 5;
      const wx = this.boatPos.x + Math.cos(angle) * radius;
      const wz = this.boatPos.z + Math.sin(angle) * radius;
      rig.root.position.set(wx, 0.2, wz);
      this.scene.add(rig.root);

      const def = WORKERS.find((x) => x.id === wId) ?? WORKERS[0];
      this.workers.push({
        workerId: wId,
        rig,
        x: wx,
        z: wz,
        yaw: angle,
        timer: Math.random() * def.catchInterval,
        carryingValue: 0,
        targetHumanPos: new THREE.Vector3(wx + 8, 0.2, wz + 8),
        state: 'seeking',
        phase: idx * 1.4,
      });
    });
  }

  private populateInitialHumans(): void {
    for (let i = 0; i < 18; i++) {
      this.spawnWildHuman();
    }
  }

  private rollHumanRarity(): HumanRarity {
    const mapDef = getMapDef(this.saveState.currentMap);
    const weights = mapDef.humanWeights;
    const entries = Object.entries(weights) as [HumanRarity, number][];
    const total = entries.reduce((acc, [, w]) => acc + w, 0);
    let roll = Math.random() * total;
    for (const [rarity, weight] of entries) {
      roll -= weight;
      if (roll <= 0) return rarity;
    }
    return 'normal';
  }

  private spawnWildHuman(maxCount = 24): void {
    if (this.wildHumans.length >= maxCount) return;
    const rarity = this.rollHumanRarity();
    const rig = createHumanModel(rarity);

    // Spawn around ocean avoiding boat safe zone
    let x = 0;
    let z = 0;
    for (let tries = 0; tries < 8; tries++) {
      const a = Math.random() * Math.PI * 2;
      const r = 13 + Math.random() * 41;
      x = Math.cos(a) * r;
      z = Math.sin(a) * r;
      if (Math.hypot(x - this.boatPos.x, z - this.boatPos.z) > 11) break;
    }

    const dirAngle = Math.random() * Math.PI * 2;
    const speed = HUMAN_TYPES[rarity].swimSpeed;
    rig.root.position.set(x, 0.1, z);
    this.scene.add(rig.root);

    this.wildHumans.push({
      id: this.nextHumanId++,
      rarity,
      rig,
      x,
      z,
      vx: Math.cos(dirAngle) * speed,
      vz: Math.sin(dirAngle) * speed,
      phase: Math.random() * Math.PI * 2,
      state: 'floating',
      reelProgress: 0,
      reelStart: new THREE.Vector3(),
      panickedTimer: 0,
    });
  }

  // Upgrade stat calculations (every upgrade directly changes gameplay!)
  private getCastRange(): number {
    return 14 + (this.saveState.upgrades.rodPower || 0) * 1.4;
  }

  private getNetRadius(): number {
    return 3.6 + (this.saveState.upgrades.netSize || 0) * 0.42;
  }

  private getNetCapacity(): number {
    return 3 + (this.saveState.upgrades.netCapacity || 0) * 2;
  }

  private getCastCooldown(): number {
    return Math.max(0.28, 1.05 - (this.saveState.upgrades.fishingSpeed || 0) * 0.038);
  }

  private getPlayerSpeed(): number {
    const boatDef = getBoatDef(this.saveState.currentBoat);
    const base = 13.5 * (1 + (this.saveState.upgrades.boatSpeed || 0) * 0.1) * boatDef.speedBonus;
    return this.dashActiveTimer > 0 ? base * 2.05 : base;
  }

  private getDropoffRadius(): number {
    return 6.4 + (this.saveState.upgrades.boatSpeed || 0) * 0.25;
  }

  private getActiveCoinMultiplier(): number {
    const buff = this.saveState.activeTrinketBuffs?.coin;
    if (buff && buff.expiresAt > Date.now()) {
      return buff.multiplier;
    }
    return 1;
  }

  private getActiveSpawnMultiplier(): number {
    const buff = this.saveState.activeTrinketBuffs?.spawn;
    if (buff && buff.expiresAt > Date.now()) {
      return buff.multiplier;
    }
    return 1;
  }

  private calculateHumanValue(rarity: HumanRarity): number {
    const base = HUMAN_TYPES[rarity].baseValue;
    const mapMult = getMapDef(this.saveState.currentMap).valueMultiplier;
    const boatMult = getBoatDef(this.saveState.currentBoat).incomeBonus;
    const incomeUpgrade = 1 + (this.saveState.upgrades.incomeMultiplier || 0) * 0.22;
    const levelBonus = 1 + (this.saveState.level - 1) * 0.06;
    const trinketMult = this.getActiveCoinMultiplier();
    return Math.round(base * mapMult * boatMult * incomeUpgrade * levelBonus * trinketMult);
  }

  private throwNetAt(worldX: number, worldZ: number): void {
    if (this.thrownNet.active || this.castCooldown > 0) return;

    const netCap = this.getNetCapacity();
    if (this.capturedHumans.length >= netCap) {
      gameAudio.playError();
      this.callbacks.onNotice('Net is full! Swim to your Boat to sell!', '#fbbf24', 'info');
      return;
    }

    const dx = worldX - this.playerPos.x;
    const dz = worldZ - this.playerPos.z;
    const dist = Math.hypot(dx, dz);
    const maxRange = this.getCastRange();
    const clampedDist = Math.min(dist, maxRange);
    const angle = dist > 0.01 ? Math.atan2(dx, dz) : this.playerYaw;

    // Face throw direction
    this.playerYaw = angle;

    const tx = THREE.MathUtils.clamp(this.playerPos.x + Math.sin(angle) * clampedDist, -54, 54);
    const tz = THREE.MathUtils.clamp(this.playerPos.z + Math.cos(angle) * clampedDist, -54, 54);

    const net = this.thrownNet;
    net.active = true;
    net.elapsed = 0;
    const speedFactor = 1 + (this.saveState.upgrades.fishingSpeed || 0) * 0.05;
    net.duration = Math.max(0.24, (0.34 + clampedDist * 0.012) / speedFactor);
    net.radius = this.getNetRadius();

    this.playerRig.rodTip.getWorldPosition(net.start);
    net.target.set(tx, 0.2, tz);

    net.mesh.scale.setScalar(net.radius * 0.65);
    net.mesh.position.copy(net.start);
    net.mesh.visible = true;

    net.ringMesh.scale.setScalar(net.radius);
    net.ringMesh.position.set(tx, 0.2, tz);
    net.ringMesh.visible = true;
    net.line.visible = true;

    this.castCooldown = this.getCastCooldown();
    this.playerRig.rodPivot.rotation.x = -0.55;
    gameAudio.playCastNet();

    if (this.multiplayerMode) {
      this.callbacks.onLocalCast?.(tx, tz, net.radius);
    }
  }

  private resolveNetImpact(): void {
    const net = this.thrownNet;
    net.active = false;
    net.mesh.visible = false;
    net.ringMesh.visible = false;
    net.line.visible = false;

    const tx = net.target.x;
    const tz = net.target.z;
    gameAudio.playSplash();
    this.spawnBurst(tx, 0.25, tz, 18, false);

    const capacity = this.getNetCapacity();
    let caughtNow = 0;
    let rareCaught = false;

    for (const h of this.wildHumans) {
      if (h.state !== 'floating') continue;
      if (this.capturedHumans.length + caughtNow >= capacity) break;

      const d = Math.hypot(h.x - tx, h.z - tz);
      if (d <= net.radius + 0.85) {
        h.state = 'reeling';
        h.reelProgress = 0;
        h.reelStart.set(h.x, 0.1, h.z);
        h.panickedTimer = 2.0;
        caughtNow++;

        if (this.multiplayerMode) {
          this.callbacks.onTryCatchRemoteHuman?.(h.id);
        } else {
          this.comboCount++;
          this.comboTimer = 4.5;
          gameAudio.playCatchHuman(h.rarity);
          this.callbacks.onHumanCaught(h.rarity);

          if (h.rarity === 'golden' || h.rarity === 'legendary') {
            rareCaught = true;
            this.spawnBurst(h.x, 0.8, h.z, 14, true);
            this.camShake = Math.max(this.camShake, 0.45);
            this.callbacks.onNotice(
              `Caught ${HUMAN_TYPES[h.rarity].label}!`,
              h.rarity === 'golden' ? '#facc15' : '#f472b6',
              'catch',
            );
          }
        }
      }
    }

    // Check if net scooped any floating Lucky Trinkets!
    for (let i = this.wildTrinkets.length - 1; i >= 0; i--) {
      const t = this.wildTrinkets[i];
      if (Math.hypot(t.x - tx, t.z - tz) <= net.radius + 1.1) {
        if (this.multiplayerMode) {
          if (!t.pendingCollect) {
            t.pendingCollect = true;
            this.callbacks.onTryCollectRemoteTrinket?.(t.id);
          }
        } else {
          this.collectWildTrinket(i);
        }
      }
    }

    if (caughtNow > 0) {
      this.camShake = Math.max(this.camShake, 0.16 + caughtNow * 0.06);
      if (caughtNow >= 2) {
        this.callbacks.onNotice(`MULTI-CATCH x${caughtNow}!`, '#38bdf8', 'catch');
      }

      if (!this.multiplayerMode) {
        // Chance to fish up a Lucky Trinket directly from the catch!
        const dropChance = 0.14 + (this.weather === 'stormy' ? 0.06 : 0) + (rareCaught ? 0.08 : 0);
        if (Math.random() < dropChance) {
          const rolled = rollRandomTrinket();
          this.spawnBurst(tx, 1.0, tz, 16, true);
          gameAudio.playTrinketFound();
          this.callbacks.onTrinketFound(rolled.id);
        }
      }
    }
  }

  private deliverCapturedHumans(): void {
    if (this.capturedHumans.length === 0) return;

    const count = this.capturedHumans.length;
    let totalCoins = 0;
    let totalXp = 0;

    const storageBonus = 1 + (this.saveState.upgrades.storageCapacity || 0) * 0.08;
    const boatStorage = getBoatDef(this.saveState.currentBoat).storageBonus;
    const comboMult = 1 + Math.min(0.6, count * 0.05);

    for (const h of this.capturedHumans) {
      totalCoins += this.calculateHumanValue(h.rarity);
      totalXp += HUMAN_TYPES[h.rarity].xpValue;
      this.scene.remove(h.rig.root);
    }

    totalCoins = Math.round(totalCoins * storageBonus * boatStorage * comboMult);
    this.capturedHumans = [];
    this.playerRig.towedNetGroup.visible = false;

    // Flying 3D coins from fish to boat!
    const coinVisualCount = Math.min(12, Math.max(3, count * 2));
    for (let i = 0; i < coinVisualCount; i++) {
      this.spawnFlyingCoin(
        this.playerPos.x + (Math.random() - 0.5) * 1.6,
        1.2 + Math.random() * 0.6,
        this.playerPos.z + (Math.random() - 0.5) * 1.6,
        this.boatPos.x,
        2.5,
        this.boatPos.z,
        i * 0.04,
      );
    }

    this.spawnBurst(this.boatPos.x, 2.2, this.boatPos.z, 16, true);
    this.camShake = Math.max(this.camShake, 0.22);
    gameAudio.playDeliverCoins(count);

    this.callbacks.onDelivery(totalCoins, totalXp, count);
    this.callbacks.onNotice(`+${totalCoins.toLocaleString()} Coins (${count} Humans)!`, '#4ade80', 'coin');
  }

  private spawnBurst(x: number, y: number, z: number, count: number, golden: boolean): void {
    let spawned = 0;
    for (const p of this.particles) {
      if (p.active) continue;
      p.active = true;
      p.life = 0;
      p.maxLife = 0.45 + Math.random() * 0.35;
      p.gravity = golden ? 8 : 18;
      p.baseScale = golden ? 0.9 : 1.1;

      const a = Math.random() * Math.PI * 2;
      const spd = 2.5 + Math.random() * 5.5;
      p.vx = Math.cos(a) * spd;
      p.vy = 4.2 + Math.random() * 5.2;
      p.vz = Math.sin(a) * spd;

      p.mesh.material = golden ? this.goldSparkMat : this.splashMat;
      p.mesh.position.set(x, y, z);
      p.mesh.scale.setScalar(p.baseScale);
      p.mesh.visible = true;

      spawned++;
      if (spawned >= count) break;
    }
  }

  private spawnFlyingCoin(
    sx: number,
    sy: number,
    sz: number,
    ex: number,
    ey: number,
    ez: number,
    delay: number,
  ): void {
    for (const c of this.flyingCoins) {
      if (c.active) continue;
      c.active = true;
      c.start.set(sx, sy, sz);
      c.end.set(ex, ey, ez);
      c.t = -delay;
      c.duration = 0.55;
      c.mesh.position.copy(c.start);
      c.mesh.visible = delay === 0;
      break;
    }
  }

  private tick = (): void => {
    if (this.disposed) return;

    const rawDt = this.clock.getDelta();
    const dt = Math.min(rawDt, 0.05);
    this.elapsed += dt;

    this.updateWeather(dt);
    this.updateWaterAndBoat(dt);
    this.updatePlayer(dt);
    this.updateRemotePlayers(dt);
    this.updateThrownNet(dt);
    this.updateRemoteNets(dt);
    this.updateHumans(dt);
    this.updateTrinkets(dt);
    this.updateWorkers(dt);
    this.updatePools(dt);
    this.updateCamera(dt);

    if (this.screen === 'playing') {
      if (this.multiplayerMode) {
        this.callbacks.onLocalMove?.(
          this.playerPos.x,
          this.playerPos.z,
          this.playerYaw,
          this.capturedHumans.length,
          this.dashActiveTimer > 0,
        );
      }
      this.hudThrottle += dt;
      if (this.hudThrottle >= 0.08) {
        this.hudThrottle = 0;
        this.emitHudSnapshot();
      }
    }

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private updateWeather(dt: number): void {
    if (this.screen === 'playing' && !this.multiplayerMode) {
      this.weatherTimer -= dt;
      if (this.weatherTimer <= 0) {
        if (this.weather === 'sunny') {
          this.weather = 'rainy';
          this.weatherTimer = 26;
          this.callbacks.onNotice('Rainshower Rolling In!', '#93c5fd', 'info');
        } else if (this.weather === 'rainy') {
          this.weather = 'stormy';
          this.weatherTimer = 24;
          this.lightningTimer = 2.5;
          this.callbacks.onNotice('Storm Front! More Humans Spawning!', '#facc15', 'info');
        } else {
          this.weather = 'sunny';
          this.weatherTimer = 34;
          this.callbacks.onNotice('Clear Sunny Skies!', '#fde047', 'info');
        }
      }
    }

    const targetFactor = this.weather === 'stormy' ? 1.15 : this.weather === 'rainy' ? 0.55 : 0;
    const targetRain = this.weather === 'stormy' ? 1.0 : this.weather === 'rainy' ? 0.65 : 0;
    this.weatherFactor = THREE.MathUtils.damp(this.weatherFactor, targetFactor, 1.4, dt);
    this.rainIntensity = THREE.MathUtils.damp(this.rainIntensity, targetRain, 1.8, dt);

    // Lightning flashes during stormy weather
    if (this.weather === 'stormy' && this.screen === 'playing') {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightningTimer = 4.5 + Math.random() * 6.5;
        this.lightningFlash = 1.0;
        this.camShake = Math.max(this.camShake, 0.24);
        gameAudio.playThunder();
      }
    }
    this.lightningFlash = THREE.MathUtils.damp(this.lightningFlash, 0, 9.0, dt);

    // Blend sky, fog, sun, and water wave intensity smoothly
    const rainBlend = THREE.MathUtils.clamp(this.weatherFactor / 0.55, 0, 1);
    const stormBlend = THREE.MathUtils.clamp((this.weatherFactor - 0.55) / 0.6, 0, 1);

    _colorA.copy(this.baseSkyColor).lerp(_rainSky, rainBlend * 0.58).lerp(_stormSky, stormBlend * 0.72);
    _colorB.copy(this.baseFogColor).lerp(_rainFog, rainBlend * 0.62).lerp(_stormFog, stormBlend * 0.75);

    if (this.lightningFlash > 0.02) {
      _colorA.lerp(_flashColor, this.lightningFlash * 0.65);
      _colorB.lerp(_flashColor, this.lightningFlash * 0.45);
    }

    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.copy(_colorA);
    }
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(_colorB);
      this.scene.fog.density = 0.0082 + rainBlend * 0.0036 + stormBlend * 0.0032;
    }

    this.sunLight.intensity = 1.85 - rainBlend * 0.85 - stormBlend * 0.45 + this.lightningFlash * 2.4;
    this.hemiLight.intensity = 0.85 - rainBlend * 0.18 - stormBlend * 0.16 + this.lightningFlash * 0.7;
    this.waterHandle.uniforms.uStormFactor.value = this.weatherFactor;

    // Update 3D Rain Streaks around player
    if (this.rainIntensity > 0.03) {
      this.rainLines.visible = true;
      const mat = this.rainLines.material as THREE.LineBasicMaterial;
      mat.opacity = 0.52 * this.rainIntensity;
      const windX = this.weather === 'stormy' ? -14 : -4;
      const fallY = this.weather === 'stormy' ? -44 : -32;
      const streakDx = windX * 0.045;
      const streakDy = fallY * 0.045;

      this.rainLines.position.set(this.playerPos.x, 0, this.playerPos.z);

      for (let i = 0; i < this.rainCount; i++) {
        const idx = i * 6;
        let x = this.rainCoords[idx] + windX * dt;
        let y = this.rainCoords[idx + 1] + fallY * dt;
        let z = this.rainCoords[idx + 2];

        if (y < -0.5) {
          y = 26 + Math.random() * 4;
          x = (Math.random() - 0.5) * 72;
          z = (Math.random() - 0.5) * 72;
        }
        if (x < -36) x += 72;

        this.rainCoords[idx] = x;
        this.rainCoords[idx + 1] = y;
        this.rainCoords[idx + 2] = z;
        this.rainCoords[idx + 3] = x + streakDx;
        this.rainCoords[idx + 4] = y + streakDy;
        this.rainCoords[idx + 5] = z;
      }
      (this.rainLines.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    } else {
      this.rainLines.visible = false;
    }
  }

  private updateWaterAndBoat(dt: number): void {
    this.waterHandle.uniforms.uTime.value = this.elapsed;
    const swellScale = 1 + this.weatherFactor * 0.85;
    this.causticTex.offset.x += dt * 0.025 * swellScale;
    this.causticTex.offset.y += dt * 0.018 * swellScale;

    if (this.boatRig) {
      this.boatRig.hullGroup.position.y = Math.sin(this.elapsed * 1.5 * (1 + this.weatherFactor * 0.35)) * (0.22 * swellScale);
      this.boatRig.hullGroup.rotation.z = Math.sin(this.elapsed * 1.1) * (0.035 * swellScale);
      this.boatRig.hullGroup.rotation.x = Math.cos(this.elapsed * 1.3) * (0.025 * swellScale);

      const dropR = this.getDropoffRadius();
      this.boatRig.dropoffRing.scale.setScalar(dropR / 5.7);
      const ringMat = this.boatRig.dropoffRing.material as THREE.MeshBasicMaterial;
      ringMat.opacity = this.capturedHumans.length > 0 ? 0.85 : 0.35;
      ringMat.color.setHex(this.capturedHumans.length > 0 ? 0x4ade80 : 0x38bdf8);

      this.boatRig.beaconBeam.visible = this.capturedHumans.length > 0;
      this.boatRig.beaconBeam.rotation.y += dt * 0.8;
    }
  }

  private updatePlayer(dt: number): void {
    this.castCooldown = Math.max(0, this.castCooldown - dt);
    this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    this.dashActiveTimer = Math.max(0, this.dashActiveTimer - dt);

    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.comboCount = 0;
    }

    // Input direction (camera-relative)
    let moveX = 0;
    let moveZ = 0;
    if (this.screen === 'playing') {
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveZ -= 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveZ += 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveX -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveX += 1;

      moveX += this.joystickVec.x;
      moveZ += this.joystickVec.y;
    }

    const inputLen = Math.hypot(moveX, moveZ);
    const speed = this.getPlayerSpeed();

    if (inputLen > 0.05) {
      const nx = moveX / Math.max(1, inputLen);
      const nz = moveZ / Math.max(1, inputLen);

      // Rotate input by camera yaw
      const sinY = Math.sin(this.camYaw);
      const cosY = Math.cos(this.camYaw);
      const worldDirX = nx * cosY + nz * sinY;
      const worldDirZ = -nx * sinY + nz * cosY;

      this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, worldDirX * speed, 10, dt);
      this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, worldDirZ * speed, 10, dt);

      const targetYaw = Math.atan2(worldDirX, worldDirZ);
      let diff = targetYaw - this.playerYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.playerYaw += diff * Math.min(1, dt * 12);
    } else {
      this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, 0, 8, dt);
      this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, 0, 8, dt);
    }

    this.playerPos.x = THREE.MathUtils.clamp(this.playerPos.x + this.playerVel.x * dt, -54, 54);
    this.playerPos.z = THREE.MathUtils.clamp(this.playerPos.z + this.playerVel.z * dt, -54, 54);

    const currentSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
    this.swimCycle += dt * (4.5 + currentSpeed * 0.9);

    // Update fish rig transform & cartoon animations
    this.playerRig.root.position.set(
      this.playerPos.x,
      0.22 + Math.sin(this.elapsed * 3.1) * 0.14,
      this.playerPos.z,
    );
    this.playerRig.root.rotation.y = this.playerYaw;

    // Banking & tail/fin wagging
    this.playerRig.bodyGroup.rotation.z = Math.sin(this.swimCycle * 0.5) * 0.06;
    this.playerRig.tailPivot.rotation.y = Math.sin(this.swimCycle * 1.4) * (0.28 + Math.min(0.45, currentSpeed * 0.03));
    this.playerRig.finLeftPivot.rotation.y = Math.sin(this.swimCycle * 1.2) * 0.35;
    this.playerRig.finRightPivot.rotation.y = -Math.sin(this.swimCycle * 1.2) * 0.35;
    this.playerRig.hatGroup.position.y = 0.88 + Math.abs(Math.sin(this.swimCycle * 0.5)) * 0.04;

    // Rod relax back after throw
    this.playerRig.rodPivot.rotation.x = THREE.MathUtils.damp(this.playerRig.rodPivot.rotation.x, 0, 8, dt);

    // Blinking eyes
    this.blinkTimer -= dt;
    if (this.blinkTimer <= 0) {
      if (this.blinkTimer < -0.14) {
        this.blinkTimer = 2.4 + Math.random() * 2.5;
        this.playerRig.eyelidLeft.rotation.x = -Math.PI * 0.65;
        this.playerRig.eyelidRight.rotation.x = -Math.PI * 0.65;
      } else {
        this.playerRig.eyelidLeft.rotation.x = 0.05;
        this.playerRig.eyelidRight.rotation.x = 0.05;
      }
    }

    // Contact shadow follows beneath fish on shallow plane
    this.playerShadow.position.set(this.playerPos.x, -0.35, this.playerPos.z);

    // Dash wake bubbles
    if (this.dashActiveTimer > 0 && Math.random() < 0.6) {
      this.spawnBurst(this.playerPos.x, 0.25, this.playerPos.z, 2, false);
    }

    // Towed net with captured humans
    if (this.capturedHumans.length > 0) {
      this.playerRig.towedNetGroup.visible = true;
      const bulge = 1 + Math.min(0.9, this.capturedHumans.length * 0.12);
      this.playerRig.towedNetDome.scale.set(bulge, bulge * 0.85, bulge * 1.35);
      this.playerRig.towedNetGroup.rotation.y = Math.sin(this.elapsed * 3.5) * 0.12;
    } else {
      this.playerRig.towedNetGroup.visible = false;
    }

    // Auto-deliver when swimming inside boat drop-off ring
    const distToBoat = Math.hypot(this.playerPos.x - this.boatPos.x, this.playerPos.z - this.boatPos.z);
    if (this.screen === 'playing' && this.capturedHumans.length > 0 && distToBoat <= this.getDropoffRadius()) {
      this.deliverCapturedHumans();
    }
  }

  private updateThrownNet(dt: number): void {
    const net = this.thrownNet;
    if (!net.active) return;

    net.elapsed += dt;
    const t = Math.min(1, net.elapsed / net.duration);

    this.playerRig.rodTip.getWorldPosition(_vec3A);
    _vec3B.lerpVectors(net.start, net.target, t);
    _vec3B.y += Math.sin(t * Math.PI) * 5.2; // Cartoon high arc

    net.mesh.position.copy(_vec3B);
    net.mesh.rotation.y += dt * 7;
    net.ringMesh.scale.setScalar(net.radius * (0.7 + 0.3 * Math.sin(t * Math.PI * 0.5)));

    // Update fishing line vertices from rod tip to net
    const linePos = net.line.geometry.attributes.position as THREE.BufferAttribute;
    linePos.setXYZ(0, _vec3A.x, _vec3A.y, _vec3A.z);
    linePos.setXYZ(1, _vec3B.x, _vec3B.y, _vec3B.z);
    linePos.needsUpdate = true;

    if (t >= 1) {
      this.resolveNetImpact();
    }
  }

  private spawnWildTrinket(): void {
    if (this.wildTrinkets.length >= 2) return;
    const def = rollRandomTrinket();
    const rig = createTrinketModel(def.id);

    let x = 0;
    let z = 0;
    for (let tries = 0; tries < 8; tries++) {
      const a = Math.random() * Math.PI * 2;
      const r = 14 + Math.random() * 34;
      x = Math.cos(a) * r;
      z = Math.sin(a) * r;
      if (Math.hypot(x - this.boatPos.x, z - this.boatPos.z) > 10) break;
    }

    rig.root.position.set(x, 0.1, z);
    this.scene.add(rig.root);
    this.wildTrinkets.push({
      id: this.nextHumanId++,
      trinketId: def.id,
      rig,
      x,
      z,
      phase: Math.random() * Math.PI * 2,
    });
  }

  private collectWildTrinket(index: number): void {
    const item = this.wildTrinkets[index];
    if (!item) return;
    this.wildTrinkets.splice(index, 1);
    this.scene.remove(item.rig.root);
    this.disposeGroup(item.rig.root);
    this.spawnBurst(item.x, 1.0, item.z, 18, true);
    this.camShake = Math.max(this.camShake, 0.2);
    gameAudio.playTrinketFound();
    this.callbacks.onTrinketFound(item.trinketId);
  }

  private updateRemotePlayers(dt: number): void {
    const now = Date.now();
    const swellScale = 1 + this.weatherFactor * 0.85;

    for (const agent of this.remotePlayers.values()) {
      const targetX = agent.state.x;
      const targetZ = agent.state.z;
      const prevX = agent.x;
      const prevZ = agent.z;

      agent.x = THREE.MathUtils.damp(agent.x, targetX, 11, dt);
      agent.z = THREE.MathUtils.damp(agent.z, targetZ, 11, dt);

      let diff = agent.state.yaw - agent.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      agent.yaw += diff * Math.min(1, dt * 12);

      const moveSpeed = Math.hypot(agent.x - prevX, agent.z - prevZ) / Math.max(0.001, dt);
      agent.swimCycle += dt * (4.5 + moveSpeed * 0.9);

      agent.rig.root.position.set(agent.x, 0.22 + Math.sin(this.elapsed * 3.1 + agent.swimCycle * 0.1) * 0.14, agent.z);
      agent.rig.root.rotation.y = agent.yaw;
      agent.rig.bodyGroup.rotation.z = Math.sin(agent.swimCycle * 0.5) * 0.06;
      agent.rig.tailPivot.rotation.y = Math.sin(agent.swimCycle * 1.4) * (0.28 + Math.min(0.45, moveSpeed * 0.03));
      agent.rig.finLeftPivot.rotation.y = Math.sin(agent.swimCycle * 1.2) * 0.35;
      agent.rig.finRightPivot.rotation.y = -Math.sin(agent.swimCycle * 1.2) * 0.35;
      agent.rig.rodPivot.rotation.x = THREE.MathUtils.damp(agent.rig.rodPivot.rotation.x, 0, 8, dt);

      if (agent.state.netCount > 0) {
        agent.rig.towedNetGroup.visible = true;
        const bulge = 1 + Math.min(0.9, agent.state.netCount * 0.12);
        agent.rig.towedNetDome.scale.set(bulge, bulge * 0.85, bulge * 1.35);
      } else {
        agent.rig.towedNetGroup.visible = false;
      }

      if (agent.state.dashActive && Math.random() < 0.35) {
        this.spawnBurst(agent.x, 0.25, agent.z, 1, false);
      }

      agent.boatRig.hullGroup.position.y = Math.sin(this.elapsed * 1.5 * (1 + this.weatherFactor * 0.35)) * (0.22 * swellScale);
      agent.boatRig.hullGroup.rotation.z = Math.sin(this.elapsed * 1.1) * (0.035 * swellScale);

      if (agent.emoteText && agent.emoteExpiresAt <= now) {
        agent.emoteText = '';
        agent.emoteExpiresAt = 0;
        const p = agent.state;
        agent.labelKey = `${p.name}|${p.level}|${p.fishColor}|`;
        this.refreshRemoteNameplate(agent, p.name, p.level, p.fishColor);
      }
    }
  }

  private updateRemoteNets(dt: number): void {
    for (let i = this.remoteNets.length - 1; i >= 0; i--) {
      const rn = this.remoteNets[i];
      rn.elapsed += dt;
      const t = Math.min(1, rn.elapsed / rn.duration);
      _vec3B.lerpVectors(rn.start, rn.target, t);
      _vec3B.y += Math.sin(t * Math.PI) * 5.0;
      rn.mesh.position.copy(_vec3B);
      rn.mesh.rotation.y += dt * 7;
      if (t >= 1) {
        this.spawnBurst(rn.target.x, 0.25, rn.target.z, 10, false);
        this.scene.remove(rn.mesh);
        this.disposeGroup(rn.mesh);
        this.remoteNets.splice(i, 1);
      }
    }
  }

  private updateTrinkets(dt: number): void {
    if (this.screen === 'playing' && !this.multiplayerMode) {
      this.trinketSpawnTimer -= dt;
      if (this.trinketSpawnTimer <= 0) {
        this.trinketSpawnTimer = 22 + Math.random() * 10;
        this.spawnWildTrinket();
      }
    }

    for (let i = this.wildTrinkets.length - 1; i >= 0; i--) {
      const t = this.wildTrinkets[i];
      t.phase += dt * 3.2;
      t.rig.root.position.set(t.x, 0.12 + Math.sin(t.phase) * 0.16, t.z);
      t.rig.charmGroup.rotation.y += dt * 2.2;
      t.rig.haloRing.scale.setScalar(1 + Math.sin(t.phase * 1.4) * 0.1);

      if (this.screen === 'playing') {
        const dist = Math.hypot(t.x - this.playerPos.x, t.z - this.playerPos.z);
        if (dist <= 2.65) {
          if (this.multiplayerMode) {
            if (!t.pendingCollect) {
              t.pendingCollect = true;
              this.callbacks.onTryCollectRemoteTrinket?.(t.id);
            }
          } else {
            this.collectWildTrinket(i);
          }
        }
      }
    }
  }

  private updateHumans(dt: number): void {
    if (!this.multiplayerMode) {
      this.spawnTimer += dt;
      const baseInterval = this.weather === 'stormy' ? 1.15 : this.weather === 'rainy' ? 1.45 : 1.65;
      const spawnMult = this.getActiveSpawnMultiplier();
      const spawnInterval = baseInterval / spawnMult;
      const baseMax = this.weather === 'stormy' ? 30 : this.weather === 'rainy' ? 26 : 24;
      const maxHumans = baseMax + (spawnMult > 1 ? Math.round((spawnMult - 1) * 12) : 0);
      if (this.spawnTimer >= spawnInterval) {
        this.spawnTimer = 0;
        this.spawnWildHuman(maxHumans);
      }
    }

    const waveBobAmp = 0.14 * (1 + this.weatherFactor * 0.8);

    for (let i = this.wildHumans.length - 1; i >= 0; i--) {
      const h = this.wildHumans[i];
      h.phase += dt * 3.5;

      if (h.state === 'floating') {
        h.x += h.vx * dt;
        h.z += h.vz * dt;

        // Bounce gently off outer buoys or boat zone
        const distCenter = Math.hypot(h.x, h.z);
        if (distCenter > 52) {
          h.vx *= -1;
          h.vz *= -1;
          h.x = THREE.MathUtils.clamp(h.x, -51, 51);
          h.z = THREE.MathUtils.clamp(h.z, -51, 51);
        }
        const distBoat = Math.hypot(h.x - this.boatPos.x, h.z - this.boatPos.z);
        if (distBoat < 8.5) {
          const pushAngle = Math.atan2(h.z - this.boatPos.z, h.x - this.boatPos.x);
          h.vx = Math.cos(pushAngle) * HUMAN_TYPES[h.rarity].swimSpeed;
          h.vz = Math.sin(pushAngle) * HUMAN_TYPES[h.rarity].swimSpeed;
        }

        h.rig.root.position.set(h.x, 0.12 + Math.sin(h.phase) * waveBobAmp, h.z);
        h.rig.root.rotation.y = Math.atan2(h.vx, h.vz);
        h.rig.armLeft.rotation.z = Math.sin(h.phase * 1.8) * 0.4;
        h.rig.armRight.rotation.z = -Math.sin(h.phase * 1.8) * 0.4;
      } else if (h.state === 'reeling') {
        h.reelProgress += dt * 2.8;
        const t = Math.min(1, h.reelProgress);

        this.playerRig.capturedAnchor.getWorldPosition(_vec3C);
        _vec3B.lerpVectors(h.reelStart, _vec3C, t);
        _vec3B.y += Math.sin(t * Math.PI) * 2.2;
        h.rig.root.position.copy(_vec3B);
        h.rig.root.scale.setScalar(HUMAN_TYPES[h.rarity].radius * THREE.MathUtils.lerp(1, 0.48, t));

        // Frantic arm flailing!
        h.rig.armLeft.rotation.z = Math.sin(this.elapsed * 22) * 1.1;
        h.rig.armRight.rotation.z = -Math.sin(this.elapsed * 22) * 1.1;

        if (t >= 1) {
          h.state = 'captured';
          this.wildHumans.splice(i, 1);
          this.capturedHumans.push(h);
        }
      }
    }

    // Position captured humans safely inside the player's towed net
    this.playerRig.capturedAnchor.getWorldPosition(_vec3C);
    this.capturedHumans.forEach((h, idx) => {
      const a = (idx / Math.max(1, this.capturedHumans.length)) * Math.PI * 2 + this.elapsed * 2;
      const r = this.capturedHumans.length === 1 ? 0 : 0.48;
      h.rig.root.position.set(
        _vec3C.x + Math.cos(a) * r,
        _vec3C.y + Math.sin(this.elapsed * 6 + idx) * 0.14,
        _vec3C.z + Math.sin(a) * r,
      );
      h.rig.root.rotation.y += dt * 3;
      h.rig.armLeft.rotation.z = Math.sin(this.elapsed * 18 + idx) * 0.9;
      h.rig.armRight.rotation.z = -Math.sin(this.elapsed * 18 + idx) * 0.9;
    });
  }

  private updateWorkers(dt: number): void {
    const prodMult = 1 + (this.saveState.upgrades.workerProductivity || 0) * 0.16;

    for (const w of this.workers) {
      const def = WORKERS.find((x) => x.id === w.workerId) ?? WORKERS[0];
      w.phase += dt * 7;
      w.rig.tailPivot.rotation.y = Math.sin(w.phase) * 0.42;

      const destX = w.state === 'seeking' ? w.targetHumanPos.x : this.boatPos.x;
      const destZ = w.state === 'seeking' ? w.targetHumanPos.z : this.boatPos.z;
      const dx = destX - w.x;
      const dz = destZ - w.z;
      const dist = Math.hypot(dx, dz);

      const moveSpd = def.swimSpeed * prodMult;
      if (dist > 1.8) {
        w.x += (dx / dist) * moveSpd * dt;
        w.z += (dz / dist) * moveSpd * dt;
        w.yaw = Math.atan2(dx, dz);
      }

      w.rig.root.position.set(w.x, 0.18 + Math.sin(w.phase * 0.4) * 0.12, w.z);
      w.rig.root.rotation.y = w.yaw;
      w.rig.netMesh.visible = w.state === 'returning';

      w.timer += dt * prodMult;
      if (w.state === 'seeking') {
        if (dist <= 2.4 || w.timer >= def.catchInterval * 0.65) {
          // Worker catches a human!
          w.state = 'returning';
          w.timer = 0;
          this.spawnBurst(w.x, 0.2, w.z, 5, false);

          // Base worker haul scales with map, income multiplier, & active coin trinket
          const mapMult = getMapDef(this.saveState.currentMap).valueMultiplier;
          const incMult = 1 + (this.saveState.upgrades.incomeMultiplier || 0) * 0.22;
          const boatMult = getBoatDef(this.saveState.currentBoat).incomeBonus;
          const trinketCoinMult = this.getActiveCoinMultiplier();
          w.carryingValue = Math.round(24 * def.catchValueMult * mapMult * incMult * boatMult * trinketCoinMult);
        }
      } else if (dist <= 5.5 || w.timer >= def.catchInterval * 0.5) {
        // Worker delivers to boat!
        w.state = 'seeking';
        w.timer = 0;
        const a = Math.random() * Math.PI * 2;
        const r = 14 + Math.random() * 26;
        w.targetHumanPos.set(Math.cos(a) * r, 0.2, Math.sin(a) * r);

        if (this.screen === 'playing' && w.carryingValue > 0) {
          // Account for any extra workers beyond the 4 visual cap of this type
          const totalOwnedOfType = this.saveState.workers[w.workerId] || 1;
          const visualCount = Math.min(totalOwnedOfType, 4);
          const scaleFactor = totalOwnedOfType / Math.max(1, visualCount);
          const finalCoins = Math.round(w.carryingValue * scaleFactor);

          this.spawnFlyingCoin(w.x, 0.8, w.z, this.boatPos.x, 2.2, this.boatPos.z, 0);
          this.callbacks.onWorkerIncome(finalCoins, def.name);
        }
        w.carryingValue = 0;
      }
    }
  }

  private updatePools(dt: number): void {
    for (const p of this.particles) {
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      p.vy -= p.gravity * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      const pct = 1 - p.life / p.maxLife;
      p.mesh.scale.setScalar(p.baseScale * pct);
    }

    for (const c of this.flyingCoins) {
      if (!c.active) continue;
      c.t += dt;
      if (c.t < 0) continue;
      c.mesh.visible = true;
      const pct = Math.min(1, c.t / c.duration);
      _vec3A.lerpVectors(c.start, c.end, pct);
      _vec3A.y += Math.sin(pct * Math.PI) * 3.8;
      c.mesh.position.copy(_vec3A);
      c.mesh.rotation.y += dt * 12;
      if (pct >= 1) {
        c.active = false;
        c.mesh.visible = false;
      }
    }
  }

  private updateCamera(dt: number): void {
    if (this.screen === 'title') {
      // Atmospheric slow scenic orbit around the fisherman fish and boat
      const orbitAngle = this.elapsed * 0.24;
      const targetX = Math.sin(orbitAngle) * 18;
      const targetZ = Math.cos(orbitAngle) * 18 - 4;
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, targetX, 4, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, 9.5, 4, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, targetZ, 4, dt);
      this.camera.lookAt(0, 1.4, -5);
      return;
    }

    // Third-person smoothly damped camera following player fish
    this.camTargetPos.x = THREE.MathUtils.damp(this.camTargetPos.x, this.playerPos.x, 9, dt);
    this.camTargetPos.y = THREE.MathUtils.damp(this.camTargetPos.y, 1.1, 9, dt);
    this.camTargetPos.z = THREE.MathUtils.damp(this.camTargetPos.z, this.playerPos.z, 9, dt);

    const horizDist = Math.cos(this.camPitch) * this.camDistance;
    const vertDist = Math.sin(this.camPitch) * this.camDistance;

    let desiredCamX = this.camTargetPos.x + Math.sin(this.camYaw) * horizDist;
    let desiredCamY = this.camTargetPos.y + vertDist;
    let desiredCamZ = this.camTargetPos.z + Math.cos(this.camYaw) * horizDist;

    if (this.camShake > 0.005) {
      desiredCamX += (Math.random() - 0.5) * this.camShake;
      desiredCamY += (Math.random() - 0.5) * this.camShake;
      desiredCamZ += (Math.random() - 0.5) * this.camShake;
      this.camShake = THREE.MathUtils.damp(this.camShake, 0, 12, dt);
    } else {
      this.camShake = 0;
    }

    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, desiredCamX, 12, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, desiredCamY, 12, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, desiredCamZ, 12, dt);
    this.camera.lookAt(this.camTargetPos);
  }

  private emitHudSnapshot(): void {
    let estimate = 0;
    for (const h of this.capturedHumans) {
      estimate += this.calculateHumanValue(h.rarity);
    }
    const distToBoat = Math.hypot(this.playerPos.x - this.boatPos.x, this.playerPos.z - this.boatPos.z);

    this.callbacks.onHudUpdate({
      netCount: this.capturedHumans.length,
      netCapacity: this.getNetCapacity(),
      netValueEstimate: estimate,
      nearBoat: distToBoat <= this.getDropoffRadius() + 4,
      castCooldownPct: Math.min(1, this.castCooldown / this.getCastCooldown()),
      dashCooldownPct: Math.min(1, this.dashCooldown / 3.2),
      comboCount: this.comboCount,
      weather: this.weather,
    });
  }

  // Event Handlers
  private handleResize(): void {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
  }

  private handleKeyDown(e: KeyboardEvent): void {
    if (this.screen !== 'playing') return;
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    this.keys.add(e.code);

    if (e.code === 'Space') {
      e.preventDefault();
      this.triggerDash();
    } else if (e.code === 'KeyE') {
      const distToBoat = Math.hypot(this.playerPos.x - this.boatPos.x, this.playerPos.z - this.boatPos.z);
      if (this.capturedHumans.length > 0 && distToBoat <= this.getDropoffRadius() + 4) {
        this.deliverCapturedHumans();
      } else {
        this.callbacks.onRequestDockModal();
      }
    } else if (e.code === 'KeyF') {
      this.triggerCastFromUI();
    }
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.keys.delete(e.code);
  }

  private handleBlur(): void {
    this.keys.clear();
    this.joystickVec.set(0, 0);
    this.isDraggingCam = false;
  }

  private handlePointerDown(e: PointerEvent): void {
    if (this.screen !== 'playing') return;
    gameAudio.unlock();
    this.isDraggingCam = true;
    this.dragMoved = false;
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
    this.lastPointerPos = { x: e.clientX, y: e.clientY };
  }

  private handlePointerMove(e: PointerEvent): void {
    if (!this.isDraggingCam || this.screen !== 'playing') return;
    const dx = e.clientX - this.lastPointerPos.x;
    const dy = e.clientY - this.lastPointerPos.y;
    this.lastPointerPos = { x: e.clientX, y: e.clientY };

    if (Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y) > 6) {
      this.dragMoved = true;
    }

    const sens = 0.0055 * (this.saveState.settings.cameraSensitivity || 1);
    this.camYaw -= dx * sens;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * sens, 0.24, 1.25);
  }

  private handlePointerUp(e: PointerEvent): void {
    if (!this.isDraggingCam) return;
    this.isDraggingCam = false;

    if (this.screen === 'playing' && !this.dragMoved && e.button === 0) {
      // Raycast click onto water plane to aim & throw fishing net
      const rect = this.renderer.domElement.getBoundingClientRect();
      _ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(_ndc, this.camera);
      if (this.raycaster.ray.intersectPlane(_planeY0, _vec3A)) {
        this.throwNetAt(_vec3A.x, _vec3A.z);
      }
    }
  }

  private handleWheel(e: WheelEvent): void {
    e.preventDefault();
    this.camDistance = THREE.MathUtils.clamp(this.camDistance + e.deltaY * 0.015, 10, 38);
  }

  private disposeGroup(group: THREE.Object3D): void {
    group.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.geometry?.dispose();
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => m.dispose());
        } else {
          mesh.material?.dispose();
        }
      }
    });
  }

  public dispose(): void {
    this.disposed = true;
    this.clearRemotePlayers();
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.onResizeBound);
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    window.removeEventListener('blur', this.onBlurBound);

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDownBound);
    window.removeEventListener('pointermove', this.onPointerMoveBound);
    window.removeEventListener('pointerup', this.onPointerUpBound);
    dom.removeEventListener('wheel', this.onWheelBound);
    dom.removeEventListener('contextmenu', this.onContextMenuBound);

    this.scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.geometry?.dispose();
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => m.dispose());
        } else {
          mesh.material?.dispose();
        }
      }
    });

    this.causticTex.dispose();
    this.woodTex.dispose();
    this.netTex.dispose();
    this.shadowTex.dispose();
    this.renderer.dispose();
    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}
