import React from 'react';
import { Ambulance, Car, Map as MapIcon, Shield, ShieldAlert, ShieldCheck } from 'lucide-react';
import { GameRole } from '../types/game';

interface HomeMenuProps {
  selectedRole: GameRole;
  onSelectRole: (role: GameRole) => void;
  onStart: (role: GameRole) => void;
  onOpenMap?: () => void;
  driverName: string;
  money: number;
}

const ROLE_OPTIONS: {
  id: GameRole;
  title: string;
  subtitle: string;
  vehicle: string;
  highlights: string;
  ctaLabel: string;
  accentClass: string;
  iconBg: string;
  icon: React.ReactNode;
}[] = [
  {
    id: 'taxi',
    title: 'Minibus Taxi Driver',
    subtitle: 'Cape Flats & CBD Commuter Routes',
    vehicle: "Toyota Hiace Ses'fikile",
    highlights: 'Pick up passengers · Rank payouts · Evade SAPS chases',
    ctaLabel: 'Drive Taxi',
    accentClass: 'border-amber-400 bg-amber-500/12',
    iconBg: 'bg-amber-500 text-slate-950',
    icon: <Car className="w-5 h-5" />,
  },
  {
    id: 'saps',
    title: 'SAPS Police Officer',
    subtitle: '10111 Tactical & Visible Policing',
    vehicle: 'Golf GTI Mk7 & Hilux Patrol',
    highlights: 'Shop robberies · Fleeing taxis · Service firearms',
    ctaLabel: 'Start SAPS Shift',
    accentClass: 'border-sky-400 bg-sky-500/12',
    iconBg: 'bg-sky-500 text-slate-950',
    icon: <Shield className="w-5 h-5" />,
  },
  {
    id: 'metro',
    title: 'Metro Police Officer',
    subtitle: 'Cape Town Traffic & Pursuit Unit',
    vehicle: 'Navara & GTI Interceptor',
    highlights: 'High-speed intercepts · Road accidents · Sidearm & rifle',
    ctaLabel: 'Start Metro Shift',
    accentClass: 'border-indigo-400 bg-indigo-500/12',
    iconBg: 'bg-indigo-500 text-white',
    icon: <ShieldAlert className="w-5 h-5" />,
  },
  {
    id: 'security',
    title: 'SAPS Tactical Response (TRT)',
    subtitle: 'Unmarked Special Operations Unit',
    vehicle: 'Trailblazer V8 & Suburban Tactical V8',
    highlights: '200 km/h 5-Speed V8 · Robbery & protest backup · Escorts',
    ctaLabel: 'Start TRT Shift',
    accentClass: 'border-slate-400 bg-slate-500/15',
    iconBg: 'bg-slate-900 text-sky-400 border border-sky-400/50',
    icon: <ShieldCheck className="w-5 h-5" />,
  },
  {
    id: 'ems',
    title: 'EMS 10177 Responder',
    subtitle: 'Western Cape Emergency Medical',
    vehicle: 'EMS Rescue Ambulance',
    highlights: 'Highway accidents · Stabilize patients · Hospital rush',
    ctaLabel: 'Start EMS Shift',
    accentClass: 'border-rose-400 bg-rose-500/12',
    iconBg: 'bg-rose-500 text-white',
    icon: <Ambulance className="w-5 h-5" />,
  },
];

export const HomeMenu: React.FC<HomeMenuProps> = ({
  selectedRole,
  onSelectRole,
  onStart,
  onOpenMap,
  driverName,
  money,
}) => {
  const active = ROLE_OPTIONS.find((r) => r.id === selectedRole) || ROLE_OPTIONS[0];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/76 p-4 sm:p-6 overflow-y-auto">
      <div className="w-full max-w-4xl bg-slate-950/92 border border-white/15 rounded-2xl p-5 sm:p-8 shadow-2xl">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-5 border-b border-white/10">
          <div className="flex items-start sm:items-center gap-3.5 sm:gap-4 min-w-0">
            <img
              src={`${import.meta.env.BASE_URL}assets/aistudio/WhatsApp_Image_2026-12-22_at_05.37.54_021057e0.jpeg`}
              alt="Mzansi Law and Taxi Simulator"
              className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl border border-amber-400/40 shadow-lg shrink-0 object-cover bg-black"
            />
            <div className="min-w-0">
              <p className="text-xs font-medium text-amber-400 tracking-wide">
                Cape Town · Open-World Roleplay
              </p>
              <h1 className="text-xl sm:text-3xl font-display font-bold text-white tracking-tight mt-0.5 leading-tight">
                Mzansi Law and Taxi Simulator: Cape Town
              </h1>
              <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-xl">
                Choose your shift across Cape Town roads, shops, fuel stations, and emergency dispatch scenes.
              </p>
            </div>
          </div>
          <div className="text-xs text-slate-400 font-mono-tabular shrink-0 flex items-center gap-2.5">
            {onOpenMap && (
              <button
                type="button"
                onClick={onOpenMap}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-amber-400/50 text-amber-300 font-sans font-semibold text-xs cursor-pointer"
              >
                <MapIcon className="w-3.5 h-3.5" />
                View Map
              </button>
            )}
            <span className="text-slate-200">{driverName}</span>
            <span aria-hidden="true">·</span>
            <span className="text-emerald-400 font-semibold">R {money.toLocaleString()}</span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-3.5 mt-5">
          {ROLE_OPTIONS.map((role) => {
            const isSelected = role.id === selectedRole;
            return (
              <button
                key={role.id}
                type="button"
                onClick={() => onSelectRole(role.id)}
                className={`text-left rounded-xl p-4 border transition-colors min-h-[112px] flex flex-col justify-between cursor-pointer ${
                  isSelected
                    ? role.accentClass
                    : 'border-white/12 bg-slate-900/75 hover:bg-slate-900 hover:border-white/25'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-base font-display font-bold text-white">{role.title}</h2>
                    <p className="text-xs text-slate-300 mt-0.5">{role.subtitle}</p>
                  </div>
                  <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${role.iconBg}`}>
                    {role.icon}
                  </div>
                </div>
                <div className="mt-3 pt-2.5 border-t border-white/10 text-xs text-slate-400 flex flex-col gap-0.5">
                  <span className="text-slate-200 font-medium">{role.vehicle}</span>
                  <span>{role.highlights}</span>
                </div>
              </button>
            );
          })}
        </div>

        <div className="mt-6 pt-5 border-t border-white/10 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="text-xs text-slate-400">
            Selected role: <span className="text-white font-semibold">{active.title}</span>
            <span className="mx-1.5" aria-hidden="true">·</span>
            <span>Left-hand road driving active</span>
          </div>
          <button
            type="button"
            onClick={() => onStart(selectedRole)}
            className="min-h-[48px] px-8 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 active:bg-amber-600 text-slate-950 font-display font-bold text-sm sm:text-base transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {active.ctaLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
