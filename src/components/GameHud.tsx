import React from 'react';
import { Camera, Disc3, FastForward, Pause, Play, RotateCcw } from 'lucide-react';
import { CHAPTERS, ENDINGS, SPEAKER_NAMES, UI_TEXT } from '../game/strings';
import type {
  ChapterSummaryData,
  DialogueChoice,
  EndingResult,
  GameSettings,
  HudSnapshot,
  ScreenMode,
} from '../game/types';

interface GameHudProps {
  screen: ScreenMode;
  hud: HudSnapshot;
  settings: GameSettings;
  chapterSummary: ChapterSummaryData | null;
  gameOverReason: 'damage' | 'fuel' | 'time' | 'caught' | 'medicine' | null;
  endingResult: EndingResult | null;
  onPauseToggle: () => void;
  onSkipCutscene: () => void;
  onAdvanceDialogue: () => void;
  onSelectChoice: (choice: DialogueChoice) => void;
  onInteract: () => void;
  onPlayTape: () => void;
  onToggleCamera: () => void;
  onRestartCheckpoint: () => void;
  onOpenSettings: () => void;
  onMainMenu: () => void;
  onNextChapter: () => void;
  onPlayAgain: () => void;
}

function formatClock(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.max(0, seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const GameHud: React.FC<GameHudProps> = ({
  screen,
  hud,
  settings,
  chapterSummary,
  gameOverReason,
  endingResult,
  onPauseToggle,
  onSkipCutscene,
  onAdvanceDialogue,
  onSelectChoice,
  onInteract,
  onPlayTape,
  onToggleCamera,
  onRestartCheckpoint,
  onOpenSettings,
  onMainMenu,
  onNextChapter,
  onPlayAgain,
}) => {
  const chapterMeta = CHAPTERS[hud.chapter - 1];

  return (
    <>
      {/* Subtle screen flashes for thunder & road impacts */}
      {hud.lightningFlash > 0.65 && (
        <div
          className="fixed inset-0 z-10 pointer-events-none bg-sky-100"
          style={{ opacity: Math.min(0.28, (hud.lightningFlash - 0.6) * 0.6) }}
        />
      )}
      {hud.damageFlash > 0.05 && (
        <div
          className="fixed inset-0 z-10 pointer-events-none bg-red-600"
          style={{ opacity: hud.damageFlash * 0.25 }}
        />
      )}
      {hud.fadeOpacity > 0.01 && (
        <div
          className="fixed inset-0 z-30 pointer-events-none bg-black"
          style={{ opacity: hud.fadeOpacity }}
        />
      )}

      {/* Active Gameplay HUD */}
      {screen === 'playing' && hud.mode !== 'cutscene' && (
        <div className="fixed inset-x-0 top-0 z-20 pointer-events-none px-4 pt-3 sm:px-5 sm:pt-4 flex flex-wrap items-start justify-between gap-3">
          {/* Left: Chapter objective & meters */}
          <div className="bg-[#071224]/86 border border-slate-700/70 rounded-lg px-3.5 py-2.5 max-w-md pointer-events-auto">
            <div className="flex items-center gap-2 text-xs text-slate-300">
              <span className="font-semibold text-amber-300">
                Ch {hud.chapter} · {chapterMeta.title}
              </span>
              {hud.taskCountText && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums text-slate-200">{hud.taskCountText}</span>
                </>
              )}
            </div>
            <p className="text-xs text-slate-100 mt-1">{hud.objectiveEnglish}</p>
            {settings.tamilSubtitles && (
              <p className="tamil-text text-[11px] text-amber-200/85 mt-0.5">
                {hud.objectiveTamil}
              </p>
            )}
          </div>

          {/* Right: Compact meters + Pause */}
          <div className="flex items-center gap-2 pointer-events-auto">
            <div className="bg-[#071224]/86 border border-slate-700/70 rounded-lg px-3.5 py-2 flex items-center gap-3.5 text-xs">
              <div>
                <p className="text-[10px] text-slate-400">{UI_TEXT.hud.fuel}</p>
                <p className={`font-mono tabular-nums font-medium ${hud.fuel < 25 ? 'text-red-400' : 'text-amber-300'}`}>
                  {hud.fuel}%
                </p>
              </div>
              <div>
                <p className="text-[10px] text-slate-400">{UI_TEXT.hud.hull}</p>
                <p className={`font-mono tabular-nums font-medium ${hud.damage > 70 ? 'text-red-400' : 'text-slate-100'}`}>
                  {100 - hud.damage}%
                </p>
              </div>
              <div>
                <p className="text-[10px] text-slate-400">{UI_TEXT.hud.trust}</p>
                <p className="font-mono tabular-nums font-medium text-sky-300">{hud.trust}</p>
              </div>
              <div>
                <p className="text-[10px] text-slate-400">{UI_TEXT.hud.dawn}</p>
                <p className={`font-mono tabular-nums font-medium ${hud.timeLeft < 60 ? 'text-red-400' : 'text-amber-200'}`}>
                  {formatClock(hud.timeLeft)}
                </p>
              </div>
            </div>

            <button
              onClick={onToggleCamera}
              aria-label={UI_TEXT.hud.camera}
              title={`${UI_TEXT.hud.camera} (V)`}
              className="h-10 px-2.5 flex items-center justify-center gap-1.5 rounded-lg border border-slate-700/80 bg-[#071224]/88 text-sky-200 hover:bg-slate-800 cursor-pointer text-[11px] font-medium whitespace-nowrap"
            >
              <Camera className="w-4 h-4 shrink-0" />
              <span>
                {hud.cameraMode === 'cabin'
                  ? UI_TEXT.hud.camCabin
                  : hud.cameraMode === 'fps'
                    ? UI_TEXT.hud.camFps
                    : UI_TEXT.hud.camChase}
              </span>
            </button>
            <button
              onClick={onPlayTape}
              aria-label={UI_TEXT.hud.tape}
              title={UI_TEXT.hud.tape}
              className="w-10 h-10 flex items-center justify-center rounded-lg border border-slate-700/80 bg-[#071224]/88 text-amber-300 hover:bg-slate-800 cursor-pointer"
            >
              <Disc3 className="w-4 h-4" />
            </button>
            <button
              onClick={onPauseToggle}
              aria-label={UI_TEXT.hud.pause}
              title={UI_TEXT.hud.pause}
              className="w-10 h-10 flex items-center justify-center rounded-lg border border-slate-700/80 bg-[#071224]/88 text-slate-100 hover:bg-slate-800 cursor-pointer"
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Driving speedometer & Chase distance */}
      {screen === 'playing' && hud.mode === 'driving' && (
        <div className="fixed bottom-5 right-5 z-10 pointer-events-none hidden sm:flex items-end gap-3">
          {hud.chapter === 5 && (
            <div className="bg-[#2a0f12]/90 border border-red-500/60 rounded-lg px-3.5 py-2 text-right">
              <p className="text-[10px] text-red-200">{UI_TEXT.hud.duraiBehind}</p>
              <p className="font-mono tabular-nums text-lg font-semibold text-red-300">
                {hud.chaseDistance}m
              </p>
            </div>
          )}
          <div className="bg-[#071224]/88 border border-slate-700/70 rounded-lg px-4 py-2 text-right">
            <p className="font-mono tabular-nums text-2xl font-semibold text-amber-300 leading-none">
              {hud.speedKmh}
            </p>
            <p className="text-[10px] text-slate-400 mt-0.5">
              {UI_TEXT.hud.kmh} · {Math.round(hud.progress * 100)}%
            </p>
          </div>
        </div>
      )}

      {/* Stealth alert readout (Chapter 4) */}
      {screen === 'playing' && hud.mode === 'on_foot' && hud.chapter === 4 && (
        <div className="fixed top-24 left-1/2 -translate-x-1/2 z-20 pointer-events-none">
          <div className="bg-[#071224]/90 border border-slate-600/80 rounded-lg px-3.5 py-1.5 flex items-center gap-3 text-xs">
            <span className={hud.stealthAlert > 0.25 ? 'text-red-300 font-semibold' : 'text-sky-300'}>
              {hud.stealthAlert > 0.25 ? UI_TEXT.hud.alert : UI_TEXT.hud.hidden}
            </span>
            <div className="w-24 h-1.5 bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-amber-400 transition-transform origin-left"
                style={{ transform: `scaleX(${hud.stealthAlert})`, backgroundColor: hud.stealthAlert > 0.6 ? '#ef4444' : '#f59e0b' }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Context-sensitive interaction prompt (on foot) */}
      {screen === 'playing' && hud.mode === 'on_foot' && hud.interactPrompt && (
        <div className="fixed bottom-24 sm:bottom-10 left-1/2 -translate-x-1/2 z-20">
          <button
            onClick={onInteract}
            className="bg-[#071224]/92 border border-amber-400/80 rounded-lg px-4 py-2.5 flex items-center gap-3 text-left shadow-xl hover:bg-[#10233d] cursor-pointer"
          >
            <span className="font-mono text-xs font-bold bg-amber-500 text-slate-950 px-2 py-0.5 rounded">
              {hud.interactKey}
            </span>
            <div>
              <p className="text-xs font-medium text-slate-50">{hud.interactPrompt}</p>
              {settings.tamilSubtitles && hud.interactTamil && (
                <p className="tamil-text text-[11px] text-amber-200">{hud.interactTamil}</p>
              )}
            </div>
          </button>
        </div>
      )}

      {/* Kayal's cassette voice-note toast */}
      {hud.cassetteToast && screen === 'playing' && (
        <div className="fixed top-24 right-4 z-30 max-w-xs bg-[#172133]/96 border border-amber-400/70 rounded-lg p-3.5 shadow-xl pointer-events-none">
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
            <Disc3 className="w-4 h-4 shrink-0" />
            <span>{hud.cassetteToast.title}</span>
          </div>
          {settings.tamilSubtitles && (
            <p className="tamil-text text-xs text-amber-100 mt-1.5">{hud.cassetteToast.tamil}</p>
          )}
          <p className="text-xs text-slate-200 mt-1 italic">&ldquo;{hud.cassetteToast.english}&rdquo;</p>
        </div>
      )}

      {/* Real-time Cutscene Letterbox Bars + Subtitles + Skip */}
      {screen === 'playing' && hud.mode === 'cutscene' && (
        <>
          <div className="fixed inset-x-0 top-0 h-[11vh] bg-black z-30 flex items-center justify-between px-6">
            <span className="text-xs text-slate-400">
              {chapterMeta.title} · <span className="tamil-text">{chapterMeta.tamilTitle}</span>
            </span>
            <button
              onClick={onSkipCutscene}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md border border-slate-600 text-xs font-medium text-slate-200 hover:border-amber-400 hover:text-amber-300 transition-colors cursor-pointer"
            >
              <FastForward className="w-3.5 h-3.5" />
              {UI_TEXT.menu.skipCutscene}
            </button>
          </div>
          <div className="fixed inset-x-0 bottom-0 min-h-[14vh] bg-black z-30 flex flex-col items-center justify-center px-6 py-3 text-center">
            {hud.activeSubtitle && (
              <div className="max-w-2xl">
                <p className="text-[11px] font-semibold text-amber-400 tracking-wide">
                  {SPEAKER_NAMES[hud.activeSubtitle.speakerId].en}
                  {settings.tamilSubtitles ? ` · ${SPEAKER_NAMES[hud.activeSubtitle.speakerId].ta}` : ''}
                </p>
                {settings.tamilSubtitles && (
                  <p className="tamil-text text-sm sm:text-base text-slate-50 mt-1">
                    {hud.activeSubtitle.tamil}
                  </p>
                )}
                <p className="text-xs sm:text-sm text-slate-300 mt-1">
                  {hud.activeSubtitle.english}
                </p>
              </div>
            )}
          </div>
        </>
      )}

      {/* Dialogue overlay with branching choices */}
      {screen === 'playing' && hud.mode === 'dialogue' && hud.activeDialogue && (
        <div className="fixed inset-x-0 bottom-4 z-30 flex justify-center px-4">
          <div className="w-full max-w-2xl bg-[#071224]/96 border border-amber-500/50 rounded-xl p-5 shadow-2xl">
            {(() => {
              const line = hud.activeDialogue.lines[hud.activeDialogueIndex];
              return (
                <>
                  <p className="text-xs font-semibold text-amber-300">
                    {SPEAKER_NAMES[line.speakerId].en}
                    {settings.tamilSubtitles ? ` · ${SPEAKER_NAMES[line.speakerId].ta}` : ''}
                  </p>
                  {settings.tamilSubtitles && (
                    <p className="tamil-text text-sm sm:text-base text-slate-50 mt-1.5">
                      {line.tamil}
                    </p>
                  )}
                  <p className="text-sm text-slate-200 mt-1">{line.english}</p>
                </>
              );
            })()}

            {hud.showChoices && hud.activeDialogue.choices ? (
              <div className="mt-4 space-y-2">
                {hud.activeDialogue.choices.map((ch) => (
                  <button
                    key={ch.id}
                    onClick={() => onSelectChoice(ch)}
                    className="w-full text-left px-4 py-2.5 rounded-lg border border-slate-600/80 bg-[#10233d] hover:border-amber-400 hover:bg-[#163053] transition-colors cursor-pointer"
                  >
                    <p className="text-xs font-medium text-slate-50">{ch.english}</p>
                    {settings.tamilSubtitles && (
                      <p className="tamil-text text-[11px] text-amber-200/90 mt-0.5">{ch.tamil}</p>
                    )}
                  </button>
                ))}
              </div>
            ) : (
              <div className="mt-4 flex justify-end">
                <button
                  onClick={onAdvanceDialogue}
                  className="px-5 py-2 rounded-lg bg-amber-500 text-slate-950 text-xs font-bold hover:bg-amber-400 transition-colors cursor-pointer"
                >
                  {UI_TEXT.menu.next}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Pause Modal */}
      {screen === 'paused' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#030914]/82">
          <div className="w-full max-w-sm rounded-xl border border-slate-700/80 bg-[#0b192e] p-6 text-center shadow-2xl space-y-3">
            <h2 className="display-title text-3xl font-bold text-slate-50">{UI_TEXT.menu.pauseTitle}</h2>
            <p className="text-xs text-slate-400">
              Chapter {hud.chapter}: {chapterMeta.title}
            </p>
            <div className="pt-2 space-y-2.5">
              <button
                onClick={onPauseToggle}
                className="w-full py-2.5 rounded-lg bg-amber-500 text-slate-950 font-semibold text-sm hover:bg-amber-400 transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <Play className="w-4 h-4" />
                {UI_TEXT.menu.resume}
              </button>
              <button
                onClick={onRestartCheckpoint}
                className="w-full py-2.5 rounded-lg border border-slate-600 text-slate-100 text-sm hover:bg-slate-800 transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                {UI_TEXT.menu.restartCheckpoint}
              </button>
              <button
                onClick={onOpenSettings}
                className="w-full py-2.5 rounded-lg border border-slate-600 text-slate-100 text-sm hover:bg-slate-800 transition-colors cursor-pointer"
              >
                {UI_TEXT.menu.settings}
              </button>
              <button
                onClick={onMainMenu}
                className="w-full py-2.5 rounded-lg text-slate-400 text-sm hover:text-white transition-colors cursor-pointer"
              >
                {UI_TEXT.menu.mainMenu}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Chapter Summary */}
      {screen === 'chapter_summary' && chapterSummary && (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#030914]/86">
          <div className="w-full max-w-md rounded-xl border border-amber-500/50 bg-[#0b192e] p-6 shadow-2xl space-y-5">
            <div>
              <p className="text-xs text-amber-300 font-medium">{UI_TEXT.menu.chapterComplete}</p>
              <h2 className="display-title text-3xl font-bold text-slate-50 mt-0.5">
                {CHAPTERS[chapterSummary.chapter - 1].title}
              </h2>
              <p className="tamil-text text-xs text-slate-300">
                {CHAPTERS[chapterSummary.chapter - 1].tamilTitle}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs border-y border-slate-700/70 py-4">
              <div>
                <p className="text-slate-400">{UI_TEXT.hud.fuel}</p>
                <p className="font-mono tabular-nums text-lg text-amber-300">{chapterSummary.fuel}%</p>
              </div>
              <div>
                <p className="text-slate-400">{UI_TEXT.hud.hull}</p>
                <p className="font-mono tabular-nums text-lg text-slate-100">{100 - chapterSummary.damage}%</p>
              </div>
              <div>
                <p className="text-slate-400">{UI_TEXT.hud.trust}</p>
                <p className="font-mono tabular-nums text-lg text-sky-300">{chapterSummary.trust}</p>
              </div>
              <div>
                <p className="text-slate-400">{UI_TEXT.hud.dawn}</p>
                <p className="font-mono tabular-nums text-lg text-amber-200">{formatClock(chapterSummary.timeLeft)}</p>
              </div>
            </div>
            <p className="text-xs text-slate-300">
              Cassettes collected: {chapterSummary.totalCassettes}/6 · Medicine intact: {chapterSummary.medicine}%
            </p>
            <div className="flex gap-3">
              <button
                onClick={onMainMenu}
                className="flex-1 py-2.5 rounded-lg border border-slate-600 text-slate-200 text-sm hover:bg-slate-800 cursor-pointer"
              >
                {UI_TEXT.menu.mainMenu}
              </button>
              <button
                onClick={onNextChapter}
                className="flex-1 py-2.5 rounded-lg bg-amber-500 text-slate-950 font-bold text-sm hover:bg-amber-400 cursor-pointer"
              >
                {UI_TEXT.menu.nextChapter}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Game Over */}
      {screen === 'game_over' && gameOverReason && (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#0a0508]/88">
          <div className="w-full max-w-md rounded-xl border border-red-500/50 bg-[#140e16] p-6 text-center shadow-2xl space-y-4">
            <h2 className="display-title text-3xl font-bold text-red-300">{UI_TEXT.menu.gameOverTitle}</h2>
            <p className="tamil-text text-sm text-slate-100">{UI_TEXT.gameOverReasons[gameOverReason].ta}</p>
            <p className="text-xs text-slate-300">{UI_TEXT.gameOverReasons[gameOverReason].en}</p>
            <div className="pt-2 flex gap-3">
              <button
                onClick={onMainMenu}
                className="flex-1 py-2.5 rounded-lg border border-slate-600 text-slate-200 text-sm hover:bg-slate-800 cursor-pointer"
              >
                {UI_TEXT.menu.mainMenu}
              </button>
              <button
                onClick={onRestartCheckpoint}
                className="flex-1 py-2.5 rounded-lg bg-amber-500 text-slate-950 font-bold text-sm hover:bg-amber-400 cursor-pointer"
              >
                {UI_TEXT.menu.retry}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Ending Screen */}
      {screen === 'ending' && endingResult && (() => {
        const meta = ENDINGS[endingResult.endingId];
        return (
          <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#0a1220]/86">
            <div className="w-full max-w-lg rounded-xl border border-amber-400/60 bg-[#0d1c33] p-7 shadow-2xl space-y-5">
              <div>
                <p className="text-xs text-slate-300">{meta.subtitle}</p>
                <h2 className="display-title text-4xl font-bold mt-1" style={{ color: meta.accent }}>
                  {meta.title}
                </h2>
                <p className="tamil-text text-sm text-amber-200 mt-0.5">{meta.tamilTitle}</p>
              </div>
              {settings.tamilSubtitles && (
                <p className="tamil-text text-sm text-slate-100 leading-relaxed">{meta.bodyTa}</p>
              )}
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">{meta.bodyEn}</p>
              <div className="grid grid-cols-4 gap-2 text-center border-y border-slate-700/70 py-3.5 text-xs">
                <div>
                  <p className="text-slate-400">Time</p>
                  <p className="font-mono tabular-nums text-amber-300 mt-0.5">{formatClock(endingResult.timeLeft)}</p>
                </div>
                <div>
                  <p className="text-slate-400">Medicine</p>
                  <p className="font-mono tabular-nums text-slate-100 mt-0.5">{endingResult.medicine}%</p>
                </div>
                <div>
                  <p className="text-slate-400">Trust</p>
                  <p className="font-mono tabular-nums text-sky-300 mt-0.5">{endingResult.trust}</p>
                </div>
                <div>
                  <p className="text-slate-400">Tapes</p>
                  <p className="font-mono tabular-nums text-amber-200 mt-0.5">{endingResult.cassettes}/6</p>
                </div>
              </div>
              <div className="flex gap-3">
                <button
                  onClick={onMainMenu}
                  className="flex-1 py-2.5 rounded-lg border border-slate-600 text-slate-200 text-sm hover:bg-slate-800 cursor-pointer"
                >
                  {UI_TEXT.menu.mainMenu}
                </button>
                <button
                  onClick={onPlayAgain}
                  className="flex-1 py-2.5 rounded-lg bg-amber-500 text-slate-950 font-bold text-sm hover:bg-amber-400 cursor-pointer"
                >
                  {UI_TEXT.menu.playAgain}
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </>
  );
};
