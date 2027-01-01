export type Difficulty = 'easy' | 'normal' | 'hard';
export type QualityTier = 'low' | 'medium' | 'high';
export type CameraMode = 'chase' | 'cabin' | 'fps';
export type ChapterId = 1 | 2 | 3 | 4 | 5 | 6;
export type MusicTheme = 'menu' | 'drive' | 'chase' | 'emotion' | 'ending' | 'silence';
export type EndingId = 'dawn_hero' | 'bittersweet_delivery' | 'bitter_promise';

export type ScreenMode =
  | 'title'
  | 'playing'
  | 'paused'
  | 'chapter_summary'
  | 'game_over'
  | 'ending';

export type GameplayMode = 'on_foot' | 'driving' | 'cutscene' | 'dialogue';

export interface LocalizedLine {
  speakerId: 'vetri' | 'selvi' | 'murugesan' | 'durai' | 'kayal' | 'guard' | 'narrator';
  tamil: string;
  english: string;
  duration?: number;
  gesture?: 'idle' | 'talk' | 'wave' | 'point' | 'plead' | 'nod' | 'threaten' | 'cheer';
}

export interface DialogueChoice {
  id: string;
  tamil: string;
  english: string;
  trustDelta: number;
  medicineDelta?: number;
  timeDelta?: number;
  reply: LocalizedLine;
}

export interface DialogueScene {
  id: string;
  lines: LocalizedLine[];
  choices?: DialogueChoice[];
  onCompleteTag?: string;
}

export interface CutsceneShot {
  fromPos: [number, number, number];
  toPos: [number, number, number];
  fromTarget: [number, number, number];
  toTarget: [number, number, number];
  line: LocalizedLine;
  fadeIn?: boolean;
  fadeOut?: boolean;
}

export interface CutsceneDefinition {
  id: string;
  theme: MusicTheme;
  shots: CutsceneShot[];
}

export interface GameSettings {
  difficulty: Difficulty;
  quality: QualityTier;
  qualityAutoDetected: boolean;
  musicVolume: number; // 0..1
  sfxVolume: number; // 0..1
  muted: boolean;
  showTouchControls: 'auto' | 'always' | 'off';
  tamilSubtitles: boolean;
  invertCameraX: boolean;
}

export interface CheckpointData {
  chapter: ChapterId;
  fuel: number;
  damage: number; // 0..100 (100 = wrecked)
  timeLeft: number; // seconds until sunrise
  trust: number; // 0..100
  medicine: number; // 0..100
  cassettes: number[]; // collected cassette IDs 1..6
}

export interface SaveData {
  version: number;
  unlockedChapter: ChapterId;
  currentChapter: ChapterId;
  checkpoint: CheckpointData;
  collectedCassettes: number[];
  completedChapters: ChapterId[];
  bestEnding: EndingId | null;
  lastSavedAt: number;
}

export interface HudSnapshot {
  chapter: ChapterId;
  mode: GameplayMode;
  cameraMode: CameraMode;
  objectiveTamil: string;
  objectiveEnglish: string;
  fuel: number;
  damage: number;
  medicine: number;
  timeLeft: number;
  trust: number;
  speedKmh: number;
  progress: number; // 0..1 chapter progress
  crouching: boolean;
  stealthAlert: number; // 0..1
  chaseDistance: number; // meters (Ch 5)
  interactPrompt: string | null;
  interactTamil: string | null;
  interactKey: string;
  activeSubtitle: LocalizedLine | null;
  activeDialogue: DialogueScene | null;
  activeDialogueIndex: number;
  showChoices: boolean;
  cutsceneTitle: string | null;
  fadeOpacity: number;
  cassetteToast: { id: number; title: string; tamil: string; english: string } | null;
  damageFlash: number;
  lightningFlash: number;
  hornActive: boolean;
  taskCountText: string | null;
  isGroundedOnMobile: boolean;
}

export interface ChapterSummaryData {
  chapter: ChapterId;
  nextChapter: ChapterId | null;
  timeLeft: number;
  fuel: number;
  damage: number;
  trust: number;
  medicine: number;
  cassettesInChapter: number;
  totalCassettes: number;
  choicesMade: number;
}

export interface EndingResult {
  endingId: EndingId;
  timeLeft: number;
  medicine: number;
  trust: number;
  damage: number;
  cassettes: number;
}
