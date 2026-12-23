import React, { useRef, useState } from 'react';
import { Box, CarFront, Download, Plus, Shield, Trash2, Upload, X } from 'lucide-react';
import { CustomPropKind, PlacedObject3D } from '../types/game';
import { GlbImportRole, resolveGlbAssetUrl } from '../game/models';

interface ObjectSpawnerModalProps {
  open: boolean;
  placedObjects: PlacedObject3D[];
  onClose: () => void;
  onSpawnProp: (kind: Exclude<CustomPropKind, 'glb'>, label: string, scale: number) => void;
  onUploadGlb: (file: File, scale: number, role: GlbImportRole) => void;
  onSpawnGlbUrl: (url: string, label: string, scale: number) => void;
  onSpawnRosterVehicle: (rosterId: string) => void;
  onRemoveObject: (id: string) => void;
  onClearAll: () => void;
}

const PROP_CATALOG: { kind: Exclude<CustomPropKind, 'glb'>; label: string; desc: string }[] = [
  { kind: 'rank_shelter', label: 'Taxi Rank Roof Shelter', desc: 'Covered commuter platform & cantilevered steel canopy' },
  { kind: 'palm', label: 'Cape Palm Tree', desc: 'Segmented palm trunk & 8 arching tropical fronds' },
  { kind: 'streetlight', label: 'Boulevard Streetlight', desc: 'Curved steel pole with warm glowing street lamp' },
  { kind: 'tree', label: 'Cape Stone Pine Tree', desc: 'Composite 3D trunk & layered green canopy' },
  { kind: 'braai', label: 'Township Braai Stall', desc: 'Glowing charcoal drum & red street umbrella' },
  { kind: 'spaza', label: 'Spaza Container Shop', desc: 'Blue steel shop container with yellow awning' },
  { kind: 'barrier', label: 'Metro Barrier & Cones', desc: 'Yellow road barrier with traffic cones' },
  { kind: 'ramp', label: 'Speed Bump / Ramp', desc: 'Drivable yellow/black ramp that bounces shocks' },
];

interface BuiltinGlbItem {
  url: string;
  filename: string;
  label: string;
  desc: string;
  rosterId?: string;
  vehicleRole?: 'police' | 'traffic';
}

