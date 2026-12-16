import React, { useState } from 'react';
import { Send, Users, X } from 'lucide-react';
import { ChatMessage, RemotePlayer } from '../types/game';

interface MultiplayerModalProps {
  open: boolean;
  connected: boolean;
  playerName: string;
  room: string;
  remotePlayers: RemotePlayer[];
  messages: ChatMessage[];
  onClose: () => void;
  onChangeName: (name: string) => void;
  onJoinRoom: (room: string) => void;
  onSendChat: (text: string) => void;
}

const ROOMS = [
  { id: 'cape-town-main', label: 'Cape Town Main Server' },
  { id: 'cbd-khayelitsha', label: 'CBD – Khayelitsha Convoy' },
  { id: 'bellville-mitchells', label: 'Bellville – Mitchells Plain' },
];

const QUICK_CALLOUTS = [
  'Asambe convoy!',
  'Metro Police at Borcherds Quarry!',
  'Sharp sharp my bru!',
  'Picking up at Gugulethu NY1!',
];

export const MultiplayerModal: React.FC<MultiplayerModalProps> = ({
  open,
  connected,
  playerName,
  room,
  remotePlayers,
  messages,
  onClose,
  onChangeName,
  onJoinRoom,
  onSendChat,
}) => {
  const [draft, setDraft] = useState('');

  if (!open) return null;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    onSendChat(draft.trim());
    setDraft('');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-2xl bg-slate-950 border border-white/15 rounded-2xl p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 pb-3 mb-4">
          <div className="flex items-center gap-2.5">
            <Users className="w-5 h-5 text-amber-400" />
            <h2 className="text-lg font-display font-bold text-white">Cape Town Live Multiplayer</h2>
            <span className="text-xs text-slate-400">
              · {connected ? 'Connected' : 'Connecting'} · {remotePlayers.length + 1} online
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 border border-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
          <div>
            <label className="block text-xs text-slate-400 mb-1">Driver Callsign</label>
            <input
              type="text"
              value={playerName}
              maxLength={24}
              onChange={(e) => onChangeName(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-white/15 text-sm text-white focus:outline-none focus:border-amber-400"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Rank Route Server</label>
            <select
              value={room}
              onChange={(e) => onJoinRoom(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-white/15 text-sm text-white focus:outline-none focus:border-amber-400"
            >
              {ROOMS.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-slate-900/80 border border-white/10 rounded-xl p-3">
            <div className="text-xs font-semibold text-slate-300 mb-2">Active Drivers in Convoy</div>
            <div className="space-y-1.5 max-h-44 overflow-y-auto custom-scroll">
              <div className="text-xs text-amber-400 font-medium flex justify-between">
                <span>{playerName} (You)</span>
                <span>Live</span>
              </div>
              {remotePlayers.length === 0 ? (
                <div className="text-xs text-slate-500 pt-2">
                  No other drivers in this room yet. Share the app URL to drive in convoy!
                </div>
              ) : (
                remotePlayers.map((rp) => (
                  <div key={rp.id} className="text-xs text-slate-200 flex justify-between">
                    <span>{rp.name}</span>
                    <span className="font-mono-tabular text-slate-400">{Math.round(rp.speed)} km/h</span>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="bg-slate-900/80 border border-white/10 rounded-xl p-3 flex flex-col">
            <div className="text-xs font-semibold text-slate-300 mb-2">Taxi Radio Channel</div>
            <div className="flex-1 max-h-36 overflow-y-auto custom-scroll space-y-1.5 mb-2">
              {messages.length === 0 ? (
                <div className="text-xs text-slate-500">Send a callout to nearby drivers.</div>
              ) : (
                messages.map((m, idx) => (
                  <div key={idx} className="text-xs">
                    <span className="text-amber-400 font-semibold">{m.name}: </span>
                    <span className="text-slate-200">{m.text}</span>
                  </div>
                ))
              )}
            </div>
            <div className="flex flex-wrap gap-1 mb-2">
              {QUICK_CALLOUTS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => onSendChat(q)}
                  className="px-2 py-0.5 text-[11px] rounded bg-slate-800 hover:bg-slate-700 text-slate-300"
                >
                  {q}
                </button>
              ))}
            </div>
            <form onSubmit={submit} className="flex gap-1.5">
              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Type message..."
                className="flex-1 px-2.5 py-1.5 rounded-lg bg-slate-950 border border-white/15 text-xs text-white"
              />
              <button
                type="submit"
                className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs flex items-center gap-1"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
