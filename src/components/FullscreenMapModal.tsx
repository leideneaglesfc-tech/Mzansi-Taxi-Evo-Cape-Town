import React from 'react';
import { X, MapPin, Navigation, ShieldAlert } from 'lucide-react';
import { CAPE_TOWN_RANKS, PETROL_STATIONS, POLICE_STATIONS, ROADBLOCKS, SHOPS, X_ROADS, Z_ROADS, getRankHalfSize } from '../game/mapData';
import { ActiveIncident, RemotePlayer } from '../types/game';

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
  activeIncident?: ActiveIncident | null;
  onSelectRank: (x: number, z: number, name: string) => void;
  onRespondToIncident?: () => void;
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
  activeIncident = null,
  onSelectRank,
  onRespondToIncident,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/85 backdrop-blur-md p-2 sm:p-5">
      <div className="w-full max-w-4xl h-[94%] max-h-[760px] bg-slate-950 border border-white/20 rounded-2xl sm:rounded-3xl p-3 sm:p-5 shadow-2xl flex flex-col min-h-0 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 pb-2 sm:pb-3 mb-2 sm:mb-3 shrink-0">
          <div className="min-w-0 pr-2">
            <h2 className="text-sm sm:text-xl font-display font-bold text-white flex items-center gap-1.5 sm:gap-2 truncate">
              <Navigation className="w-4 h-4 sm:w-5 sm:h-5 text-amber-400 shrink-0" />
              <span className="truncate">Cape Town · Full GPS Map</span>
            </h2>
            <p className="hidden sm:block text-xs text-slate-400 mt-0.5">
              Tap any taxi rank marker below to instantly teleport your Ses&apos;fikile or Quantum to that terminal
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 sm:p-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 border border-white/15 shrink-0 cursor-pointer"
            aria-label="Close Map"
          >
            <X className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>
        </div>

        {/* Map SVG Container */}
        <div className="relative flex-1 min-h-0 bg-slate-900 rounded-xl sm:rounded-2xl overflow-hidden border border-slate-800 shadow-inner flex items-center justify-center">
          <svg className="block w-full h-full max-h-full" viewBox="0 0 600 600" preserveAspectRatio="xMidYMid meet">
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

            {/* Gas Station Convenience Stores */}
            {PETROL_STATIONS.map((st) => (
              <g key={st.id}>
                <rect
                  x={toMap(st.x) - 4.5}
                  y={toMap(st.z) - 4.5}
                  width="9"
                  height="9"
                  fill="#22c55e"
                  stroke="#020617"
                  strokeWidth="1"
                  rx="1.5"
                />
                <text x={toMap(st.x)} y={toMap(st.z) - 7} fill="#4ade80" fontSize="8" fontWeight="bold" textAnchor="middle">
                  {st.brand}
                </text>
              </g>
            ))}

            {/* Cape Town Shops & Spaza Stores */}
            {SHOPS.map((shop) => (
              <g key={shop.id}>
                <rect
                  x={toMap(shop.x) - 3.6}
                  y={toMap(shop.z) - 3.6}
                  width="7.2"
                  height="7.2"
                  fill="#f59e0b"
                  stroke="#020617"
                  strokeWidth="0.9"
                  rx="1.2"
                />
                <text x={toMap(shop.x)} y={toMap(shop.z) + 12} fill="#fcd34d" fontSize="7" fontWeight="bold" textAnchor="middle">
                  Shop
                </text>
              </g>
            ))}

            {/* SAPS Police Stations (one per area) */}
            {POLICE_STATIONS.map((ps) => (
              <g
                key={ps.id}
                className="cursor-pointer"
                onClick={() => {
                  onSelectRank(ps.roadX, ps.roadZ, ps.name);
                  onClose();
                }}
              >
                <polygon
                  points={`${toMap(ps.x)},${toMap(ps.z) - 7.5} ${toMap(ps.x) + 7.0},${toMap(ps.z) - 3.2} ${toMap(ps.x) + 5.4},${toMap(ps.z) + 5.0} ${toMap(ps.x)},${toMap(ps.z) + 8.0} ${toMap(ps.x) - 5.4},${toMap(ps.z) + 5.0} ${toMap(ps.x) - 7.0},${toMap(ps.z) - 3.2}`}
                  fill="#1d4ed8"
                  stroke="#facc15"
                  strokeWidth="1.4"
                />
                <text x={toMap(ps.x)} y={toMap(ps.z) + 2.5} fill="#ffffff" fontSize="6.5" fontWeight="bold" textAnchor="middle">
                  P
                </text>
                <text x={toMap(ps.x)} y={toMap(ps.z) + 16} fill="#93c5fd" fontSize="7.5" fontWeight="bold" textAnchor="middle">
                  {ps.name}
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
                      ? '#1d4ed8'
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

            {/* Active Incident / Job Target & GPS Route Vector */}
            {jobTarget && (
              <g>
                <line
                  x1={toMap(px)}
                  y1={toMap(pz)}
                  x2={toMap(jobTarget.x)}
                  y2={toMap(jobTarget.z)}
                  stroke={activeIncident?.kind === 'robbery' ? '#ef4444' : jobTarget.color}
                  strokeWidth="2.4"
                  strokeDasharray="6 4"
                />
                <circle
                  cx={toMap(jobTarget.x)}
                  cy={toMap(jobTarget.z)}
                  r="15"
                  fill={activeIncident?.kind === 'robbery' ? 'rgba(239,68,68,0.18)' : 'rgba(56,189,248,0.16)'}
                  stroke={activeIncident?.kind === 'robbery' ? '#ef4444' : jobTarget.color}
                  strokeWidth="2.2"
                  strokeDasharray="4 2"
                />
                <circle
                  cx={toMap(jobTarget.x)}
                  cy={toMap(jobTarget.z)}
                  r="5.2"
                  fill={activeIncident?.kind === 'robbery' ? '#ef4444' : jobTarget.color}
                  stroke="#fff"
                  strokeWidth="1.4"
                />
                <text
                  x={toMap(jobTarget.x)}
                  y={toMap(jobTarget.z) - 19}
                  fill="#ffffff"
                  fontSize="10"
                  fontWeight="bold"
                  textAnchor="middle"
                >
                  {activeIncident ? activeIncident.kind.toUpperCase() : jobTarget.label}
                </text>
              </g>
            )}

            {/* Player Marker */}
            <g transform={`translate(${toMap(px)}, ${toMap(pz)}) rotate(${(-pHeading * 180) / Math.PI})`}>
              <polygon points="0,9 -6,-7 0,-3.5 6,-7" fill="#f59e0b" stroke="#ffffff" strokeWidth="1.5" />
            </g>
          </svg>

          {/* Floating Instructions Overlay */}
          <div className="absolute top-2 left-2 right-2 sm:right-auto bg-slate-950/90 border border-white/15 rounded-lg sm:rounded-xl px-2 py-1 sm:px-3 sm:py-2 text-[9px] sm:text-[11px] text-slate-300 shadow-lg pointer-events-none flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
            <span className="flex items-center gap-1">
              <MapPin className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-amber-400 shrink-0" />
              Ranks
            </span>
            <span className="text-emerald-400 font-semibold">Fuel</span>
            <span className="text-amber-300 font-semibold">Shops</span>
            <span className="text-blue-400 font-semibold">SAPS</span>
            <span className="text-red-400 font-semibold">Incidents</span>
          </div>

          {/* Active Dispatch Incident Callout */}
          {activeIncident && (
            <div className="absolute bottom-2 left-2 right-2 sm:bottom-3 sm:left-3 sm:right-auto sm:max-w-sm bg-slate-950/94 border border-red-400/40 rounded-xl p-2.5 sm:p-3 shadow-2xl">
              <div className="flex items-center justify-between gap-2 text-[10px] sm:text-[11px] font-semibold">
                <span className="text-red-400 flex items-center gap-1.5">
                  <ShieldAlert className="w-3.5 h-3.5" />
                  {activeIncident.priority} · {activeIncident.kind.toUpperCase()}
                </span>
                <span className="text-emerald-400 font-mono-tabular">+R{activeIncident.reward}</span>
              </div>
              <div className="text-xs sm:text-sm font-display font-bold text-white mt-0.5">{activeIncident.title}</div>
              <div className="text-[11px] sm:text-xs text-slate-300 mt-0.5">{activeIncident.locationName}</div>
              <div className="hidden sm:block text-[11px] text-slate-400 mt-1">{activeIncident.description}</div>
              {onRespondToIncident && (
                <button
                  type="button"
                  onClick={() => {
                    onRespondToIncident();
                    onClose();
                  }}
                  className="mt-2 w-full min-h-[34px] sm:min-h-[38px] px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white font-bold text-xs cursor-pointer"
                >
                  Respond Nearby Scene
                </button>
              )}
            </div>
          )}
        </div>

        {/* Footer Ranks Quick List */}
        <div className="mt-2.5 sm:mt-3 pt-2 sm:pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="text-[10px] sm:text-xs text-slate-400">
            7 Taxi Ranks · {POLICE_STATIONS.length} SAPS Stations · {PETROL_STATIONS.length} Fuel Stores · {SHOPS.length} Shops
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 sm:px-4 sm:py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs cursor-pointer"
          >
            Resume
          </button>
        </div>
      </div>
    </div>
  );
};
