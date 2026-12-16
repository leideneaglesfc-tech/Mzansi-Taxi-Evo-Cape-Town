import React, { useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Disc } from 'lucide-react';
import { ControlScheme } from '../types/game';
import { ControlInputState } from './TaxiCanvas';

interface SteeringControlsProps {
  scheme: ControlScheme;
  visualSteerAngle: number;
  controlInputRef: React.MutableRefObject<ControlInputState>;
  onToggleScheme: () => void;
}

export const SteeringControls: React.FC<SteeringControlsProps> = ({
  scheme,
  visualSteerAngle,
  controlInputRef,
  onToggleScheme,
}) => {
  const wheelRef = useRef<HTMLDivElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [touchSteer, setTouchSteer] = useState(0);

  const updateWheelFromPointer = (clientX: number, clientY: number) => {
    const el = wheelRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const angleRad = Math.atan2(clientX - cx, -(clientY - cy));
    const norm = Math.max(-1, Math.min(1, angleRad / 1.25));
    controlInputRef.current.steer = norm;
    setTouchSteer(norm);
  };

  const resetWheel = () => {
    setDragging(false);
    controlInputRef.current.steer = 0;
    setTouchSteer(0);
  };

  const activeDeg = (dragging ? -touchSteer : visualSteerAngle) * -85;

  return (
    <div className="flex flex-col items-start gap-2 pointer-events-auto">
      <button
        type="button"
        onClick={onToggleScheme}
        className="px-2.5 py-1 text-xs font-medium bg-slate-900/90 border border-white/15 rounded-md text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5"
      >
        <Disc className="w-3.5 h-3.5 text-amber-400" />
        {scheme === 'wheel' ? 'Switch to Arrows' : 'Switch to Wheel'}
      </button>

      {scheme === 'wheel' ? (
        <div
          ref={wheelRef}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            setDragging(true);
            updateWheelFromPointer(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (!dragging) return;
            updateWheelFromPointer(e.clientX, e.clientY);
          }}
          onPointerUp={resetWheel}
          onPointerCancel={resetWheel}
          className="w-32 h-32 sm:w-36 sm:h-36 rounded-full bg-slate-950/80 border-2 border-slate-700 flex items-center justify-center cursor-grab active:cursor-grabbing relative shadow-xl"
          title="Drag steering wheel or use A/D or Arrow keys"
        >
          <div
            style={{ transform: `rotate(${activeDeg}deg)` }}
            className="w-28 h-28 sm:w-32 sm:h-32 rounded-full border-[10px] border-slate-800 relative flex items-center justify-center transition-transform duration-75"
          >
            {/* Top Center Marker */}
            <div className="absolute -top-2.5 left-1/2 -translate-x-1/2 w-3 h-2.5 bg-amber-400 rounded-xs" />
            {/* Spokes */}
            <div className="w-full h-3 bg-slate-700 absolute top-1/2 -translate-y-1/2" />
            <div className="w-3.5 h-1/2 bg-slate-700 absolute bottom-0 left-1/2 -translate-x-1/2" />
            {/* Horn Hub */}
            <div className="w-10 h-10 rounded-full bg-slate-900 border border-amber-500/60 z-10 flex items-center justify-center text-[10px] font-display font-bold text-amber-400">
              TAXI
            </div>
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-2">
          <button
            type="button"
            onPointerDown={() => {
              controlInputRef.current.steer = -1;
            }}
            onPointerUp={() => {
              controlInputRef.current.steer = 0;
            }}
            onPointerLeave={() => {
              controlInputRef.current.steer = 0;
            }}
            className="w-16 h-16 rounded-xl bg-slate-900/90 border border-white/15 active:bg-amber-500 active:text-slate-950 flex items-center justify-center text-white shadow-lg"
            aria-label="Steer Left"
          >
            <ArrowLeft className="w-7 h-7" />
          </button>
          <button
            type="button"
            onPointerDown={() => {
              controlInputRef.current.steer = 1;
            }}
            onPointerUp={() => {
              controlInputRef.current.steer = 0;
            }}
            onPointerLeave={() => {
              controlInputRef.current.steer = 0;
            }}
            className="w-16 h-16 rounded-xl bg-slate-900/90 border border-white/15 active:bg-amber-500 active:text-slate-950 flex items-center justify-center text-white shadow-lg"
            aria-label="Steer Right"
          >
            <ArrowRight className="w-7 h-7" />
          </button>
        </div>
      )}
    </div>
  );
};
