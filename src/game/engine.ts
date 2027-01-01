import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { AudioEngine } from './audio';
import {
  createCassettePickup,
  createCharacter,
  createContactShadowTexture,
  createFuelCan,
  createGroundTexture,
  createInstancedTrees,
  createJeep,
  createLorry,
  createLorryBannerTexture,
  createMedicineCrate,
  createRainSystem,
  createTeaStallBuilding,
  createWetRoadTexture,
  type CharacterRig,
  type LorryRig,
} from './models';
import { getDifficultyMultipliers } from './save';
import { CASSETTES, CHAPTERS, CHAPTER_CUTSCENES, DIALOGUES } from './strings';
import type {
  CameraMode,
  ChapterId,
  ChapterSummaryData,
  CheckpointData,
  CutsceneDefinition,
  DialogueChoice,
  DialogueScene,
  EndingId,
  EndingResult,
  GameSettings,
  GameplayMode,
  HudSnapshot,
  LocalizedLine,
  QualityTier,
  ScreenMode,
} from './types';

export interface VirtualInput {
  moveX: number; // -1..1
  moveY: number; // -1..1 (forward positive)
  cameraX: number; // -1..1
  sprint: boolean;
  crouch: boolean;
  actionPressed: boolean;
  hornPressed: boolean;
  cassettePressed: boolean;
}

interface InteractableItem {
  id: string;
  pos: THREE.Vector3;
  radius: number;
  labelEn: string;
  labelTa: string;
  done: boolean;
  mesh?: THREE.Object3D;
  kind: 'crate' | 'lorry_load' | 'npc' | 'cassette' | 'wrench' | 'repair' | 'switch' | 'winch' | 'village';
  cassetteId?: number;
  dialogueKey?: string;
}

interface GuardActor {
  rig: CharacterRig;
  waypoints: THREE.Vector3[];
  wpIndex: number;
  pos: THREE.Vector3;
  yaw: number;
  alert: number; // 0..1
  distractTarget: THREE.Vector3 | null;
  distractTimer: number;
  stunTimer: number;
}

interface RoadHazard {
  mesh: THREE.Object3D;
  z: number;
  x: number;
  radius: number;
  kind: 'log' | 'barrel' | 'puddle' | 'boulder' | 'fuel' | 'cassette';
  hit: boolean;
  fallSpeed?: number;
  baseX?: number;
}

interface EngineCallbacks {
  onHudUpdate: (snap: HudSnapshot) => void;
  onChapterComplete: (summary: ChapterSummaryData, checkpoint: CheckpointData) => void;
  onGameOver: (reason: 'damage' | 'fuel' | 'time' | 'caught' | 'medicine') => void;
  onEnding: (result: EndingResult, checkpoint: CheckpointData) => void;
  onPauseRequest: () => void;
  onCheckpointSave: (cp: CheckpointData) => void;
}

// Pre-allocated math helpers for zero GC inside tick loop
const _camPos = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _tmpV = new THREE.Vector3();
const _tmpV2 = new THREE.Vector3();

function roadCurveX(chapter: ChapterId, z: number): number {
  const d = Math.max(0, -z);
  if (chapter === 2) {
    return Math.sin(d * 0.015) * 9.5 + Math.sin(d * 0.032) * 3.0;
  }
  if (chapter === 5) {
    // Dramatic hairpin bends for Ghat Road
    return Math.sin(d * 0.028) * 16.5;
  }
  return 0;
}

function roadElevationY(chapter: ChapterId, z: number): number {
  const d = Math.max(0, -z);
  if (chapter === 5) {
    return d * 0.045;
  }
  return 0;
}

