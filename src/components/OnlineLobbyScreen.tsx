import { Copy, Link2, LogOut, Play } from 'lucide-react';
import {
  CATEGORIES,
  type CategoryId,
  type PublicRoomState,
  type RoomSettings,
} from '../game/types';
import { clampImposterCount, MAX_PLAYERS, MIN_PLAYERS } from '../game/rules';
import { hapticCopy, hapticTap } from '../lib/haptics';
import { soundEngine } from '../lib/sound';
import { CustomWordsEditor } from './CustomWordsEditor';

interface OnlineLobbyScreenProps {
  room: PublicRoomState;
  myPlayerId: string;
  connectionStatus: 'connecting' | 'connected' | 'reconnecting';
  loading: boolean;
  errorMessage: string | null;
  onUpdateSettings: (partial: Partial<RoomSettings>) => Promise<void>;
  onStartRound: () => Promise<void>;
  onLeaveRoom: () => Promise<void>;
  onToast: (message: string) => void;
}

export function OnlineLobbyScreen({
  room,
  myPlayerId,
  connectionStatus,
  loading,
  errorMessage,
  onUpdateSettings,
  onStartRound,
  onLeaveRoom,
  onToast,
}: OnlineLobbyScreenProps) {
  const me = room.players.find((p) => p.id === myPlayerId);
  const isHost = Boolean(me?.isHost);
  const canStart = room.players.length >= MIN_PLAYERS;

  const copyRoomCode = async () => {
    try {
      await navigator.clipboard.writeText(room.code);
      soundEngine.playClick();
      hapticCopy();
      onToast(`Room code ${room.code} copied`);
    } catch {
      onToast(`Room code: ${room.code}`);
    }
  };

  const copyInviteLink = async () => {
    const url = new URL(window.location.href);
    url.searchParams.delete('autostart');
    url.searchParams.set('room', room.code);
    try {
      await navigator.clipboard.writeText(url.toString());
      soundEngine.playClick();
      hapticCopy();
      onToast('Direct invite link copied');
    } catch {
      onToast('Share URL with ?room=' + room.code);
    }
  };

  const maxAllowedImposters = Math.max(
    1,
    Math.floor((Math.max(MIN_PLAYERS, room.players.length) - 1) / 2)
  );
  const effectiveImposters = clampImposterCount(
    room.settings.imposterCount,
    Math.max(MIN_PLAYERS, room.players.length)
  );

  const selectedCategoryLabel =
    CATEGORIES.find((c) => c.id === room.settings.category)?.label ?? 'Everyday Objects';

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-200 dark:border-zinc-800 pb-6">
        <div>
          <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
            <span>Online Lobby</span>
            <span aria-hidden="true">·</span>
            <span>
              {connectionStatus === 'connected'
                ? 'Live sync'
                : connectionStatus === 'reconnecting'
                  ? 'Reconnecting...'
                  : 'Connecting...'}
            </span>
          </div>
          <div className="mt-1 flex items-baseline gap-3">
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-[-0.01em] text-zinc-950 dark:text-zinc-50">
              Room{' '}
              <span className="font-mono tabular-nums tracking-wider">{room.code}</span>
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={copyRoomCode}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3.5 text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap"
          >
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Copy Room Code</span>
          </button>

          <button
            type="button"
            onClick={copyInviteLink}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3.5 text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap"
          >
            <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Copy Direct Invite Link</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onLeaveRoom();
            }}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3.5 text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Leave</span>
          </button>
        </div>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        <section className="lg:col-span-5">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="font-display text-lg font-semibold text-zinc-950 dark:text-zinc-50">
              Connected Players
            </h2>
            <span className="font-mono text-xs tabular-nums text-zinc-500 dark:text-zinc-400">
              {room.players.length} / {MAX_PLAYERS}
            </span>
          </div>

          <ul
            data-testid="lobby-player-list"
            className="mt-4 divide-y divide-zinc-200 dark:divide-zinc-800 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/70"
          >
            {room.players.map((player) => (
              <li
                key={player.id}
                className="flex items-center justify-between gap-3 px-4 py-3.5 text-sm"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="truncate font-medium text-zinc-950 dark:text-zinc-50">
                    {player.name}
                  </span>
                  {player.id === myPlayerId && (
                    <span className="text-xs text-zinc-400 shrink-0">(You)</span>
                  )}
                </div>
                <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400 shrink-0">
                  {player.isHost && (
                    <span className="font-medium text-indigo-600 dark:text-indigo-400">
                      Host
                    </span>
                  )}
                  {player.isHost && <span aria-hidden="true">·</span>}
                  <span>{player.connected ? 'Ready' : 'Reconnecting'}</span>
                </div>
              </li>
            ))}
          </ul>

          {!canStart && (
            <p className="mt-3 text-xs text-zinc-500 dark:text-zinc-400">
              Share the room code or invite link above. At least {MIN_PLAYERS} players are needed to start.
            </p>
          )}
        </section>

        <section className="lg:col-span-7">
          <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/70 p-5 sm:p-6">
            <div className="flex items-center justify-between gap-4 border-b border-zinc-200 dark:border-zinc-800 pb-4">
              <h2 className="font-display text-lg font-semibold text-zinc-950 dark:text-zinc-50">
                Game Settings
              </h2>
              <span className="text-xs text-zinc-500 dark:text-zinc-400">
                {isHost ? 'Host controls' : 'Read-only · Configured by host'}
              </span>
            </div>

            {isHost ? (
              <div className="mt-5 space-y-5">
                <div>
                  <span className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Category
                  </span>
                  <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {CATEGORIES.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => {
                          soundEngine.playClick();
                          hapticTap();
                          onUpdateSettings({ category: cat.id as CategoryId });
                        }}
                        className={`rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors ${
                          cat.id === 'custom' ? 'col-span-2 sm:col-span-3' : ''
                        } ${
                          room.settings.category === cat.id
                            ? 'border-indigo-500 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300'
                            : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-zinc-700 dark:text-zinc-300 hover:border-zinc-300 dark:hover:border-zinc-700'
                        }`}
                      >
                        {cat.label}
                      </button>
                    ))}
                  </div>

                  {room.settings.category === 'custom' && (
                    <CustomWordsEditor
                      customTopic={room.settings.customTopic}
                      customPairs={room.settings.customPairs}
                      onChangeTopic={(customTopic) => onUpdateSettings({ customTopic })}
                      onChangePairs={(customPairs) => onUpdateSettings({ customPairs })}
                    />
                  )}
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="lobby-imposters"
                      className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                    >
                      Number of Imposters
                    </label>
                    <select
                      id="lobby-imposters"
                      value={effectiveImposters}
                      onChange={(e) => {
                        soundEngine.playClick();
                        onUpdateSettings({ imposterCount: Number(e.target.value) });
                      }}
                      className="mt-1.5 w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-sm text-zinc-950 dark:text-zinc-50 focus:border-indigo-500 focus:outline-none"
                    >
                      {[1, 2, 3, 4].map((count) => {
                        if (count > maxAllowedImposters) return null;
                        return (
                          <option key={count} value={count}>
                            {count} {count === 1 ? 'Imposter' : 'Imposters'}
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="lobby-timer"
                      className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                    >
                      Round Timer
                    </label>
                    <select
                      id="lobby-timer"
                      value={room.settings.roundTimerSeconds}
                      onChange={(e) => {
                        soundEngine.playClick();
                        onUpdateSettings({ roundTimerSeconds: Number(e.target.value) });
                      }}
                      className="mt-1.5 w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-sm text-zinc-950 dark:text-zinc-50 focus:border-indigo-500 focus:outline-none"
                    >
                      <option value={0}>Untimed</option>
                      <option value={60}>1 minute</option>
                      <option value={120}>2 minutes</option>
                      <option value={180}>3 minutes</option>
                      <option value={300}>5 minutes</option>
                    </select>
                  </div>
                </div>

                {errorMessage && (
                  <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
                    {errorMessage}
                  </p>
                )}

                <button
                  type="button"
                  disabled={!canStart || loading}
                  onClick={() => {
                    soundEngine.playRoundStart();
                    hapticTap();
                    onStartRound();
                  }}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-5 py-3 text-sm font-semibold text-white hover:bg-indigo-500 transition-colors disabled:opacity-50"
                >
                  <Play className="h-4 w-4" aria-hidden="true" />
                  <span>{loading ? 'Generating Words...' : 'Start Game'}</span>
                </button>
              </div>
            ) : (
              <div className="mt-5 space-y-4">
                <dl className="divide-y divide-zinc-200 dark:divide-zinc-800 text-sm">
                  <div className="flex items-center justify-between py-3">
                    <dt className="text-zinc-500 dark:text-zinc-400">Category</dt>
                    <dd className="font-medium text-zinc-950 dark:text-zinc-50">
                      {selectedCategoryLabel}
                    </dd>
                  </div>
                  {room.settings.category === 'custom' && room.settings.customTopic && (
                    <div className="flex items-center justify-between py-3">
                      <dt className="text-zinc-500 dark:text-zinc-400">Custom Topic</dt>
                      <dd className="font-medium text-zinc-950 dark:text-zinc-50">
                        {room.settings.customTopic}
                      </dd>
                    </div>
                  )}
                  <div className="flex items-center justify-between py-3">
                    <dt className="text-zinc-500 dark:text-zinc-400">Imposters</dt>
                    <dd className="font-mono tabular-nums font-medium text-zinc-950 dark:text-zinc-50">
                      {effectiveImposters}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between py-3">
                    <dt className="text-zinc-500 dark:text-zinc-400">Round Timer</dt>
                    <dd className="font-medium text-zinc-950 dark:text-zinc-50">
                      {room.settings.roundTimerSeconds === 0
                        ? 'Untimed'
                        : `${room.settings.roundTimerSeconds / 60} min`}
                    </dd>
                  </div>
                </dl>

                <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-4 py-3.5 text-center text-sm text-zinc-600 dark:text-zinc-400">
                  Waiting for host to start...
                </div>
              </div>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
