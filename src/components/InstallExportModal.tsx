import React from 'react';
import { Download, Monitor, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface InstallExportModalProps {
  open: boolean;
  onClose: () => void;
}

export const InstallExportModal: React.FC<InstallExportModalProps> = ({ open, onClose }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-xl bg-slate-950 border border-white/15 rounded-2xl p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 pb-3 mb-4">
          <h2 className="text-lg font-display font-bold text-white flex items-center gap-2.5">
            <img
              src={`${import.meta.env.BASE_URL}pwa-192x192.png`}
              alt="Mzansi Law and Taxi Simulator App Icon"
              className="w-8 h-8 rounded-lg border border-amber-400/40 shadow"
            />
            <span>Install App · Android APK &amp; Windows PC</span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 border border-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-slate-900/80 border border-white/10">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="font-semibold text-sm text-white">Direct Install (Windows, Mac, Android)</div>
                <div className="text-xs text-slate-400 mt-0.5">
                  Installs as a full-screen standalone desktop/mobile app with offline caching.
                </div>
              </div>
              {isInstalled ? (
                <span className="text-xs font-semibold text-emerald-400">Installed</span>
              ) : isInstallable ? (
                <button
                  type="button"
                  onClick={() => void install()}
                  className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold whitespace-nowrap shrink-0"
                >
                  Install Now
                </button>
              ) : isIOS ? (
                <span className="text-xs text-amber-300">Safari: Share → Add to Home Screen</span>
              ) : (
                <span className="text-xs text-slate-400">Browser Menu → Install App</span>
              )}
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-900/80 border border-white/10">
            <div className="flex items-center gap-2 font-semibold text-sm text-white mb-1.5">
              <Smartphone className="w-4 h-4 text-emerald-400" />
              Android APK Build (Capacitor Included)
            </div>
            <p className="text-xs text-slate-400 mb-2">
              This project includes <code className="text-amber-300">capacitor.config.json</code>. Run these commands
              locally to compile a signed Android <code className="text-amber-300">.apk</code>:
            </p>
            <pre className="text-[11px] font-mono-tabular bg-slate-950 border border-white/10 rounded-lg p-2.5 text-slate-200 overflow-x-auto">
{`npm run build
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap add android && npx cap sync android
cd android && ./gradlew assembleDebug`}
            </pre>
          </div>

          <div className="p-4 rounded-xl bg-slate-900/80 border border-white/10">
            <div className="flex items-center gap-2 font-semibold text-sm text-white mb-1.5">
              <Monitor className="w-4 h-4 text-sky-400" />
              Windows PC Standalone App
            </div>
            <p className="text-xs text-slate-400">
              Click <strong>Install App</strong> in Chrome or Edge address bar to launch in a borderless Windows window,
              or wrap <code className="text-amber-300">dist/</code> with Electron Builder for a standalone{' '}
              <code className="text-amber-300">.exe</code> installer.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
