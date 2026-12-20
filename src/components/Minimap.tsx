import React from 'react';
import { CAPE_TOWN_RANKS, PETROL_STATIONS, POLICE_STATIONS, ROADBLOCKS, SHOPS, X_ROADS, Z_ROADS, getRankHalfSize } from '../game/mapData';
import { ActiveIncident, RemotePlayer } from '../types/game';

interface MinimapProps {
  px: number;
  pz: number;
  pHeading: number;
  traffic: { x: number; z: number; type: string }[];
  peds: { x: number; z: number; waving: boolean }[];
  remotePlayers: RemotePlayer[];
  collisionStrikes?: number;
  jobTarget?: { x: number; z: number; color: string; label: string } | null;
  activeIncident?: ActiveIncident | null;
  isCompact?: boolean;
  onSelectRank: (x: number, z: number, name: string) => void;
}

const MAP_SCALE = 152 / 1280; // maps -640..640 to 0..152
function toMap(v: number) {
  return Number.isFinite(v) ? 76 + v * MAP_SCALE : 76;
}

export const Minimap: React.FC<MinimapProps> = React.memo(({
  px,
  pz,
  pHeading,
  traffic,
  peds,
  remotePlayers,
  collisionStrikes = 0,
  jobTarget = null,
  activeIncident = null,
  isCompact = false,
  onSelectRank,
}) => {
  return (
    <div
      className={`shrink-0 bg-slate-950/90 border border-white/20 rounded-xl p-1.5 sm:p-2 pointer-events-auto shadow-xl ${
        isCompact ? 'w-[106px]' : 'w-[122px] sm:w-[144px] xl:w-[172px]'
      }`}
    >
      <div className="flex items-center justify-between text-[10px] sm:text-[11px] text-slate-200 font-medium mb-1 px-0.5 whitespace-nowrap">
        <span>Cape Town</span>
        <span className="text-amber-400 font-semibold">Map ↗</span>
      </div>
      <div
        className={`relative bg-slate-900 rounded-lg overflow-hidden border border-slate-700/80 ${
          isCompact
            ? 'w-[92px] h-[92px]'
            : 'w-[108px] h-[108px] sm:w-[126px] sm:h-[126px] xl:w-[154px] xl:h-[154px]'
        }`}
      >
        <svg
          className="block w-full h-full"
          viewBox="0 0 152 152"
          preserveAspectRatio="xMidYMid meet"
        >
          {/* Roads */}
          {X_ROADS.map((rx) => (
            <line
              key={`xr-${rx}`}
              x1={toMap(rx)}
              y1={toMap(-560)}
              x2={toMap(rx)}
              y2={toMap(580)}
              stroke="#334155"
              strokeWidth="3"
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
              strokeWidth="3"
              strokeLinecap="round"
            />
          ))}

          {/* Curved Intersections */}
          {X_ROADS.map((rx) =>
            Z_ROADS.map((rz) => (
              <circle
                key={`ix-${rx}-${rz}`}
                cx={toMap(rx)}
                cy={toMap(rz)}
                r="2.4"
                fill="#475569"
              />
            ))
          )}

          {/* Petrol Stations & Convenience Stores */}
          {PETROL_STATIONS.map((st) => (
            <rect
              key={st.id}
              x={toMap(st.x) - 2.2}
              y={toMap(st.z) - 2.2}
              width="4.4"
              height="4.4"
              fill="#22c55e"
            />
          ))}

          {/* Shops & Spaza Stores */}
          {SHOPS.map((shop) => (
            <rect
              key={shop.id}
              x={toMap(shop.x) - 1.8}
              y={toMap(shop.z) - 1.8}
              width="3.6"
              height="3.6"
              fill="#f59e0b"
              opacity="0.9"
            />
          ))}

          {/* SAPS Police Stations (one per area) */}
          {POLICE_STATIONS.map((ps) => (
            <g key={ps.id}>
              <polygon
                points={`${toMap(ps.x)},${toMap(ps.z) - 3.2} ${toMap(ps.x) + 3.0},${toMap(ps.z) - 1.4} ${toMap(ps.x) + 2.4},${toMap(ps.z) + 2.4} ${toMap(ps.x)},${toMap(ps.z) + 3.6} ${toMap(ps.x) - 2.4},${toMap(ps.z) + 2.4} ${toMap(ps.x) - 3.0},${toMap(ps.z) - 1.4}`}
                fill="#1d4ed8"
                stroke="#facc15"
                strokeWidth="0.7"
              />
            </g>
          ))}

          {/* Roadblocks */}
          {ROADBLOCKS.map((rb) => (
            <polygon
              key={rb.id}
              points={`${toMap(rb.x)},${toMap(rb.z) - 3.5} ${toMap(rb.x) + 3.5},${toMap(rb.z) + 3} ${toMap(rb.x) - 3.5},${toMap(rb.z) + 3}`}
              fill="#ef4444"
            />
          ))}

          {/* Waving Pedestrians */}
          {peds.map((p, idx) =>
            p.waving ? (
              <circle key={`ped-${idx}`} cx={toMap(p.x)} cy={toMap(p.z)} r="1.6" fill="#fde047" />
            ) : null
          )}

          {/* Traffic */}
          {traffic.map((t, idx) => (
            <circle
              key={`tr-${idx}`}
              cx={toMap(t.x)}
              cy={toMap(t.z)}
              r={t.type === 'saps' || t.type === 'metro' || t.type === 'security' ? '2.4' : '1.8'}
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
            <circle key={rp.id} cx={toMap(rp.x)} cy={toMap(rp.z)} r="3" fill="#a855f7" stroke="#fff" strokeWidth="0.8" />
          ))}

          {/* 7 Covered Taxi Ranks & Parking Plazas */}
          {CAPE_TOWN_RANKS.map((r) => {
            const { halfW, halfD } = getRankHalfSize(r);
            const rectW = Math.max(7, halfW * 2 * MAP_SCALE);
            const rectH = Math.max(5.6, halfD * 2 * MAP_SCALE);
            return (
              <g
                key={r.id}
                className="cursor-pointer"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectRank(r.x, r.z, r.name);
                }}
              >
                <rect
                  x={toMap(r.plazaX) - rectW / 2}
                  y={toMap(r.plazaZ) - rectH / 2}
                  width={rectW}
                  height={rectH}
                  rx="1"
                  fill="#475569"
                  stroke={r.color}
                  strokeWidth="0.9"
                />
                <circle cx={toMap(r.x)} cy={toMap(r.z)} r="3.6" fill={r.color} stroke="#020617" strokeWidth="1" />
              </g>
            );
          })}

          {/* Active Vehicle Job / Incident Target & GPS Route Vector */}
          {jobTarget && (
            <g>
              <line
                x1={toMap(px)}
                y1={toMap(pz)}
                x2={toMap(jobTarget.x)}
                y2={toMap(jobTarget.z)}
                stroke={activeIncident?.kind === 'robbery' ? '#ef4444' : jobTarget.color}
                strokeWidth="1.35"
                strokeDasharray="3 2"
                opacity="0.85"
              />
              <circle
                cx={toMap(jobTarget.x)}
                cy={toMap(jobTarget.z)}
                r="6.2"
                fill="none"
                stroke={activeIncident?.kind === 'robbery' ? '#ef4444' : jobTarget.color}
                strokeWidth="1.4"
                strokeDasharray="2.5 1.5"
              />
              <circle
                cx={toMap(jobTarget.x)}
                cy={toMap(jobTarget.z)}
                r="2.8"
                fill={activeIncident?.kind === 'robbery' ? '#ef4444' : jobTarget.color}
                stroke="#fff"
                strokeWidth="0.8"
              />
            </g>
          )}

          {/* Player Arrow */}
          <g transform={`translate(${toMap(px)}, ${toMap(pz)}) rotate(${(-pHeading * 180) / Math.PI})`}>
            <polygon points="0,5 -3.5,-4 0,-2 3.5,-4" fill="#f59e0b" stroke="#ffffff" strokeWidth="0.8" />
          </g>
        </svg>

        {/* 50 km/h Urban Speed Limit Sign Badge */}
        <div
          className={`absolute bottom-1 left-1 rounded-full bg-white border-[2px] border-red-600 flex items-center justify-center font-display font-bold text-slate-950 shadow ${
            isCompact ? 'w-5 h-5 text-[8px]' : 'w-7 h-7 text-[10px] border-[2.5px] bottom-1.5 left-1.5'
          }`}
          title="Cape Town Urban Speed Limit: 50 km/h"
        >
          50
        </div>
      </div>
      {isCompact ? (
        <div className="mt-0.5 flex items-center justify-between text-[9px] text-slate-300 px-0.5">
          <span>Tap Map</span>
          <span className={collisionStrikes >= 4 ? 'text-red-400 font-bold' : 'text-emerald-400'}>
            {collisionStrikes}/5
          </span>
        </div>
      ) : (
        <div className="mt-1.5 flex items-center justify-between text-[10px] text-slate-400">
          <span>Drag 3D view · Dbl-click reset</span>
          <span className={collisionStrikes >= 4 ? 'text-red-400 font-bold' : 'text-emerald-400'}>
            Hits {collisionStrikes}/5
          </span>
        </div>
      )}
    </div>
  );
});
