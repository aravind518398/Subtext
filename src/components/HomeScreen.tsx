import { useState } from 'react';
import { ArrowRight, Plus, Trash2, Users } from 'lucide-react';
import { CATEGORIES, type CategoryId, type GameMode } from '../game/types';
import {
  clampImposterCount,
  MAX_PLAYERS,
  MIN_PLAYERS,
  normalizeRoomCode,
  validatePlayerName,
} from '../game/rules';
import { hapticTap } from '../lib/haptics';
import { soundEngine } from '../lib/sound';
import { CustomWordsEditor } from './CustomWordsEditor';

export interface PassAndPlayConfig {
  players: Array<{ id: string; name: string }>;
  category: CategoryId;
  customTopic: string;
  customPairs: Array<{ mainWord: string; imposterWord: string }>;
  imposterCount: number;
  roundTimerSeconds: number;
}

interface HomeScreenProps {
  invitedRoomCode: string | null;
  onClearInvite: () => void;
  onCreateOnlineRoom: (playerName: string) => Promise<void>;
  onJoinOnlineRoom: (code: string, playerName: string) => Promise<void>;
  onStartPassAndPlay: (config: PassAndPlayConfig) => Promise<void>;
  loading: boolean;
  errorMessage: string | null;
  onClearError: () => void;
}

