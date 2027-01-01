import React, { useState } from 'react';
import { Disc3, Lock, Play, Share, Volume2, VolumeX, X } from 'lucide-react';
import { CASSETTES, CHAPTERS, CHARACTERS, UI_TEXT } from '../game/strings';
import type { ChapterId, Difficulty, GameSettings, QualityTier, SaveData } from '../game/types';

export type MenuModalType =
  | null
  | 'chapters'
  | 'characters'
  | 'settings'
  | 'how_to_play'
  | 'credits'
  | 'ios_install';

interface MenuPanelsProps {
  openModal: MenuModalType;
  onClose: () => void;
  saveData: SaveData;
  settings: GameSettings;
  onUpdateSettings: (next: GameSettings) => void;
  onSelectChapter: (chapter: ChapterId) => void;
  onResetProgress: () => void;
  onPlayCassette: (id: number) => void;
}

const panelSurface =
  'w-full max-w-3xl max-h-[86vh] flex flex-col rounded-xl border border-slate-700/70 bg-[#0b192e]/96 text-slate-100 shadow-2xl overflow-hidden';

export const MenuPanels: React.FC<MenuPanelsProps> = ({
  openModal,
  onClose,
  saveData,
  settings,
  onUpdateSettings,
  onSelectChapter,
  onResetProgress,
  onPlayCassette,
}) => {
  const [confirmErase, setConfirmErase] = useState(false);
  const [erasedMsg, setErasedMsg] = useState(false);

  if (!openModal) return null;

  const close = () => {
    setConfirmErase(false);
    setErasedMsg(false);
    onClose();
  };

  const renderHeader = (title: string, tamilSub?: string) => (
    <div className="flex items-center justify-between px-6 py-4 border-b border-slate-700/60 shrink-0">
      <div>
        <h2 className="display-title text-2xl sm:text-3xl font-bold tracking-wide text-slate-50 leading-none">
          {title}
        </h2>
        {tamilSub && <p className="tamil-text text-xs text-amber-300/90 mt-1">{tamilSub}</p>}
      </div>
      <button
        onClick={close}
        aria-label={UI_TEXT.menu.close}
        className="w-10 h-10 flex items-center justify-center rounded-lg border border-slate-600/70 text-slate-200 hover:bg-slate-800 hover:text-white transition-colors cursor-pointer"
      >
        <X className="w-5 h-5" />
      </button>
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#030914]/82"
      role="dialog"
      aria-modal="true"
    >
      <div className={panelSurface}>
        {openModal === 'chapters' && (
          <>
            {renderHeader(UI_TEXT.menu.chapters, 'அத்தியாயங்கள்')}
            <div className="overflow-y-auto p-5 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {CHAPTERS.map((ch) => {
                const unlocked = ch.id <= saveData.unlockedChapter;
                const completed = saveData.completedChapters.includes(ch.id);
                const hasTape = saveData.collectedCassettes.includes(ch.cassetteId);
                return (
                  <button
                    key={ch.id}
                    disabled={!unlocked}
                    onClick={() => unlocked && onSelectChapter(ch.id)}
                    className={`text-left p-4 rounded-lg border transition-colors ${
                      unlocked
                        ? 'border-slate-600/70 bg-[#10233d] hover:border-amber-400/80 hover:bg-[#142b4a] cursor-pointer'
                        : 'border-slate-800 bg-[#091527] opacity-60 cursor-not-allowed'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs text-slate-400 tabular-nums">
                          Chapter {ch.id} · {ch.modeLabel}
                        </p>
                        <h3 className="display-title text-xl font-semibold text-slate-50 mt-0.5">
                          {ch.title}
                        </h3>
                        <p className="tamil-text text-xs text-amber-300/90">{ch.tamilTitle}</p>
                      </div>
                      {unlocked ? (
                        <Play className="w-4 h-4 text-amber-400 shrink-0 mt-1" />
                      ) : (
                        <Lock className="w-4 h-4 text-slate-500 shrink-0 mt-1" />
                      )}
                    </div>
                    <p className="text-xs text-slate-300 mt-2.5 leading-relaxed">{ch.summary}</p>
                    <p className="text-[11px] text-slate-400 mt-2.5">
                      {ch.location}
                      {completed ? ' · Completed' : ''}
                      {hasTape ? ' · Tape saved' : ''}
                    </p>
                  </button>
                );
              })}
            </div>
          </>
        )}

        {openModal === 'characters' && (
          <>
            {renderHeader(UI_TEXT.menu.characters, 'கதாபாத்திரங்கள் & கேஸட்கள்')}
            <div className="overflow-y-auto p-5 space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {CHARACTERS.map((char) => (
                  <div
                    key={char.id}
                    className="p-4 rounded-lg border border-slate-700/70 bg-[#10233d]"
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="display-title text-xl font-semibold text-slate-50">
                        {char.name}
                      </h3>
                      <span className="tamil-text text-xs" style={{ color: char.accent }}>
                        {char.tamilName}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {char.role} · <span className="tamil-text">{char.tamilRole}</span>
                    </p>
                    <p className="text-xs text-slate-200 mt-2.5 leading-relaxed">{char.bio}</p>
                    {settings.tamilSubtitles && (
                      <p className="tamil-text text-xs text-slate-300 mt-2 pt-2 border-t border-slate-700/50">
                        {char.tamilBio}
                      </p>
                    )}
                  </div>
                ))}
              </div>

              <div className="pt-4 border-t border-slate-700/60">
                <h3 className="display-title text-xl font-semibold text-amber-300 mb-3">
                  Kayal&apos;s Cassette Tapes ({saveData.collectedCassettes.length}/6)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {CASSETTES.map((tape) => {
                    const owned = saveData.collectedCassettes.includes(tape.id);
                    return (
                      <button
                        key={tape.id}
                        disabled={!owned}
                        onClick={() => owned && onPlayCassette(tape.id)}
                        className={`flex items-start gap-3 p-3 rounded-lg border text-left transition-colors ${
                          owned
                            ? 'border-amber-500/40 bg-[#132946] hover:border-amber-400 cursor-pointer'
                            : 'border-slate-800 bg-[#091527] opacity-55 cursor-not-allowed'
                        }`}
                      >
                        <Disc3 className={`w-4 h-4 mt-0.5 shrink-0 ${owned ? 'text-amber-400' : 'text-slate-600'}`} />
                        <div>
                          <p className="text-xs font-medium text-slate-100">{tape.title}</p>
                          <p className="text-[11px] text-slate-400 mt-0.5">
                            {owned ? tape.line.english : `Found in Chapter ${tape.chapter}`}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </>
        )}

        {openModal === 'settings' && (
          <>
            {renderHeader(UI_TEXT.settings.title, 'அமைப்புகள்')}
            <div className="overflow-y-auto p-6 space-y-5">
              {/* Difficulty */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span className="text-sm font-medium text-slate-100">{UI_TEXT.settings.difficulty}</span>
                <div className="flex items-center gap-1 p-1 rounded-lg bg-[#081322] border border-slate-700/70">
                  {(['easy', 'normal', 'hard'] as Difficulty[]).map((d) => (
                    <button
                      key={d}
                      onClick={() => onUpdateSettings({ ...settings, difficulty: d })}
                      className={`px-4 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer capitalize whitespace-nowrap ${
                        settings.difficulty === d
                          ? 'bg-amber-500 text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {UI_TEXT.settings[d]}
                    </button>
                  ))}
                </div>
              </div>

              {/* Graphics Tier */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <span className="text-sm font-medium text-slate-100">{UI_TEXT.settings.graphics}</span>
                  {settings.qualityAutoDetected && (
                    <p className="text-[11px] text-slate-400">{UI_TEXT.settings.autoDetected}</p>
                  )}
                </div>
                <div className="flex items-center gap-1 p-1 rounded-lg bg-[#081322] border border-slate-700/70">
                  {(['low', 'medium', 'high'] as QualityTier[]).map((q) => (
                    <button
                      key={q}
                      onClick={() =>
                        onUpdateSettings({ ...settings, quality: q, qualityAutoDetected: false })
                      }
                      className={`px-4 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer capitalize whitespace-nowrap ${
                        settings.quality === q
                          ? 'bg-amber-500 text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {UI_TEXT.settings[q]}
                    </button>
                  ))}
                </div>
              </div>

              {/* Volumes */}
              <div className="space-y-4 pt-3 border-t border-slate-700/60">
                <div>
                  <div className="flex justify-between text-xs mb-1.5">
                    <span className="text-slate-200">{UI_TEXT.settings.musicVolume}</span>
                    <span className="font-mono tabular-nums text-amber-300">
                      {Math.round(settings.musicVolume * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={settings.musicVolume}
                    onChange={(e) =>
                      onUpdateSettings({ ...settings, musicVolume: Number(e.target.value), muted: false })
                    }
                    className="pj-slider w-full"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-xs mb-1.5">
                    <span className="text-slate-200">{UI_TEXT.settings.sfxVolume}</span>
                    <span className="font-mono tabular-nums text-amber-300">
                      {Math.round(settings.sfxVolume * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={settings.sfxVolume}
                    onChange={(e) =>
                      onUpdateSettings({ ...settings, sfxVolume: Number(e.target.value), muted: false })
                    }
                    className="pj-slider w-full"
                  />
                </div>
                <button
                  onClick={() => onUpdateSettings({ ...settings, muted: !settings.muted })}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-600/80 text-xs font-medium text-slate-100 hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  {settings.muted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4 text-amber-400" />}
                  {UI_TEXT.settings.muteAudio}: {settings.muted ? 'On' : 'Off'}
                </button>
              </div>

              {/* Touch Controls & Subtitles */}
              <div className="space-y-3 pt-3 border-t border-slate-700/60">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <span className="text-sm font-medium text-slate-100">{UI_TEXT.settings.touchControls}</span>
                  <div className="flex items-center gap-1 p-1 rounded-lg bg-[#081322] border border-slate-700/70">
                    {(['auto', 'always', 'off'] as const).map((mode) => (
                      <button
                        key={mode}
                        onClick={() => onUpdateSettings({ ...settings, showTouchControls: mode })}
                        className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                          settings.showTouchControls === mode
                            ? 'bg-amber-500 text-slate-950'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {UI_TEXT.settings[mode]}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="flex items-center justify-between text-sm text-slate-200 cursor-pointer py-1">
                  <span>{UI_TEXT.settings.tamilSubtitles}</span>
                  <input
                    type="checkbox"
                    checked={settings.tamilSubtitles}
                    onChange={(e) => onUpdateSettings({ ...settings, tamilSubtitles: e.target.checked })}
                    className="w-4 h-4 accent-amber-500"
                  />
                </label>

                <label className="flex items-center justify-between text-sm text-slate-200 cursor-pointer py-1">
                  <span>{UI_TEXT.settings.invertCamera}</span>
                  <input
                    type="checkbox"
                    checked={settings.invertCameraX}
                    onChange={(e) => onUpdateSettings({ ...settings, invertCameraX: e.target.checked })}
                    className="w-4 h-4 accent-amber-500"
                  />
                </label>
              </div>

              <div className="pt-4 border-t border-slate-700/60 flex items-center justify-between">
                <button
                  onClick={() => {
                    if (!confirmErase) {
                      setConfirmErase(true);
                      return;
                    }
                    onResetProgress();
                    setConfirmErase(false);
                    setErasedMsg(true);
                  }}
                  className="px-4 py-2 rounded-lg border border-red-500/60 text-xs font-medium text-red-300 hover:bg-red-950/60 transition-colors cursor-pointer"
                >
                  {confirmErase ? UI_TEXT.settings.resetConfirm : UI_TEXT.settings.resetProgress}
                </button>
                {erasedMsg && <span className="text-xs text-amber-300">{UI_TEXT.settings.erased}</span>}
              </div>
            </div>
          </>
        )}

        {openModal === 'how_to_play' && (
          <>
            {renderHeader(UI_TEXT.howToPlay.title, 'விளையாடுவது எப்படி')}
            <div className="overflow-y-auto p-6 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-lg border border-slate-700/70 bg-[#10233d]">
                  <h3 className="text-sm font-semibold text-amber-300">{UI_TEXT.howToPlay.drivingTitle}</h3>
                  <p className="text-xs text-slate-200 mt-1.5 leading-relaxed">{UI_TEXT.howToPlay.drivingBody}</p>
                </div>
                <div className="p-4 rounded-lg border border-slate-700/70 bg-[#10233d]">
                  <h3 className="text-sm font-semibold text-amber-300">{UI_TEXT.howToPlay.onFootTitle}</h3>
                  <p className="text-xs text-slate-200 mt-1.5 leading-relaxed">{UI_TEXT.howToPlay.onFootBody}</p>
                </div>
              </div>
              <div className="divide-y divide-slate-800 border border-slate-700/60 rounded-lg overflow-hidden">
                {UI_TEXT.howToPlay.controls.map((row) => (
                  <div key={row.label} className="flex items-center justify-between px-4 py-2.5 text-xs bg-[#0d1d34]">
                    <span className="text-slate-200 font-medium">{row.label}</span>
                    <span className="font-mono text-amber-300">{row.keys}</span>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        {openModal === 'credits' && (
          <>
            {renderHeader(UI_TEXT.credits.title, 'நன்றி')}
            <div className="overflow-y-auto p-6 space-y-5">
              <p className="text-sm text-slate-200">{UI_TEXT.credits.subtitle}</p>
              <div className="divide-y divide-slate-800 border border-slate-700/60 rounded-lg overflow-hidden">
                {UI_TEXT.credits.rows.map((r) => (
                  <div key={r.role} className="flex flex-col sm:flex-row sm:items-center justify-between px-4 py-3 text-xs bg-[#0d1d34] gap-1">
                    <span className="text-slate-400">{r.role}</span>
                    <span className="text-slate-100 font-medium">{r.value}</span>
                  </div>
                ))}
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">{UI_TEXT.credits.note}</p>
            </div>
          </>
        )}

        {openModal === 'ios_install' && (
          <>
            {renderHeader(UI_TEXT.menu.iosTitle, 'iPhone / iPad')}
            <div className="p-6 space-y-4 text-sm text-slate-200">
              <div className="flex items-start gap-3">
                <Share className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                <p>1. {UI_TEXT.menu.iosStep1}</p>
              </div>
              <p>2. {UI_TEXT.menu.iosStep2}</p>
              <p>3. {UI_TEXT.menu.iosStep3}</p>
              <div className="pt-2">
                <button
                  onClick={close}
                  className="w-full py-2.5 rounded-lg bg-amber-500 text-slate-950 font-semibold text-sm hover:bg-amber-400 transition-colors cursor-pointer"
                >
                  {UI_TEXT.menu.close}
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
