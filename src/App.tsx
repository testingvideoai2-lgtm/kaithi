import React, { useEffect, useRef, useState } from 'react';
import { Download, RefreshCw, WifiOff } from 'lucide-react';
import { GameHud } from './components/GameHud';
import { MenuPanels, type MenuModalType } from './components/MenuPanels';
import { TouchControls } from './components/TouchControls';
import { useAppUpdate, useOnlineStatus, usePWAInstall } from './components/usePWA';
import { AudioEngine } from './game/audio';
import { PrisonersJourneyEngine } from './game/engine';
import {
  clearSave,
  createDefaultSave,
  loadSave,
  loadSettings,
  mergeChapterComplete,
  rankEnding,
  saveSettings,
  writeSave,
} from './game/save';
import { CASSETTES, UI_TEXT } from './game/strings';
import type {
  ChapterId,
  ChapterSummaryData,
  CheckpointData,
  EndingResult,
  GameSettings,
  HudSnapshot,
  SaveData,
  ScreenMode,
} from './game/types';

const INITIAL_HUD: HudSnapshot = {
  chapter: 1,
  mode: 'cutscene',
  cameraMode: 'chase',
  objectiveTamil: '',
  objectiveEnglish: '',
  fuel: 100,
  damage: 0,
  medicine: 100,
  timeLeft: 420,
  trust: 60,
  speedKmh: 0,
  progress: 0,
  crouching: false,
  stealthAlert: 0,
  chaseDistance: 24,
  interactPrompt: null,
  interactTamil: null,
  interactKey: 'E',
  activeSubtitle: null,
  activeDialogue: null,
  activeDialogueIndex: 0,
  showChoices: false,
  cutsceneTitle: null,
  fadeOpacity: 0,
  cassetteToast: null,
  damageFlash: 0,
  lightningFlash: 0,
  hornActive: false,
  taskCountText: null,
  isGroundedOnMobile: false,
};

