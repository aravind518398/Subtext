import { useEffect, useRef, useState } from 'react';
import { Send } from 'lucide-react';
import { CATEGORIES, type PublicRoomState } from '../game/types';
import { formatCountdown } from '../game/rules';
import { hapticAlert, hapticTap } from '../lib/haptics';
import { soundEngine } from '../lib/sound';
import { SecretWordCard } from './SecretWordCard';

interface OnlineRoundScreenProps {
  room: PublicRoomState;
  myPlayerId: string;
  loading: boolean;
  errorMessage: string | null;
  onSubmitClue: (text: string) => Promise<void>;
  onRevealResults: () => Promise<void>;
}

export function OnlineRoundScreen({
  room,
  myPlayerId,
  loading,
  errorMessage,
  onSubmitClue,
  onRevealResults,
}: OnlineRoundScreenProps) {
  const [clueText, setClueText] = useState('');
  const [submittingClue, setSubmittingClue] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(() => {
    if (!room.roundEndsAt) return null;
    return Math.max(0, Math.ceil((room.roundEndsAt - Date.now()) / 1000));
  });

  const warned10Ref = useRef(false);
  const warned0Ref = useRef(false);

  useEffect(() => {
    warned10Ref.current = false;
    warned0Ref.current = false;
    if (!room.roundEndsAt) {
      setSecondsLeft(null);
      return;
    }

    const tick = () => {
      const rem = Math.max(0, Math.ceil((room.roundEndsAt! - Date.now()) / 1000));
      setSecondsLeft(rem);
      if (rem === 10 && !warned10Ref.current) {
        warned10Ref.current = true;
        soundEngine.playTimerWarning();
        hapticAlert();
      }
      if (rem === 0 && !warned0Ref.current) {
        warned0Ref.current = true;
        soundEngine.playTimerWarning();
        hapticAlert();
      }
    };

    tick();
    const id = window.setInterval(tick, 500);
    return () => window.clearInterval(id);
  }, [room.roundEndsAt, room.roundNumber]);

  const me = room.players.find((p) => p.id === myPlayerId);
  const isHost = Boolean(me?.isHost);
  const categoryLabel =
    CATEGORIES.find((c) => c.id === room.settings.category)?.label ?? 'Word Round';

  const handleClueSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = clueText.trim();
    if (!trimmed || submittingClue) return;
    soundEngine.playClick();
    hapticTap();
    setSubmittingClue(true);
    try {
      await onSubmitClue(trimmed);
      setClueText('');
    } finally {
      setSubmittingClue(false);
    }
  };

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-200 dark:border-zinc-800 pb-5">
        <div>
          <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
            <span>Round {room.roundNumber}</span>
            <span aria-hidden="true">·</span>
            <span>{categoryLabel}</span>
            <span aria-hidden="true">·</span>
            <span>{room.players.length} players</span>
          </div>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-[-0.01em] text-zinc-950 dark:text-zinc-50">
            Inspect your word &amp; drop clues
          </h1>
        </div>

        <div className="flex items-center gap-4">
          {secondsLeft !== null && (
            <div className="text-right">
              <div className="text-xs text-zinc-500 dark:text-zinc-400">Time Remaining</div>
              <div
                className={`font-mono text-2xl font-bold tabular-nums ${
                  secondsLeft <= 10
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-zinc-950 dark:text-zinc-50'
                }`}
              >
                {formatCountdown(secondsLeft)}
              </div>
            </div>
          )}

          {isHost && (
            <button
              type="button"
              disabled={loading}
              onClick={() => {
                soundEngine.playResultsReveal();
                hapticAlert();
                onRevealResults();
              }}
              className="rounded-lg bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-500 transition-colors whitespace-nowrap disabled:opacity-50"
            >
              Reveal Results
            </button>
          )}
        </div>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        <section className="lg:col-span-5">
          <SecretWordCard word={room.myWord} />
          <p className="mt-3 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
            Every player holds a word. Compare clues carefully—someone in this room received a closely related decoy.
          </p>
        </section>

        <section className="lg:col-span-7 flex flex-col rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/70 p-5">
          <div className="flex items-baseline justify-between gap-2 border-b border-zinc-200 dark:border-zinc-800 pb-3">
            <h2 className="font-display text-base font-semibold text-zinc-950 dark:text-zinc-50">
              Clues &amp; Guesses
            </h2>
            <span className="font-mono text-xs tabular-nums text-zinc-500 dark:text-zinc-400">
              {room.clues.length} submitted
            </span>
          </div>

          <div
            data-testid="clues-feed"
            className="mt-4 flex-1 space-y-2.5 max-h-[320px] min-h-[180px] overflow-y-auto pr-1"
          >
            {room.clues.length === 0 ? (
              <p className="py-10 text-center text-sm text-zinc-500 dark:text-zinc-400">
                No clues submitted yet. Share a subtle clue without saying your word.
              </p>
            ) : (
              room.clues.map((clue) => (
                <div
                  key={clue.id}
                  className="flex items-baseline justify-between gap-3 rounded-xl border border-zinc-200/80 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/70 px-3.5 py-2.5 text-sm"
                >
                  <div className="min-w-0">
                    <span className="font-semibold text-zinc-950 dark:text-zinc-50">
                      {clue.playerName}
                    </span>
                    <span className="mx-2 text-zinc-400" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-zinc-700 dark:text-zinc-300 break-words">
                      {clue.text}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>

          <form onSubmit={handleClueSubmit} className="mt-4 flex gap-2 border-t border-zinc-200 dark:border-zinc-800 pt-4">
            <label htmlFor="clue-input" className="sr-only">
              Enter clue or guess
            </label>
            <input
              id="clue-input"
              type="text"
              maxLength={140}
              value={clueText}
              onChange={(e) => setClueText(e.target.value)}
              placeholder="Write a one-word clue or guess..."
              className="w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:border-indigo-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={!clueText.trim() || submittingClue}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-indigo-500 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              <span>Send</span>
            </button>
          </form>

          {errorMessage && (
            <p role="alert" className="mt-2 text-xs font-medium text-rose-600 dark:text-rose-400">
              {errorMessage}
            </p>
          )}
        </section>
      </div>
    </main>
  );
}
