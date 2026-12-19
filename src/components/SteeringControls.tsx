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
    const deadzone = 0.06;
    const maxLockRad = 1.42;
    const absAngle = Math.abs(angleRad);
    let norm = 0;
    if (absAngle > deadzone) {
      const linear = Math.min(1, (absAngle - deadzone) / (maxLockRad - deadzone));
      // Smooth progressive curve: steady highway center feel, full lock at rim turn
      const progressive = 0.42 * linear + 0.58 * linear * linear;
      norm = Math.sign(angleRad) * progressive;
    }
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

  const activeDeg = (dragging ? -touchSteer : visualSteerAngle) * -95;
  const schemeLabel = scheme === 'wheel' ? 'Wheel' : scheme === 'arrows' ? 'Arrows' : 'Tilt';

  return (
    <div
      className={`flex flex-col items-start pointer-events-auto touch-none ${
        isCompact ? 'gap-1' : 'gap-1.5 sm:gap-2'
      }`}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => void handleToggleScheme()}
          className={`evo-glass-btn rounded-lg text-white active:scale-95 transition-transform whitespace-nowrap shrink-0 flex items-center gap-1 ${
            isCompact
              ? 'min-h-[26px] px-2 py-0.5 text-[10px] font-medium'
              : 'min-h-[36px] sm:min-h-[32px] px-2.5 py-1 text-xs font-medium'
          }`}
        >
          {scheme === 'tilt' ? (
            <Smartphone className={`${isCompact ? 'w-3 h-3' : 'w-3.5 h-3.5'} text-white`} />
          ) : (
            <Disc className={`${isCompact ? 'w-3 h-3' : 'w-3.5 h-3.5'} text-white`} />
          )}
          {isCompact ? schemeLabel : `Steer: ${schemeLabel}`}
        </button>
        {scheme === 'tilt' && (
          <button
            type="button"
            onClick={() => setTiltZero(null)}
            className={`evo-glass-btn font-semibold rounded-lg text-white active:scale-95 whitespace-nowrap ${
              isCompact ? 'min-h-[26px] px-1.5 py-0.5 text-[10px]' : 'min-h-[36px] sm:min-h-[32px] px-2.5 py-1 text-[11px]'
            }`}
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
          className={`rounded-full flex items-center justify-center cursor-grab active:cursor-grabbing relative touch-none select-none transition-transform p-1 ${
            isCompact ? 'w-[122px] h-[122px]' : 'w-48 h-48 sm:w-56 sm:h-56'
          } ${dragging ? 'scale-[1.03]' : ''}`}
          title="Drag steering wheel or use A/D or Arrow keys"
        >
          <svg
            viewBox="0 0 200 200"
            style={{ transform: `rotate(${activeDeg}deg)` }}
            className="w-full h-full pointer-events-none drop-shadow-[0_4px_14px_rgba(0,0,0,0.45)]"
          >
            <defs>
              <linearGradient id="evoWheelGlass" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="rgba(255,255,255,0.34)" />
                <stop offset="50%" stopColor="rgba(203,213,225,0.18)" />
                <stop offset="100%" stopColor="rgba(71,85,105,0.28)" />
              </linearGradient>
              <linearGradient id="evoWheelSpoke" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="rgba(255,255,255,0.28)" />
                <stop offset="100%" stopColor="rgba(100,116,139,0.22)" />
              </linearGradient>
            </defs>
            {/* Outer subtle glow ring */}
            <circle
              cx="100"
              cy="100"
              r="94"
              fill="rgba(15,23,42,0.12)"
              stroke={dragging ? 'rgba(255,255,255,0.85)' : 'rgba(255,255,255,0.42)'}
              strokeWidth="2"
            />
            {/* Sculpted translucent 3-spoke rim body */}
            <circle
              cx="100"
              cy="100"
              r="80"
              fill="none"
              stroke="url(#evoWheelGlass)"
              strokeWidth="22"
            />
            {/* Crisp outer & inner silver-white rim highlights */}
            <circle
              cx="100"
              cy="100"
              r="90"
              fill="none"
              stroke="rgba(255,255,255,0.52)"
              strokeWidth="1.5"
            />
            <circle
              cx="100"
              cy="100"
              r="69"
              fill="none"
              stroke="rgba(255,255,255,0.38)"
              strokeWidth="1.5"
            />
            {/* Top center alignment notch */}
            <rect
              x="95"
              y="10"
              width="10"
              height="19"
              rx="3"
              fill={dragging ? 'rgba(255,255,255,0.88)' : 'rgba(255,255,255,0.62)'}
            />
            {/* Left, Right & Bottom Sculpted Spokes */}
            <path
              d="M 28 88 Q 56 84 78 92 L 78 112 Q 54 114 28 106 Z"
              fill="url(#evoWheelSpoke)"
              stroke="rgba(255,255,255,0.38)"
              strokeWidth="1.4"
            />
            <path
              d="M 172 88 Q 144 84 122 92 L 122 112 Q 146 114 172 106 Z"
              fill="url(#evoWheelSpoke)"
              stroke="rgba(255,255,255,0.38)"
              strokeWidth="1.4"
            />
            <path
              d="M 88 122 L 112 122 L 109 172 L 91 172 Z"
              fill="url(#evoWheelSpoke)"
              stroke="rgba(255,255,255,0.38)"
              strokeWidth="1.4"
            />
            {/* Translucent Center Horn Hub */}
            <circle
              cx="100"
              cy="102"
              r="26"
              fill="url(#evoWheelGlass)"
              stroke="rgba(255,255,255,0.58)"
              strokeWidth="2"
            />
            <circle
              cx="100"
              cy="102"
              r="18"
              fill="rgba(255,255,255,0.08)"
              stroke="rgba(255,255,255,0.28)"
              strokeWidth="1.2"
            />
          </svg>
        </div>
      ) : scheme === 'arrows' ? (
        <div className={`flex items-center touch-none ${isCompact ? 'gap-2' : 'gap-3'}`}>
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
            className={`rounded-full flex items-center justify-center touch-none transition-transform ${
              isCompact ? 'w-[62px] h-[62px]' : 'w-[84px] h-[84px] sm:w-24 sm:h-24'
            } ${
              arrowDir === -1
                ? 'evo-glass-pedal--active scale-95 text-white'
                : 'evo-glass-btn text-white/95'
            }`}
            aria-label="Steer Left"
          >
            <ArrowLeft className={isCompact ? 'w-7 h-7' : 'w-10 h-10'} />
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
            className={`rounded-full flex items-center justify-center touch-none transition-transform ${
              isCompact ? 'w-[62px] h-[62px]' : 'w-[84px] h-[84px] sm:w-24 sm:h-24'
            } ${
              arrowDir === 1
                ? 'evo-glass-pedal--active scale-95 text-white'
                : 'evo-glass-btn text-white/95'
            }`}
            aria-label="Steer Right"
          >
            <ArrowRight className={isCompact ? 'w-7 h-7' : 'w-10 h-10'} />
          </button>
        </div>
      ) : (
        <div
          className={`evo-glass-panel rounded-xl ${
            isCompact ? 'px-2.5 py-1.5 w-32' : 'px-3.5 py-3 w-44 rounded-2xl'
          }`}
        >
          <div className="flex items-center justify-between text-[10px] text-white/85 mb-1">
            <span>Tilt</span>
            <span className="font-mono-tabular text-white font-semibold">
              {tiltZero === null ? 'Ready' : `${Math.round(tiltIndicator * 100)}%`}
            </span>
          </div>
          <div className="relative h-2.5 bg-black/35 border border-white/25 rounded-full overflow-hidden">
            <div className="absolute left-1/2 top-0 bottom-0 w-0.5 bg-white/40 -translate-x-1/2" />
            <div
              className="absolute top-0.5 bottom-0.5 w-3.5 rounded-full bg-white shadow transition-transform duration-75"
              style={{ left: `calc(50% + ${tiltIndicator * 42}% - 7px)` }}
            />
          </div>
          {!isCompact && (
            <p className="mt-1.5 text-[10px] text-white/75 leading-tight">
              Lean device left/right to steer
            </p>
          )}
        </div>
      )}
    </div>
  );
};
