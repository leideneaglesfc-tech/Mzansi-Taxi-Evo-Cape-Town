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
    controlInputRef.current.throttle = dir === 'up' ? 1 : 0;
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
        className={`relative evo-glass-panel rounded-2xl p-1.5 grid grid-cols-3 ${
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
          className={`col-start-2 row-start-1 rounded-xl flex items-center justify-center font-bold transition-transform ${
            activeBtn === 'up'
              ? 'evo-glass-pedal--active text-white scale-95'
              : 'evo-glass-btn text-white'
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
          className={`col-start-1 row-start-2 rounded-xl flex items-center justify-center font-bold transition-transform ${
            activeBtn === 'left'
              ? 'evo-glass-pedal--active text-white scale-95'
              : 'evo-glass-btn text-white'
          }`}
          aria-label="Turn Left"
        >
          <ArrowLeft className={isCompact ? 'w-4 h-4' : 'w-6 h-6'} />
        </button>

        {/* Center hub */}
        <div className="col-start-2 row-start-2 rounded-full bg-white/10 border border-white/30 m-auto w-4 h-4 flex items-center justify-center pointer-events-none">
          <div className="w-1.5 h-1.5 rounded-full bg-white/90" />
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
          className={`col-start-3 row-start-2 rounded-xl flex items-center justify-center font-bold transition-transform ${
            activeBtn === 'right'
              ? 'evo-glass-pedal--active text-white scale-95'
              : 'evo-glass-btn text-white'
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
          className={`col-start-2 row-start-3 rounded-xl flex items-center justify-center font-bold transition-transform ${
            activeBtn === 'down'
              ? 'evo-glass-pedal--active text-white scale-95'
              : 'evo-glass-btn text-white'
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
        className={`rounded-full flex flex-col items-center justify-center font-display font-bold transition-transform active:scale-95 ${
          isCompact ? 'w-12 h-12 text-[10px]' : 'w-16 h-16 sm:w-18 sm:h-18 text-xs'
        } ${
          aiming
            ? 'evo-glass-pedal--active border-red-400 text-red-200 shadow-[0_0_15px_rgba(239,68,68,0.65)]'
            : 'evo-glass-btn text-white'
        }`}
        title="Toggle Aim Mode"
      >
        <Crosshair className={isCompact ? 'w-5 h-5 mb-0.5' : 'w-7 h-7 mb-0.5'} />
        <span>{aiming ? 'AIMING' : 'AIM'}</span>
      </button>
    </div>
  );
};
