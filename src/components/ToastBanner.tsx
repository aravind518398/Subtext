import { Check } from 'lucide-react';

interface ToastBannerProps {
  message: string | null;
}

export function ToastBanner({ message }: ToastBannerProps) {
  if (!message) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 pointer-events-none"
    >
      <div className="flex items-center gap-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-950 dark:bg-zinc-100 px-4 py-2.5 text-sm font-medium text-zinc-50 dark:text-zinc-950 shadow-lg">
        <Check className="h-4 w-4 text-emerald-400 dark:text-emerald-600 shrink-0" aria-hidden="true" />
        <span className="whitespace-nowrap">{message}</span>
      </div>
    </div>
  );
}
