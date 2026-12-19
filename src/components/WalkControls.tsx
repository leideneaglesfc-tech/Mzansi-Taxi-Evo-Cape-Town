import React, { useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Crosshair } from 'lucide-react';
import { ControlInputState } from './TaxiCanvas';

interface WalkControlsProps {
  controlInputRef: React.MutableRefObject<ControlInputState>;
  isCompact?: boolean;
  aiming: boolean;
  onToggleAim: () => void;
}

export const WalkControls: React.FC<WalkControlsProps> = ({
  controlInputRef,
  isCompact = false,
  aiming,
  onToggleAim,
}) => {
  const [activeBtn, setActiveBtn] = useState<'up' | 'down' | 'left' | 'right' | null>(null);

  const setWalkInput = (dir: 'up' | 'down' | 'left' | 'right' | null) => {
    setActiveBtn(dir);
    if (!controlInputRef.current) return;
    controlInputRef.current.throttle = dir === 'up' ? 1 : dir === 'down' ? 0.2 : 0;
    controlInputRef.current.brake = dir === 'down' ? 1 : 0;
    controlInputRef.current.steer = dir === 'left' ? -1 : dir === 'right' ? 1 : 0;
  };

  return (
    <div
      className={`flex items-end pointer-events-auto touch-none select-none ${
        isCompact ? 'gap-1.5' : 'gap-2.5'
      }`}
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* 4-Way Directional D-Pad */}
      <div
        className={`relative bg-slate-950/88 border border-white/15 rounded-2xl p-1.5 shadow-2xl grid grid-cols-3 ${
          isCompact ? 'w-28 h-28' : 'w-36 h-36 sm:w-40 sm:h-40'
        }`}
        style={{ gridTemplateRows: 'repeat(3, minmax(0, 1fr))' }}
      >
        {/* Up / Forward */}
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            e.currentTarget.setPointerCapture(e.pointerId);
            setWalkInput('up');
            navigator.vibrate?.(10);
          }}
          onPointerUp={() => setWalkInput(null)}
          onPointerCancel={() => setWalkInput(null)}
          onLostPointerCapture={() => setWalkInput(null)}
          className={`col-start-2 row-start-1 rounded-xl border flex items-center justify-center font-bold transition-transform ${
            activeBtn === 'up'
              ? 'bg-amber-500 border-amber-300 text-slate-950 scale-95 shadow-[0_0_10px_rgba(251,191,36,0.8)]'
              : 'bg-slate-900/95 border-white/20 text-slate-200 active:bg-slate-800'
          }`}
          aria-label="Walk Forward"
        >
          <ArrowUp className={isCompact ? 'w-4 h-4' : 'w-6 h-6'} />
        </button>

        {/* Left */}
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            e.currentTarget.setPointerCapture(e.pointerId);
            setWalkInput('left');
            navigator.vibrate?.(10);
          }}
          onPointerUp={() => setWalkInput(null)}
          onPointerCancel={() => setWalkInput(null)}
          onLostPointerCapture={() => setWalkInput(null)}
          className={`col-start-1 row-start-2 rounded-xl border flex items-center justify-center font-bold transition-transform ${
            activeBtn === 'left'
              ? 'bg-amber-500 border-amber-300 text-slate-950 scale-95 shadow-[0_0_10px_rgba(251,191,36,0.8)]'
              : 'bg-slate-900/95 border-white/20 text-slate-200 active:bg-slate-800'
          }`}
          aria-label="Turn Left"
        >
          <ArrowLeft className={isCompact ? 'w-4 h-4' : 'w-6 h-6'} />
        </button>

        {/* Center hub */}
        <div className="col-start-2 row-start-2 rounded-full bg-slate-900/60 border border-white/10 m-auto w-4 h-4 flex items-center justify-center pointer-events-none">
          <div className="w-1.5 h-1.5 rounded-full bg-amber-400/80" />
        </div>

        {/* Right */}
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            e.currentTarget.setPointerCapture(e.pointerId);
            setWalkInput('right');
            navigator.vibrate?.(10);
          }}
          onPointerUp={() => setWalkInput(null)}
          onPointerCancel={() => setWalkInput(null)}
          onLostPointerCapture={() => setWalkInput(null)}
          className={`col-start-3 row-start-2 rounded-xl border flex items-center justify-center font-bold transition-transform ${
            activeBtn === 'right'
              ? 'bg-amber-500 border-amber-300 text-slate-950 scale-95 shadow-[0_0_10px_rgba(251,191,36,0.8)]'
              : 'bg-slate-900/95 border-white/20 text-slate-200 active:bg-slate-800'
          }`}
          aria-label="Turn Right"
        >
          <ArrowRight className={isCompact ? 'w-4 h-4' : 'w-6 h-6'} />
        </button>

        {/* Down / Backward */}
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            e.currentTarget.setPointerCapture(e.pointerId);
            setWalkInput('down');
            navigator.vibrate?.(10);
          }}
          onPointerUp={() => setWalkInput(null)}
          onPointerCancel={() => setWalkInput(null)}
          onLostPointerCapture={() => setWalkInput(null)}
          className={`col-start-2 row-start-3 rounded-xl border flex items-center justify-center font-bold transition-transform ${
            activeBtn === 'down'
              ? 'bg-amber-500 border-amber-300 text-slate-950 scale-95 shadow-[0_0_10px_rgba(251,191,36,0.8)]'
              : 'bg-slate-900/95 border-white/20 text-slate-200 active:bg-slate-800'
          }`}
          aria-label="Walk Backward"
        >
          <ArrowDown className={isCompact ? 'w-4 h-4' : 'w-6 h-6'} />
        </button>
      </div>

      {/* Aim Button */}
      <button
        type="button"
        onClick={() => {
          navigator.vibrate?.(15);
          onToggleAim();
        }}
        className={`rounded-2xl border flex flex-col items-center justify-center font-display font-bold shadow-xl transition-transform active:scale-95 ${
          isCompact ? 'w-12 h-12 text-[10px]' : 'w-16 h-16 sm:w-18 sm:h-18 text-xs'
        } ${
          aiming
            ? 'bg-red-600 border-red-300 text-white shadow-[0_0_15px_rgba(239,68,68,0.8)]'
            : 'bg-slate-900/92 border-white/20 text-slate-200 hover:text-white'
        }`}
        title="Toggle Aim Mode"
      >
        <Crosshair className={isCompact ? 'w-5 h-5 mb-0.5' : 'w-7 h-7 mb-1'} />
        <span>{aiming ? 'AIMING' : 'AIM'}</span>
      </button>
    </div>
  );
};
