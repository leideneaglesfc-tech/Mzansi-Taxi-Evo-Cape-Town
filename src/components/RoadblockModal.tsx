import React from 'react';
import { ShieldAlert } from 'lucide-react';
import { CheckpointEncounter } from '../types/game';

interface RoadblockModalProps {
  encounter: CheckpointEncounter | null;
  money: number;
  onResolve: (action: 'fine' | 'bribe' | 'flee') => void;
}

export const RoadblockModal: React.FC<RoadblockModalProps> = ({ encounter, money, onResolve }) => {
  if (!encounter) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-md bg-slate-950 border border-red-500/40 rounded-2xl p-6 shadow-2xl">
        <div className="flex items-center gap-3 border-b border-white/10 pb-3 mb-4">
          <div className="p-2.5 rounded-xl bg-red-500/15 text-red-400">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg font-display font-bold text-white">
              {encounter.agency} Roadblock
            </h2>
            <p className="text-xs text-slate-400">{encounter.vehicleType} Unit</p>
          </div>
        </div>

        <p className="text-sm text-amber-200 bg-slate-900 border border-white/10 rounded-xl p-3.5 mb-3">
          &ldquo;{encounter.officerLine}&rdquo;
        </p>
        <div className="text-xs text-slate-400 mb-5">
          Citation reason: <span className="text-slate-200 font-medium">{encounter.reason}</span>
        </div>

        <div className="space-y-2.5">
          <button
            type="button"
            disabled={money < encounter.officialFine}
            onClick={() => onResolve('fine')}
            className="w-full py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-white text-sm font-semibold flex items-center justify-between"
          >
            <span>Pay Official Section 56 Fine</span>
            <span className="font-mono-tabular text-amber-400">R {encounter.officialFine}</span>
          </button>

          <button
            type="button"
            disabled={money < encounter.bribeAmount}
            onClick={() => onResolve('bribe')}
            className="w-full py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 text-sm font-bold flex items-center justify-between"
          >
            <span>Offer &ldquo;Cold Drink&rdquo; Money (70% Pass)</span>
            <span className="font-mono-tabular">R {encounter.bribeAmount}</span>
          </button>

          <button
            type="button"
            onClick={() => onResolve('flee')}
            className="w-full py-2.5 px-4 rounded-xl bg-red-600 hover:bg-red-500 text-white text-sm font-bold"
          >
            Put Foot &amp; Flee Blockade (Trigger Chase)
          </button>
        </div>
      </div>
    </div>
  );
};