export function HomeScreen({
  invitedRoomCode,
  onClearInvite,
  onCreateOnlineRoom,
  onJoinOnlineRoom,
  onStartPassAndPlay,
  loading,
  errorMessage,
  onClearError,
}: HomeScreenProps) {
  const [mode, setMode] = useState<GameMode>('online');

  const [onlineName, setOnlineName] = useState('');
  const [joinCode, setJoinCode] = useState(invitedRoomCode ?? '');
  const [onlineAction, setOnlineAction] = useState<'create' | 'join'>(
    invitedRoomCode ? 'join' : 'create'
  );
  const [localError, setLocalError] = useState<string | null>(null);

  const [ppPlayers, setPpPlayers] = useState<Array<{ id: string; name: string }>>([]);
  const [ppNewName, setPpNewName] = useState('');
  const [ppCategory, setPpCategory] = useState<CategoryId>('everyday');
  const [ppCustomTopic, setPpCustomTopic] = useState('');
  const [ppCustomPairs, setPpCustomPairs] = useState<
    Array<{ mainWord: string; imposterWord: string }>
  >([]);
  const [ppImposters, setPpImposters] = useState(1);
  const [ppTimer, setPpTimer] = useState(180);

  const activeError = localError || errorMessage;

  const handleOnlineSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    onClearError();

    const nameCheck = validatePlayerName(onlineName);
    if (!nameCheck.valid) {
      setLocalError(nameCheck.error ?? 'Please enter your display name.');
      return;
    }

    soundEngine.playClick();
    hapticTap();

    const effectiveCode = invitedRoomCode ?? normalizeRoomCode(joinCode);
    if (onlineAction === 'join' || invitedRoomCode) {
      if (effectiveCode.length < 4) {
        setLocalError('Enter a valid 6-character room code.');
        return;
      }
      await onJoinOnlineRoom(effectiveCode, nameCheck.sanitized);
    } else {
      await onCreateOnlineRoom(nameCheck.sanitized);
    }
  };

  const handleAddPpPlayer = () => {
    setLocalError(null);
    onClearError();
    if (ppPlayers.length >= MAX_PLAYERS) {
      setLocalError(`Maximum ${MAX_PLAYERS} players supported.`);
      return;
    }
    const check = validatePlayerName(ppNewName);
    if (!check.valid) {
      setLocalError(check.error ?? 'Enter a valid player name.');
      return;
    }
    if (ppPlayers.some((p) => p.name.toLowerCase() === check.sanitized.toLowerCase())) {
      setLocalError(`"${check.sanitized}" is already in the roster.`);
      return;
    }
    soundEngine.playPlayerJoined();
    hapticTap();
    setPpPlayers((prev) => [
      ...prev,
      { id: `local-${Date.now()}-${prev.length}`, name: check.sanitized },
    ]);
    setPpNewName('');
  };

  const handleQuickFill = () => {
    soundEngine.playClick();
    hapticTap();
    setLocalError(null);
    setPpPlayers([
      { id: 'local-1', name: 'Alice' },
      { id: 'local-2', name: 'Bob' },
      { id: 'local-3', name: 'Charlie' },
      { id: 'local-4', name: 'Dana' },
    ]);
  };

  const handleStartPp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    onClearError();
    if (ppPlayers.length < MIN_PLAYERS) {
      setLocalError(`Add at least ${MIN_PLAYERS} players to start Pass-and-Play.`);
      return;
    }
    soundEngine.playRoundStart();
    hapticTap();
    await onStartPassAndPlay({
      players: ppPlayers,
      category: ppCategory,
      customTopic: ppCustomTopic,
      customPairs: ppCustomPairs,
      imposterCount: clampImposterCount(ppImposters, ppPlayers.length),
      roundTimerSeconds: ppTimer,
    });
  };

  if (invitedRoomCode) {
    return (
      <main className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center px-4 py-12 sm:px-6">
        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/80 p-6 sm:p-8 shadow-sm">
          <div className="flex items-center justify-between gap-4">
            <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              Room Invite · <span className="font-mono text-zinc-900 dark:text-zinc-100">{invitedRoomCode}</span>
            </span>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onClearInvite();
                setJoinCode('');
              }}
              className="text-xs font-medium text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors"
            >
              Switch room
            </button>
          </div>

          <h1 className="mt-3 font-display text-2xl font-bold tracking-[-0.015em] text-zinc-950 dark:text-zinc-50 text-balance">
            Enter your display name to join
          </h1>
          <p className="mt-1.5 text-sm text-zinc-600 dark:text-zinc-400">
            No account needed. Your name will appear in the room lobby right away.
          </p>

          <form onSubmit={handleOnlineSubmit} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="invite-display-name"
                className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                Display Name
              </label>
              <input
                id="invite-display-name"
                type="text"
                autoFocus
                maxLength={24}
                value={onlineName}
                onChange={(e) => {
                  setOnlineName(e.target.value);
                  setLocalError(null);
                  onClearError();
                }}
                placeholder="e.g., Jordan"
                className="mt-1.5 w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            {activeError && (
              <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
                {activeError}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              data-start="true"
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-5 py-3 text-sm font-semibold text-white hover:bg-indigo-500 transition-colors disabled:opacity-60"
            >
              <span>{loading ? 'Joining Room...' : 'Join Lobby'}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6 sm:py-12">
      <div className="grid gap-8 lg:grid-cols-12 lg:items-start lg:gap-10">
        <div className="lg:col-span-5 lg:pt-4">
          <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
            Social Deduction · 3 to 20 Players
          </p>
          <h1 className="mt-2.5 font-display text-2xl sm:text-4xl font-bold tracking-[-0.015em] text-zinc-950 dark:text-zinc-50 text-balance">
            Everyone gets a word. One person gets a decoy.
          </h1>
          <p className="mt-3 text-sm sm:text-base leading-relaxed text-zinc-600 dark:text-zinc-400">
            Majority players receive the target word while the undercover imposter gets a closely related cousin. Your screen never gives away which side you’re on.
          </p>

          <div className="mt-6 hidden lg:block border-t border-zinc-200 dark:border-zinc-800 pt-6 space-y-3 text-sm text-zinc-600 dark:text-zinc-400">
            <div className="flex items-baseline justify-between gap-4">
              <span className="font-medium text-zinc-900 dark:text-zinc-100">Undercover Mechanic</span>
              <span>Identical UI for all roles</span>
            </div>
            <div className="flex items-baseline justify-between gap-4">
              <span className="font-medium text-zinc-900 dark:text-zinc-100">Dynamic Word Pairs</span>
              <span>AI-generated or custom lists</span>
            </div>
            <div className="flex items-baseline justify-between gap-4">
              <span className="font-medium text-zinc-900 dark:text-zinc-100">Two Play Modes</span>
              <span>Live devices or single-phone pass</span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7">
          <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/70 p-5 sm:p-7 shadow-sm">
            <div
              role="tablist"
              aria-label="Game mode"
              className="grid grid-cols-2 gap-1 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-950 p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'online'}
                onClick={() => {
                  soundEngine.playToggle(true);
                  hapticTap();
                  setMode('online');
                  setLocalError(null);
                  onClearError();
                }}
                className={`rounded-lg px-4 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  mode === 'online'
                    ? 'bg-white dark:bg-zinc-900 text-zinc-950 dark:text-zinc-50 shadow-sm'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-200'
                }`}
              >
                Online Multiplayer
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'pass-and-play'}
                onClick={() => {
                  soundEngine.playToggle(true);
                  hapticTap();
                  setMode('pass-and-play');
                  setLocalError(null);
                  onClearError();
                }}
                className={`rounded-lg px-4 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  mode === 'pass-and-play'
                    ? 'bg-white dark:bg-zinc-900 text-zinc-950 dark:text-zinc-50 shadow-sm'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-200'
                }`}
              >
                Pass-and-Play
              </button>
            </div>

            {mode === 'online' ? (
              <form onSubmit={handleOnlineSubmit} className="mt-6 space-y-5">
                <div className="flex items-center gap-2 border-b border-zinc-200 dark:border-zinc-800 pb-4">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setOnlineAction('create');
                      setLocalError(null);
                    }}
                    className={`rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                      onlineAction === 'create'
                        ? 'bg-indigo-600 text-white'
                        : 'border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100'
                    }`}
                  >
                    Create New Room
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setOnlineAction('join');
                      setLocalError(null);
                    }}
                    className={`rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                      onlineAction === 'join'
                        ? 'bg-indigo-600 text-white'
                        : 'border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100'
                    }`}
                  >
                    Join Existing Room
                  </button>
                </div>

                <div>
                  <label
                    htmlFor="online-display-name"
                    className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                  >
                    Your Display Name
                  </label>
                  <input
                    id="online-display-name"
                    type="text"
                    maxLength={24}
                    value={onlineName}
                    onChange={(e) => {
                      setOnlineName(e.target.value);
                      setLocalError(null);
                      onClearError();
                    }}
                    placeholder="Enter name (e.g., Alex)"
                    className="mt-1.5 w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:border-indigo-500 focus:outline-none"
                  />
                </div>

                {onlineAction === 'join' && (
                  <div>
                    <label
                      htmlFor="join-room-code"
                      className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                    >
                      Room Code
                    </label>
                    <input
                      id="join-room-code"
                      type="text"
                      maxLength={8}
                      value={joinCode}
                      onChange={(e) => {
                        setJoinCode(normalizeRoomCode(e.target.value));
                        setLocalError(null);
                        onClearError();
                      }}
                      placeholder="e.g., K7M4P2"
                      className="mt-1.5 w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-3.5 py-2.5 font-mono text-sm uppercase tracking-widest text-zinc-950 dark:text-zinc-50 placeholder:normal-case placeholder:tracking-normal placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                )}

                {activeError && (
                  <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
                    {activeError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  data-start="true"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-5 py-3 text-sm font-semibold text-white hover:bg-indigo-500 transition-colors disabled:opacity-60"
                >
                  <span>
                    {loading
                      ? onlineAction === 'join'
                        ? 'Joining...'
                        : 'Creating Room...'
                      : onlineAction === 'join'
                        ? 'Join Room'
                        : 'Create Room'}
                  </span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </form>
            ) : (
              <form onSubmit={handleStartPp} className="mt-6 space-y-5">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="pp-player-input"
                      className="text-xs font-medium text-zinc-700 dark:text-zinc-300"
                    >
                      Players ({ppPlayers.length}/{MAX_PLAYERS})
                    </label>
                    {ppPlayers.length === 0 && (
                      <button
                        type="button"
                        onClick={handleQuickFill}
                        className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                      >
                        Fill 4 sample players
                      </button>
                    )}
                  </div>

                  <div className="mt-1.5 flex gap-2">
                    <input
                      id="pp-player-input"
                      type="text"
                      maxLength={24}
                      value={ppNewName}
                      onChange={(e) => {
                        setPpNewName(e.target.value);
                        setLocalError(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddPpPlayer();
                        }
                      }}
                      placeholder="Add player name"
                      className="w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:border-indigo-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleAddPpPlayer}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-4 py-2.5 text-sm font-medium text-zinc-900 dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0"
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      <span>Add</span>
                    </button>
                  </div>

                  {ppPlayers.length > 0 ? (
                    <ul className="mt-3 divide-y divide-zinc-200 dark:divide-zinc-800 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/60">
                      {ppPlayers.map((player, index) => (
                        <li
                          key={player.id}
                          className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="font-mono text-xs tabular-nums text-zinc-400">
                              {String(index + 1).padStart(2, '0')}
                            </span>
                            <span className="truncate font-medium text-zinc-900 dark:text-zinc-100">
                              {player.name}
                            </span>
                          </div>
                          <button
                            type="button"
                            aria-label={`Remove ${player.name}`}
                            onClick={() => {
                              soundEngine.playClick();
                              setPpPlayers((prev) =>
                                prev.filter((item) => item.id !== player.id)
                              );
                            }}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-zinc-400 hover:bg-zinc-200/70 dark:hover:bg-zinc-800 hover:text-rose-600 dark:hover:text-rose-400 transition-colors shrink-0"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <div className="mt-3 flex items-center gap-2 rounded-xl border border-dashed border-zinc-200 dark:border-zinc-800 px-4 py-3 text-xs text-zinc-500 dark:text-zinc-400">
                      <Users className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Add at least {MIN_PLAYERS} players to pass one device around.</span>
                    </div>
                  )}
                </div>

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
                          setPpCategory(cat.id);
                        }}
                        className={`rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors ${
                          cat.id === 'custom' ? 'col-span-2 sm:col-span-3' : ''
                        } ${
                          ppCategory === cat.id
                            ? 'border-indigo-500 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300'
                            : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-zinc-700 dark:text-zinc-300 hover:border-zinc-300 dark:hover:border-zinc-700'
                        }`}
                      >
                        {cat.label}
                      </button>
                    ))}
                  </div>

                  {ppCategory === 'custom' && (
                    <CustomWordsEditor
                      customTopic={ppCustomTopic}
                      customPairs={ppCustomPairs}
                      onChangeTopic={setPpCustomTopic}
                      onChangePairs={setPpCustomPairs}
                    />
                  )}
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="pp-imposters"
                      className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                    >
                      Imposters
                    </label>
                    <select
                      id="pp-imposters"
                      value={clampImposterCount(ppImposters, Math.max(MIN_PLAYERS, ppPlayers.length))}
                      onChange={(e) => {
                        soundEngine.playClick();
                        setPpImposters(Number(e.target.value));
                      }}
                      className="mt-1.5 w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-sm text-zinc-950 dark:text-zinc-50 focus:border-indigo-500 focus:outline-none"
                    >
                      {[1, 2, 3, 4].map((count) => {
                        const maxAllowed = Math.max(
                          1,
                          Math.floor((Math.max(MIN_PLAYERS, ppPlayers.length) - 1) / 2)
                        );
                        if (count > maxAllowed) return null;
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
                      htmlFor="pp-timer"
                      className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                    >
                      Discussion Timer
                    </label>
                    <select
                      id="pp-timer"
                      value={ppTimer}
                      onChange={(e) => {
                        soundEngine.playClick();
                        setPpTimer(Number(e.target.value));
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

                {activeError && (
                  <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
                    {activeError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-5 py-3 text-sm font-semibold text-white hover:bg-indigo-500 transition-colors disabled:opacity-60"
                >
                  <span>{loading ? 'Dealing Words...' : 'Start Pass-and-Play'}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
