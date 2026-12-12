import { useEffect, useState } from 'react';
import { ArrowRight, Pause, Play, RotateCcw, Settings2 } from 'lucide-react';
import { formatCountdown } from '../game/rules';
import { hapticAlert, hapticTap } from '../lib/haptics';
import { soundEngine } from '../lib/sound';
import { SecretWordCard } from './SecretWordCard';

export interface LocalRoundState {
  roundNumber: number;
  players: Array<{ id: string; name: string }>;
  assignments: Record<string, string>;
  imposterIds: string[];
  mainWord: string;
  imposterWord: string;
  source: 'gemini' | 'dictionary' | 'custom';
  roundTimerSeconds: number;
}

interface PassAndPlayFlowProps {
  round: LocalRoundState;
  loadingNext: boolean;
  onPlayNextRound: () => Promise<void>;
  onExitToSetup: () => void;
}

type LocalPhase = 'handoff' | 'discuss' | 'reveal';

export function PassAndPlayFlow({
  round,
  loadingNext,
  onPlayNextRound,
  onExitToSetup,
}: PassAndPlayFlowProps) {
  const [phase, setPhase] = useState<LocalPhase>('handoff');
  const [playerIndex, setPlayerIndex] = useState(0);
  const [hasPeeked, setHasPeeked] = useState(false);

  const [secondsLeft, setSecondsLeft] = useState(round.roundTimerSeconds);
  const [timerRunning, setTimerRunning] = useState(false);

  useEffect(() => {
    setPhase('handoff');
    setPlayerIndex(0);
    setHasPeeked(false);
    setSecondsLeft(round.roundTimerSeconds);
    setTimerRunning(false);
  }, [round]);

  useEffect(() => {
    if (phase !== 'discuss' || !timerRunning || round.roundTimerSeconds === 0) return;

    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          soundEngine.playTimerWarning();
          hapticAlert();
          setTimerRunning(false);
          return 0;
        }
        if (prev === 11) {
          soundEngine.playTimerWarning();
          hapticAlert();
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(id);
  }, [phase, timerRunning, round.roundTimerSeconds]);

  const currentPlayer = round.players[playerIndex];
  const isLastPlayer = playerIndex >= round.players.length - 1;

  const handleAdvancePlayer = () => {
    soundEngine.playClick();
    hapticTap();
    if (isLastPlayer) {
      setPhase('discuss');
      if (round.roundTimerSeconds > 0) {
        setTimerRunning(true);
      }
      return;
    }
    setPlayerIndex((prev) => prev + 1);
    setHasPeeked(false);
  };

  if (phase === 'handoff' && currentPlayer) {
    return (
      <main className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center px-4 py-10 sm:px-6">
        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/80 p-6 sm:p-8 shadow-sm">
          <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
            <span>Pass-and-Play · Round {round.roundNumber}</span>
            <span className="font-mono tabular-nums">
              Player {playerIndex + 1} of {round.players.length}
            </span>
          </div>

          <h1 className="mt-3 font-display text-2xl sm:text-3xl font-bold tracking-[-0.01em] text-zinc-950 dark:text-zinc-50">
            Pass device to {currentPlayer.name}
          </h1>
          <p className="mt-1.5 text-sm text-zinc-600 dark:text-zinc-400">
            Make sure no one else can see the screen, then tap and hold below.
          </p>

          <div className="mt-6">
            <SecretWordCard
              word={round.assignments[currentPlayer.id] ?? null}
              playerName={currentPlayer.name}
              onFirstReveal={() => setHasPeeked(true)}
              holdHint="Tap and hold to reveal word"
            />
          </div>

          <div className="mt-6 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onExitToSetup();
              }}
              className="text-xs font-medium text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors"
            >
              Exit to setup
            </button>

            <button
              type="button"
              disabled={!hasPeeked}
              onClick={handleAdvancePlayer}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 transition-colors disabled:opacity-40"
            >
              <span>{isLastPlayer ? 'Start Discussion' : 'Hide & Next Player'}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </main>
    );
  }

  if (phase === 'discuss') {
    return (
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-4 py-10 sm:px-6">
        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/80 p-6 sm:p-8 shadow-sm text-center">
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Pass-and-Play · Round {round.roundNumber} · {round.players.length} players
          </p>
          <h1 className="mt-2 font-display text-2xl sm:text-3xl font-bold tracking-[-0.01em] text-zinc-950 dark:text-zinc-50">
            Discuss out loud
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
            Go around the circle giving one-word or short clues. Debate who sounds slightly off—no voting screen needed. When your group decides, reveal the truth below.
          </p>

          {round.roundTimerSeconds > 0 && (
            <div className="mt-7 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 py-5 px-4">
              <div
                className={`font-mono text-4xl font-bold tabular-nums ${
                  secondsLeft <= 10
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-zinc-950 dark:text-zinc-50'
                }`}
              >
                {formatCountdown(secondsLeft)}
              </div>
              <div className="mt-3 flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setTimerRunning((prev) => !prev);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                >
                  {timerRunning ? (
                    <>
                      <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Pause</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Resume</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setSecondsLeft(round.roundTimerSeconds);
                    setTimerRunning(false);
                  }}
                  className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                >
                  Reset
                </button>
              </div>
            </div>
          )}

          <div className="mt-7 flex flex-col gap-3">
            <button
              type="button"
              onClick={() => {
                soundEngine.playResultsReveal();
                hapticAlert();
                setPhase('reveal');
              }}
              className="w-full rounded-lg bg-indigo-600 px-5 py-3 text-sm font-semibold text-white hover:bg-indigo-500 transition-colors"
            >
              Reveal Imposter &amp; Words
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onExitToSetup();
              }}
              className="text-xs font-medium text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors py-1"
            >
              Back to setup
            </button>
          </div>
        </div>
      </main>
    );
  }

  const imposterNames = round.imposterIds.map(
    (id) => round.players.find((p) => p.id === id)?.name ?? 'Player'
  );

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-4 py-10 sm:px-6">
      <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/80 p-6 sm:p-8 shadow-sm">
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          Pass-and-Play · Round {round.roundNumber} Results
        </p>
        <h1 className="mt-2 font-display text-2xl sm:text-3xl font-bold tracking-[-0.01em] text-zinc-950 dark:text-zinc-50">
          {imposterNames.length === 1
            ? `${imposterNames[0]} was the Imposter`
            : `Imposters: ${imposterNames.join(', ')}`}
        </h1>

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-4">
            <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              Majority Word
            </div>
            <div className="mt-1.5 font-display text-2xl font-bold text-zinc-950 dark:text-zinc-50">
              {round.mainWord}
            </div>
          </div>

          <div className="rounded-xl border border-indigo-500/40 bg-indigo-500/5 p-4">
            <div className="text-xs font-medium text-indigo-600 dark:text-indigo-400">
              Imposter Word
            </div>
            <div className="mt-1.5 font-display text-2xl font-bold text-zinc-950 dark:text-zinc-50">
              {round.imposterWord}
            </div>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200 dark:border-zinc-800 pt-5">
          <button
            type="button"
            disabled={loadingNext}
            onClick={() => {
              soundEngine.playClick();
              onExitToSetup();
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-4 py-2.5 text-sm font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
          >
            <Settings2 className="h-4 w-4" aria-hidden="true" />
            <span>Edit Players</span>
          </button>

          <button
            type="button"
            disabled={loadingNext}
            onClick={() => {
              soundEngine.playRoundStart();
              hapticTap();
              onPlayNextRound();
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 transition-colors disabled:opacity-50"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>{loadingNext ? 'Dealing Words...' : 'Play Next Round'}</span>
          </button>
        </div>
      </div>
    </main>
  );
}
