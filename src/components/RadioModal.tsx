import React from 'react';
import { Radio, Volume2, VolumeX, X } from 'lucide-react';
import { RADIO_STATIONS, RadioStationId } from '../types/game';

interface RadioModalProps {
  open: boolean;
  station: RadioStationId;
  volume: number;
  muted: boolean;
  onClose: () => void;
  onSelectStation: (id: RadioStationId) => void;
  onChangeVolume: (v: number) => void;
  onToggleMute: () => void;
}

export const RadioModal: React.FC<RadioModalProps> = ({
  open,
  station,
  volume,
  muted,
  onClose,
  onSelectStation,
  onChangeVolume,
  onToggleMute,
}) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-md bg-slate-950 border border-white/15 rounded-2xl p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 pb-3 mb-4">
          <h2 className="text-lg font-display font-bold text-white flex items-center gap-2">
            <Radio className="w-5 h-5 text-amber-400" />
            Cape Town Taxi Stereo
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 border border-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2.5 mb-5">
          {RADIO_STATIONS.map((st) => {
            const active = st.id === station;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => onSelectStation(st.id)}
                className={`w-full text-left p-3.5 rounded-xl border transition-colors flex items-center justify-between ${
                  active
                    ? 'bg-amber-500/15 border-amber-400 text-white'
                    : 'bg-slate-900/80 border-white/10 text-slate-300 hover:border-white/25'
                }`}
              >
                <div>
                  <div className="font-display font-bold text-sm">{st.name}</div>
                  <div className="text-xs text-slate-400">{st.genre}</div>
                </div>
                <span className="font-mono-tabular text-xs font-semibold text-amber-400">{st.freq}</span>
              </button>
            );
          })}
        </div>

        <div className="p-3.5 rounded-xl bg-slate-900/80 border border-white/10 flex items-center gap-3">
          <button
            type="button"
            onClick={onToggleMute}
            className="p-2 rounded-lg bg-slate-800 text-slate-200 hover:bg-slate-700"
          >
            {muted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
          </button>
          <div className="flex-1">
            <div className="flex justify-between text-xs text-slate-400 mb-1">
              <span>Radio Kwaito Bass Volume</span>
              <span className="font-mono-tabular">{Math.round(volume * 100)}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={volume}
              onChange={(e) => onChangeVolume(parseFloat(e.target.value))}
              className="w-full accent-amber-400"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