export default function App() {
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<PrisonersJourneyEngine | null>(null);
  const audioRef = useRef<AudioEngine | null>(null);
  const screenRef = useRef<ScreenMode>('title');

  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [saveData, setSaveData] = useState<SaveData>(() => loadSave() ?? createDefaultSave());
  const [hasExistingSave, setHasExistingSave] = useState<boolean>(() => Boolean(loadSave()));
  const [screen, setScreen] = useState<ScreenMode>('title');
  const [openModal, setOpenModal] = useState<MenuModalType>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [chapterSummary, setChapterSummary] = useState<ChapterSummaryData | null>(null);
  const [gameOverReason, setGameOverReason] = useState<'damage' | 'fuel' | 'time' | 'caught' | 'medicine' | null>(null);
  const [endingResult, setEndingResult] = useState<EndingResult | null>(null);
  const [isTouchViewport, setIsTouchViewport] = useState(false);

  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const isOnline = useOnlineStatus();
  const { needRefresh, applyUpdate } = useAppUpdate();

  useEffect(() => {
    screenRef.current = screen;
  }, [screen]);

  useEffect(() => {
    const checkTouch = () => {
      setIsTouchViewport(
        'ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth < 768,
      );
    };
    checkTouch();
    window.addEventListener('resize', checkTouch);
    return () => window.removeEventListener('resize', checkTouch);
  }, []);

  // Mount Three.js engine and Web Audio engine once
  useEffect(() => {
    if (!canvasHostRef.current) return;
    const audio = new AudioEngine();
    const initialSettings = loadSettings();
    audio.setVolumes(initialSettings.musicVolume, initialSettings.sfxVolume, initialSettings.muted);
    audioRef.current = audio;

    const engine = new PrisonersJourneyEngine(canvasHostRef.current, initialSettings, audio, {
      onHudUpdate: (snap) => setHud(snap),
      onCheckpointSave: (cp: CheckpointData) => {
        setSaveData((prev) => {
          const next = mergeChapterComplete(prev, cp.chapter, cp);
          writeSave(next);
          return next;
        });
        setHasExistingSave(true);
      },
      onChapterComplete: (summary) => {
        setChapterSummary(summary);
        setScreen('chapter_summary');
      },
      onGameOver: (reason) => {
        setGameOverReason(reason);
        setScreen('game_over');
      },
      onEnding: (result, cp) => {
        setSaveData((prev) => {
          const next: SaveData = {
            ...mergeChapterComplete(prev, 6, cp),
            bestEnding: rankEnding(prev.bestEnding, result.endingId),
          };
          writeSave(next);
          return next;
        });
        setHasExistingSave(true);
        setEndingResult(result);
        setScreen('ending');
      },
      onPauseRequest: () => {
        setScreen((curr) => {
          const next: ScreenMode = curr === 'playing' ? 'paused' : curr === 'paused' ? 'playing' : curr;
          engine.setScreen(next);
          return next;
        });
      },
    });
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
      audio.dispose();
      audioRef.current = null;
    };
  }, []);

  const handleUpdateSettings = (next: GameSettings) => {
    setSettings(next);
    saveSettings(next);
    engineRef.current?.updateSettings(next);
  };

  const startNewGame = () => {
    audioRef.current?.unlock();
    const fresh = createDefaultSave();
    setSaveData(fresh);
    setHasExistingSave(true);
    writeSave(fresh);
    setOpenModal(null);
    setScreen('playing');
    engineRef.current?.startChapter(1, fresh.checkpoint);
  };

  const continueGame = () => {
    audioRef.current?.unlock();
    const target = saveData.currentChapter || saveData.checkpoint.chapter || 1;
    setOpenModal(null);
    setScreen('playing');
    engineRef.current?.startChapter(target, { ...saveData.checkpoint, chapter: target });
  };

  const startChapter = (ch: ChapterId) => {
    audioRef.current?.unlock();
    setOpenModal(null);
    setScreen('playing');
    const cp: CheckpointData = {
      ...saveData.checkpoint,
      chapter: ch,
      fuel: Math.max(70, saveData.checkpoint.fuel),
      damage: Math.min(25, saveData.checkpoint.damage),
      medicine: Math.max(75, saveData.checkpoint.medicine),
    };
    engineRef.current?.startChapter(ch, cp);
  };

  const returnToMainMenu = () => {
    setOpenModal(null);
    setScreen('title');
    engineRef.current?.setScreen('title');
  };

  const restartCheckpoint = () => {
    const ch = screen === 'game_over' || screen === 'paused' ? hud.chapter : saveData.currentChapter;
    setScreen('playing');
    engineRef.current?.startChapter(ch, {
      ...saveData.checkpoint,
      chapter: ch,
      fuel: 100,
      damage: 0,
      medicine: Math.max(70, saveData.checkpoint.medicine),
    });
  };

  const handleResetProgress = () => {
    clearSave();
    const fresh = createDefaultSave();
    setSaveData(fresh);
    setHasExistingSave(false);
  };

  const handlePlayCassetteById = (id: number) => {
    audioRef.current?.unlock();
    audioRef.current?.playCassette();
    const meta = CASSETTES.find((c) => c.id === id);
    if (meta) {
      setHud((prev) => ({
        ...prev,
        cassetteToast: {
          id: meta.id,
          title: meta.title,
          tamil: meta.line.tamil,
          english: meta.line.english,
        },
      }));
    }
  };

  const showTouch =
    screen === 'playing' &&
    (settings.showTouchControls === 'always' ||
      (settings.showTouchControls === 'auto' && isTouchViewport));

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#071224]">
      {/* Isolated WebGL canvas mount */}
      <div ref={canvasHostRef} className="absolute inset-0 w-full h-full" />

      {/* Title Screen overlay floating cleanly over the live 3D lorry in the rain */}
      {screen === 'title' && !openModal && (
        <div className="fixed inset-0 z-20 flex flex-col justify-between p-6 sm:p-10 pointer-events-none bg-gradient-to-r from-[#040c18]/88 via-[#040c18]/45 to-transparent">
          {/* Top subtle row: Tamil tagline + offline/update controls */}
          <div className="flex items-start justify-between gap-4 pointer-events-auto">
            <div>
              <h1 className="display-title text-5xl sm:text-7xl font-bold text-slate-50 leading-[1.02]">
                {UI_TEXT.title}
              </h1>
              <p className="text-xs sm:text-sm text-slate-300 mt-2 max-w-md">
                {UI_TEXT.subtitle}
              </p>
            </div>

            <div className="flex flex-col items-end gap-2">
              {!isOnline && (
                <div className="inline-flex items-center gap-1.5 text-xs text-amber-200 bg-[#071224]/88 border border-amber-500/40 rounded-lg px-3 py-1.5">
                  <WifiOff className="w-3.5 h-3.5" />
                  <span>{UI_TEXT.menu.offlineBadge}</span>
                </div>
              )}

              {needRefresh && (
                <button
                  onClick={applyUpdate}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-amber-500 text-slate-950 text-xs font-bold hover:bg-amber-400 transition-colors cursor-pointer shadow-lg"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  {UI_TEXT.menu.updateAvailable}
                </button>
              )}

              {!isInstalled && isInstallable && (
                <button
                  onClick={() => void install()}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-amber-400/70 bg-[#071224]/88 text-amber-200 text-xs font-semibold hover:bg-[#10233d] transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  {UI_TEXT.menu.installGame}
                </button>
              )}

              {!isInstalled && !isInstallable && isIOS && (
                <button
                  onClick={() => setOpenModal('ios_install')}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-600/80 bg-[#071224]/88 text-slate-200 text-xs font-medium hover:border-amber-400 transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  {UI_TEXT.menu.installIos}
                </button>
              )}
            </div>
          </div>

          {/* Left-anchored clean menu actions (unobstructed lorry right/center) */}
          <div className="flex flex-col items-start gap-2.5 max-w-xs pointer-events-auto pb-1">
            {hasExistingSave && (
              <button
                onClick={continueGame}
                className="w-56 py-3 px-5 rounded-lg bg-amber-500 text-slate-950 text-sm font-bold text-left hover:bg-amber-400 transition-colors shadow-lg cursor-pointer"
              >
                {UI_TEXT.menu.continue}{' '}
                <span className="text-xs font-medium opacity-80">· Ch {saveData.currentChapter}</span>
              </button>
            )}
            <button
              onClick={startNewGame}
              className={`w-56 py-3 px-5 rounded-lg text-sm font-bold text-left transition-colors cursor-pointer ${
                hasExistingSave
                  ? 'border border-amber-400/70 bg-[#071224]/85 text-amber-200 hover:bg-[#10233d]'
                  : 'bg-amber-500 text-slate-950 hover:bg-amber-400 shadow-lg'
              }`}
            >
              {UI_TEXT.menu.newGame}
            </button>

            <nav className="grid grid-cols-2 gap-x-6 gap-y-2 pt-3 text-sm text-slate-200">
              <button
                onClick={() => setOpenModal('chapters')}
                className="text-left hover:text-amber-300 transition-colors cursor-pointer whitespace-nowrap"
              >
                {UI_TEXT.menu.chapters}
              </button>
              <button
                onClick={() => setOpenModal('characters')}
                className="text-left hover:text-amber-300 transition-colors cursor-pointer whitespace-nowrap"
              >
                {UI_TEXT.menu.characters}
              </button>
              <button
                onClick={() => setOpenModal('settings')}
                className="text-left hover:text-amber-300 transition-colors cursor-pointer whitespace-nowrap"
              >
                {UI_TEXT.menu.settings}
              </button>
              <button
                onClick={() => setOpenModal('how_to_play')}
                className="text-left hover:text-amber-300 transition-colors cursor-pointer whitespace-nowrap"
              >
                {UI_TEXT.menu.howToPlay}
              </button>
              <button
                onClick={() => setOpenModal('credits')}
                className="text-left hover:text-amber-300 transition-colors cursor-pointer whitespace-nowrap"
              >
                {UI_TEXT.menu.credits}
              </button>
            </nav>
          </div>
        </div>
      )}

      {/* Non-intrusive Update button when in-game/paused if a new build is deployed */}
      {needRefresh && screen !== 'title' && (
        <div className="fixed bottom-4 left-4 z-50">
          <button
            onClick={applyUpdate}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-amber-500 text-slate-950 text-xs font-bold shadow-lg cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            {UI_TEXT.menu.updateAvailable}
          </button>
        </div>
      )}

      {/* Gameplay HUD, Cutscenes, Dialogue, Pause, Summary, Game Over & Endings */}
      <GameHud
        screen={screen}
        hud={hud}
        settings={settings}
        chapterSummary={chapterSummary}
        gameOverReason={gameOverReason}
        endingResult={endingResult}
        onPauseToggle={() => {
          const next: ScreenMode = screen === 'playing' ? 'paused' : 'playing';
          setScreen(next);
          engineRef.current?.setScreen(next);
        }}
        onSkipCutscene={() => engineRef.current?.skipCutscene()}
        onAdvanceDialogue={() => engineRef.current?.advanceDialogue()}
        onSelectChoice={(choice) => engineRef.current?.selectDialogueChoice(choice)}
        onInteract={() => engineRef.current?.triggerAction()}
        onPlayTape={() => engineRef.current?.playLatestCassette()}
        onToggleCamera={() => engineRef.current?.toggleCameraMode()}
        onRestartCheckpoint={restartCheckpoint}
        onOpenSettings={() => setOpenModal('settings')}
        onMainMenu={returnToMainMenu}
        onNextChapter={() => {
          if (chapterSummary?.nextChapter) {
            startChapter(chapterSummary.nextChapter);
          } else {
            returnToMainMenu();
          }
        }}
        onPlayAgain={startNewGame}
      />

      {/* Mobile / Touch Controls */}
      <TouchControls
        visible={showTouch}
        mode={hud.mode}
        crouching={hud.crouching}
        chapter={hud.chapter}
        onInput={(patch) => engineRef.current?.setVirtualInput(patch)}
        onAction={() => engineRef.current?.triggerAction()}
        onHorn={() => engineRef.current?.triggerHorn()}
        onToggleCrouch={() => engineRef.current?.toggleCrouch()}
        onTape={() => engineRef.current?.playLatestCassette()}
      />

      {/* Modals (Chapters, Characters, Settings, How to Play, Credits, iOS Install) */}
      <MenuPanels
        openModal={openModal}
        onClose={() => setOpenModal(null)}
        saveData={saveData}
        settings={settings}
        onUpdateSettings={handleUpdateSettings}
        onSelectChapter={startChapter}
        onResetProgress={handleResetProgress}
        onPlayCassette={handlePlayCassetteById}
      />
    </div>
  );
}
