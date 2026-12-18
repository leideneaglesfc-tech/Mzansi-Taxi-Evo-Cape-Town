import React from 'react';
import { X, Wrench, Check } from 'lucide-react';
import { TAXI_MODELS, UpgradeState } from '../types/game';

interface GarageModalProps {
  open: boolean;
  money: number;
  selectedTaxiId: string;
  ownedTaxiIds: string[];
  upgrades: UpgradeState;
  onClose: () => void;
  onSelectOrBuyTaxi: (taxiId: string, price: number) => void;
  onUpgrade: (key: 'engineLevel' | 'suspensionLevel' | 'brakesLevel' | 'soundLevel', cost: number) => void;
  onChangeColor: (hex: string) => void;
}

const PAINT_SWATCHES = ['#f8fafc', '#fef08a', '#e2e8f0', '#0f172a', '#0284c7', '#dc2626', '#15803d', '#f59e0b'];

export const GarageModal: React.FC<GarageModalProps> = ({
  open,
  money,
  selectedTaxiId,
  ownedTaxiIds,
  upgrades,
  onClose,
  onSelectOrBuyTaxi,
  onUpgrade,
  onChangeColor,
}) => {
  if (!open) return null;

  const upgradeRows: {
    key: 'engineLevel' | 'suspensionLevel' | 'brakesLevel' | 'soundLevel';
    label: string;
    desc: string;
    level: number;
  }[] = [
    {
      key: 'engineLevel',
      label: 'Engine & Turbo Tune',
      desc: 'Boosts top speed & acceleration up Sir Lowry / N2 hills',
      level: upgrades.engineLevel,
    },
    {
      key: 'suspensionLevel',
      label: 'Township Heavy-Duty Shocks',
      desc: 'Reduces pothole jolt & shock damage in Delft & Gugulethu',
      level: upgrades.suspensionLevel,
    },
    {
      key: 'brakesLevel',
      label: 'Brembo Taxi Brakes & Alloys',
      desc: 'Shorter stopping distance for waving commuters & robots',
      level: upgrades.brakesLevel,
    },
    {
      key: 'soundLevel',
      label: 'Kwaito Boot Subwoofers',
      desc: 'Glowing speaker rig & louder street presence',
      level: upgrades.soundLevel,
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-4xl max-h-[90vh] overflow-y-auto custom-scroll bg-slate-950 border border-white/15 rounded-2xl p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 pb-4 mb-5">
          <div>
            <h2 className="text-xl font-display font-bold text-white flex items-center gap-2">
              <Wrench className="w-5 h-5 text-amber-400" />
              Bellville Rank Fleet & Custom Garage
            </h2>
            <p className="text-sm text-slate-400 mt-0.5">
              Upgrade your Toyota Hiace Ses&apos;fikile minibuses and customize paintwork
            </p>
          </div>
          <div className="flex items-center gap-4">
            <span className="font-mono-tabular text-lg font-bold text-emerald-400">R {money.toLocaleString()}</span>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 border border-white/10"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <h3 className="text-sm font-semibold text-slate-300 mb-3">Toyota Hiace Ses&apos;fikile Fleet</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-6">
          {TAXI_MODELS.map((model) => {
            const owned = ownedTaxiIds.includes(model.id);
            const active = selectedTaxiId === model.id;
            return (
              <div
                key={model.id}
                className={`p-4 rounded-xl border transition-colors ${
                  active
                    ? 'bg-amber-500/10 border-amber-400'
                    : 'bg-slate-900/80 border-white/10 hover:border-white/25'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-display font-bold text-white">{model.name}</div>
                    <div className="text-xs text-slate-400">{model.subtitle}</div>
                  </div>
                  {active ? (
                    <span className="text-xs font-semibold text-amber-400 flex items-center gap-1">
                      <Check className="w-4 h-4" /> Active
                    </span>
                  ) : owned || model.price === 0 ? (
                    <button
                      type="button"
                      onClick={() => onSelectOrBuyTaxi(model.id, 0)}
                      className="px-3 py-1.5 text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-white rounded-lg"
                    >
                      Select
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={money < model.price}
                      onClick={() => onSelectOrBuyTaxi(model.id, model.price)}
                      className="px-3 py-1.5 text-xs font-semibold bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 rounded-lg font-mono-tabular"
                    >
                      Buy R {model.price}
                    </button>
                  )}
                </div>
                <div className="mt-3 flex items-center gap-4 text-xs text-slate-300 font-mono-tabular">
                  <span>Top: {model.maxSpeed} km/h</span>
                  <span>·</span>
                  <span>Seats: {model.capacity}</span>
                  <span>·</span>
                  <span>{model.hasBullbar ? 'Bullbar' : 'Stock Nose'}</span>
                </div>
              </div>
            );
          })}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <h3 className="text-sm font-semibold text-slate-300 mb-3">Performance Upgrades</h3>
            <div className="space-y-2.5">
              {upgradeRows.map((row) => {
                const cost = row.level * 320;
                const maxed = row.level >= 3;
                return (
                  <div
                    key={row.key}
                    className="p-3 rounded-xl bg-slate-900/80 border border-white/10 flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="text-sm font-semibold text-white">
                        {row.label} <span className="text-amber-400 text-xs">Lv.{row.level}/3</span>
                      </div>
                      <div className="text-xs text-slate-400">{row.desc}</div>
                    </div>
                    <button
                      type="button"
                      disabled={maxed || money < cost}
                      onClick={() => onUpgrade(row.key, cost)}
                      className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 whitespace-nowrap shrink-0 font-mono-tabular"
                    >
                      {maxed ? 'Maxed' : `R ${cost}`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-slate-300 mb-3">Custom Body Paintwork</h3>
            <div className="p-4 rounded-xl bg-slate-900/80 border border-white/10">
              <div className="flex flex-wrap gap-3">
                {PAINT_SWATCHES.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => onChangeColor(hex)}
                    style={{ backgroundColor: hex }}
                    className={`w-10 h-10 rounded-lg border-2 transition-transform ${
                      upgrades.customColor === hex ? 'border-amber-400 scale-110' : 'border-white/25'
                    }`}
                    aria-label={`Paint color ${hex}`}
                  />
                ))}
              </div>
              <p className="text-xs text-slate-400 mt-3">
                Changes apply immediately to your live 3D Ses&apos;fikile minibus and sync to multiplayer players.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
