import { ArrowLeft, RotateCcw } from 'lucide-react';
import type { PublicRoomState } from '../game/types';
import { hapticTap } from '../lib/haptics';
import { soundEngine } from '../lib/sound';

interface OnlineRevealScreenProps {
  room: PublicRoomState;
  myPlayerId: string;
  loading: boolean;
  onPlayNextRound: () => Promise<void>;
  onBackToLobby: () => Promise<void>;
}

export function OnlineRevealScreen({
  room,
  myPlayerId,
  loading,
  onPlayNextRound,
  onBackToLobby,
}: OnlineRevealScreenProps) {
  const me = room.players.find((p) => p.id === myPlayerId);
  const isHost = Boolean(me?.isHost);
  const reveal = room.revealData;

  if (!reveal) return null;

  const sourceLabel =
    reveal.source === 'gemini'
      ? 'Gemini AI'
      : reveal.source === 'custom'
        ? 'Custom List'
        : 'Curated Dictionary';

  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-10 sm:px-6">
      <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/70 p-6 sm:p-8 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-200 dark:border-zinc-800 pb-5">
          <div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Round {room.roundNumber} Reveal · {sourceLabel}
            </p>
            <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-[-0.01em] text-zinc-950 dark:text-zinc-50">
              {reveal.imposterNames.length === 1
                ? `${reveal.imposterNames[0]} was the Imposter`
                : `Imposters: ${reveal.imposterNames.join(', ')}`}
            </h1>
          </div>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-5">
            <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              Majority Word
            </div>
            <div className="mt-2 font-display text-2xl sm:text-3xl font-bold text-zinc-950 dark:text-zinc-50">
              {reveal.mainWord}
            </div>
          </div>

          <div className="rounded-xl border border-indigo-500/40 bg-indigo-500/5 p-5">
            <div className="text-xs font-medium text-indigo-600 dark:text-indigo-400">
              Imposter Word
            </div>
            <div className="mt-2 font-display text-2xl sm:text-3xl font-bold text-zinc-950 dark:text-zinc-50">
              {reveal.imposterWord}
            </div>
          </div>
        </div>

        {room.clues.length > 0 && (
          <div className="mt-6 border-t border-zinc-200 dark:border-zinc-800 pt-5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Clues Shared
            </h2>
            <ul className="mt-3 space-y-2">
              {room.clues.map((clue) => {
                const isImp = reveal.imposterIds.includes(clue.playerId);
                return (
                  <li
                    key={clue.id}
                    className="flex items-baseline justify-between gap-3 text-sm"
                  >
                    <div>
                      <span className="font-medium text-zinc-950 dark:text-zinc-50">
                        {clue.playerName}
                      </span>
                      {isImp && (
                        <span className="ml-2 text-xs font-medium text-indigo-600 dark:text-indigo-400">
                          Imposter
                        </span>
                      )}
                      <span className="mx-2 text-zinc-400" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-zinc-600 dark:text-zinc-300">{clue.text}</span>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        <div className="mt-8 border-t border-zinc-200 dark:border-zinc-800 pt-6">
          {isHost ? (
            <div className="flex flex-wrap items-center justify-end gap-3">
              <button
                type="button"
                disabled={loading}
                onClick={() => {
                  soundEngine.playClick();
                  hapticTap();
                  onBackToLobby();
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-4 py-2.5 text-sm font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>Back to Lobby</span>
              </button>

              <button
                type="button"
                disabled={loading}
                onClick={() => {
                  soundEngine.playRoundStart();
                  hapticTap();
                  onPlayNextRound();
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 transition-colors disabled:opacity-50"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>{loading ? 'Dealing Next Pair...' : 'Play Next Round'}</span>
              </button>
            </div>
          ) : (
            <p className="text-center text-sm text-zinc-500 dark:text-zinc-400">
              Waiting for host to start the next round...
            </p>
          )}
        </div>
      </div>
    </main>
  );
}
