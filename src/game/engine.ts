import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SoundEngine } from './audio';
import { buildCozyMountainTown } from './models/town';
import { createPlowTruck } from './models/plowTruck';
import {
  addDriftComboPoints,
  createInitialTruckState,
  getPlowBladeWorldCenter,
  getSaltSpreaderWorldCenter,
  stepTruckPhysics,
} from './physics';
import {
  applyAmbientSnowfall,
  checkShiftOutcome,
  createInitialUpgrades,
  createSnowGrid,
  deriveTruckStats,
  getClearedPercent,
  purchaseUpgrade,
  resetSnowGrid,
  sampleSnowDepth,
  SnowGrid,
  stampSnowClear,
} from './rules';
import { createProceduralTextures } from './textures';
import {
  COIN_SPOTS,
  CONE_SPOTS,
  GRID_SIZE,
  SNOWDRIFT_SPOTS,
  WORLD_HALF_SIZE,
} from './townLayout';
import {
  DISTRICTS,
  FloatingPopup,
  GamePhase,
  HudSnapshot,
  InputState,
  SHIFT_CONFIGS,
  TruckState,
  UpgradeId,
  UpgradeLevels,
} from './types';

interface SnowdriftEntity {
  id: number;
  x: number;
  z: number;
  radius: number;
  cleared: boolean;
  mesh: THREE.Group;
  scaleAnim: number;
}

interface CoinEntity {
  id: number;
  x: number;
  z: number;
  baseY: number;
  collected: boolean;
  mesh: THREE.Group;
  phase: number;
}

interface ConeEntity {
  x: number;
  z: number;
  vx: number;
  vz: number;
  spin: number;
  tilt: number;
  hitCooldown: number;
  mesh: THREE.Group;
}

interface Particle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  maxAge: number;
  size: number;
  kind: 0 | 1 | 2; // 0=snow, 1=gold/spark, 2=smoke
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onPopup: (popup: FloatingPopup) => void;
}

const BEST_SCORE_STORAGE_KEY = 'timberline_plow_best_score_v1';
const SNOW_TEX_RES = 160; // 2x logical grid resolution for smooth blade swaths

