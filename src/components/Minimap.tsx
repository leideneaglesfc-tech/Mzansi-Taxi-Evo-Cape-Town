import React from 'react';
import { CAPE_TOWN_RANKS, PETROL_STATIONS, ROADBLOCKS, X_ROADS, Z_ROADS } from '../game/mapData';
import { RemotePlayer } from '../types/game';

interface MinimapProps {
  px: number;
  pz: number;
  pHeading: number;
  traffic: { x: number; z: number; type: string }[];
  peds: { x: number; z: number; waving: boolean }[];
  remotePlayers: RemotePlayer[];
  collisionStrikes?: number;
  onSelectRank: (x: number, z: number, name: string) => void;
}

const MAP_SCALE = 152 / 640; // maps -320..320 to 0..152
function toMap(v: number) {
  return 76 + v * MAP_SCALE;
}

export const Minimap: React.FC<MinimapProps> = ({
  px,
  pz,
  pHeading,
  traffic,
  peds,
  remotePlayers,
  collisionStrikes = 0,
  onSelectRank,
}) => {
  return (
    <div className="bg-slate-950/88 border border-white/15 rounded-xl p-2 pointer-events-auto shadow-xl w-[172px]">
      <div className="flex items-center justify-between text-[11px] text-slate-300 font-medium mb-1.5 px-0.5">
        <span>Cape Town Radar</span>
        <span className="text-amber-400">7 Ranks</span>
      </div>
      <div className="relative w-[152px] h-[152px] bg-slate-900 rounded-lg overflow-hidden border border-slate-800">
        <svg width="152" height="152" viewBox="0 0 152 152">
          {/* Roads */}
          {X_ROADS.map((rx) => (
            <line
              key={`xr-${rx}`}
              x1={toMap(rx)}
              y1={10}
              x2={toMap(rx)}
              y2={142}
              stroke="#334155"
              strokeWidth="4"
            />
          ))}
          {Z_ROADS.map((rz) => (
            <line
              key={`zr-${rz}`}
              x1={10}
              y1={toMap(rz)}
              x2={142}
              y2={toMap(rz)}
              stroke="#334155"
              strokeWidth="4"
            />
          ))}

          {/* Petrol Stations */}
          {PETROL_STATIONS.map((st) => (
            <rect
              key={st.id}
              x={toMap(st.x) - 2.5}
              y={toMap(st.z) - 2.5}
              width="5"
              height="5"
              fill="#22c55e"
            />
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
              r={t.type === 'saps' || t.type === 'metro' ? '2.4' : '1.8'}
              fill={
                t.type === 'saps' || t.type === 'metro'
                  ? '#38bdf8'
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
          {CAPE_TOWN_RANKS.map((r) => (
            <g
              key={r.id}
              className="cursor-pointer"
              onClick={() => onSelectRank(r.x, r.z, r.name)}
            >
              <rect
                x={toMap(r.plazaX) - 3.5}
                y={toMap(r.plazaZ) - 2.8}
                width="7"
                height="5.6"
                rx="1"
                fill="#475569"
                stroke={r.color}
                strokeWidth="0.9"
              />
              <circle cx={toMap(r.x)} cy={toMap(r.z)} r="3.6" fill={r.color} stroke="#020617" strokeWidth="1" />
            </g>
          ))}

          {/* Player Arrow */}
          <g transform={`translate(${toMap(px)}, ${toMap(pz)}) rotate(${(-pHeading * 180) / Math.PI})`}>
            <polygon points="0,5 -3.5,-4 0,-2 3.5,-4" fill="#f59e0b" stroke="#ffffff" strokeWidth="0.8" />
          </g>
        </svg>

        {/* 50 km/h Urban Speed Limit Sign Badge */}
        <div
          className="absolute bottom-1.5 left-1.5 w-7 h-7 rounded-full bg-white border-[2.5px] border-red-600 flex items-center justify-center font-display font-bold text-[10px] text-slate-950 shadow"
          title="Cape Town Urban Speed Limit: 50 km/h"
        >
          50
        </div>
      </div>
      <div className="mt-1.5 flex items-center justify-between text-[10px] text-slate-400">
        <span>Drag 3D view · Dbl-click reset</span>
        <span className={collisionStrikes >= 4 ? 'text-red-400 font-bold' : 'text-emerald-400'}>
          Hits {collisionStrikes}/5
        </span>
      </div>
    </div>
  );
};
