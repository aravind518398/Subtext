import { HelpCircle, Moon, Sun, Volume2, VolumeX } from 'lucide-react';
import { hapticTap } from '../lib/haptics';
import { soundEngine } from '../lib/sound';
import type { ThemeMode } from '../lib/theme';

interface TopBarProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  muted: boolean;
  onToggleMute: () => void;
  onOpenRules: () => void;
  onLogoClick?: () => void;
}

export function TopBar({
  theme,
  onToggleTheme,
  muted,
  onToggleMute,
  onOpenRules,
  onLogoClick,
}: TopBarProps) {
  return (
    <header className="w-full border-b border-zinc-200 dark:border-zinc-800/80 bg-zinc-50/90 dark:bg-[#09090b]/90">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-4 py-3.5 sm:px-6">
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            hapticTap();
            onLogoClick?.();
          }}
          className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-md px-1 py-0.5"
        >
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            className="text-indigo-600 dark:text-indigo-400 shrink-0"
          >
            <rect
              x="3"
              y="3"
              width="12"
              height="15"
              rx="2.5"
              stroke="currentColor"
              strokeWidth="2"
            />
            <rect
              x="9"
              y="6"
              width="12"
              height="15"
              rx="2.5"
              className="fill-zinc-50 dark:fill-[#09090b]"
              stroke="currentColor"
              strokeWidth="2"
            />
            <circle cx="15" cy="13.5" r="2" fill="currentColor" />
          </svg>
          <span className="font-display text-lg font-bold tracking-tight text-zinc-950 dark:text-zinc-50">
            Subtext
          </span>
        </button>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              hapticTap();
              onOpenRules();
            }}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            <HelpCircle className="h-4 w-4" aria-hidden="true" />
            <span>How to Play</span>
          </button>

          <button
            type="button"
            onClick={() => {
              hapticTap();
              onToggleMute();
            }}
            aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
            title={muted ? 'Unmute sound effects' : 'Mute sound effects'}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            {muted ? (
              <VolumeX className="h-4 w-4 text-zinc-400" aria-hidden="true" />
            ) : (
              <Volume2 className="h-4 w-4" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playToggle(theme === 'light');
              hapticTap();
              onToggleTheme();
            }}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