const BUILTIN_GLB_CATALOG: BuiltinGlbItem[] = [
  {
    url: resolveGlbAssetUrl('Saps_GTI-Update4.glb'),
    filename: 'Saps_GTI-Update4.glb',
    label: 'SAPS Highway GTI Unit',
    desc: 'Police Patrol hatchback with flashing red/blue emergency beacons',
    rosterId: 'saps-gti-4',
    vehicleRole: 'police',
  },
  {
    url: resolveGlbAssetUrl('Saps_GTI-Update5.glb'),
    filename: 'Saps_GTI-Update5.glb',
    label: 'SAPS Interceptor GTI',
    desc: 'Fast Metro/SAPS interceptor patrol car on Cape Town arterials',
    rosterId: 'saps-gti-5',
    vehicleRole: 'police',
  },
  {
    url: resolveGlbAssetUrl('Saps_Hilux-Update3.glb'),
    filename: 'Saps_Hilux-Update3.glb',
    label: 'SAPS Hilux Patrol Van',
    desc: 'SAPS double-cab canopy patrol & prisoner transporter',
    rosterId: 'saps-hilux-3',
    vehicleRole: 'police',
  },
  {
    url: resolveGlbAssetUrl('2014_volkswagen_golf_gti_mk7.glb'),
    filename: '2014_volkswagen_golf_gti_mk7.glb',
    label: 'SAPS / Metro Golf GTI Mk7',
    desc: 'Civilian base Golf GTI Mk7 converted with SAPS livery & lightbar',
    rosterId: 'saps-gti-mk7',
    vehicleRole: 'police',
  },
  {
    url: resolveGlbAssetUrl('nissan_navara_2021_calibre_e.glb'),
    filename: 'nissan_navara_2021_calibre_e.glb',
    label: 'SAPS / Metro Nissan Navara 2021',
    desc: 'Tactical response double-cab bakkie with SAPS/Metro livery',
    rosterId: 'saps-navara-2021',
    vehicleRole: 'police',
  },
  {
    url: resolveGlbAssetUrl('2014_toyota_corolla_e180_eu_with_interior.glb'),
    filename: '2014_toyota_corolla_e180_eu_with_interior.glb',
    label: '2014 Toyota Corolla E180 (Civilian/SAPS)',
    desc: 'Detailed sedan used in both SAPS visible policing & civilian traffic',
    rosterId: 'corolla-e180-2014',
    vehicleRole: 'traffic',
  },
  {
    url: resolveGlbAssetUrl('2015_toyota_fortuner.glb'),
    filename: '2015_toyota_fortuner.glb',
    label: '2015 Toyota Fortuner',
    desc: 'Civilian traffic SUV cruising Cape Town roads & parking bays',
    rosterId: 'fortuner-2015',
    vehicleRole: 'traffic',
  },
  {
    url: resolveGlbAssetUrl('Ford Ranger 2023 Sport.glb'),
    filename: 'Ford Ranger 2023 Sport.glb',
    label: 'Ford Ranger 2023 Sport',
    desc: 'Civilian traffic 4x4 bakkie cruising Cape Town arterials',
    rosterId: 'ford-ranger-2023',
    vehicleRole: 'traffic',
  },
  {
    url: resolveGlbAssetUrl('toyota_hiace_passenger_van_l2h3_glx_2020.glb'),
    filename: 'toyota_hiace_passenger_van_l2h3_glx_2020.glb',
    label: 'Toyota Quantum GLX Minibus',
    desc: 'AI commuter minibus taxi with South African flag side ribbon',
    rosterId: 'toyota-hiace-glx-2020',
    vehicleRole: 'traffic',
  },
  {
    url: resolveGlbAssetUrl('ambulance_with_interior.glb'),
    filename: 'ambulance_with_interior.glb',
    label: 'WC EMS Ambulance (.GLB)',
    desc: 'Detailed EMS ambulance .glb model with interior cabin',
    rosterId: 'wc-ems-ambulance',
    vehicleRole: 'police',
  },
  {
    url: resolveGlbAssetUrl('2007_chevrolet_trailblazer.glb'),
    filename: '2007_chevrolet_trailblazer.glb',
    label: 'SAPS TRT Chevrolet Trailblazer V8',
    desc: 'Black unmarked 5-speed V8 (200 km/h) TRT SUV for robbery, protest & escort duties',
    rosterId: 'trt-chevrolet-trailblazer',
    vehicleRole: 'police',
  },
  {
    url: resolveGlbAssetUrl('suburban_sheriff_cruiser.glb'),
    filename: 'suburban_sheriff_cruiser.glb',
    label: 'SAPS TRT Suburban Tactical V8',
    desc: 'Black unmarked 5-speed V8 (200 km/h) TRT Cruiser for robbery, protest & escort duties',
    rosterId: 'trt-suburban-cruiser',
    vehicleRole: 'police',
  },
  {
    url: resolveGlbAssetUrl('models/sesfikile_wheel.glb'),
    filename: 'sesfikile_wheel.glb',
    label: "Ses'fikile Detailed Wheel",
    desc: '14-tread tire, 6-spoke alloy rim, lug nuts, rotor & caliper',
  },
  {
    url: resolveGlbAssetUrl('models/sesfikile_mirrors.glb'),
    filename: 'sesfikile_mirrors.glb',
    label: "Ses'fikile Side Mirrors",
    desc: 'Dual A-pillar stalks, sculpted housings & mirror glass',
  },
  {
    url: resolveGlbAssetUrl('models/cape_palm_tree.glb'),
    filename: 'cape_palm_tree.glb',
    label: 'Cape Palm Tree',
    desc: 'Roadside palm tree .glb asset',
  },
  {
    url: resolveGlbAssetUrl('models/road_streetlight.glb'),
    filename: 'road_streetlight.glb',
    label: 'Road Streetlight',
    desc: 'Curved boulevard lamp post .glb asset',
  },
  {
    url: resolveGlbAssetUrl('models/traffic_light.glb'),
    filename: 'traffic_light.glb',
    label: 'Traffic Light Robot',
    desc: 'Cantilevered intersection robot signal .glb asset',
  },
  {
    url: resolveGlbAssetUrl('Hiace.obj'),
    filename: 'Hiace.obj',
    label: 'Toyota Hiace (.OBJ Mesh)',
    desc: 'Classic Cape Town minibus taxi .obj 3D body shell',
  },
];

