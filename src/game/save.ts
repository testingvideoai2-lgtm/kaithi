import type {
  ChapterId,
  Difficulty,
  EndingId,
  GameSettings,
  QualityTier,
  SaveData,
} from './types';

const SAVE_KEY = 'prisoners_journey_save_v1';
const SETTINGS_KEY = 'prisoners_journey_settings_v1';

export function detectOptimalQuality(): QualityTier {
  if (typeof window === 'undefined') return 'medium';

  let isSoftwareGl = false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return 'low';
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const gpu = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
    if (/SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu)) {
      isSoftwareGl = true;
    }
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  } catch {
    isSoftwareGl = true;
  }

  const nav = navigator as Navigator & { deviceMemory?: number };
  const memory = nav.deviceMemory ?? 4;
  const cores = nav.hardwareConcurrency ?? 4;
  const isSmallMobile = window.innerWidth < 820 && /android|iphone|ipad/i.test(navigator.userAgent);

  if (isSoftwareGl || memory <= 3 || cores <= 4) {
    return 'low';
  }
  if (isSmallMobile || memory <= 6 || cores <= 6) {
    return 'medium';
  }
  return 'high';
}

export function getDifficultyMultipliers(diff: Difficulty) {
  switch (diff) {
    case 'easy':
      return {
        fuelDrain: 0.65,
        damageTaken: 0.6,
        timeDrain: 0.72,
        guardSightRange: 0.78,
        guardSpeed: 0.8,
        chaseSpeed: 0.84,
      };
    case 'hard':
      return {
        fuelDrain: 1.35,
        damageTaken: 1.4,
        timeDrain: 1.25,
        guardSightRange: 1.22,
        guardSpeed: 1.2,
        chaseSpeed: 1.15,
      };
    default:
      return {
        fuelDrain: 1.0,
        damageTaken: 1.0,
        timeDrain: 1.0,
        guardSightRange: 1.0,
        guardSpeed: 1.0,
        chaseSpeed: 1.0,
      };
  }
}

export function createDefaultSettings(): GameSettings {
  return {
    difficulty: 'normal',
    quality: detectOptimalQuality(),
    qualityAutoDetected: true,
    musicVolume: 0.65,
    sfxVolume: 0.78,
    muted: false,
    showTouchControls: 'auto',
    tamilSubtitles: true,
    invertCameraX: false,
  };
}

export function createDefaultSave(): SaveData {
  return {
    version: 1,
    unlockedChapter: 1,
    currentChapter: 1,
    checkpoint: {
      chapter: 1,
      fuel: 100,
      damage: 0,
      timeLeft: 420,
      trust: 60,
      medicine: 100,
      cassettes: [],
    },
    collectedCassettes: [],
    completedChapters: [],
    bestEnding: null,
    lastSavedAt: Date.now(),
  };
}

export function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return createDefaultSettings();
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return { ...createDefaultSettings(), ...parsed };
  } catch {
    return createDefaultSettings();
  }
}

export function saveSettings(settings: GameSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage quota issues
  }
}

export function loadSave(): SaveData | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SaveData;
    if (!parsed || typeof parsed.unlockedChapter !== 'number') return null;
    return parsed;
  } catch {
    return null;
  }
}

export function writeSave(save: SaveData): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({ ...save, lastSavedAt: Date.now() }));
  } catch {
    // ignore
  }
}

export function clearSave(): void {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // ignore
  }
}

export function mergeChapterComplete(
  prev: SaveData,
  chapter: ChapterId,
  nextCheckpoint: SaveData['checkpoint'],
): SaveData {
  const completedSet = new Set<ChapterId>([...prev.completedChapters, chapter]);
  const nextCh = (chapter < 6 ? chapter + 1 : 6) as ChapterId;
  const unlocked = Math.max(prev.unlockedChapter, nextCh) as ChapterId;
  const cassetteSet = new Set<number>([...prev.collectedCassettes, ...nextCheckpoint.cassettes]);
  return {
    ...prev,
    unlockedChapter: unlocked,
    currentChapter: nextCh,
    checkpoint: {
      ...nextCheckpoint,
      chapter: nextCh,
      cassettes: Array.from(cassetteSet),
    },
    collectedCassettes: Array.from(cassetteSet),
    completedChapters: Array.from(completedSet),
    lastSavedAt: Date.now(),
  };
}

export function rankEnding(prev: EndingId | null, next: EndingId): EndingId {
  const order: Record<EndingId, number> = {
    dawn_hero: 3,
    bittersweet_delivery: 2,
    bitter_promise: 1,
  };
  if (!prev) return next;
  return order[next] >= order[prev] ? next : prev;
}
