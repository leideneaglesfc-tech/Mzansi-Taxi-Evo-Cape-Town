import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Disc, Smartphone } from 'lucide-react';
import { ControlScheme } from '../types/game';
import { ControlInputState } from './TaxiCanvas';

interface SteeringControlsProps {
  scheme: ControlScheme;
  visualSteerAngle: number;
  controlInputRef: React.MutableRefObject<ControlInputState>;
  isCssRotated?: boolean;
  isCompact?: boolean;
  onToggleScheme: () => void;
}

export const SteeringControls: React.FC<SteeringControlsProps> = ({
  scheme,
  visualSteerAngle,
  controlInputRef,
  isCssRotated = false,
  isCompact = false,
  onToggleScheme,
}) => {
  const wheelRef = useRef<HTMLDivElement | null>(null);
  const wheelPointerIdRef = useRef<number | null>(null);
  const arrowPointerIdRef = useRef<number | null>(null);

  const [dragging, setDragging] = useState(false);
  const [touchSteer, setTouchSteer] = useState(0);
  const [arrowDir, setArrowDir] = useState<-1 | 0 | 1>(0);
  const [tiltZero, setTiltZero] = useState<number | null>(null);
  const [tiltIndicator, setTiltIndicator] = useState(0);

  const updateWheelFromPointer = (clientX: number, clientY: number) => {
    const el = wheelRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const angleRad = isCssRotated
      ? Math.atan2(clientY - cy, clientX - cx)
      : Math.atan2(clientX - cx, -(clientY - cy));
    const norm = Math.max(-1, Math.min(1, angleRad / 1.18));
    controlInputRef.current.steer = norm;
    setTouchSteer(norm);
  };

  const resetWheel = (pointerId?: number) => {
    if (pointerId !== undefined && wheelPointerIdRef.current !== null && pointerId !== wheelPointerIdRef.current) {
      return;
    }
    wheelPointerIdRef.current = null;
    setDragging(false);
    controlInputRef.current.steer = 0;
    setTouchSteer(0);
  };

  const releaseArrow = (pointerId?: number) => {
    if (pointerId !== undefined && arrowPointerIdRef.current !== null && pointerId !== arrowPointerIdRef.current) {
      return;
    }
    arrowPointerIdRef.current = null;
    controlInputRef.current.steer = 0;
    setArrowDir(0);
  };

  // Android Tilt (DeviceOrientation) steering listener when in 'tilt' mode
  useEffect(() => {
    if (scheme !== 'tilt') {
      if (arrowPointerIdRef.current === null && wheelPointerIdRef.current === null) {
        controlInputRef.current.steer = 0;
      }
      setTiltZero(null);
      setTiltIndicator(0);
      return;
    }

    const onOrientation = (ev: DeviceOrientationEvent) => {
      const rawScreenAngle =
        typeof window.screen?.orientation?.angle === 'number'
          ? window.screen.orientation.angle
          : ((window as unknown as { orientation?: number }).orientation ?? 0);
      const screenAngle =
        isCssRotated && (rawScreenAngle === 0 || rawScreenAngle === 180) ? 90 : rawScreenAngle;
      // Select appropriate tilt axis for portrait vs landscape Android grip
      let rawTilt = ev.gamma ?? 0;
      if (screenAngle === 90) rawTilt = -(ev.beta ?? 0);
      else if (screenAngle === -90 || screenAngle === 270) rawTilt = ev.beta ?? 0;
      else if (screenAngle === 180) rawTilt = -(ev.gamma ?? 0);

      setTiltZero((prevZero) => {
        const zero = prevZero === null ? rawTilt : prevZero;
        const delta = rawTilt - zero;
        const deadzone = 2.5;
        const effective = Math.abs(delta) < deadzone ? 0 : (delta - Math.sign(delta) * deadzone) / 26;
        const clamped = Math.max(-1, Math.min(1, effective));
        controlInputRef.current.steer = clamped;
        setTiltIndicator(clamped);
        return zero;
      });
    };

    window.addEventListener('deviceorientation', onOrientation);
    return () => {
      window.removeEventListener('deviceorientation', onOrientation);
      controlInputRef.current.steer = 0;
    };
  }, [controlInputRef, isCssRotated, scheme]);

  const handleToggleScheme = async () => {
    // Request iOS/Android motion permission cleanly if cycling into tilt
    if (scheme === 'arrows') {
      const devOrient = DeviceOrientationEvent as unknown as {
        requestPermission?: () => Promise<'granted' | 'denied'>;
      };
      if (typeof devOrient?.requestPermission === 'function') {
        try {
          await devOrient.requestPermission();
        } catch {
          // Proceed safely even if permission prompt unavailable
        }
      }
    }
    navigator.vibrate?.(12);
    onToggleScheme();
  };

  const activeDeg = (dragging ? -touchSteer : visualSteerAngle) * -85;
  const schemeLabel = scheme === 'wheel' ? 'Wheel' : scheme === 'arrows' ? 'Arrows' : 'Tilt';

  return (
    <div
      className="flex flex-col items-start gap-1.5 sm:gap-2 pointer-events-auto touch-none"
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => void handleToggleScheme()}
          className="min-h-[38px] sm:min-h-[32px] px-2.5 py-1.5 sm:py-1 text-xs font-medium bg-slate-900/92 border border-white/15 rounded-lg text-slate-200 active:bg-slate-700 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5"
        >
          {scheme === 'tilt' ? (
            <Smartphone className="w-3.5 h-3.5 text-sky-400" />
          ) : (
            <Disc className="w-3.5 h-3.5 text-amber-400" />
          )}
          Steer: {schemeLabel}
        </button>
        {scheme === 'tilt' && (
          <button
            type="button"
            onClick={() => setTiltZero(null)}
            className="min-h-[38px] sm:min-h-[32px] px-2.5 py-1 text-[11px] font-semibold bg-sky-500/20 border border-sky-400/40 rounded-lg text-sky-200 active:bg-sky-500/40 whitespace-nowrap"
          >
            Zero
          </button>
        )}
      </div>

      {scheme === 'wheel' ? (
        <div
          ref={wheelRef}
          onPointerDown={(e) => {
            e.preventDefault();
            e.currentTarget.setPointerCapture(e.pointerId);
            wheelPointerIdRef.current = e.pointerId;
            setDragging(true);
            updateWheelFromPointer(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (!dragging || wheelPointerIdRef.current !== e.pointerId) return;
            updateWheelFromPointer(e.clientX, e.clientY);
          }}
          onPointerUp={(e) => resetWheel(e.pointerId)}
          onPointerCancel={(e) => resetWheel(e.pointerId)}
          onLostPointerCapture={(e) => resetWheel(e.pointerId)}
          className={`rounded-full bg-slate-950/85 border-2 flex items-center justify-center cursor-grab active:cursor-grabbing relative shadow-xl touch-none select-none transition-colors ${
            isCompact ? 'w-24 h-24' : 'w-36 h-36 sm:w-40 sm:h-40'
          } ${dragging ? 'border-amber-400/80' : 'border-slate-700'}`}
          title="Drag steering wheel or use A/D or Arrow keys"
        >
          <div
            style={{ transform: `rotate(${activeDeg}deg)` }}
            className={`rounded-full border-slate-800 relative flex items-center justify-center pointer-events-none ${
              isCompact ? 'w-20 h-20 border-[8px]' : 'w-30 h-30 sm:w-34 sm:h-34 border-[11px]'
            }`}
          >
            {/* Top Center Marker */}
            <div className="absolute -top-2.5 left-1/2 -translate-x-1/2 w-3.5 h-3 bg-amber-400 rounded-xs" />
            {/* Spokes */}
            <div className="w-full h-3 bg-slate-700 absolute top-1/2 -translate-y-1/2" />
            <div className="w-3.5 h-1/2 bg-slate-700 absolute bottom-0 left-1/2 -translate-x-1/2" />
            {/* Horn Hub */}
            <div
              className={`rounded-full bg-slate-900 border border-amber-500/60 z-10 flex items-center justify-center font-display font-bold text-amber-400 ${
                isCompact ? 'w-8 h-8 text-[9px]' : 'w-11 h-11 text-[10px]'
              }`}
            >
              TAXI
            </div>
          </div>
        </div>
      ) : scheme === 'arrows' ? (
        <div className="flex items-center gap-2.5 touch-none">
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              e.currentTarget.setPointerCapture(e.pointerId);
              arrowPointerIdRef.current = e.pointerId;
              controlInputRef.current.steer = -1;
              setArrowDir(-1);
              navigator.vibrate?.(8);
            }}
            onPointerUp={(e) => releaseArrow(e.pointerId)}
            onPointerCancel={(e) => releaseArrow(e.pointerId)}
            onLostPointerCapture={(e) => releaseArrow(e.pointerId)}
            className={`w-[70px] h-[70px] sm:w-20 sm:h-20 rounded-2xl border flex items-center justify-center shadow-lg touch-none transition-transform ${
              arrowDir === -1
                ? 'bg-amber-500 border-amber-300 text-slate-950 scale-95'
                : 'bg-slate-900/92 border-white/20 text-white'
            }`}
            aria-label="Steer Left"
          >
            <ArrowLeft className="w-8 h-8" />
          </button>
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              e.currentTarget.setPointerCapture(e.pointerId);
              arrowPointerIdRef.current = e.pointerId;
              controlInputRef.current.steer = 1;
              setArrowDir(1);
              navigator.vibrate?.(8);
            }}
            onPointerUp={(e) => releaseArrow(e.pointerId)}
            onPointerCancel={(e) => releaseArrow(e.pointerId)}
            onLostPointerCapture={(e) => releaseArrow(e.pointerId)}
            className={`w-[70px] h-[70px] sm:w-20 sm:h-20 rounded-2xl border flex items-center justify-center shadow-lg touch-none transition-transform ${
              arrowDir === 1
                ? 'bg-amber-500 border-amber-300 text-slate-950 scale-95'
                : 'bg-slate-900/92 border-white/20 text-white'
            }`}
            aria-label="Steer Right"
          >
            <ArrowRight className="w-8 h-8" />
          </button>
        </div>
      ) : (
        <div className="bg-slate-950/88 border border-sky-400/35 rounded-2xl px-3.5 py-3 w-40 shadow-xl">
          <div className="flex items-center justify-between text-[11px] text-slate-300 mb-2">
            <span>Tilt Phone</span>
            <span className="font-mono-tabular text-sky-300">
              {tiltZero === null ? 'Ready' : `${Math.round(tiltIndicator * 100)}%`}
            </span>
          </div>
          <div className="relative h-3 bg-slate-800 rounded-full overflow-hidden">
            <div className="absolute left-1/2 top-0 bottom-0 w-0.5 bg-white/30 -translate-x-1/2" />
            <div
              className="absolute top-0.5 bottom-0.5 w-4 rounded-full bg-amber-400 transition-transform duration-75"
              style={{ left: `calc(50% + ${tiltIndicator * 42}% - 8px)` }}
            />
          </div>
          <p className="mt-1.5 text-[10px] text-slate-400 leading-tight">
            Lean device left/right to steer
          </p>
        </div>
      )}
    </div>
  );
};
