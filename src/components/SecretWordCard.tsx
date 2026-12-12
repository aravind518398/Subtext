import { useCallback, useEffect, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { hapticReveal, hapticTap } from '../lib/haptics';
import { soundEngine } from '../lib/sound';

interface SecretWordCardProps {
  word: string | null;
  playerName?: string;
  onFirstReveal?: () => void;
  holdHint?: string;
}

export function SecretWordCard({
  word,
  playerName,
  onFirstReveal,
  holdHint = 'Tap and hold to reveal your word',
}: SecretWordCardProps) {
  const [revealed, setRevealed] = useState(false);

  const reveal = useCallback(() => {
    setRevealed((prev) => {
      if (!prev) {
        soundEngine.playReveal();
        hapticReveal();
        onFirstReveal?.();
      }
      return true;
    });
  }, [onFirstReveal]);

  const hide = useCallback(() => {
    setRevealed((prev) => {
      if (prev) {
        soundEngine.playHide();
        hapticTap();
      }
      return false;
    });
  }, []);

  useEffect(() => {
    setRevealed(false);
  }, [word, playerName]);

  return (
    <div className="w-full">
      <button
        type="button"
        data-testid="secret-word-hold-card"
        aria-pressed={revealed}
        aria-label={
          revealed
            ? `Secret word revealed: ${word ?? 'Pending'}. Release to hide.`
            : 'Tap and hold to reveal secret word'
        }
        onPointerDown={(e) => {
          e.preventDefault();
          reveal();
        }}
        onPointerUp={hide}
        onPointerLeave={hide}
        onPointerCancel={hide}
        onKeyDown={(e) => {
          if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
            e.preventDefault();
            reveal();
          }
        }}
        onKeyUp={(e) => {
          if (e.key === ' ' || e.key === 'Enter') {
            e.preventDefault();
            hide();
          }
        }}
        onBlur={hide}
        className={`select-none-touch group relative flex w-full min-h-[220px] flex-col items-center justify-center rounded-2xl border px-6 py-10 text-center transition-transform duration-150 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
          revealed
            ? 'border-indigo-500/70 bg-white dark:bg-zinc-900 shadow-lg'
            : 'border-zinc-200 dark:border-zinc-800 bg-zinc-100/70 dark:bg-zinc-900/70 hover:border-zinc-300 dark:hover:border-zinc-700'
        }`}
      >
        <div className="flex items-center gap-2 text-xs font-medium tracking-wide text-zinc-500 dark:text-zinc-400">
          {revealed ? (
            <Eye className="h-4 w-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
          ) : (
            <EyeOff className="h-4 w-4" aria-hidden="true" />
          )}
          <span>{playerName ? `${playerName} · Secret Word` : 'Your Secret Word'}</span>
        </div>

        <div className="mt-5 flex min-h-[56px] items-center justify-center">
          {revealed ? (
            <span
              data-testid="revealed-secret-word"
              className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50"
            >
              {word ?? 'Pending'}
            </span>
          ) : (
            <span className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-zinc-400 dark:text-zinc-600">
              ••••••••••
            </span>
          )}
        </div>

        <p className="mt-5 text-xs text-zinc-500 dark:text-zinc-400">
          {revealed ? 'Release to conceal your screen' : holdHint}
        </p>
      </button>
    </div>
  );
}
