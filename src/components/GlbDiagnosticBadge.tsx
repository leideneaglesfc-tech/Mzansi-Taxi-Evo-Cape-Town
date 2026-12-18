import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, ChevronDown, ChevronUp, Loader2, X } from 'lucide-react';
import { GlbLoadDiagnostic, subscribeGlbDiagnostics } from '../game/models';

interface GlbDiagnosticBadgeProps {
  isCompact?: boolean;
}

export const GlbDiagnosticBadge: React.FC<GlbDiagnosticBadgeProps> = ({ isCompact = false }) => {
  const [items, setItems] = useState<GlbLoadDiagnostic[]>([]);
  const [expanded, setExpanded] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    return subscribeGlbDiagnostics(setItems);
  }, []);

  if (dismissed || items.length === 0) return null;

  const loadedCount = items.filter((i) => i.status === 'loaded').length;
  const issueItems = items.filter((i) => i.status === 'error' || i.status === 'fallback');
  const loadingCount = items.filter((i) => i.status === 'loading').length;

  const hasIssues = issueItems.length > 0;
  const badgeColor = hasIssues
    ? 'border-amber-400/50 bg-slate-950/92 text-amber-200'
    : loadingCount > 0
      ? 'border-sky-400/40 bg-slate-950/90 text-sky-200'
      : 'border-emerald-400/50 bg-slate-950/90 text-emerald-200';

  return (
    <div className="pointer-events-auto relative flex flex-col items-start gap-1">
      <div className={`flex items-center gap-1.5 rounded-lg border shadow-lg ${badgeColor} ${isCompact ? 'px-1.5 py-0.5 text-[9px]' : 'px-2 py-1 text-[10px]'}`}>
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="flex items-center gap-1 font-medium whitespace-nowrap"
          title="Inspect .glb vehicle model load status"
        >
          {loadingCount > 0 ? (
            <Loader2 className="w-3 h-3 animate-spin text-sky-300 shrink-0" />
          ) : hasIssues ? (
            <AlertTriangle className="w-3 h-3 text-amber-400 shrink-0" />
          ) : (
            <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />
          )}
          <span>
            GLB {loadedCount}/{items.length}
            {hasIssues ? ` · ${issueItems.length} missing` : loadingCount > 0 ? ' loading' : ' OK'}
          </span>
          {expanded ? <ChevronUp className="w-3 h-3 opacity-80" /> : <ChevronDown className="w-3 h-3 opacity-80" />}
        </button>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          className="opacity-60 hover:opacity-100 pl-0.5"
          aria-label="Hide GLB status"
          title="Hide badge"
        >
          <X className="w-3 h-3" />
        </button>
      </div>

      {expanded && (
        <div className="w-[300px] sm:w-[370px] max-h-[52vh] overflow-y-auto rounded-xl border border-white/15 bg-slate-950/96 p-2.5 shadow-2xl text-[10px] text-slate-200 z-40">
          <div className="flex items-center justify-between border-b border-white/10 pb-1.5 mb-1.5">
            <span className="font-display font-bold text-amber-300">Vehicle .GLB Diagnostics</span>
            <span className="text-slate-400 font-mono-tabular">
              {loadedCount} ok · {issueItems.length} missing/fallback
            </span>
          </div>
          <div className="space-y-1">
            {items.map((item) => {
              const isOk = item.status === 'loaded';
              const isLoading = item.status === 'loading';
              return (
                <div
                  key={item.filename}
                  className={`rounded-lg border px-2 py-1.5 ${
                    isOk
                      ? 'border-emerald-500/25 bg-emerald-950/20'
                      : isLoading
                        ? 'border-sky-500/25 bg-sky-950/20'
                        : 'border-amber-500/30 bg-amber-950/25'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold truncate text-white">{item.filename}</span>
                    <span
                      className={`shrink-0 font-bold uppercase text-[9px] ${
                        isOk ? 'text-emerald-400' : isLoading ? 'text-sky-300' : 'text-amber-400'
                      }`}
                    >
                      {isOk ? 'Loaded' : isLoading ? 'Loading' : item.status === 'fallback' ? 'Fallback' : '404 / Err'}
                    </span>
                  </div>
                  <div className="text-[9px] text-slate-400 truncate mt-0.5">{item.url}</div>
                  {isOk && (
                    <div className="text-[9px] text-emerald-300/90 mt-0.5">
                      {item.meshCount ?? 0} meshes · raw {item.sizeM || '—'}
                    </div>
                  )}
                  {!isOk && !isLoading && (
                    <div className="text-[9px] text-amber-200/90 mt-0.5">
                      {item.fallbackUsed ? `Using ${item.fallbackUsed} · ` : ''}
                      {item.error || 'Place this exact .glb inside public/'}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          <p className="mt-2 pt-1.5 border-t border-white/10 text-[9px] text-slate-400 leading-relaxed">
            Missing files must be placed inside <code className="text-amber-300">public/</code> with exact case-sensitive names (or imported live via 3D Objects).
          </p>
        </div>
      )}
    </div>
  );
};
