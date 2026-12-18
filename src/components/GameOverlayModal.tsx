import React from 'react';
import { ArrowLeft, CheckCircle2, RotateCcw, ShieldAlert, Siren } from 'lucide-react';
import { GameOverState } from '../types/game';

interface GameOverlayModalProps {
  state: GameOverState | null;
  onRestart: () => void;
  onNextJob: () => void;
  onBackToMenu: () => void;
}

export const GameOverlayModal: React.FC<GameOverlayModalProps> = ({
  state,
  onRestart,
  onNextJob,
  onBackToMenu,
}) => {
  if (!state) return null;

  const isTaxi = state.role === 'taxi';
  const isBusted = state.outcome === 'busted';
  const isComplete = state.outcome === 'job_complete';

  const headingColor = isComplete
    ? 'text-emerald-400'
    : isBusted
      ? 'text-red-400'
      : 'text-amber-400';

  const borderColor = isComplete
    ? 'border-emerald-400/40'
    : isBusted
      ? 'border-red-500/50'
      : 'border-amber-400/40';

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/82 p-4">
      <div className={`w-full max-w-md bg-slate-950 border ${borderColor} rounded-2xl p-6 shadow-2xl text-center`}>
        <div className="flex justify-center mb-3">
          {isComplete ? (
            <div className="w-14 h-14 rounded-full bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center">
              <CheckCircle2 className="w-8 h-8 text-emerald-400" />
            </div>
          ) : isBusted ? (
            <div className="w-14 h-14 rounded-full bg-red-500/15 border border-red-400/30 flex items-center justify-center">
              <Siren className="w-8 h-8 text-red-400" />
            </div>
          ) : (
            <div className="w-14 h-14 rounded-full bg-amber-500/15 border border-amber-400/30 flex items-center justify-center">
              <ShieldAlert className="w-8 h-8 text-amber-400" />
            </div>
          )}
        </div>

        <h2 className={`text-3xl font-display font-bold tracking-tight ${headingColor}`}>
          {state.title}
        </h2>
        <p className="text-sm text-slate-300 mt-2">{state.subtitle}</p>
        {isComplete && typeof state.reward === 'number' && state.reward > 0 && (
          <p className="text-lg font-mono-tabular font-bold text-emerald-400 mt-3">
            +R {state.reward.toLocaleString()}
          </p>
        )}

        <div className="mt-6 flex flex-col gap-2.5">
          {isComplete && !isTaxi && (
            <button
              type="button"
              onClick={onNextJob}
              className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-bold text-sm transition-colors cursor-pointer"
            >
              Next Dispatch Call
            </button>
          )}
          <button
            type="button"
            onClick={onRestart}
            className={`w-full min-h-[46px] px-5 py-2.5 rounded-xl font-display font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer ${
              isComplete && !isTaxi
                ? 'bg-slate-800 hover:bg-slate-700 text-white border border-white/15'
                : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
            }`}
          >
            <RotateCcw className="w-4 h-4" />
            {isTaxi ? 'Restart Game' : 'Restart Job'}
          </button>
          <button
            type="button"
            onClick={onBackToMenu}
            className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-200 border border-white/15 font-medium text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Menu
          </button>
        </div>
      </div>
    </div>
  );
};
