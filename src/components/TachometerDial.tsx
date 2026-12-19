import React from 'react';
import { Flame, Power } from 'lucide-react';

interface TachometerDialProps {
  speedKmh: number;
  rpm: number;
  gearLabel: string;
  fuel: number;
  engineOn: boolean;
  sportMode: boolean;
  slipAngleDeg: number;
  onToggleEngine: () => void;
  onToggleSport: () => void;
}

export const TachometerDial: React.FC<TachometerDialProps> = ({
  speedKmh,
  rpm,
  gearLabel,
  fuel,
  engineOn,
  sportMode,
  slipAngleDeg,
  onToggleEngine,
  onToggleSport,
}) => {
  const maxRpm = sportMode ? 8000 : 7200;
  const ratio = Math.max(0, Math.min(1, rpm / maxRpm));
  // Needle sweeps from -135 deg to +135 deg
  const needleAngle = -135 + ratio * 270;
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const arcSpan = circumference * 0.75; // 270 deg
  const filledArc = arcSpan * ratio;

  return (
    <div className="evo-glass-panel rounded-2xl p-2.5 pointer-events-auto flex items-center gap-2.5">
      {/* Left compact Engine Start/Stop + Sport Mode + Drift Slip controls */}
      <div className="flex flex-col gap-1.5">
        <button
          type="button"
          onClick={onToggleEngine}
          title="Engine Start / Stop (I)"
          className={`evo-glass-btn px-2.5 py-1.5 rounded-full text-[10px] font-display font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
            engineOn ? 'border-emerald-300/80 text-white' : 'border-red-300/75 text-white/90'
          }`}
        >
          <span
            className={`w-2 h-2 rounded-full ${
              engineOn ? 'bg-emerald-400 shadow-[0_0_6px_#34d399]' : 'bg-red-500 shadow-[0_0_6px_#ef4444]'
            }`}
          />
          <Power className="w-3 h-3" />
          {engineOn ? 'ENGINE ON' : 'START'}
        </button>

        <button
          type="button"
          onClick={onToggleSport}
          title="Sport Physics Mode (M)"
          className={`evo-glass-btn px-2.5 py-1.5 rounded-full text-[10px] font-display font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
            sportMode ? 'border-emerald-300/80 text-white' : 'text-white/90'
          }`}
        >
          <span
            className={`w-2 h-2 rounded-full ${
              sportMode ? 'bg-emerald-400 shadow-[0_0_6px_#34d399]' : 'bg-red-500 shadow-[0_0_6px_#ef4444]'
            }`}
          />
          <Flame className={`w-3 h-3 ${sportMode ? 'text-emerald-300' : 'text-white/80'}`} />
          SPORT
        </button>

        <div className="px-2 py-0.5 rounded-full bg-black/30 border border-white/30 text-[10px] font-mono-tabular text-white/90 flex items-center justify-between gap-2">
          <span>SLIP</span>
          <span className={slipAngleDeg > 14 ? 'text-amber-300 font-bold' : 'text-white/75'}>
            {slipAngleDeg}°
          </span>
        </div>
      </div>

      {/* Circular Analog RPM x1000 & Digital KM/H Gauge */}
      <div className="relative w-[108px] h-[108px] flex items-center justify-center shrink-0">
        <svg viewBox="0 0 108 108" className="w-full h-full">
          {/* Background 270 deg track */}
          <circle
            cx="54"
            cy="54"
            r={radius}
            fill="rgba(2,6,23,0.85)"
            stroke="#1e293b"
            strokeWidth="7"
            strokeDasharray={`${arcSpan} ${circumference}`}
            strokeLinecap="round"
            transform="rotate(135 54 54)"
          />
          {/* Active RPM Arc */}
          <circle
            cx="54"
            cy="54"
            r={radius}
            fill="none"
            stroke={ratio > 0.8 ? '#ef4444' : sportMode ? '#38bdf8' : '#10b981'}
            strokeWidth="7"
            strokeDasharray={`${filledArc} ${circumference}`}
            strokeLinecap="round"
            transform="rotate(135 54 54)"
          />
          {/* Needle */}
          <g transform={`rotate(${needleAngle} 54 54)`}>
            <line x1="54" y1="54" x2="54" y2="16" stroke="#ef4444" strokeWidth="2.4" strokeLinecap="round" />
            <circle cx="54" cy="54" r="4" fill="#e2e8f0" />
          </g>
        </svg>

        {/* Center Readout: Gear + KM/H + Fuel */}
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none pt-1">
          <span className="text-[9px] text-slate-400 font-mono-tabular leading-none">
            {Math.round(rpm / 100) / 10}K
          </span>
          <div className="mt-0.5 px-1.5 py-0.5 rounded bg-slate-900/90 border border-white/15 text-[11px] font-display font-bold text-amber-400 leading-none">
            {gearLabel}
          </div>
          <div className="mt-0.5 font-display font-bold text-xl text-white font-mono-tabular leading-none">
            {speedKmh}
          </div>
          <div className="text-[8px] text-slate-400 tracking-wider leading-none mt-0.5">
            KM/H · {fuel}%
          </div>
        </div>
      </div>
    </div>
  );
};