export class TimberlineGameEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private sound: SoundEngine;

  // Game state
  private phase: GamePhase = 'title';
  private shiftIndex = 0;
  private upgrades: UpgradeLevels = createInitialUpgrades();
  private truck: TruckState = createInitialTruckState();
  private snowGrid: SnowGrid;
  private coins = 0;
  private totalEarnedThisShift = 0;
  private bestScore = 0;
  private timeRemaining = SHIFT_CONFIGS[0].durationSec;
  private shiftElapsed = 0;
  private shiftWon = false;
  private finalScore = 0;
  private hitstopTimer = 0;
  private cameraTrauma = 0;
  private snowfallCursor = 0;

  // Input state
  private heldInput: InputState = {
    forward: false,
    backward: false,
    left: false,
    right: false,
    drift: false,
  };
  private touchInput: InputState = {
    forward: false,
    backward: false,
    left: false,
    right: false,
    drift: false,
  };

  // Three.js scene references
  private textures: ReturnType<typeof createProceduralTextures>;
  private town: ReturnType<typeof buildCozyMountainTown>;
  private plowTruck: ReturnType<typeof createPlowTruck>;
  private snowOverlayCanvas: HTMLCanvasElement;
  private snowOverlayCtx: CanvasRenderingContext2D;
  private snowOverlayTex: THREE.CanvasTexture;
  private snowOverlayMesh: THREE.Mesh;

  private drifts: SnowdriftEntity[] = [];
  private coinEntities: CoinEntity[] = [];
  private cones: ConeEntity[] = [];
  private propDisposables: (THREE.BufferGeometry | THREE.Material)[] = [];

  // Zero-GC pooled instanced particles
  private readonly maxParticles = 260;
  private particles: Particle[] = [];
  private particleMesh: THREE.InstancedMesh;
  private particleCursor = 0;

  // Ambient falling snow flakes
  private readonly flakeCount = 240;
  private flakePos: Float32Array;
  private flakeSpeed: Float32Array;
  private flakePoints: THREE.Points;

  // Scratch math objects (zero allocations in RAF!)
  private readonly _mat4 = new THREE.Matrix4();
  private readonly _vec3 = new THREE.Vector3();
  private readonly _quat = new THREE.Quaternion();
  private readonly _scaleVec = new THREE.Vector3();
  private readonly _camTargetPos = new THREE.Vector3();
  private readonly _camTargetLook = new THREE.Vector3();
  private readonly _currentLook = new THREE.Vector3(0, 1.5, 0);
  private readonly _colorSnow = new THREE.Color(0xf6faff);
  private readonly _colorGold = new THREE.Color(0xffcf4d);
  private readonly _colorSmoke = new THREE.Color(0xe6ecf2);
  private readonly _projVec = new THREE.Vector3();

  // Timing & lifecycle
  private frameId = 0;
  private disposed = false;
  private lastTimeMs = 0;
  private totalTime = 0;
  private lastHudPush = 0;
  private popupSeq = 1;
  private chimneyTimer = 0;
  private resizeObserver: ResizeObserver;
  private smokeEnabled = true;

  // Smooth fade-out coin reward sound cooldown
  private lastClearCoinBucket = 0;
  private coinBucketProgress = 0;
  private driftCoinAccum = 0;

  constructor(container: HTMLElement, callbacks: EngineCallbacks, autoStart = false) {
    this.container = container;
    this.callbacks = callbacks;

    try {
      const saved = window.localStorage.getItem(BEST_SCORE_STORAGE_KEY);
      if (saved) this.bestScore = parseInt(saved, 10) || 0;
    } catch {
      this.bestScore = 0;
    }

    this.sound = new SoundEngine(false);

    // 1. Detect Software WebGL (SwiftShader/llvmpipe) to preserve rendering cost cleanly
    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas');
        const gl = probe.getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    // 2. Renderer setup (ACESFilmicToneMapping + sRGB + tight shadows on GPU)
    const renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.96;
    renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !this.isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    renderer.setSize(width, height);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.setAttribute('data-testid', 'game-canvas');
    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    this.renderer = renderer;

    // 3. Scene, crisp golden-blue alpine late-afternoon sky & matched horizon fog
    const scene = new THREE.Scene();
    const skyColor = new THREE.Color(0x9cb9d6);
    scene.background = skyColor;
    scene.fog = new THREE.FogExp2(0x9cb9d6, 0.0072);
    this.scene = scene;

    // Mandatory studio PBR environment reflections (calmed intensity so matte snow keeps rich contrast!)
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.34;
    pmrem.dispose();

    // 4. Camera: Low-FOV isometric diorama perspective camera
    const camera = new THREE.PerspectiveCamera(30, width / Math.max(1, height), 1, 240);
    camera.position.set(28, 25, 32);
    camera.lookAt(0, 3.2, 0);
    this.camera = camera;

    // 5. Balanced Warm/Cool 3-point Alpine Lighting (1 shadow caster!)
    const hemi = new THREE.HemisphereLight(0x88b9eb, 0x3b506b, 0.62);
    hemi.position.set(0, 50, 0);
    scene.add(hemi);

    const sunKey = new THREE.DirectionalLight(0xffcb88, 1.85);
    sunKey.position.set(34, 30, 26);
    sunKey.castShadow = !this.isSoftwareGl;
    sunKey.shadow.mapSize.set(1024, 1024);
    sunKey.shadow.camera.near = 10;
    sunKey.shadow.camera.far = 120;
    const d = 44;
    sunKey.shadow.camera.left = -d;
    sunKey.shadow.camera.right = d;
    sunKey.shadow.camera.top = d;
    sunKey.shadow.camera.bottom = -d;
    sunKey.shadow.bias = -0.0005;
    sunKey.shadow.normalBias = 0.025;
    scene.add(sunKey);

    const rimLight = new THREE.DirectionalLight(0x6ea6e8, 0.58);
    rimLight.position.set(-30, 18, -28);
    scene.add(rimLight);

    // 6. Procedural Textures & Cozy Mountain Town
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);
    this.town = buildCozyMountainTown(this.textures);
    scene.add(this.town.group);

    // 7. Logical Snow Grid + High-res Dynamic Snow Overlay Mesh
    this.snowGrid = createSnowGrid(SHIFT_CONFIGS[0].initialSnowMultiplier);
    const snowC = document.createElement('canvas');
    snowC.width = SNOW_TEX_RES;
    snowC.height = SNOW_TEX_RES;
    this.snowOverlayCanvas = snowC;
    this.snowOverlayCtx = snowC.getContext('2d')!;
    this.snowOverlayTex = new THREE.CanvasTexture(snowC);
    this.snowOverlayTex.colorSpace = THREE.SRGBColorSpace;
    this.snowOverlayTex.magFilter = THREE.LinearFilter;
    this.snowOverlayTex.minFilter = THREE.LinearFilter;

    const overlayGeo = new THREE.PlaneGeometry(WORLD_HALF_SIZE * 2, WORLD_HALF_SIZE * 2);
    overlayGeo.rotateX(-Math.PI / 2);
    const overlayMat = new THREE.MeshStandardMaterial({
      map: this.snowOverlayTex,
      transparent: true,
      roughness: 0.9,
      metalness: 0.02,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    this.snowOverlayMesh = new THREE.Mesh(overlayGeo, overlayMat);
    this.snowOverlayMesh.position.y = 0.068;
    this.snowOverlayMesh.receiveShadow = true;
    scene.add(this.snowOverlayMesh);
    this.propDisposables.push(overlayGeo, overlayMat);
    this.syncSnowOverlayTexture(true);

    // 8. Hero Composite 3D Snowplow Truck
    this.plowTruck = createPlowTruck(this.textures);
    this.plowTruck.applyUpgrades(this.upgrades);
    this.plowTruck.root.position.set(this.truck.x, 0, this.truck.z);
    this.plowTruck.root.rotation.y = this.truck.angle;
    scene.add(this.plowTruck.root);

    // 9. Spawn dynamic shift props (snowdrifts, gold coins, knockable cones)
    this.spawnShiftEntities(SHIFT_CONFIGS[0]);

    // 10. Pooled Instanced Particles (Snow spray, gold sparkles, chimney smoke)
    const partGeo = new THREE.IcosahedronGeometry(0.18, 0);
    const partMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.85,
      metalness: 0.05,
    });
    this.particleMesh = new THREE.InstancedMesh(partGeo, partMat, this.maxParticles);
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleMesh.frustumCulled = false;
    this.propDisposables.push(partGeo, partMat);

    this._scaleVec.set(0, 0, 0);
    for (let i = 0; i < this.maxParticles; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -20,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        age: 0,
        maxAge: 1,
        size: 1,
        kind: 0,
      });
      this._mat4.compose(this._vec3.set(0, -20, 0), this._quat, this._scaleVec);
      this.particleMesh.setMatrixAt(i, this._mat4);
      this.particleMesh.setColorAt(i, this._colorSnow);
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    scene.add(this.particleMesh);

    // 11. Ambient gently falling alpine snow flurries
    const flakeGeo = new THREE.BufferGeometry();
    this.flakePos = new Float32Array(this.flakeCount * 3);
    this.flakeSpeed = new Float32Array(this.flakeCount);
    for (let i = 0; i < this.flakeCount; i++) {
      this.flakePos[i * 3] = (Math.random() - 0.5) * 86;
      this.flakePos[i * 3 + 1] = Math.random() * 24;
      this.flakePos[i * 3 + 2] = (Math.random() - 0.5) * 86;
      this.flakeSpeed[i] = 1.6 + Math.random() * 2.1;
    }
    flakeGeo.setAttribute('position', new THREE.BufferAttribute(this.flakePos, 3));
    const flakeMat = new THREE.PointsMaterial({
      color: 0xffffff,
      size: 0.28,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
    });
    this.flakePoints = new THREE.Points(flakeGeo, flakeMat);
    this.propDisposables.push(flakeGeo, flakeMat);
    scene.add(this.flakePoints);

    // 12. ResizeObserver & Input listeners
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);
    this.bindEvents();

    // Pre-warm shaders on GPU
    if (!this.isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Set initial phase
    if (autoStart) {
      this.startShift(0);
    } else {
      this.setPhase('title');
      this.pushHud(true);
    }

    // Begin loop
    this.lastTimeMs = performance.now();
    this.tick();
  }

  private setPhase(phase: GamePhase): void {
    this.phase = phase;
    const domState =
      phase === 'victory' || phase === 'gameover'
        ? 'gameover'
        : phase === 'shop'
          ? 'paused'
          : phase;
    document.body.dataset.state = domState;
    this.sound.setLoopsActive(phase === 'playing');
    if (phase !== 'playing') {
      this.clearInputs();
    }
    this.pushHud(true);
  }

  private clearInputs(): void {
    this.heldInput.forward = false;
    this.heldInput.backward = false;
    this.heldInput.left = false;
    this.heldInput.right = false;
    this.heldInput.drift = false;
    this.touchInput.forward = false;
    this.touchInput.backward = false;
    this.touchInput.left = false;
    this.touchInput.right = false;
    this.touchInput.drift = false;
  }

  private handleResize(): void {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    const key = e.key.toLowerCase();

    if (
      key === 'arrowup' ||
      key === 'arrowdown' ||
      key === 'arrowleft' ||
      key === 'arrowright' ||
      key === ' '
    ) {
      e.preventDefault();
    }

    // Unlock audio on any first interaction
    this.sound.unlock();

    if (this.phase === 'title') {
      if (key === 'enter' || key === ' ') {
        this.startShift(this.shiftIndex);
      }
      return;
    }

    if (key === 'm') {
      this.toggleMute();
      return;
    }

    if (key === 'escape' || key === 'p') {
      if (this.phase === 'playing') {
        this.setPhase('paused');
        this.sound.playClick();
      } else if (this.phase === 'paused' || this.phase === 'shop') {
        this.setPhase('playing');
        this.sound.playClick();
      }
      return;
    }

    if (key === 'e') {
      if (this.phase === 'playing') {
        this.openShop();
      } else if (this.phase === 'shop') {
        this.closeShop();
      }
      return;
    }

    if (key === 'r' && (this.phase === 'playing' || this.phase === 'paused')) {
      this.restartShift();
      return;
    }

    if (this.phase !== 'playing') return;

    if (key === 'w' || key === 'arrowup') this.heldInput.forward = true;
    if (key === 's' || key === 'arrowdown') this.heldInput.backward = true;
    if (key === 'a' || key === 'arrowleft') this.heldInput.left = true;
    if (key === 'd' || key === 'arrowright') this.heldInput.right = true;
    if (key === ' ' || key === 'shift') this.heldInput.drift = true;
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    const key = e.key.toLowerCase();
    if (key === 'w' || key === 'arrowup') this.heldInput.forward = false;
    if (key === 's' || key === 'arrowdown') this.heldInput.backward = false;
    if (key === 'a' || key === 'arrowleft') this.heldInput.left = false;
    if (key === 'd' || key === 'arrowright') this.heldInput.right = false;
    if (key === ' ' || key === 'shift') this.heldInput.drift = false;
  };

  private handleBlur = (): void => {
    this.clearInputs();
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.handleKeyDown, { passive: false });
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    document.addEventListener('visibilitychange', this.handleBlur);
  }

  // Public actions wired to React HUD & modals
  public startShift(shiftIdx = 0): void {
    this.sound.unlock();
    this.sound.playClick();
    this.shiftIndex = Math.max(0, Math.min(SHIFT_CONFIGS.length - 1, shiftIdx));
    const shift = SHIFT_CONFIGS[this.shiftIndex];

    resetSnowGrid(this.snowGrid, shift.initialSnowMultiplier);
    this.syncSnowOverlayTexture(true);

    this.truck = createInitialTruckState();
    this.plowTruck.root.position.set(this.truck.x, 0, this.truck.z);
    this.plowTruck.root.rotation.y = this.truck.angle;
    this.plowTruck.applyUpgrades(this.upgrades);

    this.clearShiftEntities();
    this.spawnShiftEntities(shift);

    this.timeRemaining = shift.durationSec;
    this.shiftElapsed = 0;
    this.totalEarnedThisShift = 0;
    this.shiftWon = false;
    this.finalScore = 0;
    this.hitstopTimer = 0;
    this.cameraTrauma = 0;
    this.lastClearCoinBucket = 0;
    this.coinBucketProgress = 0;
    this.driftCoinAccum = 0;

    // Snap camera gently near spawn facing main plaza
    this._currentLook.set(this.truck.x + 2, 1.0, this.truck.z);
    this.camera.position.set(this.truck.x + 15, 19, this.truck.z + 18);
    this.camera.lookAt(this._currentLook);

    this.setPhase('playing');
  }

  public restartShift(): void {
    this.startShift(this.shiftIndex);
  }

  public nextShift(): void {
    const next = (this.shiftIndex + 1) % SHIFT_CONFIGS.length;
    this.startShift(next);
  }

  public resumeGame(): void {
    if (this.phase === 'paused' || this.phase === 'shop') {
      this.sound.unlock();
      this.sound.playClick();
      this.setPhase('playing');
    }
  }

  public pauseGame(): void {
    if (this.phase === 'playing') {
      this.sound.playClick();
      this.setPhase('paused');
    }
  }

  public openShop(): void {
    if (this.phase === 'playing' || this.phase === 'victory' || this.phase === 'gameover' || this.phase === 'paused') {
      this.sound.unlock();
      this.sound.playClick();
      this.setPhase('shop');
    }
  }

  public closeShop(): void {
    this.sound.playClick();
    this.setPhase('playing');
  }

  public returnToTitle(): void {
    this.sound.playClick();
    this.setPhase('title');
  }

  public toggleMute(): void {
    this.sound.unlock();
    this.sound.toggleMute();
    this.pushHud(true);
  }

  public buyUpgrade(id: UpgradeId): boolean {
    this.sound.unlock();
    const res = purchaseUpgrade(id, this.upgrades, this.coins);
    if (!res.bought) return false;
    this.upgrades = res.upgrades;
    this.coins = res.coins;
    this.plowTruck.applyUpgrades(this.upgrades);
    this.sound.playUpgradeBuy();
    this.pushHud(true);
    return true;
  }

  public setTouchControl(control: keyof InputState, pressed: boolean): void {
    this.sound.unlock();
    this.touchInput[control] = pressed;
  }

  private clearShiftEntities(): void {
    for (const d of this.drifts) this.scene.remove(d.mesh);
    for (const c of this.coinEntities) this.scene.remove(c.mesh);
    for (const k of this.cones) this.scene.remove(k.mesh);
    this.drifts = [];
    this.coinEntities = [];
    this.cones = [];
  }

  private spawnShiftEntities(shift: (typeof SHIFT_CONFIGS)[number]): void {
    const moundGeo = new THREE.DodecahedronGeometry(1.0, 1);
    const moundMat = new THREE.MeshStandardMaterial({ color: 0xf4f9ff, roughness: 0.88 });
    const shadowMat = new THREE.MeshBasicMaterial({
      map: this.textures.contactShadow,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    const coinGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.14, 16);
    coinGeo.rotateX(Math.PI / 2);
    const coinMat = new THREE.MeshStandardMaterial({
      color: 0xffd147,
      emissive: 0xd98a00,
      emissiveIntensity: 0.35,
      roughness: 0.22,
      metalness: 0.85,
    });
    const coneMat = new THREE.MeshStandardMaterial({ color: 0xf05a28, roughness: 0.5 });
    const coneStripeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 });
    const coneBaseMat = new THREE.MeshStandardMaterial({ color: 0x252e36, roughness: 0.8 });

    this.propDisposables.push(moundGeo, moundMat, shadowMat, coinGeo, coinMat, coneMat, coneStripeMat, coneBaseMat);

    // 1. Deep Snowdrift Mounds (tactile burst piles!)
    const driftCount = Math.min(shift.driftCount, SNOWDRIFT_SPOTS.length);
    for (let i = 0; i < driftCount; i++) {
      const sp = SNOWDRIFT_SPOTS[i];
      const g = new THREE.Group();
      g.position.set(sp.x, 0, sp.z);
      const lobe1 = new THREE.Mesh(moundGeo, moundMat);
      lobe1.scale.set(1.45, 0.72, 1.25);
      lobe1.position.y = 0.26;
      lobe1.castShadow = true;
      lobe1.receiveShadow = true;
      g.add(lobe1);
      const lobe2 = new THREE.Mesh(moundGeo, moundMat);
      lobe2.scale.set(0.95, 0.55, 0.85);
      lobe2.position.set(0.75, 0.2, 0.45);
      lobe2.castShadow = true;
      g.add(lobe2);
      const lobe3 = new THREE.Mesh(moundGeo, moundMat);
      lobe3.scale.set(0.8, 0.5, 0.88);
      lobe3.position.set(-0.68, 0.18, -0.35);
      g.add(lobe3);
      const sh = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.0), shadowMat);
      sh.rotation.x = -Math.PI / 2;
      sh.position.y = 0.07;
      g.add(sh);
      this.scene.add(g);
      this.drifts.push({
        id: i,
        x: sp.x,
        z: sp.z,
        radius: 1.55,
        cleared: false,
        mesh: g,
        scaleAnim: 1,
      });
    }

    // 2. Spinning Gold Coin Pickups
    const coinCount = Math.min(shift.coinCount, COIN_SPOTS.length);
    for (let i = 0; i < coinCount; i++) {
      const sp = COIN_SPOTS[i];
      const g = new THREE.Group();
      g.position.set(sp.x, 0.95, sp.z);
      const disc = new THREE.Mesh(coinGeo, coinMat);
      disc.castShadow = true;
      g.add(disc);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.06, 6, 16), coinMat);
      g.add(rim);
      const sh = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.3), shadowMat);
      sh.rotation.x = -Math.PI / 2;
      sh.position.y = -0.87;
      g.add(sh);
      this.scene.add(g);
      this.coinEntities.push({
        id: i,
        x: sp.x,
        z: sp.z,
        baseY: 0.95,
        collected: false,
        mesh: g,
        phase: i * 0.65,
      });
    }

    // 3. Cozy Knockable Traffic Cones
    const coneBaseGeo = new THREE.BoxGeometry(0.56, 0.08, 0.56);
    const coneBodyGeo = new THREE.ConeGeometry(0.24, 0.68, 10);
    const coneStripeGeo = new THREE.CylinderGeometry(0.11, 0.16, 0.14, 10);
    this.propDisposables.push(coneBaseGeo, coneBodyGeo, coneStripeGeo);

    for (let i = 0; i < CONE_SPOTS.length; i++) {
      const sp = CONE_SPOTS[i];
      const g = new THREE.Group();
      g.position.set(sp.x, 0.08, sp.z);
      const base = new THREE.Mesh(coneBaseGeo, coneBaseMat);
      base.position.y = 0.04;
      g.add(base);
      const body = new THREE.Mesh(coneBodyGeo, coneMat);
      body.position.y = 0.4;
      body.castShadow = true;
      g.add(body);
      const stripe = new THREE.Mesh(coneStripeGeo, coneStripeMat);
      stripe.position.y = 0.44;
      g.add(stripe);
      this.scene.add(g);
      this.cones.push({
        x: sp.x,
        z: sp.z,
        vx: 0,
        vz: 0,
        spin: 0,
        tilt: 0,
        hitCooldown: 0,
        mesh: g,
      });
    }
  }

  private emitParticle(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    size: number,
    maxAge: number,
    kind: 0 | 1 | 2
  ): void {
    const p = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % this.maxParticles;
    p.active = true;
    p.x = x;
    p.y = y;
    p.z = z;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.age = 0;
    p.maxAge = maxAge;
    p.size = size;
    p.kind = kind;
  }

  private emitWorldPopup(worldX: number, worldY: number, worldZ: number, text: string, color: string, subtext?: string): void {
    this._projVec.set(worldX, worldY, worldZ);
    this._projVec.project(this.camera);
    if (this._projVec.z < -1 || this._projVec.z > 1) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const sx = (this._projVec.x * 0.5 + 0.5) * w;
    const sy = (-this._projVec.y * 0.5 + 0.5) * h;
    this.callbacks.onPopup({
      id: this.popupSeq++,
      text,
      subtext,
      color,
      screenX: sx,
      screenY: sy,
    });
  }

  /**
   * Paints dirty road cells onto the high-resolution snow overlay CanvasTexture.
   * Clean cells become transparent so the warm wet-slate cobblestone road shines right through!
   */
  private syncSnowOverlayTexture(forceAll = false): void {
    if (!forceAll && !this.snowGrid.isDirty) return;

    const ctx = this.snowOverlayCtx;
    const scale = SNOW_TEX_RES / GRID_SIZE;
    const minX = forceAll ? 0 : Math.max(0, this.snowGrid.dirtyMinX - 1);
    const maxX = forceAll ? GRID_SIZE - 1 : Math.min(GRID_SIZE - 1, this.snowGrid.dirtyMaxX + 1);
    const minZ = forceAll ? 0 : Math.max(0, this.snowGrid.dirtyMinZ - 1);
    const maxZ = forceAll ? GRID_SIZE - 1 : Math.min(GRID_SIZE - 1, this.snowGrid.dirtyMaxZ + 1);

    ctx.clearRect(minX * scale, minZ * scale, (maxX - minX + 1) * scale, (maxZ - minZ + 1) * scale);

    for (let gz = minZ; gz <= maxZ; gz++) {
      for (let gx = minX; gx <= maxX; gx++) {
        const idx = gz * GRID_SIZE + gx;
        if (this.snowGrid.mask[idx] === 0) continue;

        const d = this.snowGrid.depth[idx];
        if (d <= 0.14) continue;

        const alpha = Math.min(0.96, Math.pow(d, 0.78) * 0.96);
        // Sculpted cool-blue shadow edge transitioning into bright fluffy white snow
        const bankTint = Math.min(1, Math.max(0, d - 0.85) * 1.4);
        const r = Math.round(218 + bankTint * 30);
        const g = Math.round(230 + bankTint * 20);
        const b = Math.round(244 + bankTint * 10);

        ctx.fillStyle = `rgba(${r},${g},${b},${alpha.toFixed(3)})`;
        ctx.fillRect(gx * scale, gz * scale, scale, scale);

        // Crisp sculpted rim along freshly plowed track edge
        if (d > 0.2 && d < 0.75) {
          ctx.fillStyle = 'rgba(116,148,184,0.3)';
          ctx.fillRect(gx * scale, gz * scale, scale, scale);
        }
      }
    }

    this.snowGrid.isDirty = false;
    this.snowOverlayTex.needsUpdate = true;
  }

  private pushHud(force = false): void {
    const now = performance.now();
    if (!force && now - this.lastHudPush < 100) return;
    this.lastHudPush = now;

    const shift = SHIFT_CONFIGS[this.shiftIndex];
    let districtsCleared = 0;
    for (let i = 0; i < this.snowGrid.districtsAwarded.length; i++) {
      if (this.snowGrid.districtsAwarded[i] === 1) districtsCleared++;
    }
    let driftsCleared = 0;
    for (let i = 0; i < this.drifts.length; i++) {
      if (this.drifts[i].cleared) driftsCleared++;
    }

    this.callbacks.onHudUpdate({
      phase: this.phase,
      shiftIndex: this.shiftIndex,
      shiftName: shift.name,
      clearedPercent: getClearedPercent(this.snowGrid),
      targetPercent: shift.targetPercent,
      timeRemaining: Math.max(0, this.timeRemaining),
      coins: Math.round(this.coins),
      totalEarned: Math.round(this.totalEarnedThisShift),
      score: Math.round(this.finalScore),
      bestScore: Math.round(this.bestScore),
      speedKmh: Math.round(this.truck.speed * 3.1),
      comboMultiplier: this.truck.comboMultiplier,
      comboPoints: Math.round(this.truck.comboPoints),
      comboTimerRatio: Math.min(1, Math.max(0, this.truck.comboTimer / 2.6)),
      isDrifting: this.truck.isDrifting,
      boostActive: this.truck.boostTimer > 0,
      nearGarage: this.truck.inGarage,
      upgrades: { ...this.upgrades },
      muted: this.sound.isMuted(),
      districtsCleared,
      totalDistricts: DISTRICTS.length,
      maxCombo: this.truck.maxCombo,
      clearTime: this.shiftElapsed,
      driftsCleared,
      totalDrifts: this.drifts.length,
      shiftWon: this.shiftWon,
    });
  }

  private awardCoins(amount: number): void {
    const rounded = Math.round(amount);
    if (rounded <= 0) return;
    this.coins += rounded;
    this.totalEarnedThisShift += rounded;
  }

  private updateSimulation(dt: number): void {
    const stats = deriveTruckStats(this.upgrades);
    const shift = SHIFT_CONFIGS[this.shiftIndex];

    // Combined keyboard + touch inputs
    const input: InputState = {
      forward: this.heldInput.forward || this.touchInput.forward,
      backward: this.heldInput.backward || this.touchInput.backward,
      left: this.heldInput.left || this.touchInput.left,
      right: this.heldInput.right || this.touchInput.right,
      drift: this.heldInput.drift || this.touchInput.drift,
    };

    const bladePos = getPlowBladeWorldCenter(this.truck);
    const snowUnder = sampleSnowDepth(this.snowGrid, bladePos.x, bladePos.z);

    const physEvents = stepTruckPhysics(this.truck, input, stats, dt, snowUnder);

    // Subtle audio + camera shake on wall bump
    if (physEvents.collided) {
      const intensity = Math.min(1, physEvents.collisionSpeed / 12);
      this.cameraTrauma = Math.min(1, this.cameraTrauma + intensity * 0.42);
      this.sound.playBump(intensity);
    }

    // Drift release mini-boost!
    if (physEvents.boostTriggered) {
      this.sound.playDriftBoost();
      this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.25);
      this.emitWorldPopup(this.truck.x, 2.8, this.truck.z, 'BOOST!', '#ffd166');
      for (let i = 0; i < 10; i++) {
        this.emitParticle(
          this.truck.x - Math.sin(this.truck.angle) * 1.4,
          1.4 + Math.random() * 0.8,
          this.truck.z - Math.cos(this.truck.angle) * 1.4,
          (Math.random() - 0.5) * 4,
          2 + Math.random() * 3,
          (Math.random() - 0.5) * 4,
          0.26,
          0.45 + Math.random() * 0.2,
          1
        );
      }
    }

    // Combo banked!
    if (physEvents.comboBanked > 0) {
      const reward = Math.round(physEvents.comboBanked * stats.bonusMultiplier);
      this.awardCoins(reward);
      this.emitWorldPopup(
        this.truck.x,
        3.1,
        this.truck.z,
        `+${reward}`,
        '#ffe07a',
        `×${physEvents.comboBankedMultiplier} Drift Combo`
      );
      this.sound.playCoinPickup(physEvents.comboBankedMultiplier);
    }

    // Stamp front plow blade clear swath (offset sideways for wide blades!)
    const updatedBlade = getPlowBladeWorldCenter(this.truck);
    const rx = Math.cos(this.truck.angle);
    const rz = -Math.sin(this.truck.angle);
    const halfBlade = stats.bladeWidth * 0.5;
    const stampCount = Math.max(2, Math.ceil(stats.bladeWidth / 1.3));
    const stampRadius = Math.max(1.05, (stats.bladeWidth / stampCount) * 0.92);

    let totalSnowCleared = 0;
    let totalNewCells = 0;
    const driftBoost = this.truck.isDrifting ? 1.35 : 1.0;

    for (let s = 0; s < stampCount; s++) {
      const t = stampCount === 1 ? 0 : (s / (stampCount - 1)) * 2 - 1;
      const sx = updatedBlade.x + rx * t * (halfBlade - 0.3);
      const sz = updatedBlade.z + rz * t * (halfBlade - 0.3);
      const res = stampSnowClear(
        this.snowGrid,
        sx,
        sz,
        stampRadius,
        0.95 * driftBoost,
        rx * (t >= 0 ? 1.35 : -1.35),
        rz * (t >= 0 ? 1.35 : -1.35)
      );
      totalSnowCleared += res.snowRemoved;
      totalNewCells += res.newlyClearedCells;

      // District bonus!
      for (const dId of res.newlyCompletedDistricts) {
        const dInfo = DISTRICTS.find((d) => d.id === dId);
        if (dInfo) {
          const bonus = Math.round(dInfo.reward * stats.bonusMultiplier);
          this.awardCoins(bonus);
          this.sound.playDistrictCleared();
          this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.3);
          this.emitWorldPopup(this.truck.x, 3.6, this.truck.z, `+${bonus}`, '#8ef0b4', `${dInfo.name} Cleared!`);
        }
      }
    }

    // Rear Salt Spreader bonus melt trail
    if (stats.saltWidth > 0 && this.truck.speed > 1.2) {
      const spPos = getSaltSpreaderWorldCenter(this.truck);
      const saltRes = stampSnowClear(this.snowGrid, spPos.x, spPos.z, stats.saltWidth * 0.65, 0.72);
      totalSnowCleared += saltRes.snowRemoved;
      totalNewCells += saltRes.newlyClearedCells;
    }

    // Reward steady coin trickle while actively plowing snow!
    if (totalNewCells > 0) {
      this.coinBucketProgress += totalNewCells;
      while (this.coinBucketProgress >= 6) {
        this.coinBucketProgress -= 6;
        this.lastClearCoinBucket++;
        const gain = Math.max(1, Math.round(1 * this.truck.comboMultiplier * 0.75 * stats.bonusMultiplier));
        this.awardCoins(gain);
      }

      // Build Drift Combo while drifting & plowing snow!
      if (this.truck.isDrifting || Math.abs(this.truck.lateralSpeed) > 1.8) {
        const tierUp = addDriftComboPoints(this.truck, totalNewCells * 0.95, stats.driftComboRate);
        if (tierUp) {
          this.sound.playComboChime(this.truck.comboMultiplier);
          this.emitWorldPopup(
            this.truck.x,
            3.2,
            this.truck.z,
            `×${this.truck.comboMultiplier} DRIFT`,
            '#ffd166'
          );
        }
      }
    }

    // Snow spray roostertails off angled plow blade!
    if (this.truck.speed > 1.5 && (totalSnowCleared > 0.1 || this.truck.isDrifting)) {
      const sprayCount = Math.min(4, Math.ceil((totalSnowCleared * 0.8 + (this.truck.isDrifting ? 1.8 : 0))));
      for (let i = 0; i < sprayCount; i++) {
        const side = Math.random() > 0.3 ? 1 : -1;
        const speedScale = Math.min(1.6, this.truck.speed / 10);
        this.emitParticle(
          updatedBlade.x + rx * (Math.random() - 0.5) * stats.bladeWidth * 0.9,
          0.35 + Math.random() * 0.3,
          updatedBlade.z + rz * (Math.random() - 0.5) * stats.bladeWidth * 0.9,
          rx * side * (3.2 + Math.random() * 3.5) * speedScale - this.truck.vx * 0.2,
          2.2 + Math.random() * 2.8,
          rz * side * (3.2 + Math.random() * 3.5) * speedScale - this.truck.vz * 0.2,
          0.65 + Math.random() * 0.65,
          0.42 + Math.random() * 0.32,
          0
        );
      }
    }

    // Deep Snowdrift Mounds interaction (hitstop crunch + big snow burst + coins!)
    for (let i = 0; i < this.drifts.length; i++) {
      const dm = this.drifts[i];
      if (dm.cleared) {
        if (dm.scaleAnim > 0.01) {
          dm.scaleAnim = Math.max(0, dm.scaleAnim - dt * 6);
          dm.mesh.scale.setScalar(dm.scaleAnim);
          if (dm.scaleAnim === 0) dm.mesh.visible = false;
        }
        continue;
      }

      const dx = updatedBlade.x - dm.x;
      const dz = updatedBlade.z - dm.z;
      const hitR = dm.radius + stats.bladeWidth * 0.4;
      if (dx * dx + dz * dz <= hitR * hitR) {
        dm.cleared = true;
        stampSnowClear(this.snowGrid, dm.x, dm.z, 2.3, 1.4);
        const reward = Math.round(12 * this.truck.comboMultiplier * stats.bonusMultiplier);
        this.awardCoins(reward);
        addDriftComboPoints(this.truck, 8, stats.driftComboRate);
        this.hitstopTimer = 0.036; // Crisp tactile crunch!
        this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.34);
        this.sound.playSnowdriftCrunch();
        this.emitWorldPopup(dm.x, 2.2, dm.z, `+${reward}`, '#ffffff', 'Drift Burst');

        for (let p = 0; p < 16; p++) {
          const ang = (p / 16) * Math.PI * 2 + Math.random() * 0.3;
          const spd = 3.5 + Math.random() * 5.0;
          this.emitParticle(
            dm.x,
            0.6 + Math.random() * 0.5,
            dm.z,
            Math.cos(ang) * spd,
            3.2 + Math.random() * 4.0,
            Math.sin(ang) * spd,
            0.85 + Math.random() * 0.65,
            0.65 + Math.random() * 0.35,
            0
          );
        }
      }
    }

    // Gold Coin pickups with Golden Beacon magnet pull!
    const magnetSq = stats.magnetRadius * stats.magnetRadius;
    for (let i = 0; i < this.coinEntities.length; i++) {
      const c = this.coinEntities[i];
      if (c.collected) continue;
      const dx = this.truck.x - c.x;
      const dz = this.truck.z - c.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < magnetSq && dSq > 0.01) {
        const dist = Math.sqrt(dSq);
        const pull = (1 - dist / stats.magnetRadius) * 14 * dt;
        c.x += (dx / dist) * pull;
        c.z += (dz / dist) * pull;
        c.mesh.position.x = c.x;
        c.mesh.position.z = c.z;
      }
      if (dSq < 2.2 * 2.2) {
        c.collected = true;
        c.mesh.visible = false;
        const val = Math.round(15 * Math.min(3, Math.max(1, this.truck.comboMultiplier * 0.6)) * stats.bonusMultiplier);
        this.awardCoins(val);
        this.sound.playCoinPickup(this.truck.comboMultiplier);
        this.emitWorldPopup(c.x, 2.0, c.z, `+${val}`, '#ffd166');
        for (let p = 0; p < 7; p++) {
          this.emitParticle(
            c.x,
            1.1,
            c.z,
            (Math.random() - 0.5) * 4.5,
            2.2 + Math.random() * 3.0,
            (Math.random() - 0.5) * 4.5,
            0.55,
            0.42,
            1
          );
        }
      }
    }

    // Knockable playful Traffic Cones
    for (let i = 0; i < this.cones.length; i++) {
      const k = this.cones[i];
      if (k.hitCooldown > 0) k.hitCooldown -= dt;
      const dx = k.x - updatedBlade.x;
      const dz = k.z - updatedBlade.z;
      const hitR = 1.45;
      if (dx * dx + dz * dz < hitR * hitR && this.truck.speed > 1.2 && k.hitCooldown <= 0) {
        const dist = Math.max(0.1, Math.hypot(dx, dz));
        k.vx = (dx / dist) * Math.max(5, this.truck.speed * 0.85);
        k.vz = (dz / dist) * Math.max(5, this.truck.speed * 0.85);
        k.spin = (Math.random() - 0.5) * 14;
        k.tilt = 1.0;
        k.hitCooldown = 0.45;
        this.sound.playBump(0.28);
      }

      if (Math.abs(k.vx) > 0.05 || Math.abs(k.vz) > 0.05) {
        k.x += k.vx * dt;
        k.z += k.vz * dt;
        k.vx *= Math.exp(-3.4 * dt);
        k.vz *= Math.exp(-3.4 * dt);
        k.tilt *= Math.exp(-2.8 * dt);
        k.mesh.position.set(k.x, 0.08 + Math.abs(k.tilt) * 0.25, k.z);
        k.mesh.rotation.y += k.spin * dt;
        k.mesh.rotation.z = Math.sin(this.totalTime * 18) * k.tilt * 0.7;
      }
    }

    // Light ambient snowfall accumulation on higher shifts
    if (shift.snowfallRate > 0) {
      applyAmbientSnowfall(this.snowGrid, shift.snowfallRate * dt * 16, this.snowfallCursor, 80);
      this.snowfallCursor = (this.snowfallCursor + 80) % (GRID_SIZE * GRID_SIZE);
    }

    // Shift timer & outcome check
    this.shiftElapsed += dt;
    this.timeRemaining = Math.max(0, this.timeRemaining - dt);
    const clearedPct = getClearedPercent(this.snowGrid);
    const outcome = checkShiftOutcome(clearedPct, this.timeRemaining, shift);
    if (outcome !== 'ongoing') {
      this.shiftWon = outcome === 'victory';
      const shiftBonus = this.shiftWon ? Math.round(shift.bonusReward * stats.bonusMultiplier) : 0;
      if (this.shiftWon) {
        this.awardCoins(shiftBonus);
        this.sound.playVictory();
      } else {
        this.sound.playShiftOver();
      }
      this.finalScore = Math.round(
        clearedPct * 25 +
          this.totalEarnedThisShift * 10 +
          this.truck.maxCombo * 120 +
          this.timeRemaining * 15 +
          shiftBonus
      );
      if (this.finalScore > this.bestScore) {
        this.bestScore = this.finalScore;
        try {
          window.localStorage.setItem(BEST_SCORE_STORAGE_KEY, String(this.bestScore));
        } catch {
          // Ignore storage quota errors
        }
      }
      this.setPhase(this.shiftWon ? 'victory' : 'gameover');
      return;
    }

    // Sync Web Audio continuous loops
    this.sound.updateContinuous(
      this.truck.speed,
      snowUnder,
      this.truck.isDrifting,
      this.truck.boostTimer > 0
    );

    // Sync truck 3D transform & dirtied snow overlay
    this.plowTruck.root.position.set(this.truck.x, 0, this.truck.z);
    this.plowTruck.root.rotation.y = this.truck.angle;
    this.syncSnowOverlayTexture(false);
  }

  private updateParticlesAndAtmosphere(dt: number): void {
    // Chimney smoke puffs from chalets
    if (this.smokeEnabled) {
      this.chimneyTimer += dt;
      if (this.chimneyTimer >= 0.45 && this.town.chimneys.length > 0) {
        this.chimneyTimer = 0;
        const c = this.town.chimneys[Math.floor(Math.random() * this.town.chimneys.length)];
        this.emitParticle(
          c.x,
          c.y,
          c.z,
          0.35 + Math.random() * 0.35,
          1.1 + Math.random() * 0.5,
          -0.25 + (Math.random() - 0.5) * 0.3,
          1.25,
          2.6,
          2
        );
      }
    }

    // Update pooled instanced particles (zero allocations!)
    let dirty = false;
    for (let i = 0; i < this.maxParticles; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      dirty = true;
      p.age += dt;
      if (p.age >= p.maxAge) {
        p.active = false;
        this._scaleVec.set(0, 0, 0);
        this._mat4.compose(this._vec3.set(0, -20, 0), this._quat, this._scaleVec);
        this.particleMesh.setMatrixAt(i, this._mat4);
        continue;
      }

      if (p.kind === 2) {
        // Gentle rising smoke
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
      } else {
        // Gravity arc for snow spray & sparkles
        p.vy -= 11.5 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        if (p.y < 0.1) {
          p.y = 0.1;
          p.vy *= -0.25;
          p.vx *= 0.6;
          p.vz *= 0.6;
        }
      }

      const life = p.age / p.maxAge;
      const s = p.kind === 2 ? p.size * (0.6 + life * 1.15) * (1 - life * 0.5) : p.size * (1 - life * 0.85);
      this._scaleVec.setScalar(Math.max(0.01, s));
      this._mat4.compose(this._vec3.set(p.x, p.y, p.z), this._quat, this._scaleVec);
      this.particleMesh.setMatrixAt(i, this._mat4);
      this.particleMesh.setColorAt(i, p.kind === 1 ? this._colorGold : p.kind === 2 ? this._colorSmoke : this._colorSnow);
    }
    if (dirty) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    }

    // Falling snow flurries
    const arr = this.flakePos;
    for (let i = 0; i < this.flakeCount; i++) {
      const idx = i * 3;
      arr[idx + 1] -= this.flakeSpeed[i] * dt;
      arr[idx] += Math.sin(this.totalTime * 0.7 + i) * 0.65 * dt;
      if (arr[idx + 1] < 0) {
        arr[idx + 1] = 22 + Math.random() * 4;
        arr[idx] = (Math.random() - 0.5) * 84;
        arr[idx + 2] = (Math.random() - 0.5) * 84;
      }
    }
    (this.flakePoints.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;

    // Spin & bob collectible gold coins
    for (let i = 0; i < this.coinEntities.length; i++) {
      const c = this.coinEntities[i];
      if (c.collected) continue;
      c.mesh.rotation.y += dt * 2.6;
      c.mesh.position.y = c.baseY + Math.sin(this.totalTime * 3.1 + c.phase) * 0.16;
    }
  }

  private updateCamera(dt: number): void {
    const damp = 1 - Math.exp(-5.5 * dt);

    if (this.phase === 'title') {
      // Smooth atmospheric live-world camera tour framing the full Clock Tower spire & cozy alpine town!
      const orbitAngle = this.totalTime * 0.14 + 0.58;
      const dist = 42;
      this._camTargetPos.set(Math.sin(orbitAngle) * dist, 24.5, Math.cos(orbitAngle) * dist);
      this._camTargetLook.set(-1.5, 3.6, 1.5);
      this.camera.position.lerp(this._camTargetPos, 1 - Math.exp(-2.8 * dt));
      this._currentLook.lerp(this._camTargetLook, 1 - Math.exp(-2.8 * dt));
      this.camera.lookAt(this._currentLook);
      return;
    }

    // Damped isometric follow camera with gentle velocity look-ahead
    const lookAheadX = this.truck.vx * 0.28;
    const lookAheadZ = this.truck.vz * 0.28;
    const speedZoom = Math.min(4.2, this.truck.speed * 0.22);

    this._camTargetLook.set(this.truck.x + lookAheadX, 1.0, this.truck.z + lookAheadZ);
    this._camTargetPos.set(
      this.truck.x + lookAheadX + 18 + speedZoom * 0.6,
      21.5 + speedZoom * 0.8,
      this.truck.z + lookAheadZ + 20 + speedZoom * 0.6
    );

    this.camera.position.lerp(this._camTargetPos, damp);
    this._currentLook.lerp(this._camTargetLook, damp);

    // FOV kick on drift boost
    const targetFov = this.truck.boostTimer > 0 ? 33.5 : 30.0;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov += (targetFov - this.camera.fov) * (1 - Math.exp(-8 * dt));
      this.camera.updateProjectionMatrix();
    }

    // Decaying trauma^2 camera shake
    let shakeX = 0;
    let shakeY = 0;
    if (this.cameraTrauma > 0) {
      const mag = this.cameraTrauma * this.cameraTrauma * 0.72;
      shakeX = (Math.random() - 0.5) * 2 * mag;
      shakeY = (Math.random() - 0.5) * 2 * mag;
      this.cameraTrauma = Math.max(0, this.cameraTrauma - dt * 1.9);
    }

    this.camera.position.x += shakeX;
    this.camera.position.y += shakeY;
    this.camera.lookAt(this._currentLook);
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 85);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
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

  private tick = (): void => {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = (now - this.lastTimeMs) / 1000;
    this.lastTimeMs = now;
    const dt = Math.min(Math.max(rawDt, 0), 0.05);
    this.totalTime += dt;

    if (this.phase === 'playing') {
      if (this.hitstopTimer > 0) {
        this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      } else {
        this.updateSimulation(dt);
      }
    }

    // Visual-only updates run continuously even during title & hitstop
    this.plowTruck.updateVisuals(
      dt,
      this.totalTime,
      this.truck.wheelSpin,
      this.truck.steerAngle,
      this.truck.squashY,
      this.truck.rollAngle,
      this.truck.pitchAngle,
      this.truck.isDrifting || this.heldInput.backward || this.touchInput.backward,
      this.truck.boostTimer > 0,
      this.upgrades.salt
    );
    this.updateParticlesAndAtmosphere(dt);
    this.updateCamera(dt);

    // Subtle warm pulse on garage rooftop sign
    this.town.garageSignMat.emissiveIntensity = 1.3 + Math.sin(this.totalTime * 3.0) * 0.35;

    this.renderer.render(this.scene, this.camera);

    if (this.phase === 'playing') {
      this.pushHud(false);
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    document.removeEventListener('visibilitychange', this.handleBlur);
    this.resizeObserver.disconnect();
    this.sound.dispose();
    this.snowOverlayTex.dispose();
    this.plowTruck.dispose();
    this.town.dispose();
    this.textures.dispose();
    this.propDisposables.forEach((d) => d.dispose());
    this.renderer.dispose();
  }
}