export class PrisonersJourneyEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private audio: AudioEngine;
  private settings: GameSettings;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private maxAniso: number;

  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private lightningLight: THREE.DirectionalLight;

  private roadTex: THREE.CanvasTexture;
  private bannerTex: THREE.CanvasTexture;
  private grassTex: THREE.CanvasTexture;
  private shadowTex: THREE.CanvasTexture;

  private rainSystem: ReturnType<typeof createRainSystem> | null = null;
  private worldGroup: THREE.Group;

  private frameId = 0;
  private disposed = false;
  private lastTime = 0;
  private elapsed = 0;
  private hudEmitAccum = 0;

  // Game & screen state
  private screen: ScreenMode = 'title';
  private mode: GameplayMode = 'cutscene';
  private chapter: ChapterId = 1;

  // Player stats
  private fuel = 100;
  private damage = 0;
  private medicine = 100;
  private timeLeft = 420;
  private trust = 60;
  private collectedCassettes = new Set<number>();
  private cassettesStartOfChapter = 0;
  private choicesMade = 0;

  // Active actors
  private lorry: LorryRig | null = null;
  private vetri: CharacterRig | null = null;
  private selvi: CharacterRig | null = null;
  private murugesan: CharacterRig | null = null;
  private durai: CharacterRig | null = null;
  private duraiJeep: THREE.Group | null = null;
  private gateBar: THREE.Mesh | null = null;
  private bridgePlanks: THREE.Mesh[] = [];
  private winchHandles: THREE.Object3D[] = [];
  private guards: GuardActor[] = [];
  private hazards: RoadHazard[] = [];
  private interactables: InteractableItem[] = [];
  private obstacleBoxes: { minX: number; maxX: number; minZ: number; maxZ: number }[] = [];

  // Chapter-local flags
  private carriedCrate = false;
  private cratesLoaded = 0;
  private hasWrench = false;
  private lorryRepaired = false;
  private talkedMurugesan = false;
  private talkedSelvi = false;
  private gateOpen = false;
  private winchesDone = 0;
  private finishZ = -420;
  private pebbleMesh: THREE.Mesh | null = null;
  private pebbleTimer = 0;

  // Vehicle & player kinematics
  private playerPos = new THREE.Vector3(0, 0, 4);
  private playerYaw = 0;
  private walkPhase = 0;
  private stepAccum = 0;
  private camYaw = 0;
  private crouching = false;
  private stealthAlert = 0;

  private lorryZ = 0;
  private lorryXOffset = 0;
  private lorrySpeed = 0;
  private prevLorrySpeed = 0;
  private lorrySteer = 0;
  private wheelSpin = 0;
  private suspY = 0;
  private suspVelY = 0;
  private suspPitch = 0;
  private suspRoll = 0;
  private cameraMode: CameraMode = 'chase';
  private chaseZ = 22;
  private chaseDistance = 22;

  // FX timers
  private lightningTimer = 7;
  private lightningFlash = 0;
  private damageFlash = 0;
  private hornTimer = 0;
  private fadeOpacity = 0;
  private cassetteToast: HudSnapshot['cassetteToast'] = null;
  private cassetteToastTimer = 0;
  private hitCooldown = 0;

  // Cutscene & Dialogue
  private activeCutscene: CutsceneDefinition | null = null;
  private cutsceneShotIdx = 0;
  private cutsceneShotTime = 0;
  private cutsceneCallback: (() => void) | null = null;
  private activeDialogue: DialogueScene | null = null;
  private activeDialogueIndex = 0;
  private dialogueShowChoices = false;

  // Inputs
  private keys = new Set<string>();
  private virtualInput: VirtualInput = {
    moveX: 0,
    moveY: 0,
    cameraX: 0,
    sprint: false,
    crouch: false,
    actionPressed: false,
    hornPressed: false,
    cassettePressed: false,
  };
  private dragActive = false;
  private lastDragX = 0;
  private prevGamepadPause = false;
  private prevGamepadAction = false;
  private prevGamepadHorn = false;
  private prevGamepadTape = false;
  private prevGamepadCam = false;
  private contextLost = false;
  private qualityDirty = false;
  private isTouchDevice = false;

  constructor(container: HTMLElement, settings: GameSettings, audio: AudioEngine, callbacks: EngineCallbacks) {
    this.container = container;
    this.settings = settings;
    this.audio = audio;
    this.callbacks = callbacks;
    this.isTouchDevice =
      typeof window !== 'undefined' &&
      ('ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth < 820);

    // Detect software WebGL strictly for rendering cost / pacing
    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const gpu = String(probe.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && settings.quality !== 'low',
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer = renderer;
    this.maxAniso = renderer.capabilities.getMaxAnisotropy();

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x071224);
    scene.fog = new THREE.FogExp2(0x09172d, 0.017);
    this.scene = scene;

    // Zero-dependency PBR studio reflections via RoomEnvironment
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      58,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.2,
      240,
    );
    this.camera = camera;

    // Balanced monsoon night lighting rig
    this.hemiLight = new THREE.HemisphereLight(0x5b82b8, 0x1e2631, 0.9);
    scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0x9bc4f0, 1.35);
    this.sunLight.position.set(18, 34, 22);
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.sunLight.shadow.camera.left = -28;
    this.sunLight.shadow.camera.right = 28;
    this.sunLight.shadow.camera.top = 28;
    this.sunLight.shadow.camera.bottom = -28;
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 95;
    scene.add(this.sunLight);
    scene.add(this.sunLight.target);

    this.lightningLight = new THREE.DirectionalLight(0xdbeafe, 0);
    this.lightningLight.position.set(-20, 40, -15);
    scene.add(this.lightningLight);

    this.worldGroup = new THREE.Group();
    scene.add(this.worldGroup);

    // Shared procedural textures
    this.roadTex = createWetRoadTexture(this.maxAniso);
    this.bannerTex = createLorryBannerTexture(this.maxAniso);
    this.grassTex = createGroundTexture('#13222b', this.maxAniso);
    this.shadowTex = createContactShadowTexture();

    this.applyQualitySettings();
    this.container.appendChild(renderer.domElement);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';

    this.bindEvents();
    this.buildTitleScene();

    if (!this.isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    this.lastTime = performance.now();
    this.scheduleNextFrame();
  }

  private applyQualitySettings(): void {
    const q: QualityTier = this.settings.quality;
    const w = Math.max(1, this.container.clientWidth || window.innerWidth);
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);

    const targetDpr = this.isSoftwareGl
      ? 1
      : q === 'low'
        ? Math.min(window.devicePixelRatio || 1, 0.85)
        : q === 'medium'
          ? Math.min(window.devicePixelRatio || 1, 1.25)
          : Math.min(window.devicePixelRatio || 1, 2.0);

    this.renderer.setPixelRatio(targetDpr);
    this.renderer.setSize(w, h, false);

    const shadowsOn = !this.isSoftwareGl && q !== 'low';
    this.renderer.shadowMap.enabled = shadowsOn;
    this.sunLight.castShadow = shadowsOn;
    const mapSize = q === 'high' ? 2048 : 1024;
    if (this.sunLight.shadow.mapSize.width !== mapSize) {
      this.sunLight.shadow.mapSize.set(mapSize, mapSize);
      this.sunLight.shadow.map?.dispose();
      this.sunLight.shadow.map = null;
    }

    this.camera.far = q === 'low' ? 110 : q === 'medium' ? 175 : 240;
    this.camera.updateProjectionMatrix();

    // Rebuild rain particle density
    if (this.rainSystem) {
      this.scene.remove(this.rainSystem.mesh);
      this.rainSystem.mesh.geometry.dispose();
      (this.rainSystem.mesh.material as THREE.Material).dispose();
      this.rainSystem = null;
    }
    const rainCount = q === 'low' ? 160 : q === 'medium' ? 320 : 540;
    this.rainSystem = createRainSystem(rainCount);
    this.scene.add(this.rainSystem.mesh);
    this.qualityDirty = false;
  }

  public updateSettings(next: GameSettings): void {
    const qChanged = next.quality !== this.settings.quality;
    this.settings = next;
    this.audio.setVolumes(next.musicVolume, next.sfxVolume, next.muted);
    if (qChanged) {
      this.qualityDirty = true;
    }
  }

  public setVirtualInput(input: Partial<VirtualInput>): void {
    Object.assign(this.virtualInput, input);
  }

  public setScreen(screen: ScreenMode): void {
    this.screen = screen;
    if (screen === 'title') {
      this.audio.setEngine(false, 0);
      this.audio.setRainLevel(0.65);
      this.audio.setTheme('menu');
      this.buildTitleScene();
    } else if (screen === 'paused') {
      this.audio.setEngine(false, 0);
    }
  }

  public startChapter(chapter: ChapterId, checkpoint: CheckpointData): void {
    this.audio.unlock();
    this.chapter = chapter;
    this.fuel = Math.max(25, checkpoint.fuel);
    this.damage = Math.min(80, checkpoint.damage);
    this.medicine = Math.max(40, checkpoint.medicine);
    this.trust = checkpoint.trust;
    this.collectedCassettes = new Set(checkpoint.cassettes);
    this.cassettesStartOfChapter = this.collectedCassettes.size;
    this.choicesMade = 0;

    // Give generous fresh dawn budget if arriving on late chapters low on time
    const chapterFloorTime: Record<ChapterId, number> = {
      1: 420,
      2: 360,
      3: 320,
      4: 280,
      5: 250,
      6: 195,
    };
    this.timeLeft = Math.max(checkpoint.timeLeft, chapterFloorTime[chapter]);

    this.screen = 'playing';
    this.activeDialogue = null;
    this.dialogueShowChoices = false;
    this.damageFlash = 0;
    this.hitCooldown = 0;

    this.loadChapterWorld(chapter);
    this.playCutscene(CHAPTER_CUTSCENES[chapter].intro, () => {
      this.mode = chapter === 2 || chapter === 5 ? 'driving' : 'on_foot';
      this.audio.setTheme(chapter === 5 ? 'chase' : chapter === 2 ? 'drive' : chapter === 4 ? 'chase' : 'emotion');
      this.audio.setRainLevel(chapter === 6 ? 0.25 : 0.8);
      this.emitHud();
    });
  }

  public skipCutscene(): void {
    if (this.mode !== 'cutscene' || !this.activeCutscene) return;
    const cb = this.cutsceneCallback;
    this.activeCutscene = null;
    this.cutsceneCallback = null;
    this.fadeOpacity = 0;
    if (cb) cb();
    this.emitHud();
  }

  public advanceDialogue(): void {
    if (this.mode !== 'dialogue' || !this.activeDialogue) return;
    if (this.dialogueShowChoices) return;
    if (this.activeDialogueIndex < this.activeDialogue.lines.length - 1) {
      this.activeDialogueIndex += 1;
      this.emitHud();
      return;
    }
    if (this.activeDialogue.choices && this.activeDialogue.choices.length > 0) {
      this.dialogueShowChoices = true;
      this.emitHud();
      return;
    }
    this.closeDialogue();
  }

  public selectDialogueChoice(choice: DialogueChoice): void {
    if (this.mode !== 'dialogue' || !this.activeDialogue) return;
    this.trust = THREE.MathUtils.clamp(this.trust + choice.trustDelta, 0, 100);
    if (choice.medicineDelta) {
      this.medicine = THREE.MathUtils.clamp(this.medicine + choice.medicineDelta, 0, 100);
    }
    if (choice.timeDelta) {
      this.timeLeft = Math.max(15, this.timeLeft + choice.timeDelta);
    }
    this.choicesMade += 1;
    this.audio.playPickup();
    this.dialogueShowChoices = false;
    this.activeDialogue = {
      id: `${this.activeDialogue.id}_reply`,
      lines: [choice.reply],
    };
    this.activeDialogueIndex = 0;
    this.emitHud();
  }

  private closeDialogue(): void {
    this.activeDialogue = null;
    this.dialogueShowChoices = false;
    this.mode = this.chapter === 2 || this.chapter === 5 ? 'driving' : 'on_foot';
    if (this.chapter === 3 && this.lorryRepaired && this.talkedMurugesan && this.talkedSelvi) {
      this.completeChapter();
    }
    this.emitHud();
  }

  public triggerAction(): void {
    this.audio.unlock();
    if (this.screen !== 'playing') return;
    if (this.mode === 'cutscene') {
      this.skipCutscene();
      return;
    }
    if (this.mode === 'dialogue') {
      this.advanceDialogue();
      return;
    }
    if (this.mode === 'on_foot') {
      this.tryInteract();
    }
  }

  public triggerHorn(): void {
    this.audio.unlock();
    if (this.screen !== 'playing') return;
    if (this.mode === 'driving') {
      this.hornTimer = 0.55;
      this.audio.playHorn();
      // Horn startles Durai back slightly in chase chapter
      if (this.chapter === 5 && this.chaseDistance < 28) {
        this.chaseDistance = Math.min(48, this.chaseDistance + 5.5);
        this.chaseZ = this.lorryZ + this.chaseDistance;
      }
      // Horn clears nearby loose barrels slightly
      for (const h of this.hazards) {
        if (!h.hit && h.kind === 'barrel' && h.z < this.lorryZ && h.z > this.lorryZ - 26) {
          h.x += h.x >= this.lorryXOffset ? 2.2 : -2.2;
          h.mesh.position.x = roadCurveX(this.chapter, h.z) + h.x;
        }
      }
    } else if (this.mode === 'on_foot' && this.chapter === 4) {
      // Toss a distracting stone ahead of Vetri
      this.audio.playPebble();
      const tx = this.playerPos.x - Math.sin(this.playerYaw) * 9.5;
      const tz = this.playerPos.z - Math.cos(this.playerYaw) * 9.5;
      if (this.pebbleMesh) {
        this.pebbleMesh.position.set(tx, 0.25, tz);
        this.pebbleMesh.visible = true;
        this.pebbleTimer = 2.6;
      }
      for (const g of this.guards) {
        if (g.pos.distanceTo(new THREE.Vector3(tx, 0, tz)) < 18) {
          g.distractTarget = new THREE.Vector3(tx, 0, tz);
          g.distractTimer = 4.5;
        }
      }
    }
  }

  public playLatestCassette(): void {
    this.audio.unlock();
    const list = Array.from(this.collectedCassettes).sort((a, b) => b - a);
    const id = list[0] ?? 1;
    const meta = CASSETTES.find((c) => c.id === id) ?? CASSETTES[0];
    this.audio.playCassette();
    this.cassetteToast = {
      id: meta.id,
      title: meta.title,
      tamil: meta.line.tamil,
      english: meta.line.english,
    };
    this.cassetteToastTimer = 6.2;
    this.emitHud();
  }

  public toggleCrouch(): void {
    if (this.mode === 'on_foot') {
      this.crouching = !this.crouching;
      this.emitHud();
    }
  }

  private clearWorld(): void {
    while (this.worldGroup.children.length > 0) {
      const child = this.worldGroup.children[0];
      this.worldGroup.remove(child);
      child.traverse((node) => {
        if (node instanceof THREE.Mesh) {
          node.geometry.dispose();
          const mat = node.material;
          if (Array.isArray(mat)) {
            mat.forEach((m) => m.dispose());
          } else if (mat) {
            mat.dispose();
          }
        }
      });
    }
    this.lorry = null;
    this.vetri = null;
    this.selvi = null;
    this.murugesan = null;
    this.durai = null;
    this.duraiJeep = null;
    this.gateBar = null;
    this.bridgePlanks = [];
    this.winchHandles = [];
    this.guards = [];
    this.hazards = [];
    this.interactables = [];
    this.obstacleBoxes = [];
    this.pebbleMesh = null;
  }

  private setAtmosphere(dawnBlend: number): void {
    // 0 = monsoon night blue, 1 = golden Tamil Nadu dawn
    const bg = new THREE.Color(0x071224).lerp(new THREE.Color(0xe59247), dawnBlend);
    const fogCol = new THREE.Color(0x0a1a33).lerp(new THREE.Color(0xf0b169), dawnBlend);
    this.scene.background = bg;
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(fogCol);
      const baseDensity = this.settings.quality === 'low' ? 0.025 : this.settings.quality === 'medium' ? 0.019 : 0.014;
      this.scene.fog.density = THREE.MathUtils.lerp(baseDensity, baseDensity * 0.65, dawnBlend);
    }
    this.hemiLight.color.setHex(0x638cc9).lerp(new THREE.Color(0xffdba8), dawnBlend);
    this.hemiLight.groundColor.setHex(0x16202c).lerp(new THREE.Color(0x523a2c), dawnBlend);
    this.hemiLight.intensity = THREE.MathUtils.lerp(0.9, 1.45, dawnBlend);
    this.sunLight.color.setHex(0x9bc4f0).lerp(new THREE.Color(0xffcf86), dawnBlend);
    this.sunLight.intensity = THREE.MathUtils.lerp(1.3, 2.5, dawnBlend);
  }

  private buildTitleScene(): void {
    this.clearWorld();
    this.setAtmosphere(0.06);
    this.mode = 'cutscene';
    this.activeCutscene = null;

    // Wet ground & highway stretch
    const roadMat = new THREE.MeshStandardMaterial({
      map: this.roadTex.clone(),
      roughness: 0.28,
      metalness: 0.22,
    });
    roadMat.map!.repeat.set(1, 14);
    roadMat.map!.needsUpdate = true;

    const road = new THREE.Mesh(new THREE.PlaneGeometry(11, 160), roadMat);
    road.rotation.x = -Math.PI / 2;
    road.receiveShadow = true;
    this.worldGroup.add(road);

    const groundMat = new THREE.MeshStandardMaterial({ map: this.grassTex, roughness: 0.92 });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(220, 220), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.04;
    this.worldGroup.add(ground);

    // Distant stylized Western Ghats ridges
    const hillMat = new THREE.MeshStandardMaterial({ color: 0x0c1b30, roughness: 0.96 });
    for (let i = 0; i < 10; i++) {
      const h = new THREE.Mesh(new THREE.ConeGeometry(28 + (i % 3) * 14, 34 + (i % 4) * 10, 6), hillMat);
      h.position.set(-70 + i * 16, 12, -75 - (i % 3) * 12);
      this.worldGroup.add(h);
    }

    // Lorry centerpiece idling in the rain
    const lorry = createLorry(this.bannerTex, this.shadowTex, !this.isSoftwareGl && this.settings.quality !== 'low');
    lorry.group.position.set(0, 0, 0);
    lorry.group.rotation.y = 0.25;
    this.worldGroup.add(lorry.group);
    this.lorry = lorry;

    // Tea stall glowing warmly in background
    const stall = createTeaStallBuilding();
    stall.position.set(-9.5, 0, -14);
    stall.rotation.y = 0.65;
    this.worldGroup.add(stall);

    // Roadside instanced trees
    const treePlacements: { x: number; y: number; z: number; s: number }[] = [];
    for (let i = 0; i < 36; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      treePlacements.push({
        x: side * (11 + (i % 5) * 4.2),
        y: 0,
        z: 20 - Math.floor(i / 2) * 5.2,
        s: 0.85 + (i % 4) * 0.2,
      });
    }
    this.worldGroup.add(createInstancedTrees(treePlacements.length, treePlacements));

    // Roadside amber warning lantern post
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.14, 4.8, 6),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7 }),
    );
    post.position.set(6.2, 2.4, -5);
    this.worldGroup.add(post);
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xfde68a }),
    );
    bulb.position.set(5.4, 4.65, -5);
    this.worldGroup.add(bulb);
    const postLight = new THREE.PointLight(0xffcf70, 14, 18, 1.8);
    postLight.position.set(5.4, 4.5, -5);
    this.worldGroup.add(postLight);
  }

  private loadChapterWorld(ch: ChapterId): void {
    this.clearWorld();
    this.carriedCrate = false;
    this.cratesLoaded = 0;
    this.hasWrench = false;
    this.lorryRepaired = false;
    this.talkedMurugesan = false;
    this.talkedSelvi = false;
    this.gateOpen = false;
    this.winchesDone = 0;
    this.crouching = false;
    this.stealthAlert = 0;
    this.lorryZ = 0;
    this.lorryXOffset = 0;
    this.lorrySpeed = 0;
    this.lorrySteer = 0;
    this.wheelSpin = 0;
    this.camYaw = 0;

    if (ch === 1) this.buildChapter1Depot();
    else if (ch === 2) this.buildChapter2Highway();
    else if (ch === 3) this.buildChapter3TeaStall();
    else if (ch === 4) this.buildChapter4Blockade();
    else if (ch === 5) this.buildChapter5GhatRoad();
    else this.buildChapter6BrokenBridge();
  }

  private addSharedOutdoorGround(color = 0x101d28): void {
    const g = new THREE.Mesh(
      new THREE.PlaneGeometry(240, 240),
      new THREE.MeshStandardMaterial({ color, roughness: 0.94 }),
    );
    g.rotation.x = -Math.PI / 2;
    g.position.y = -0.04;
    g.receiveShadow = true;
    this.worldGroup.add(g);

    const trees: { x: number; y: number; z: number; s: number }[] = [];
    for (let i = 0; i < 40; i++) {
      const angle = (i / 40) * Math.PI * 2;
      const dist = 24 + (i % 4) * 7;
      trees.push({ x: Math.cos(angle) * dist, y: 0, z: Math.sin(angle) * dist, s: 0.9 + (i % 3) * 0.25 });
    }
    this.worldGroup.add(createInstancedTrees(trees.length, trees));
  }

  private buildChapter1Depot(): void {
    this.setAtmosphere(0.02);
    this.addSharedOutdoorGround(0x0f1b27);

    // Wet depot concrete apron
    const pad = new THREE.Mesh(
      new THREE.PlaneGeometry(34, 30),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.12 }),
    );
    pad.rotation.x = -Math.PI / 2;
    pad.receiveShadow = true;
    this.worldGroup.add(pad);

    // Tin depot shed back-right
    const shedWall = new THREE.Mesh(
      new THREE.BoxGeometry(14, 4.8, 0.5),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85 }),
    );
    shedWall.position.set(0, 2.4, -10.5);
    this.worldGroup.add(shedWall);
    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(16, 0.22, 8.2),
      new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.55, metalness: 0.45 }),
    );
    roof.position.set(0, 4.9, -7);
    roof.rotation.x = 0.08;
    this.worldGroup.add(roof);
    [-6.5, 6.5].forEach((px) => {
      const col = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 4.8, 0.32),
        new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.6 }),
      );
      col.position.set(px, 2.4, -3.5);
      this.worldGroup.add(col);
    });
    const tube = new THREE.Mesh(
      new THREE.BoxGeometry(6, 0.14, 0.18),
      new THREE.MeshBasicMaterial({ color: 0xe0f2fe }),
    );
    tube.position.set(0, 4.35, -6);
    this.worldGroup.add(tube);
    const depotLight = new THREE.PointLight(0xd9f0ff, 22, 28, 1.5);
    depotLight.position.set(0, 4.1, -5.5);
    this.worldGroup.add(depotLight);

    // Lorry parked at center-left
    const lorry = createLorry(this.bannerTex, this.shadowTex, !this.isSoftwareGl && this.settings.quality !== 'low');
    lorry.group.position.set(-1.5, 0, -1.5);
    lorry.cratesOnBed.forEach((c) => {
      c.visible = false;
    });
    this.worldGroup.add(lorry.group);
    this.lorry = lorry;

    // Vetri & Selvi
    this.vetri = createCharacter('vetri', this.shadowTex);
    this.playerPos.set(1.8, 0, 5.2);
    this.playerYaw = 0.2;
    this.vetri.group.position.copy(this.playerPos);
    this.worldGroup.add(this.vetri.group);

    this.selvi = createCharacter('selvi', this.shadowTex);
    this.selvi.group.position.set(-4.2, 0, 2.2);
    this.selvi.group.rotation.y = 1.1;
    this.worldGroup.add(this.selvi.group);

    // Rear loading marker on lorry
    this.interactables.push({
      id: 'load_lorry',
      pos: new THREE.Vector3(-1.5, 0, 2.8),
      radius: 2.7,
      labelEn: 'Load crate into lorry',
      labelTa: 'பெட்டியை லாரியில் ஏற்று',
      done: false,
      kind: 'lorry_load',
    });

    this.interactables.push({
      id: 'talk_selvi_depot',
      pos: this.selvi.group.position.clone(),
      radius: 2.4,
      labelEn: 'Talk to Selvi',
      labelTa: 'செல்வியிடம் பேசு',
      done: false,
      kind: 'npc',
      dialogueKey: 'selvi_depot',
    });

    // 3 Medicine crates under depot shed
    const crateCoords: [number, number][] = [
      [4.5, -5.8],
      [-5.2, -5.8],
      [4.8, 2.4],
    ];
    crateCoords.forEach(([cx, cz], idx) => {
      const m = createMedicineCrate(true);
      m.position.set(cx, 0, cz);
      this.worldGroup.add(m);
      this.interactables.push({
        id: `crate_${idx}`,
        pos: new THREE.Vector3(cx, 0, cz),
        radius: 2.3,
        labelEn: 'Pick up medicine crate',
        labelTa: 'மருந்துப் பெட்டியை எடு',
        done: false,
        mesh: m,
        kind: 'crate',
      });
    });

    // Cassette #1 tucked by the shed pillar
    if (!this.collectedCassettes.has(1)) {
      const cas = createCassettePickup();
      cas.position.set(7.5, 0, -5.2);
      this.worldGroup.add(cas);
      this.interactables.push({
        id: 'cassette_1',
        pos: new THREE.Vector3(7.5, 0, -5.2),
        radius: 2.2,
        labelEn: "Collect Kayal's Cassette",
        labelTa: 'கயலின் கேஸட்டை எடு',
        done: false,
        mesh: cas,
        kind: 'cassette',
        cassetteId: 1,
      });
    }
  }

  private buildDrivingRoad(chapter: ChapterId, length: number): void {
    this.finishZ = -length;
    const isGhat = chapter === 5;
    this.setAtmosphere(isGhat ? 0.14 : 0.0);

    // Build curved road ribbon segments
    const segLen = 12;
    const steps = Math.ceil(length / segLen) + 6;
    const roadMat = new THREE.MeshStandardMaterial({
      map: this.roadTex,
      roughness: 0.25,
      metalness: 0.2,
    });
    const cliffMat = new THREE.MeshStandardMaterial({ color: 0x162230, roughness: 0.96 });
    const railMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.6 });
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.75 });
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfde68a });

    const treePositions: { x: number; y: number; z: number; s: number }[] = [];

    for (let i = -2; i < steps; i++) {
      const z0 = -i * segLen;
      const z1 = -(i + 1) * segLen;
      const x0 = roadCurveX(chapter, z0);
      const x1 = roadCurveX(chapter, z1);
      const y0 = roadElevationY(chapter, z0);
      const y1 = roadElevationY(chapter, z1);

      const midX = (x0 + x1) * 0.5;
      const midZ = (z0 + z1) * 0.5;
      const midY = (y0 + y1) * 0.5;
      const angle = Math.atan2(x1 - x0, z1 - z0);
      const pitch = Math.atan2(y1 - y0, Math.hypot(x1 - x0, z1 - z0));

      const seg = new THREE.Mesh(new THREE.PlaneGeometry(11.6, segLen + 0.8), roadMat);
      seg.rotation.order = 'YXZ';
      seg.rotation.y = angle;
      seg.rotation.x = -Math.PI / 2 - pitch;
      seg.position.set(midX, midY, midZ);
      seg.receiveShadow = true;
      this.worldGroup.add(seg);

      // Shoulders / ground skirts
      const skirt = new THREE.Mesh(new THREE.PlaneGeometry(90, segLen + 1.2), cliffMat);
      skirt.rotation.x = -Math.PI / 2;
      skirt.position.set(midX, midY - 0.12, midZ);
      this.worldGroup.add(skirt);

      if (isGhat) {
        // Steep mountain cliff wall on right, guardrail on valley drop left
        const wall = new THREE.Mesh(new THREE.BoxGeometry(6, 12, segLen + 1), cliffMat);
        wall.position.set(midX + 9.8, midY + 5.2, midZ);
        this.worldGroup.add(wall);

        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.9, segLen * 0.85), railMat);
        rail.rotation.y = angle;
        rail.position.set(midX - 5.9, midY + 0.45, midZ);
        this.worldGroup.add(rail);
      } else {
        treePositions.push({ x: midX - 10 - (i % 3) * 3, y: midY, z: midZ, s: 0.95 + (i % 4) * 0.2 });
        treePositions.push({ x: midX + 10 + ((i + 1) % 3) * 3, y: midY, z: midZ, s: 0.9 + (i % 3) * 0.25 });
      }

      if (i > 0 && i % 4 === 0) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 5.2, 6), poleMat);
        const side = i % 8 === 0 ? -6.4 : 6.4;
        pole.position.set(midX + side, midY + 2.6, midZ);
        this.worldGroup.add(pole);
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 6, 6), bulbMat);
        bulb.position.set(midX + side * 0.88, midY + 5.0, midZ);
        this.worldGroup.add(bulb);
      }
    }

    if (treePositions.length > 0) {
      this.worldGroup.add(createInstancedTrees(treePositions.length, treePositions));
    }

    // Finish landmark
    const finishX = roadCurveX(chapter, this.finishZ);
    const finishY = roadElevationY(chapter, this.finishZ);
    if (chapter === 2) {
      const stall = createTeaStallBuilding();
      stall.position.set(finishX - 8.5, finishY, this.finishZ - 6);
      stall.rotation.y = 1.2;
      this.worldGroup.add(stall);
    } else {
      // Bridge gate lanterns ahead
      const archL = new THREE.Mesh(new THREE.BoxGeometry(1.2, 6, 1.2), railMat);
      archL.position.set(finishX - 6, finishY + 3, this.finishZ);
      this.worldGroup.add(archL);
      const archR = archL.clone();
      archR.position.x = finishX + 6;
      this.worldGroup.add(archR);
      const cross = new THREE.Mesh(new THREE.BoxGeometry(13.5, 0.9, 1.2), railMat);
      cross.position.set(finishX, finishY + 5.8, this.finishZ);
      this.worldGroup.add(cross);
    }

    // Place Lorry
    const lorry = createLorry(this.bannerTex, this.shadowTex, !this.isSoftwareGl && this.settings.quality !== 'low');
    lorry.group.position.set(0, 0, 0);
    this.worldGroup.add(lorry.group);
    this.lorry = lorry;
    this.lorrySpeed = 12;

    // Place hazards & fuel & cassette
    const logMat = new THREE.MeshStandardMaterial({ color: 0x5c3d2e, roughness: 0.9 });
    const barrelMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.55, metalness: 0.3 });
    const puddleMat = new THREE.MeshStandardMaterial({
      color: 0x1e40af,
      roughness: 0.08,
      metalness: 0.55,
      transparent: true,
      opacity: 0.72,
    });
    const boulderMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.92 });

    const spacing = isGhat ? 22 : 24;
    let idx = 0;
    for (let z = -34; z > -length + 28; z -= spacing) {
      idx++;
      const cx = roadCurveX(chapter, z);
      const cy = roadElevationY(chapter, z);
      const laneOffset = ((idx * 37) % 3 - 1) * 3.0;

      if (idx % 4 === 0) {
        const fuel = createFuelCan();
        fuel.position.set(cx + laneOffset, cy, z);
        this.worldGroup.add(fuel);
        this.hazards.push({ mesh: fuel, z, x: laneOffset, radius: 2.1, kind: 'fuel', hit: false });
      } else if (isGhat && idx % 3 === 1) {
        const boulder = new THREE.Mesh(new THREE.DodecahedronGeometry(1.15, 0), boulderMat);
        boulder.position.set(cx + 5.8, cy + 1.15, z);
        this.worldGroup.add(boulder);
        this.hazards.push({
          mesh: boulder,
          z,
          x: laneOffset,
          baseX: 5.5,
          radius: 1.75,
          kind: 'boulder',
          hit: false,
          fallSpeed: 2.2 + (idx % 3) * 0.6,
        });
      } else if (idx % 3 === 0) {
        const log = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.52, 3.8, 7), logMat);
        log.rotation.z = Math.PI / 2;
        log.position.set(cx + laneOffset, cy + 0.45, z);
        this.worldGroup.add(log);
        this.hazards.push({ mesh: log, z, x: laneOffset, radius: 1.9, kind: 'log', hit: false });
      } else if (idx % 3 === 1) {
        const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 1.3, 10), barrelMat);
        barrel.position.set(cx + laneOffset, cy + 0.65, z);
        this.worldGroup.add(barrel);
        this.hazards.push({ mesh: barrel, z, x: laneOffset, radius: 1.6, kind: 'barrel', hit: false });
      } else {
        const puddle = new THREE.Mesh(new THREE.CircleGeometry(2.4, 14), puddleMat);
        puddle.rotation.x = -Math.PI / 2;
        puddle.position.set(cx + laneOffset, cy + 0.04, z);
        this.worldGroup.add(puddle);
        this.hazards.push({ mesh: puddle, z, x: laneOffset, radius: 2.2, kind: 'puddle', hit: false });
      }
    }

    const casId = chapter === 2 ? 2 : 5;
    if (!this.collectedCassettes.has(casId)) {
      const cz = -length * 0.52;
      const cas = createCassettePickup();
      cas.position.set(roadCurveX(chapter, cz), roadElevationY(chapter, cz), cz);
      this.worldGroup.add(cas);
      this.hazards.push({ mesh: cas, z: cz, x: 0, radius: 2.5, kind: 'cassette', hit: false });
    }

    if (isGhat) {
      this.duraiJeep = createJeep(this.shadowTex);
      this.chaseDistance = 24;
      this.chaseZ = 24;
      this.duraiJeep.position.set(roadCurveX(chapter, this.chaseZ), roadElevationY(chapter, this.chaseZ), this.chaseZ);
      this.worldGroup.add(this.duraiJeep);
    }
  }

  private buildChapter2Highway(): void {
    this.buildDrivingRoad(2, 420);
  }

  private buildChapter5GhatRoad(): void {
    this.buildDrivingRoad(5, 480);
  }

  private buildChapter3TeaStall(): void {
    this.setAtmosphere(0.05);
    this.addSharedOutdoorGround(0x101d28);

    const road = new THREE.Mesh(
      new THREE.PlaneGeometry(12, 80),
      new THREE.MeshStandardMaterial({ map: this.roadTex, roughness: 0.3 }),
    );
    road.rotation.x = -Math.PI / 2;
    this.worldGroup.add(road);

    const stall = createTeaStallBuilding();
    stall.position.set(-7.2, 0, -2.5);
    stall.rotation.y = Math.PI / 2;
    this.worldGroup.add(stall);

    const lorry = createLorry(this.bannerTex, this.shadowTex, !this.isSoftwareGl && this.settings.quality !== 'low');
    lorry.group.position.set(3.2, 0, -2.8);
    this.worldGroup.add(lorry.group);
    this.lorry = lorry;

    this.vetri = createCharacter('vetri', this.shadowTex);
    this.playerPos.set(0.2, 0, 5.2);
    this.playerYaw = 0;
    this.vetri.group.position.copy(this.playerPos);
    this.worldGroup.add(this.vetri.group);

    this.murugesan = createCharacter('murugesan', this.shadowTex);
    this.murugesan.group.position.set(-4.2, 0, -2.2);
    this.murugesan.group.rotation.y = Math.PI / 2;
    this.worldGroup.add(this.murugesan.group);

    this.selvi = createCharacter('selvi', this.shadowTex);
    this.selvi.group.position.set(1.2, 0, -6.2);
    this.selvi.group.rotation.y = -0.4;
    this.worldGroup.add(this.selvi.group);

    // Wrench kit on a side crate
    const wrenchCrate = new THREE.Mesh(
      new THREE.BoxGeometry(0.8, 0.65, 0.8),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.6 }),
    );
    wrenchCrate.position.set(6.8, 0.32, 3.8);
    this.worldGroup.add(wrenchCrate);

    this.interactables.push(
      {
        id: 'talk_murugesan',
        pos: this.murugesan.group.position.clone(),
        radius: 2.8,
        labelEn: 'Speak with Murugesan',
        labelTa: 'முருகேசனிடம் பேசு',
        done: false,
        kind: 'npc',
        dialogueKey: 'murugesan_stall',
      },
      {
        id: 'talk_selvi',
        pos: this.selvi.group.position.clone(),
        radius: 2.8,
        labelEn: 'Speak with Selvi',
        labelTa: 'செல்வியிடம் பேசு',
        done: false,
        kind: 'npc',
        dialogueKey: 'selvi_stall',
      },
      {
        id: 'wrench',
        pos: new THREE.Vector3(6.8, 0, 3.8),
        radius: 2.2,
        labelEn: 'Take radiator wrench kit',
        labelTa: 'ஸ்பேனர் பெட்டியை எடு',
        done: false,
        mesh: wrenchCrate,
        kind: 'wrench',
      },
      {
        id: 'repair_lorry',
        pos: new THREE.Vector3(3.2, 0, -5.8),
        radius: 2.8,
        labelEn: 'Repair lorry radiator',
        labelTa: 'லாரி ரேடியேட்டரை சரி செய்',
        done: false,
        kind: 'repair',
      },
    );

    if (!this.collectedCassettes.has(3)) {
      const cas = createCassettePickup();
      cas.position.set(-4.8, 0, 4.6);
      this.worldGroup.add(cas);
      this.interactables.push({
        id: 'cassette_3',
        pos: new THREE.Vector3(-4.8, 0, 4.6),
        radius: 2.2,
        labelEn: "Collect Kayal's Cassette",
        labelTa: 'கயலின் கேஸட்டை எடு',
        done: false,
        mesh: cas,
        kind: 'cassette',
        cassetteId: 3,
      });
    }
  }

  private buildChapter4Blockade(): void {
    this.setAtmosphere(0.02);
    this.addSharedOutdoorGround(0x0c1724);

    // Muddy checkpost yard
    const yard = new THREE.Mesh(
      new THREE.PlaneGeometry(26, 48),
      new THREE.MeshStandardMaterial({ color: 0x1a2634, roughness: 0.6 }),
    );
    yard.rotation.x = -Math.PI / 2;
    yard.position.z = -10;
    this.worldGroup.add(yard);

    // Cover crates for stealth
    const coverMat = new THREE.MeshStandardMaterial({ color: 0x5c3d2e, roughness: 0.85 });
    const coverSpots: [number, number, number, number][] = [
      [-5.5, 4, 3.2, 2.2],
      [5.5, 2, 3.0, 2.4],
      [-4.8, -4, 3.5, 2.2],
      [3.8, -8, 3.8, 2.2],
      [-6.0, -14, 3.2, 2.4],
      [6.2, -16, 3.2, 2.2],
    ];
    coverSpots.forEach(([x, z, w, d]) => {
      const crate = new THREE.Mesh(new THREE.BoxGeometry(w, 1.85, d), coverMat);
      crate.position.set(x, 0.92, z);
      crate.castShadow = true;
      this.worldGroup.add(crate);
      this.obstacleBoxes.push({
        minX: x - w * 0.5 - 0.55,
        maxX: x + w * 0.5 + 0.55,
        minZ: z - d * 0.5 - 0.55,
        maxZ: z + d * 0.5 + 0.55,
      });
    });

    // Checkpost gate barrier at north end
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.7 });
    const pL = new THREE.Mesh(new THREE.BoxGeometry(1.4, 3.2, 1.4), pillarMat);
    pL.position.set(-6.5, 1.6, -24);
    this.worldGroup.add(pL);
    const pR = pL.clone();
    pR.position.x = 6.5;
    this.worldGroup.add(pR);

    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(13.2, 0.36, 0.36),
      new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0x7f1d1d, emissiveIntensity: 0.6 }),
    );
    bar.position.set(0, 1.65, -24);
    this.worldGroup.add(bar);
    this.gateBar = bar;

    // Gate switch box
    const sw = new THREE.Mesh(
      new THREE.BoxGeometry(0.9, 1.5, 0.9),
      new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xd97706, emissiveIntensity: 0.8 }),
    );
    sw.position.set(7.6, 0.75, -22.2);
    this.worldGroup.add(sw);

    // Distraction pebble visual
    const peb = new THREE.Mesh(
      new THREE.SphereGeometry(0.2, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xfef08a }),
    );
    peb.visible = false;
    this.worldGroup.add(peb);
    this.pebbleMesh = peb;

    this.interactables.push({
      id: 'gate_switch',
      pos: new THREE.Vector3(7.6, 0, -22.2),
      radius: 2.8,
      labelEn: 'Unlock blockade barrier',
      labelTa: 'கேட்டைத் திற',
      done: false,
      kind: 'switch',
    });

    if (!this.collectedCassettes.has(4)) {
      const cas = createCassettePickup();
      cas.position.set(-7.6, 0, -14.2);
      this.worldGroup.add(cas);
      this.interactables.push({
        id: 'cassette_4',
        pos: new THREE.Vector3(-7.6, 0, -14.2),
        radius: 2.2,
        labelEn: "Collect Kayal's Cassette",
        labelTa: 'கயலின் கேஸட்டை எடு',
        done: false,
        mesh: cas,
        kind: 'cassette',
        cassetteId: 4,
      });
    }

    // Vetri starts behind south cover
    this.vetri = createCharacter('vetri', this.shadowTex);
    this.playerPos.set(0, 0, 10.5);
    this.playerYaw = 0;
    this.vetri.group.position.copy(this.playerPos);
    this.worldGroup.add(this.vetri.group);

    this.durai = createCharacter('durai', this.shadowTex);
    this.durai.group.position.set(-1.5, 0, -22);
    this.worldGroup.add(this.durai.group);

    // 3 Patrolling guards with torch cones
    const patrolDefs: THREE.Vector3[][] = [
      [new THREE.Vector3(-2.5, 0, -1), new THREE.Vector3(3.2, 0, -1)],
      [new THREE.Vector3(2.8, 0, -11), new THREE.Vector3(-3.8, 0, -11)],
      [new THREE.Vector3(-4.5, 0, -18), new THREE.Vector3(4.5, 0, -18)],
    ];
    patrolDefs.forEach((wps) => {
      const rig = createCharacter('guard', this.shadowTex, true);
      rig.group.position.copy(wps[0]);
      this.worldGroup.add(rig.group);
      this.guards.push({
        rig,
        waypoints: wps,
        wpIndex: 1,
        pos: wps[0].clone(),
        yaw: 0,
        alert: 0,
        distractTarget: null,
        distractTimer: 0,
        stunTimer: 0,
      });
    });
  }

  private buildChapter6BrokenBridge(): void {
    this.setAtmosphere(0.32);

    // Rushing river gorge below
    const river = new THREE.Mesh(
      new THREE.PlaneGeometry(180, 90),
      new THREE.MeshStandardMaterial({ color: 0x164e63, roughness: 0.16, metalness: 0.55 }),
    );
    river.rotation.x = -Math.PI / 2;
    river.position.set(0, -3.2, -16);
    this.worldGroup.add(river);

    // Near & far banks
    const bankMat = new THREE.MeshStandardMaterial({ color: 0x263445, roughness: 0.9 });
    const nearBank = new THREE.Mesh(new THREE.BoxGeometry(80, 4, 34), bankMat);
    nearBank.position.set(0, -2, 16);
    this.worldGroup.add(nearBank);

    const farBank = new THREE.Mesh(new THREE.BoxGeometry(90, 4, 48), bankMat);
    farBank.position.set(0, -2, -52);
    this.worldGroup.add(farBank);

    // Bridge approach stone piers
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.85 });
    const plankMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.82 });

    this.bridgePlanks = [];
    this.winchHandles = [];

    for (let i = 0; i < 3; i++) {
      const bz = -6 - i * 8;
      const pier = new THREE.Mesh(new THREE.BoxGeometry(9.6, 5.2, 2.2), stoneMat);
      pier.position.set(0, -2.5, bz);
      this.worldGroup.add(pier);

      // Movable bridge deck plank (starts tilted sideways until cranked!)
      const plank = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.36, 8.2), plankMat);
      plank.position.set(0, -0.05, bz);
      plank.rotation.y = 0.55 * (i % 2 === 0 ? 1 : -1);
      plank.position.x = (i % 2 === 0 ? -2.2 : 2.2);
      this.worldGroup.add(plank);
      this.bridgePlanks.push(plank);

      // Iron winch station accessible along bridge walkway
      const wx = i % 2 === 0 ? -3.8 : 3.8;
      const wz = bz + 3.4;
      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(0.45, 0.55, 1.3, 8),
        new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.6 }),
      );
      base.position.set(wx, 0.65, wz);
      this.worldGroup.add(base);

      const handle = new THREE.Mesh(
        new THREE.BoxGeometry(1.15, 0.14, 0.14),
        new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xd97706, emissiveIntensity: 0.7 }),
      );
      handle.position.set(wx, 1.38, wz);
      this.worldGroup.add(handle);
      this.winchHandles.push(handle);

      this.interactables.push({
        id: `winch_${i}`,
        pos: new THREE.Vector3(wx, 0, wz),
        radius: 2.9,
        labelEn: `Align bridge winch ${i + 1}/3`,
        labelTa: `பால விஞ்சை இணை ${i + 1}/3`,
        done: false,
        mesh: handle,
        kind: 'winch',
      });
    }

    // Lit hill village huts across the river!
    const hutMat = new THREE.MeshStandardMaterial({ color: 0x4b3b30, roughness: 0.9 });
    const glowMat = new THREE.MeshBasicMaterial({ color: 0xfde68a });
    [-12, -5, 4, 13].forEach((hx, i) => {
      const hut = new THREE.Mesh(new THREE.BoxGeometry(5.2, 3.2, 4.4), hutMat);
      hut.position.set(hx, 1.6, -38 - (i % 2) * 5);
      this.worldGroup.add(hut);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(4.2, 2.2, 4), stoneMat);
      roof.position.set(hx, 4.2, -38 - (i % 2) * 5);
      roof.rotation.y = Math.PI / 4;
      this.worldGroup.add(roof);
      const win = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.9, 0.2), glowMat);
      win.position.set(hx, 1.6, -35.7 - (i % 2) * 5);
      this.worldGroup.add(win);
    });

    const villageBeacon = new THREE.PointLight(0xffcb66, 28, 42, 1.4);
    villageBeacon.position.set(0, 5.5, -34);
    this.worldGroup.add(villageBeacon);

    this.interactables.push({
      id: 'reach_village',
      pos: new THREE.Vector3(0, 0, -31),
      radius: 4.5,
      labelEn: 'Deliver medicine to village',
      labelTa: 'கிராமத்தில் மருந்து சேர்க்கவும்',
      done: false,
      kind: 'village',
    });

    // Parked lorry waiting on near bank
    const lorry = createLorry(this.bannerTex, this.shadowTex, !this.isSoftwareGl && this.settings.quality !== 'low');
    lorry.group.position.set(-4.2, 0, 7.5);
    this.worldGroup.add(lorry.group);
    this.lorry = lorry;

    this.selvi = createCharacter('selvi', this.shadowTex);
    this.selvi.group.position.set(3.2, 0, 4.2);
    this.worldGroup.add(this.selvi.group);

    this.vetri = createCharacter('vetri', this.shadowTex);
    this.playerPos.set(0, 0, 2.8);
    this.playerYaw = 0;
    this.vetri.group.position.copy(this.playerPos);
    this.worldGroup.add(this.vetri.group);

    if (!this.collectedCassettes.has(6)) {
      const cas = createCassettePickup();
      cas.position.set(6.4, 0, 2.5);
      this.worldGroup.add(cas);
      this.interactables.push({
        id: 'cassette_6',
        pos: new THREE.Vector3(6.4, 0, 2.5),
        radius: 2.2,
        labelEn: "Collect Kayal's Cassette",
        labelTa: 'கயலின் கேஸட்டை எடு',
        done: false,
        mesh: cas,
        kind: 'cassette',
        cassetteId: 6,
      });
    }
  }

  private playCutscene(def: CutsceneDefinition, onDone: () => void): void {
    this.mode = 'cutscene';
    this.activeCutscene = def;
    this.cutsceneShotIdx = 0;
    this.cutsceneShotTime = 0;
    this.cutsceneCallback = onDone;
    this.audio.setTheme(def.theme);
    this.audio.setEngine(false, 0);
    this.emitHud();
  }

  private tryInteract(): void {
    let best: InteractableItem | null = null;
    let bestDist = Infinity;
    for (const item of this.interactables) {
      if (item.done) continue;
      if (item.kind === 'lorry_load' && !this.carriedCrate) continue;
      if (item.kind === 'repair' && (!this.hasWrench || this.lorryRepaired)) continue;
      if (item.kind === 'village' && this.winchesDone < 3) continue;
      const d = this.playerPos.distanceTo(item.pos);
      if (d <= item.radius && d < bestDist) {
        best = item;
        bestDist = d;
      }
    }
    if (!best) return;

    if (best.kind === 'crate') {
      if (this.carriedCrate) return;
      best.done = true;
      if (best.mesh) best.mesh.visible = false;
      this.carriedCrate = true;
      this.audio.playPickup();
    } else if (best.kind === 'lorry_load') {
      this.carriedCrate = false;
      if (this.lorry && this.lorry.cratesOnBed[this.cratesLoaded]) {
        this.lorry.cratesOnBed[this.cratesLoaded].visible = true;
      }
      this.cratesLoaded += 1;
      this.audio.playPickup();
      if (this.cratesLoaded >= 3) {
        this.completeChapter();
      }
    } else if (best.kind === 'cassette' && best.cassetteId) {
      best.done = true;
      if (best.mesh) best.mesh.visible = false;
      this.collectedCassettes.add(best.cassetteId);
      const meta = CASSETTES.find((c) => c.id === best.cassetteId);
      if (meta) {
        this.cassetteToast = {
          id: meta.id,
          title: meta.title,
          tamil: meta.line.tamil,
          english: meta.line.english,
        };
        this.cassetteToastTimer = 6.5;
      }
      this.audio.playCassette();
    } else if (best.kind === 'npc' && best.dialogueKey) {
      const dlg = DIALOGUES[best.dialogueKey];
      if (!dlg) return;
      if (best.id === 'talk_murugesan') this.talkedMurugesan = true;
      if (best.id === 'talk_selvi') this.talkedSelvi = true;
      best.done = best.id !== 'talk_selvi_depot';
      this.mode = 'dialogue';
      this.activeDialogue = dlg;
      this.activeDialogueIndex = 0;
      this.dialogueShowChoices = false;
    } else if (best.kind === 'wrench') {
      best.done = true;
      if (best.mesh) best.mesh.visible = false;
      this.hasWrench = true;
      this.audio.playPickup();
    } else if (best.kind === 'repair') {
      best.done = true;
      this.lorryRepaired = true;
      this.damage = Math.max(0, this.damage - 35);
      this.fuel = Math.min(100, this.fuel + 25);
      this.audio.playWinch();
      if (this.talkedMurugesan && this.talkedSelvi) {
        this.completeChapter();
      }
    } else if (best.kind === 'switch') {
      best.done = true;
      this.gateOpen = true;
      this.audio.playWinch();
      this.completeChapter();
    } else if (best.kind === 'winch') {
      best.done = true;
      this.winchesDone += 1;
      this.audio.playWinch();
      const idx = Number(best.id.split('_')[1]);
      if (this.bridgePlanks[idx]) {
        this.bridgePlanks[idx].rotation.y = 0;
        this.bridgePlanks[idx].position.x = 0;
      }
      if (best.mesh) {
        best.mesh.rotation.y += Math.PI * 1.5;
      }
    } else if (best.kind === 'village') {
      best.done = true;
      this.completeChapter();
    }
    this.emitHud();
  }

  private completeChapter(): void {
    const ch = this.chapter;
    const checkpoint: CheckpointData = {
      chapter: ch,
      fuel: Math.round(this.fuel),
      damage: Math.round(this.damage),
      timeLeft: Math.round(this.timeLeft),
      trust: Math.round(this.trust),
      medicine: Math.round(this.medicine),
      cassettes: Array.from(this.collectedCassettes),
    };
    this.callbacks.onCheckpointSave(checkpoint);

    this.playCutscene(CHAPTER_CUTSCENES[ch].outro, () => {
      if (ch === 6) {
        const endingId: EndingId =
          this.trust >= 75 && this.timeLeft >= 60 && this.medicine >= 75
            ? 'dawn_hero'
            : this.medicine >= 55
              ? 'bittersweet_delivery'
              : 'bitter_promise';
        this.screen = 'ending';
        this.audio.setTheme('ending');
        this.audio.setEngine(false, 0);
        this.audio.setRainLevel(0.1);
        this.callbacks.onEnding(
          {
            endingId,
            timeLeft: Math.round(this.timeLeft),
            medicine: Math.round(this.medicine),
            trust: Math.round(this.trust),
            damage: Math.round(this.damage),
            cassettes: this.collectedCassettes.size,
          },
          checkpoint,
        );
      } else {
        this.screen = 'chapter_summary';
        this.audio.setEngine(false, 0);
        this.callbacks.onChapterComplete(
          {
            chapter: ch,
            nextChapter: (ch + 1) as ChapterId,
            timeLeft: Math.round(this.timeLeft),
            fuel: Math.round(this.fuel),
            damage: Math.round(this.damage),
            trust: Math.round(this.trust),
            medicine: Math.round(this.medicine),
            cassettesInChapter: Math.max(0, this.collectedCassettes.size - this.cassettesStartOfChapter),
            totalCassettes: this.collectedCassettes.size,
            choicesMade: this.choicesMade,
          },
          checkpoint,
        );
      }
    });
  }

  private triggerFail(reason: 'damage' | 'fuel' | 'time' | 'caught' | 'medicine'): void {
    if (this.screen !== 'playing') return;
    this.audio.playImpact();
    this.audio.setEngine(false, 0);
    this.screen = 'game_over';
    this.callbacks.onGameOver(reason);
  }

  private pollGamepad(): { mx: number; my: number; cx: number; sprint: boolean; crouch: boolean } {
    const out = { mx: 0, my: 0, cx: 0, sprint: false, crouch: false };
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const pad = pads.find((p) => p && p.connected);
    if (!pad) return out;
    const dz = (v: number) => (Math.abs(v) < 0.16 ? 0 : v);
    out.mx = dz(pad.axes[0] ?? 0);
    out.my = -dz(pad.axes[1] ?? 0);
    out.cx = dz(pad.axes[2] ?? 0);
    out.sprint = Boolean(pad.buttons[5]?.pressed);
    out.crouch = Boolean(pad.buttons[1]?.pressed);

    const aPressed = Boolean(pad.buttons[0]?.pressed);
    if (aPressed && !this.prevGamepadAction) this.triggerAction();
    this.prevGamepadAction = aPressed;

    const xPressed = Boolean(pad.buttons[2]?.pressed);
    if (xPressed && !this.prevGamepadHorn) this.triggerHorn();
    this.prevGamepadHorn = xPressed;

    const yPressed = Boolean(pad.buttons[3]?.pressed);
    if (yPressed && !this.prevGamepadTape) this.playLatestCassette();
    this.prevGamepadTape = yPressed;

    const camPressed = Boolean(pad.buttons[11]?.pressed);
    if (camPressed && !this.prevGamepadCam) this.toggleCameraMode();
    this.prevGamepadCam = camPressed;

    const startPressed = Boolean(pad.buttons[9]?.pressed);
    if (startPressed && !this.prevGamepadPause) this.callbacks.onPauseRequest();
    this.prevGamepadPause = startPressed;

    return out;
  }

  public toggleCameraMode(): void {
    const order: CameraMode[] =
      this.mode === 'driving' ? ['chase', 'cabin'] : ['chase', 'fps', 'cabin'];
    const idx = order.indexOf(this.cameraMode);
    this.cameraMode = order[(idx + 1) % order.length];
    this.emitHud();
  }

  public setCameraMode(mode: CameraMode): void {
    this.cameraMode = mode;
    this.emitHud();
  }

  private clampCameraCollision(target: THREE.Vector3, desired: THREE.Vector3, floorY: number): void {
    // Clamp above ground/road elevation
    if (desired.y < floorY + 0.45) {
      desired.y = floorY + 0.45;
    }
    // Check obstacle boxes (cover crates in Ch 4, walls) and pull camera smoothly closer
    for (const b of this.obstacleBoxes) {
      const margin = 0.25;
      if (
        desired.x > b.minX - margin &&
        desired.x < b.maxX + margin &&
        desired.z > b.minZ - margin &&
        desired.z < b.maxZ + margin
      ) {
        desired.lerp(target, 0.55);
        desired.y = Math.max(desired.y, floorY + 2.2);
      }
    }
    // Chapter 5 ghat mountain wall clearance (+X cliff)
    if (this.chapter === 5 && this.mode === 'driving') {
      const roadX = roadCurveX(this.chapter, desired.z);
      if (desired.x > roadX + 5.6) desired.x = roadX + 5.6;
      if (desired.x < roadX - 5.4) desired.x = roadX - 5.4;
    }
  }

  private updateFrame(dt: number): void {
    if (this.qualityDirty) this.applyQualitySettings();
    this.elapsed += dt;

    // Periodic monsoon lightning flash (reduced on Ch 6 dawn)
    this.lightningTimer -= dt;
    if (this.lightningTimer <= 0 && this.chapter !== 6) {
      this.lightningTimer = 7.5 + Math.random() * 11;
      this.lightningFlash = 1.0;
      if (this.screen === 'playing') this.audio.playThunder();
    }
    this.lightningFlash = Math.max(0, this.lightningFlash - dt * 2.4);
    this.lightningLight.intensity = this.lightningFlash > 0.65 || (this.lightningFlash > 0.25 && this.lightningFlash < 0.42) ? 4.5 : 0;

    if (this.damageFlash > 0) this.damageFlash = Math.max(0, this.damageFlash - dt * 2.8);
    if (this.hitCooldown > 0) this.hitCooldown = Math.max(0, this.hitCooldown - dt);
    if (this.hornTimer > 0) this.hornTimer = Math.max(0, this.hornTimer - dt);
    if (this.cassetteToastTimer > 0) {
      this.cassetteToastTimer -= dt;
      if (this.cassetteToastTimer <= 0) this.cassetteToast = null;
    }

    // Animate golden horn ring on lorry
    if (this.lorry) {
      const m = this.lorry.hornFlash.material as THREE.MeshBasicMaterial;
      if (this.hornTimer > 0) {
        const s = 1 + (0.55 - this.hornTimer) * 7.5;
        this.lorry.hornFlash.scale.set(s, s, 1);
        m.opacity = this.hornTimer * 1.4;
      } else {
        m.opacity = 0;
      }
    }

    // Spin collectible cassettes subtly
    for (const item of this.interactables) {
      if (!item.done && item.kind === 'cassette' && item.mesh) {
        item.mesh.rotation.y += dt * 1.8;
      }
    }

    // Title screen slow cinematic orbit around idling lorry in the rain
    if (this.screen === 'title') {
      const orbitA = this.elapsed * 0.16;
      _camPos.set(Math.sin(orbitA) * 11.2, 3.8 + Math.sin(this.elapsed * 0.4) * 0.32, Math.cos(orbitA) * 11.2);
      _camTarget.set(0, 1.55, -0.8);
      this.camera.position.lerp(_camPos, Math.min(1, dt * 4));
      this.camera.lookAt(_camTarget);
      if (this.lorry) {
        this.lorry.body.position.y = Math.sin(this.elapsed * 26) * 0.012;
        this.lorry.updateCabinDetails(0, Math.sin(this.elapsed * 0.3) * 0.12, this.elapsed);
      }
      this.rainSystem?.update(dt, 0, 0, 0);
      return;
    }

    if (this.screen === 'paused' || this.screen === 'chapter_summary' || this.screen === 'game_over' || this.screen === 'ending') {
      this.rainSystem?.update(dt, this.camera.position.x, 0, this.camera.position.z - 8);
      return;
    }

    // Cutscene camera & subtitles
    if (this.mode === 'cutscene' && this.activeCutscene) {
      const shot = this.activeCutscene.shots[this.cutsceneShotIdx];
      const dur = shot.line.duration ?? 4.2;
      this.cutsceneShotTime += dt;
      const t = THREE.MathUtils.clamp(this.cutsceneShotTime / dur, 0, 1);
      const ease = t * t * (3 - 2 * t);

      _camPos.set(
        THREE.MathUtils.lerp(shot.fromPos[0], shot.toPos[0], ease),
        THREE.MathUtils.lerp(shot.fromPos[1], shot.toPos[1], ease),
        THREE.MathUtils.lerp(shot.fromPos[2], shot.toPos[2], ease),
      );
      _camTarget.set(
        THREE.MathUtils.lerp(shot.fromTarget[0], shot.toTarget[0], ease),
        THREE.MathUtils.lerp(shot.fromTarget[1], shot.toTarget[1], ease),
        THREE.MathUtils.lerp(shot.fromTarget[2], shot.toTarget[2], ease),
      );
      this.camera.position.copy(_camPos);
      this.camera.lookAt(_camTarget);

      if (shot.fadeIn && t < 0.25) this.fadeOpacity = 1 - t / 0.25;
      else if (shot.fadeOut && t > 0.72) this.fadeOpacity = (t - 0.72) / 0.28;
      else this.fadeOpacity = 0;

      // Subtle speaking gestures
      this.vetri?.setGesture(shot.line.speakerId === 'vetri' ? 'talk' : 'idle', this.elapsed);
      this.selvi?.setGesture(shot.line.speakerId === 'selvi' ? 'talk' : 'idle', this.elapsed);
      this.murugesan?.setGesture(shot.line.speakerId === 'murugesan' ? 'wave' : 'idle', this.elapsed);
      this.durai?.setGesture(shot.line.speakerId === 'durai' ? 'threaten' : 'idle', this.elapsed);

      this.rainSystem?.update(dt, _camTarget.x, _camTarget.y, _camTarget.z);

      if (this.cutsceneShotTime >= dur) {
        if (this.cutsceneShotIdx < this.activeCutscene.shots.length - 1) {
          this.cutsceneShotIdx += 1;
          this.cutsceneShotTime = 0;
        } else {
          this.skipCutscene();
        }
      }
      this.hudEmitAccum += dt;
      if (this.hudEmitAccum > 0.1) {
        this.hudEmitAccum = 0;
        this.emitHud();
      }
      return;
    }

    // Active gameplay time countdown
    const diffMult = getDifficultyMultipliers(this.settings.difficulty);
    if (this.mode !== 'dialogue') {
      this.timeLeft -= dt * diffMult.timeDrain;
      if (this.timeLeft <= 0) {
        this.timeLeft = 0;
        this.triggerFail('time');
        return;
      }
    }

    // Chapter 6 dynamic sunrise lighting transition as time advances or winches align
    if (this.chapter === 6) {
      const progress = this.winchesDone / 3;
      this.setAtmosphere(0.3 + progress * 0.65);
    }

    const gp = this.pollGamepad();
    let moveX = this.virtualInput.moveX || gp.mx;
    let moveY = this.virtualInput.moveY || gp.my;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveX = -1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveX = 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveY = 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveY = -1;

    if (this.mode === 'on_foot') {
      this.updateOnFoot(dt, moveX, moveY, gp, diffMult);
    } else if (this.mode === 'driving') {
      this.updateDriving(dt, moveX, moveY, diffMult);
    } else if (this.mode === 'dialogue') {
      this.vetri?.setGesture('idle', this.elapsed);
      this.murugesan?.setGesture('talk', this.elapsed);
      this.selvi?.setGesture('talk', this.elapsed);
    }

    // Keep sunlight shadow frustum tracking the player/lorry
    const focus = this.mode === 'driving' && this.lorry ? this.lorry.group.position : this.playerPos;
    this.sunLight.position.set(focus.x + 18, focus.y + 34, focus.z + 22);
    this.sunLight.target.position.copy(focus);
    this.rainSystem?.update(dt, focus.x, focus.y, focus.z - 4);

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.08) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private updateOnFoot(
    dt: number,
    moveX: number,
    moveY: number,
    gp: { cx: number; sprint: boolean; crouch: boolean },
    diffMult: ReturnType<typeof getDifficultyMultipliers>,
  ): void {
    if (!this.vetri) return;
    this.audio.setEngine(false, 0);

    const lookInput =
      gp.cx +
      this.virtualInput.cameraX +
      (this.keys.has('KeyQ') ? -1 : 0) +
      (this.keys.has('KeyZ') ? 1 : 0);
    if (Math.abs(lookInput) > 0.05) {
      const sign = this.settings.invertCameraX ? -1 : 1;
      this.camYaw -= lookInput * dt * 2.1 * sign;
    }

    const sprinting = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.virtualInput.sprint || gp.sprint;
    const isCrouch = this.crouching || gp.crouch;
    const speed = isCrouch ? 3.2 : sprinting ? 7.6 : 5.4;

    if (Math.abs(moveX) > 0.04 || Math.abs(moveY) > 0.04) {
      const forwardX = -Math.sin(this.camYaw);
      const forwardZ = -Math.cos(this.camYaw);
      const rightX = Math.cos(this.camYaw);
      const rightZ = -Math.sin(this.camYaw);

      let dx = forwardX * moveY + rightX * moveX;
      let dz = forwardZ * moveY + rightZ * moveX;
      const mag = Math.hypot(dx, dz) || 1;
      dx = (dx / mag) * speed * dt;
      dz = (dz / mag) * speed * dt;

      const nextX = THREE.MathUtils.clamp(this.playerPos.x + dx, -14, 14);
      const maxNorth = this.chapter === 6 ? (this.winchesDone >= 3 ? -34 : -3 - this.winchesDone * 8) : -25;
      const nextZ = THREE.MathUtils.clamp(this.playerPos.z + dz, maxNorth, 14);

      // Cover crate collision check
      let blocked = false;
      for (const b of this.obstacleBoxes) {
        if (nextX > b.minX && nextX < b.maxX && nextZ > b.minZ && nextZ < b.maxZ) {
          blocked = true;
          break;
        }
      }
      if (!blocked) {
        this.playerPos.x = nextX;
        this.playerPos.z = nextZ;
      }

      const targetYaw = Math.atan2(-dx, -dz);
      let dYaw = targetYaw - this.playerYaw;
      while (dYaw > Math.PI) dYaw -= Math.PI * 2;
      while (dYaw < -Math.PI) dYaw += Math.PI * 2;
      this.playerYaw += dYaw * Math.min(1, dt * 11);

      this.walkPhase += dt * (sprinting ? 13 : isCrouch ? 6.5 : 9.5);
      this.stepAccum += dt;
      if (this.stepAccum > (sprinting ? 0.28 : 0.42)) {
        this.stepAccum = 0;
        this.audio.playStep();
      }
      this.vetri.setWalk(this.walkPhase, isCrouch);
    } else {
      this.vetri.setWalk(0, isCrouch);
    }

    this.vetri.group.position.copy(this.playerPos);
    this.vetri.group.rotation.y = this.playerYaw;

    // Pebble animation
    if (this.pebbleTimer > 0) {
      this.pebbleTimer -= dt;
      if (this.pebbleTimer <= 0 && this.pebbleMesh) this.pebbleMesh.visible = false;
    }

    // Chapter 4 stealth guard patrol & detection
    if (this.chapter === 4) {
      let maxAlert = 0;
      for (const g of this.guards) {
        const target = g.distractTarget && g.distractTimer > 0 ? g.distractTarget : g.waypoints[g.wpIndex];
        if (g.distractTimer > 0) {
          g.distractTimer -= dt;
          if (g.distractTimer <= 0) g.distractTarget = null;
        }
        _tmpV.subVectors(target, g.pos);
        const dist = _tmpV.length();
        if (dist > 0.4) {
          _tmpV.normalize();
          const step = 2.4 * diffMult.guardSpeed * dt;
          g.pos.addScaledVector(_tmpV, Math.min(step, dist));
          g.yaw = Math.atan2(-_tmpV.x, -_tmpV.z);
          g.rig.setWalk(this.elapsed * 6.5, false);
        } else if (!g.distractTarget) {
          g.wpIndex = (g.wpIndex + 1) % g.waypoints.length;
        }
        g.rig.group.position.copy(g.pos);
        g.rig.group.rotation.y = g.yaw;

        // Check if Vetri is inside guard torch cone
        _tmpV2.subVectors(this.playerPos, g.pos);
        const pDist = _tmpV2.length();
        const sightRange = (isCrouch ? 5.8 : 8.6) * diffMult.guardSightRange;
        if (pDist < sightRange) {
          _tmpV2.normalize();
          const gFx = -Math.sin(g.yaw);
          const gFz = -Math.cos(g.yaw);
          const dot = _tmpV2.x * gFx + _tmpV2.z * gFz;
          if (dot > 0.68) {
            g.alert = Math.min(1, g.alert + dt * (isCrouch ? 0.85 : 1.5));
          } else {
            g.alert = Math.max(0, g.alert - dt * 0.55);
          }
        } else {
          g.alert = Math.max(0, g.alert - dt * 0.55);
        }
        maxAlert = Math.max(maxAlert, g.alert);
      }
      if (maxAlert > 0.65 && this.stealthAlert <= 0.65) {
        this.audio.playAlert();
      }
      this.stealthAlert = maxAlert;
      if (this.stealthAlert >= 1) {
        this.triggerFail('caught');
        return;
      }
      if (this.playerPos.z < -23 && !this.gateOpen) {
        // Walking straight to gate edge gives subtle hint; switch opens it
      }
    }

    // Auto-complete chapter 6 when crossing far bridge after all 3 winches
    if (this.chapter === 6 && this.winchesDone >= 3 && this.playerPos.z < -28.5) {
      this.completeChapter();
      return;
    }

    // Camera modes on foot: Chase (3rd person), Cabin (tight over-shoulder), or FPS (eye height)
    if (this.cameraMode === 'fps') {
      this.vetri.group.visible = false;
      const eyeY = (isCrouch ? 1.08 : 1.62) + Math.sin(this.walkPhase * 2) * 0.04;
      _camPos.set(this.playerPos.x, this.playerPos.y + eyeY, this.playerPos.z);
      _camTarget.set(
        this.playerPos.x - Math.sin(this.camYaw) * 12,
        this.playerPos.y + eyeY - 0.08,
        this.playerPos.z - Math.cos(this.camYaw) * 12,
      );
      this.camera.position.lerp(_camPos, Math.min(1, dt * 18));
      this.camera.lookAt(_camTarget);
    } else {
      this.vetri.group.visible = true;
      const isShoulder = this.cameraMode === 'cabin';
      const camDist = isShoulder ? 3.1 : 7.4;
      const camHeight = isShoulder ? (isCrouch ? 1.9 : 2.35) : (isCrouch ? 3.2 : 4.2);
      const sideOffset = isShoulder ? 0.65 : 0;
      _camPos.set(
        this.playerPos.x + Math.sin(this.camYaw) * camDist + Math.cos(this.camYaw) * sideOffset,
        this.playerPos.y + camHeight,
        this.playerPos.z + Math.cos(this.camYaw) * camDist - Math.sin(this.camYaw) * sideOffset,
      );
      _camTarget.set(
        this.playerPos.x - Math.sin(this.camYaw) * (isShoulder ? 4 : 0),
        this.playerPos.y + 1.45,
        this.playerPos.z - Math.cos(this.camYaw) * (isShoulder ? 4 : 0),
      );
      this.clampCameraCollision(_camTarget, _camPos, this.playerPos.y);
      this.camera.position.lerp(_camPos, Math.min(1, dt * 8.5));
      this.camera.lookAt(_camTarget);
    }
  }

  private updateDriving(
    dt: number,
    moveX: number,
    moveY: number,
    diffMult: ReturnType<typeof getDifficultyMultipliers>,
  ): void {
    if (!this.lorry) return;
    const isGhat = this.chapter === 5;
    const topSpeed = isGhat ? 32 : 29;
    const accel = 18;

    // Gentle forward auto-throttle feel if no pedal pressed? No—keep responsive manual throttle with coasting
    if (moveY > 0.1) {
      this.lorrySpeed = Math.min(topSpeed, this.lorrySpeed + accel * moveY * dt);
    } else if (moveY < -0.1) {
      this.lorrySpeed = Math.max(4, this.lorrySpeed + 28 * moveY * dt);
    } else {
      // Smooth wet-road cruise minimum so driving feels fluid on mobile & desktop
      const cruise = isGhat ? 16 : 15;
      this.lorrySpeed = THREE.MathUtils.damp(this.lorrySpeed, cruise, 1.1, dt);
    }

    if (this.keys.has('Space')) {
      this.lorrySpeed = Math.max(3, this.lorrySpeed - 34 * dt);
    }

    this.lorrySteer = THREE.MathUtils.damp(this.lorrySteer, moveX, 9.0, dt);
    this.lorryXOffset = THREE.MathUtils.clamp(
      this.lorryXOffset + this.lorrySteer * 13.5 * dt,
      -4.6,
      4.6,
    );
    this.lorryZ -= this.lorrySpeed * dt;

    const roadX = roadCurveX(this.chapter, this.lorryZ);
    const roadY = roadElevationY(this.chapter, this.lorryZ);
    const nextRoadX = roadCurveX(this.chapter, this.lorryZ - 4);
    const roadHeading = Math.atan2(nextRoadX - roadX, -4);

    this.lorry.group.position.set(roadX + this.lorryXOffset, roadY, this.lorryZ);
    this.lorry.group.rotation.y = roadHeading - this.lorrySteer * 0.22;

    // Spring-damped suspension bounce (vertical bump + acceleration squat/dive + steering roll)
    const speedAccel = (this.lorrySpeed - this.prevLorrySpeed) / Math.max(0.008, dt);
    this.prevLorrySpeed = this.lorrySpeed;
    const roadBump =
      Math.sin(this.lorryZ * 0.92) * Math.min(1, this.lorrySpeed / 16) * 0.042 +
      Math.sin(this.elapsed * 26) * 0.008;
    const targetPitch = THREE.MathUtils.clamp(speedAccel * -0.0032, -0.045, 0.045);
    const targetRoll = this.lorrySteer * 0.062;
    const springK = 54;
    const damperC = 7.2;
    const forceY = (roadBump - this.suspY) * springK - this.suspVelY * damperC;
    this.suspVelY += forceY * dt;
    this.suspY += this.suspVelY * dt;
    this.suspPitch = THREE.MathUtils.damp(this.suspPitch, targetPitch, 8.5, dt);
    this.suspRoll = THREE.MathUtils.damp(this.suspRoll, targetRoll, 8.0, dt);

    this.lorry.body.position.y = this.suspY;
    this.lorry.body.rotation.x = this.suspPitch;
    this.lorry.body.rotation.z = this.suspRoll;

    this.wheelSpin -= this.lorrySpeed * dt * 1.1;
    this.lorry.setWheelSpin(this.wheelSpin, -this.lorrySteer);
    this.lorry.updateCabinDetails(this.lorrySpeed / topSpeed, -this.lorrySteer, this.elapsed);

    // Fuel consumption & engine audio
    this.fuel -= dt * (0.75 + this.lorrySpeed * 0.045) * diffMult.fuelDrain;
    this.audio.setEngine(true, this.lorrySpeed / topSpeed);
    if (this.fuel <= 0) {
      this.fuel = 0;
      this.triggerFail('fuel');
      return;
    }

    // Hazards & pickups
    for (const h of this.hazards) {
      if (h.hit) continue;
      if (h.kind === 'cassette') h.mesh.rotation.y += dt * 2.2;
      if (h.kind === 'boulder' && h.z > this.lorryZ - 55 && h.z < this.lorryZ + 6) {
        const bx = h.baseX ?? 5;
        h.x = THREE.MathUtils.clamp(bx - (this.lorryZ - h.z) * -0.18, -4.5, 5.5);
        h.mesh.position.x = roadCurveX(this.chapter, h.z) + h.x;
        h.mesh.rotation.z += dt * 3.5;
      }

      const dz = Math.abs(h.z - this.lorryZ);
      const dx = Math.abs(h.x - this.lorryXOffset);
      if (dz < 2.9 && dx < h.radius + 0.95 && this.hitCooldown <= 0) {
        h.hit = true;
        if (h.kind === 'fuel') {
          h.mesh.visible = false;
          this.fuel = Math.min(100, this.fuel + 22);
          this.audio.playPickup();
        } else if (h.kind === 'cassette') {
          h.mesh.visible = false;
          const casId = this.chapter === 2 ? 2 : 5;
          this.collectedCassettes.add(casId);
          const meta = CASSETTES.find((c) => c.id === casId);
          if (meta) {
            this.cassetteToast = {
              id: meta.id,
              title: meta.title,
              tamil: meta.line.tamil,
              english: meta.line.english,
            };
            this.cassetteToastTimer = 6.2;
          }
          this.audio.playCassette();
        } else if (h.kind === 'puddle') {
          this.lorrySpeed *= 0.62;
          this.audio.playStep();
        } else {
          h.mesh.visible = false;
          const dmg = (h.kind === 'boulder' ? 24 : 15) * diffMult.damageTaken;
          this.damage = Math.min(100, this.damage + dmg);
          this.medicine = Math.max(0, this.medicine - dmg * 0.45);
          this.lorrySpeed *= 0.52;
          this.damageFlash = 1.0;
          this.hitCooldown = 0.7;
          this.suspVelY += 1.6;
          this.audio.playImpact();
          if (this.damage >= 100) {
            this.triggerFail('damage');
            return;
          }
          if (this.medicine <= 0) {
            this.triggerFail('medicine');
            return;
          }
        }
      }
    }

    // Chapter 5: Durai's jeep chase AI
    if (isGhat && this.duraiJeep) {
      const chaseSpeed = 20.5 * diffMult.chaseSpeed;
      const gapDelta = (this.lorrySpeed - chaseSpeed) * dt;
      this.chaseDistance = THREE.MathUtils.clamp(this.chaseDistance + gapDelta, 2.5, 58);
      this.chaseZ = this.lorryZ + this.chaseDistance;
      const jx = roadCurveX(this.chapter, this.chaseZ) + Math.sin(this.elapsed * 2) * 1.1;
      const jy = roadElevationY(this.chapter, this.chaseZ);
      this.duraiJeep.position.set(jx, jy, this.chaseZ);
      this.duraiJeep.rotation.y = roadHeading;

      const beacon = this.duraiJeep.getObjectByName('beacon');
      if (beacon instanceof THREE.Mesh) {
        (beacon.material as THREE.MeshBasicMaterial).color.setHex(
          Math.sin(this.elapsed * 14) > 0 ? 0xef4444 : 0x3b82f6,
        );
      }

      if (this.chaseDistance <= 4.2 && this.hitCooldown <= 0) {
        this.damage = Math.min(100, this.damage + 18 * diffMult.damageTaken);
        this.chaseDistance = 13;
        this.damageFlash = 1.0;
        this.hitCooldown = 1.2;
        this.audio.playImpact();
        if (this.damage >= 100) {
          this.triggerFail('damage');
          return;
        }
      }
    }

    // Finish line check
    if (this.lorryZ <= this.finishZ) {
      this.completeChapter();
      return;
    }

    // Dynamic driving camera: Chase OR Cabin First-Person behind steering wheel & wipers
    if (this.cameraMode === 'cabin') {
      const targetFov = 68 + (this.lorrySpeed / topSpeed) * 6;
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 5, dt);
      this.camera.updateProjectionMatrix();

      _tmpV.copy(this.lorry.cabAnchor);
      this.lorry.body.localToWorld(_tmpV);
      _tmpV2.set(0.38, 2.34, -22);
      this.lorry.body.localToWorld(_tmpV2);
      this.camera.position.copy(_tmpV);
      this.camera.lookAt(_tmpV2);
    } else {
      const targetFov = 58 + (this.lorrySpeed / topSpeed) * 9;
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 4, dt);
      this.camera.updateProjectionMatrix();

      _camPos.set(
        roadX + this.lorryXOffset * 0.72 + Math.sin(roadHeading) * 11,
        roadY + 5.1,
        this.lorryZ + 11.4,
      );
      _camTarget.set(roadX + this.lorryXOffset * 0.85, roadY + 1.65, this.lorryZ - 9.5);
      this.clampCameraCollision(_camTarget, _camPos, roadY);
      this.camera.position.lerp(_camPos, Math.min(1, dt * 8));
      this.camera.lookAt(_camTarget);
    }
  }

  private emitHud(): void {
    const meta = CHAPTERS[this.chapter - 1];
    let interactPrompt: string | null = null;
    let interactTamil: string | null = null;
    let taskCountText: string | null = null;

    if (this.chapter === 1) {
      taskCountText = this.carriedCrate
        ? `Carrying crate · ${this.cratesLoaded}/3 loaded`
        : `${this.cratesLoaded}/3 crates loaded`;
    } else if (this.chapter === 3) {
      const stepsDone = (this.talkedMurugesan ? 1 : 0) + (this.talkedSelvi ? 1 : 0) + (this.lorryRepaired ? 1 : 0);
      taskCountText = this.hasWrench && !this.lorryRepaired ? `Wrench ready · ${stepsDone}/3 done` : `${stepsDone}/3 tasks done`;
    } else if (this.chapter === 4) {
      taskCountText = this.gateOpen ? 'Gate open' : this.crouching ? 'Crouching · Quiet' : 'Slip to switch';
    } else if (this.chapter === 6) {
      taskCountText = this.winchesDone < 3 ? `Winches ${this.winchesDone}/3` : 'Cross the bridge';
    }

    if (this.mode === 'on_foot') {
      for (const item of this.interactables) {
        if (item.done) continue;
        if (item.kind === 'lorry_load' && !this.carriedCrate) continue;
        if (item.kind === 'repair' && (!this.hasWrench || this.lorryRepaired)) continue;
        if (item.kind === 'village' && this.winchesDone < 3) continue;
        if (this.playerPos.distanceTo(item.pos) <= item.radius) {
          interactPrompt = item.labelEn;
          interactTamil = item.labelTa;
          break;
        }
      }
    }

    let activeSubtitle: LocalizedLine | null = null;
    if (this.mode === 'cutscene' && this.activeCutscene) {
      activeSubtitle = this.activeCutscene.shots[this.cutsceneShotIdx]?.line ?? null;
    }

    const progress =
      this.mode === 'driving'
        ? THREE.MathUtils.clamp(-this.lorryZ / Math.max(1, -this.finishZ), 0, 1)
        : this.chapter === 1
          ? this.cratesLoaded / 3
          : this.chapter === 6
            ? this.winchesDone / 3
            : this.chapter === 3
              ? ((this.talkedMurugesan ? 1 : 0) + (this.talkedSelvi ? 1 : 0) + (this.lorryRepaired ? 1 : 0)) / 3
              : this.gateOpen
                ? 1
                : THREE.MathUtils.clamp((10.5 - this.playerPos.z) / 33, 0, 0.95);

    this.callbacks.onHudUpdate({
      chapter: this.chapter,
      mode: this.mode,
      cameraMode: this.cameraMode,
      objectiveTamil: meta.objectiveTa,
      objectiveEnglish: meta.objectiveEn,
      fuel: Math.round(this.fuel),
      damage: Math.round(this.damage),
      medicine: Math.round(this.medicine),
      timeLeft: Math.max(0, Math.round(this.timeLeft)),
      trust: Math.round(this.trust),
      speedKmh: this.mode === 'driving' ? Math.round(this.lorrySpeed * 2.2) : 0,
      progress,
      crouching: this.crouching,
      stealthAlert: this.stealthAlert,
      chaseDistance: Math.round(this.chaseDistance),
      interactPrompt,
      interactTamil,
      interactKey: 'E',
      activeSubtitle,
      activeDialogue: this.activeDialogue,
      activeDialogueIndex: this.activeDialogueIndex,
      showChoices: this.dialogueShowChoices,
      cutsceneTitle: this.mode === 'cutscene' ? meta.title : null,
      fadeOpacity: this.fadeOpacity,
      cassetteToast: this.cassetteToast,
      damageFlash: this.damageFlash,
      lightningFlash: this.lightningFlash,
      hornActive: this.hornTimer > 0,
      taskCountText,
      isGroundedOnMobile: this.isTouchDevice,
    });
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      gl.flush();
      const poll = () => {
        if (this.disposed) return;
        const status = sync && gl.getSyncParameter ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.ALREADY_SIGNALED;
        if (status === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 8);
        } else {
          if (sync && gl.deleteSync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(() => this.tick(), 80);
        }
      };
      this.frameId = window.setTimeout(poll, 8);
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private tick(): void {
    if (this.disposed || this.contextLost) return;
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;

    this.updateFrame(dt);
    this.renderer.render(this.scene, this.camera);
    this.scheduleNextFrame();
  }

  private handleResize = (): void => {
    const w = Math.max(1, this.container.clientWidth || window.innerWidth);
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    this.audio.unlock();
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    this.keys.add(e.code);

    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (this.screen === 'playing' || this.screen === 'paused') {
        this.callbacks.onPauseRequest();
      }
      return;
    }
    if (e.code === 'KeyE' || (e.code === 'Enter' && this.screen === 'playing')) {
      this.triggerAction();
    } else if (e.code === 'Space' && (this.mode === 'cutscene' || this.mode === 'dialogue')) {
      this.triggerAction();
    } else if (e.code === 'KeyC') {
      this.toggleCrouch();
    } else if (e.code === 'KeyH' || e.code === 'KeyF') {
      this.triggerHorn();
    } else if (e.code === 'KeyT') {
      this.playLatestCassette();
    } else if (e.code === 'KeyV') {
      this.toggleCameraMode();
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private handlePointerDown = (e: PointerEvent): void => {
    this.audio.unlock();
    if (this.mode === 'on_foot' && e.button === 0) {
      this.dragActive = true;
      this.lastDragX = e.clientX;
    }
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (!this.dragActive || this.mode !== 'on_foot') return;
    const dx = e.clientX - this.lastDragX;
    this.lastDragX = e.clientX;
    const sign = this.settings.invertCameraX ? -1 : 1;
    this.camYaw -= dx * 0.006 * sign;
  };

  private handlePointerUp = (): void => {
    this.dragActive = false;
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.contextLost = true;
  };

  private handleContextRestored = (): void => {
    this.contextLost = false;
    this.lastTime = performance.now();
    this.scheduleNextFrame();
  };

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    dom.addEventListener('webglcontextlost', this.handleContextLost);
    dom.addEventListener('webglcontextrestored', this.handleContextRestored);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);

    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    dom.removeEventListener('webglcontextlost', this.handleContextLost);
    dom.removeEventListener('webglcontextrestored', this.handleContextRestored);

    this.clearWorld();
    this.rainSystem?.mesh.geometry.dispose();
    if (this.rainSystem) (this.rainSystem.mesh.material as THREE.Material).dispose();
    this.roadTex.dispose();
    this.bannerTex.dispose();
    this.grassTex.dispose();
    this.shadowTex.dispose();
    this.renderer.dispose();
    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}
