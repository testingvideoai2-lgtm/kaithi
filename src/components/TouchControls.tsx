import React, { useRef, useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Disc3, Megaphone } from 'lucide-react';
import type { GameplayMode } from '../game/types';
import { UI_TEXT } from '../game/strings';
import type { VirtualInput } from '../game/engine';

interface TouchControlsProps {
  visible: boolean;
  mode: GameplayMode;
  crouching: boolean;
  chapter: number;
  onInput: (patch: Partial<VirtualInput>) => void;
  onAction: () => void;
  onHorn: () => void;
  onToggleCrouch: () => void;
  onTape: () => void;
}

export const TouchControls: React.FC<TouchControlsProps> = ({
  visible,
  mode,
  crouching,
  chapter,
  onInput,
  onAction,
  onHorn,
  onToggleCrouch,
  onTape,
}) => {
  const activeDir = useRef<string | null>(null);
  const [pressedDir, setPressedDir] = useState<string | null>(null);

  if (!visible || (mode !== 'on_foot' && mode !== 'driving')) return null;

  const setDir = (dir: string | null) => {
    activeDir.current = dir;
    setPressedDir(dir);
    if (dir === 'up') onInput({ moveX: 0, moveY: 1 });
    else if (dir === 'down') onInput({ moveX: 0, moveY: -1 });
    else if (dir === 'left') onInput({ moveX: -1, moveY: mode === 'driving' ? 0.35 : 0 });
    else if (dir === 'right') onInput({ moveX: 1, moveY: mode === 'driving' ? 0.35 : 0 });
    else onInput({ moveX: 0, moveY: 0 });
  };

  const dirBtn = (dir: 'up' | 'down' | 'left' | 'right', icon: React.ReactNode, label: string) => (
    <button
      type="button"
      aria-label={label}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        setDir(dir);
      }}
      onPointerUp={() => setDir(null)}
      onPointerCancel={() => setDir(null)}
      className={`w-14 h-14 flex items-center justify-center rounded-xl border transition-colors touch-none ${
        pressedDir === dir
          ? 'bg-amber-500/90 border-amber-300 text-slate-950'
          : 'bg-[#071224]/78 border-slate-500/60 text-slate-100'
      }`}
    >
      {icon}
    </button>
  );

  return (
    <div className="fixed inset-x-0 bottom-0 z-20 pointer-events-none flex items-end justify-between px-4 pb-5 sm:px-6 sm:pb-6">
      {/* Left D-pad / Steering */}
      <div className="pointer-events-auto flex flex-col items-center gap-1.5">
        {mode === 'on_foot' && dirBtn('up', <ChevronUp className="w-7 h-7" />, 'Forward')}
        <div className="flex items-center gap-2">
          {dirBtn('left', <ChevronLeft className="w-7 h-7" />, 'Left')}
          {mode === 'driving'
            ? dirBtn('up', <ChevronUp className="w-7 h-7" />, 'Accelerate')
            : dirBtn('down', <ChevronDown className="w-7 h-7" />, 'Back')}
          {dirBtn('right', <ChevronRight className="w-7 h-7" />, 'Right')}
        </div>
        {mode === 'driving' && (
          <div className="mt-0.5">
            {dirBtn('down', <ChevronDown className="w-6 h-6" />, 'Brake')}
          </div>
        )}
      </div>

      {/* Right Action buttons */}
      <div className="pointer-events-auto grid grid-cols-2 gap-2.5 items-end">
        <button
          type="button"
          onPointerDown={() => onTape()}
          aria-label={UI_TEXT.hud.tape}
          className="h-12 px-3 rounded-xl border border-slate-500/60 bg-[#071224]/80 text-amber-200 text-xs font-medium flex items-center justify-center gap-1.5 active:bg-amber-500 active:text-slate-950"
        >
          <Disc3 className="w-4 h-4" />
          {UI_TEXT.hud.tape}
        </button>

        <button
          type="button"
          onPointerDown={() => onHorn()}
          aria-label={mode === 'driving' ? UI_TEXT.hud.horn : UI_TEXT.hud.distract}
          className="h-12 px-3 rounded-xl border border-amber-500/60 bg-[#1a2234]/85 text-amber-200 text-xs font-medium flex items-center justify-center gap-1.5 active:bg-amber-500 active:text-slate-950"
        >
          <Megaphone className="w-4 h-4" />
          {mode === 'driving' ? UI_TEXT.hud.horn : chapter === 4 ? UI_TEXT.hud.distract : UI_TEXT.hud.horn}
        </button>

        {mode === 'on_foot' && (
          <button
            type="button"
            onPointerDown={() => onToggleCrouch()}
            className={`h-14 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center ${
              crouching
                ? 'bg-sky-500 border-sky-300 text-slate-950'
                : 'bg-[#071224]/82 border-slate-500/60 text-slate-100'
            }`}
          >
            {crouching ? UI_TEXT.hud.stand : UI_TEXT.hud.crouch}
          </button>
        )}

        <button
          type="button"
          onPointerDown={() => onAction()}
          className={`${mode === 'driving' ? 'col-span-2' : ''} h-16 px-5 rounded-xl bg-amber-500 border border-amber-300 text-slate-950 text-sm font-bold shadow-lg active:bg-amber-400`}
        >
          {mode === 'driving' ? 'OK' : UI_TEXT.hud.interact}
        </button>
      </div>
    </div>
  );
};
