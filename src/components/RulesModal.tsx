import { X } from 'lucide-react';
import { soundEngine } from '../lib/sound';

interface RulesModalProps {
  open: boolean;
  onClose: () => void;
}

export function RulesModal({ open, onClose }: RulesModalProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="rules-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          soundEngine.playClick();
          onClose();
        }
      }}
    >
      <div className="w-full max-w-lg rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-6 shadow-2xl">
        <div className="flex items-center justify-between gap-4 border-b border-zinc-200 dark:border-zinc-800 pb-4">
          <h2
            id="rules-modal-title"
            className="font-display text-xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50"
          >
            How Subtext Works
          </h2>
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onClose();
            }}
            aria-label="Close rules"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-50 hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <ol className="mt-5 space-y-4 text-sm leading-relaxed text-zinc-600 dark:text-zinc-300">
          <li>
            <span className="font-semibold text-zinc-950 dark:text-zinc-50">
              01. Everyone receives a secret word.
            </span>{' '}
            Majority players get the exact target word (for example,{' '}
            <span className="font-medium text-zinc-900 dark:text-zinc-100">Bicycle</span>
            ), while the undercover Imposter receives a closely related word (for example,{' '}
            <span className="font-medium text-zinc-900 dark:text-zinc-100">Scooter</span>
            ).
          </li>
          <li>
            <span className="font-semibold text-zinc-950 dark:text-zinc-50">
              02. Identical screens, pure deduction.
            </span>{' '}
            The reveal card looks completely identical for every player. Nobody knows their role from the screen alone—you must figure out whether your clues match the group.
          </li>
          <li>
            <span className="font-semibold text-zinc-950 dark:text-zinc-50">
              03. Give subtle clues and spot the outlier.
            </span>{' '}
            Take turns sharing one-word or short-phrase clues without saying the word itself. Too obvious, and the Imposter blends in; too vague, and teammates may suspect you.
          </li>
        </ol>

        <div className="mt-6 flex justify-end border-t border-zinc-200 dark:border-zinc-800 pt-4">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onClose();
            }}
            className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-500 transition-colors"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}