export const ObjectSpawnerModal: React.FC<ObjectSpawnerModalProps> = ({
  open,
  placedObjects,
  onClose,
  onSpawnProp,
  onUploadGlb,
  onSpawnGlbUrl,
  onSpawnRosterVehicle,
  onRemoveObject,
  onClearAll,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [scale, setScale] = useState(1);
  const [importRole, setImportRole] = useState<GlbImportRole>('auto');

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto custom-scroll bg-slate-950 border border-white/15 rounded-2xl p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 pb-3 mb-4">
          <div>
            <h2 className="text-lg font-display font-bold text-white flex items-center gap-2">
              <Box className="w-5 h-5 text-amber-400" />
              Add 3D Objects &amp; Vehicles to Cape Town Map
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Spawn SAPS GTI &amp; Hilux Police Patrols, Fortuner &amp; Ranger Traffic, or import custom .GLB models
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 border border-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-900/80 border border-white/10 rounded-xl p-3">
          <div className="flex-1">
            <div className="flex justify-between text-xs text-slate-300 mb-1">
              <span>Prop Scale</span>
              <span className="font-mono-tabular text-amber-400">{scale.toFixed(1)}x</span>
            </div>
            <input
              type="range"
              min="0.5"
              max="3"
              step="0.25"
              value={scale}
              onChange={(e) => setScale(parseFloat(e.target.value))}
              className="w-full accent-amber-400"
            />
          </div>
          <div className="flex items-center gap-2">
            <select
              value={importRole}
              onChange={(e) => setImportRole(e.target.value as GlbImportRole)}
              aria-label="Import model role"
              className="px-2.5 py-2 rounded-lg bg-slate-950 border border-white/15 text-xs text-slate-200 focus:outline-none focus:border-amber-400"
            >
              <option value="auto">Auto-Detect Role</option>
              <option value="police">Police Patrol Unit</option>
              <option value="traffic">Traffic Vehicle</option>
              <option value="prop">Static Map Prop</option>
            </select>
            <input
              ref={fileRef}
              type="file"
              accept=".glb,.gltf,.obj"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  onUploadGlb(file, scale, importRole);
                  e.target.value = '';
                }
              }}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Upload className="w-4 h-4" /> Import .OBJ / .GLB
            </button>
          </div>
        </div>

        <div className="mb-5">
          <div className="text-xs font-semibold text-amber-400 uppercase tracking-wider mb-2">
            Police Patrols, Traffic Vehicles &amp; Built-in .GLB Assets
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {BUILTIN_GLB_CATALOG.map((item) => (
              <div
                key={item.url}
                className="p-2.5 rounded-xl bg-slate-900/90 border border-white/10 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-white truncate">{item.label}</div>
                  <div className="text-[11px] text-slate-400 truncate">{item.desc}</div>
                  <div className="text-[10px] font-mono-tabular text-emerald-400 mt-0.5 truncate">{item.filename}</div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {item.rosterId ? (
                    <button
                      type="button"
                      onClick={() => onSpawnRosterVehicle(item.rosterId!)}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 ${
                        item.vehicleRole === 'police'
                          ? 'bg-blue-500/20 hover:bg-blue-500/35 text-sky-300 border border-sky-400/25'
                          : 'bg-emerald-500/20 hover:bg-emerald-500/35 text-emerald-300 border border-emerald-400/25'
                      }`}
                      title={
                        item.vehicleRole === 'police'
                          ? 'Spawn as moving Police / Emergency Patrol on road'
                          : 'Spawn as moving Traffic Vehicle on road'
                      }
                    >
                      {item.vehicleRole === 'police' ? (
                        <>
                          <Shield className="w-3.5 h-3.5" /> Patrol
                        </>
                      ) : (
                        <>
                          <CarFront className="w-3.5 h-3.5" /> Traffic
                        </>
                      )}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onSpawnGlbUrl(item.url, item.label, scale)}
                      className="px-2.5 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/35 text-amber-300 text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap shrink-0"
                      title="Spawn .GLB in front of taxi"
                    >
                      <Plus className="w-3.5 h-3.5" /> Spawn
                    </button>
                  )}
                  <a
                    href={item.url}
                    download={item.filename}
                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-sky-300 border border-white/10 shrink-0"
                    title={`Download ${item.filename}`}
                    aria-label={`Download ${item.filename}`}
                  >
                    <Download className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2">
          Quick Street Props
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mb-5">
          {PROP_CATALOG.map((item) => (
            <button
              key={item.kind}
              type="button"
              onClick={() => onSpawnProp(item.kind, item.label, scale)}
              className="text-left p-3 rounded-xl bg-slate-900/80 hover:bg-slate-800 border border-white/10 hover:border-amber-400/50 transition-colors flex items-center justify-between gap-2"
            >
              <div>
                <div className="text-sm font-semibold text-white">{item.label}</div>
                <div className="text-xs text-slate-400">{item.desc}</div>
              </div>
              <Plus className="w-4 h-4 text-amber-400 shrink-0" />
            </button>
          ))}
        </div>

        <div className="border-t border-white/10 pt-3">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-300">
              Placed 3D Objects ({placedObjects.length})
            </span>
            {placedObjects.length > 0 && (
              <button
                type="button"
                onClick={onClearAll}
                className="text-xs text-red-400 hover:text-red-300"
              >
                Clear All
              </button>
            )}
          </div>
          {placedObjects.length === 0 ? (
            <p className="text-xs text-slate-500">
              No custom objects placed yet. Click any prop above or import a .glb file to spawn it ahead of your taxi.
            </p>
          ) : (
            <div className="space-y-1.5 max-h-36 overflow-y-auto custom-scroll">
              {placedObjects.map((obj) => (
                <div
                  key={obj.id}
                  className="px-3 py-1.5 rounded-lg bg-slate-900 border border-white/10 flex items-center justify-between text-xs"
                >
                  <span className="text-slate-200 font-medium">
                    {obj.name} <span className="text-slate-500 font-mono-tabular">({Math.round(obj.x)}, {Math.round(obj.z)})</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => onRemoveObject(obj.id)}
                    className="text-slate-400 hover:text-red-400 p-1"
                    aria-label="Remove 3D object"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
