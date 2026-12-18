import React from 'react';
import { X, MapPin, Navigation } from 'lucide-react';
import { CAPE_TOWN_RANKS, PETROL_STATIONS, ROADBLOCKS, X_ROADS, Z_ROADS, getRankHalfSize } from '../game/mapData';
import { RemotePlayer } from '../types/game';

interface FullscreenMapModalProps {
  open: boolean;
  px: number;
  pz: number;
  pHeading: number;
  traffic: { x: number; z: number; type: string }[];
  peds: { x: number; z: number; waving: boolean }[];
  remotePlayers: RemotePlayer[];
  collisionStrikes?: number;
  jobTarget?: { x: number; z: number; color: string; label: string } | null;
  onSelectRank: (x: number, z: number, name: string) => void;
  onClose: () => void;
}

const MAP_SCALE = 560 / 1280; // maps -640..640 to 0..560 inside 600x600 viewBox
function toMap(v: number) {
  return 300 + v * MAP_SCALE;
}

export const FullscreenMapModal: React.FC<FullscreenMapModalProps> = ({
  open,
  px,
  pz,
  pHeading,
  traffic,
  peds,
  remotePlayers,
  collisionStrikes = 0,
  jobTarget = null,
  onSelectRank,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-3 sm:p-6">
      <div className="w-full max-w-4xl max-h-[92vh] bg-slate-950 border border-white/20 rounded-3xl p-4 sm:p-6 shadow-2xl flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 pb-3 mb-3">
          <div>
            <h2 className="text-lg sm:text-xl font-display font-bold text-white flex items-center gap-2">
              <Navigation className="w-5 h-5 text-amber-400" />
              Cape Town Metropolitan Area · Full GPS Navigation
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Tap any taxi rank marker below to instantly teleport your Ses&apos;fikile or Quantum to that terminal
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 border border-white/15"
            aria-label="Close Map"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Map SVG Container */}
        <div className="relative flex-1 min-h-[340px] sm:min-h-[460px] bg-slate-900 rounded-2xl overflow-hidden border border-slate-800 shadow-inner flex items-center justify-center">
          <svg className="w-full h-full max-h-[620px]" viewBox="0 0 600 600" preserveAspectRatio="xMidYMid meet">
            {/* Background Ocean / Table Bay Indicator */}
            <rect x="0" y="0" width="600" height="240" fill="#0c2033" opacity="0.6" />
            <text x="300" y="45" fill="#38bdf8" fontSize="14" fontWeight="bold" fontFamily="sans-serif" textAnchor="middle" opacity="0.5">
              TABLE BAY &amp; ATLANTIC OCEAN
            </text>

            {/* Roads */}
            {X_ROADS.map((rx) => (
              <line
                key={`xr-${rx}`}
                x1={toMap(rx)}
                y1={toMap(-560)}
                x2={toMap(rx)}
                y2={toMap(580)}
                stroke="#334155"
                strokeWidth="6"
                strokeLinecap="round"
              />
            ))}
            {Z_ROADS.map((rz) => (
              <line
                key={`zr-${rz}`}
                x1={toMap(-600)}
                y1={toMap(rz)}
                x2={toMap(600)}
                y2={toMap(rz)}
                stroke="#334155"
                strokeWidth="6"
                strokeLinecap="round"
              />
            ))}

            {/* Intersections */}
            {X_ROADS.map((rx) =>
              Z_ROADS.map((rz) => (
                <circle
                  key={`ix-${rx}-${rz}`}
                  cx={toMap(rx)}
                  cy={toMap(rz)}
                  r="4.5"
                  fill="#475569"
                />
              ))
            )}

            {/* Petrol Stations */}
            {PETROL_STATIONS.map((st) => (
              <g key={st.id}>
                <rect
                  x={toMap(st.x) - 4}
                  y={toMap(st.z) - 4}
                  width="8"
                  height="8"
                  fill="#22c55e"
                  rx="1.5"
                />
                <text x={toMap(st.x)} y={toMap(st.z) - 6} fill="#22c55e" fontSize="8" fontWeight="bold" textAnchor="middle">
                  ENGEN
                </text>
              </g>
            ))}

            {/* Roadblocks */}
            {ROADBLOCKS.map((rb) => (
              <g key={rb.id}>
                <polygon
                  points={`${toMap(rb.x)},${toMap(rb.z) - 6} ${toMap(rb.x) + 6},${toMap(rb.z) + 5} ${toMap(rb.x) - 6},${toMap(rb.z) + 5}`}
                  fill="#ef4444"
                />
                <text x={toMap(rb.x)} y={toMap(rb.z) + 14} fill="#fca5a5" fontSize="8" fontWeight="bold" textAnchor="middle">
                  SAPS
                </text>
              </g>
            ))}

            {/* Waving Pedestrians */}
            {peds.map((p, idx) =>
              p.waving ? (
                <circle key={`ped-${idx}`} cx={toMap(p.x)} cy={toMap(p.z)} r="2.5" fill="#fde047" />
              ) : null
            )}

            {/* Traffic Agents */}
            {traffic.map((t, idx) => (
              <circle
                key={`tr-${idx}`}
                cx={toMap(t.x)}
                cy={toMap(t.z)}
                r={t.type === 'saps' || t.type === 'metro' || t.type === 'security' ? '3.5' : '2.6'}
                fill={
                  t.type === 'saps' || t.type === 'metro'
                    ? '#38bdf8'
                    : t.type === 'security'
                      ? '#f97316'
                      : t.type === 'ambulance'
                        ? '#f43f5e'
                        : '#94a3b8'
                }
              />
            ))}

            {/* Online Players */}
            {remotePlayers.map((rp) => (
              <g key={rp.id}>
                <circle cx={toMap(rp.x)} cy={toMap(rp.z)} r="5" fill="#a855f7" stroke="#fff" strokeWidth="1.5" />
                <text x={toMap(rp.x)} y={toMap(rp.z) - 8} fill="#c084fc" fontSize="9" fontWeight="bold" textAnchor="middle">
                  {rp.name}
                </text>
              </g>
            ))}

            {/* 7 Taxi Ranks & Terminals */}
            {CAPE_TOWN_RANKS.map((r) => {
              const { halfW, halfD } = getRankHalfSize(r);
              const rectW = Math.max(16, halfW * 2 * MAP_SCALE);
              const rectH = Math.max(12, halfD * 2 * MAP_SCALE);
              return (
                <g
                  key={r.id}
                  className="cursor-pointer group"
                  onClick={() => {
                    onSelectRank(r.x, r.z, r.name);
                    onClose();
                  }}
                >
                  <rect
                    x={toMap(r.plazaX) - rectW / 2}
                    y={toMap(r.plazaZ) - rectH / 2}
                    width={rectW}
                    height={rectH}
                    rx="2"
                    fill="#1e293b"
                    stroke={r.color}
                    strokeWidth="1.8"
                    className="hover:fill-slate-800 transition-colors"
                  />
                  <circle cx={toMap(r.x)} cy={toMap(r.z)} r="6" fill={r.color} stroke="#020617" strokeWidth="1.5" />
                  <text
                    x={toMap(r.x)}
                    y={toMap(r.z) - 9}
                    fill="#ffffff"
                    fontSize="11"
                    fontWeight="bold"
                    fontFamily="sans-serif"
                    textAnchor="middle"
                    className="drop-shadow"
                  >
                    {r.name} Rank
                  </text>
                </g>
              );
            })}

            {/* Job Target */}
            {jobTarget && (
              <g>
                <circle
                  cx={toMap(jobTarget.x)}
                  cy={toMap(jobTarget.z)}
                  r="12"
                  fill="none"
                  stroke={jobTarget.color}
                  strokeWidth="2.2"
                  strokeDasharray="4 2"
                />
                <circle cx={toMap(jobTarget.x)} cy={toMap(jobTarget.z)} r="4.5" fill={jobTarget.color} stroke="#fff" strokeWidth="1.2" />
                <text x={toMap(jobTarget.x)} y={toMap(jobTarget.z) - 16} fill={jobTarget.color} fontSize="10" fontWeight="bold" textAnchor="middle">
                  {jobTarget.label}
                </text>
              </g>
            )}

            {/* Player Marker */}
            <g transform={`translate(${toMap(px)}, ${toMap(pz)}) rotate(${(-pHeading * 180) / Math.PI})`}>
              <polygon points="0,9 -6,-7 0,-3.5 6,-7" fill="#f59e0b" stroke="#ffffff" strokeWidth="1.5" />
            </g>
          </svg>

          {/* Floating Instructions Overlay */}
          <div className="absolute top-3 left-3 bg-slate-950/90 border border-white/15 rounded-xl px-3 py-2 text-[11px] text-slate-300 shadow-lg pointer-events-none flex items-center gap-2">
            <MapPin className="w-4 h-4 text-amber-400 shrink-0" />
            <span>Click/Tap any colored rank badge to instantly teleport your taxi there</span>
          </div>
        </div>

        {/* Footer Ranks Quick List */}
        <div className="mt-4 pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs text-slate-400">
            Active Ranks: <span className="text-amber-400 font-semibold">7 Terminals</span> (CBD, Bellville, Nyanga, Gugulethu, Mitchells Plain, Delft, Khayelitsha)
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs"
          >
            Resume Driving
          </button>
        </div>
      </div>
    </div>
  );
};
