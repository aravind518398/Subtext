import { useState } from 'react';
import { Sparkles } from 'lucide-react';
import { parseCustomWordPairs } from '../game/rules';
import { generateWordsApi } from '../lib/api';
import { hapticTap } from '../lib/haptics';
import { soundEngine } from '../lib/sound';

interface CustomWordsEditorProps {
  customTopic: string;
  customPairs: Array<{ mainWord: string; imposterWord: string }>;
  disabled?: boolean;
  onChangeTopic: (topic: string) => void;
  onChangePairs: (pairs: Array<{ mainWord: string; imposterWord: string }>) => void;
}

export function CustomWordsEditor({
  customTopic,
  customPairs,
  disabled = false,
  onChangeTopic,
  onChangePairs,
}: CustomWordsEditorProps) {
  const [rawList, setRawList] = useState(() =>
    customPairs.map((p) => `${p.mainWord} | ${p.imposterWord}`).join('\n')
  );
  const [previewPair, setPreviewPair] = useState<{
    mainWord: string;
    imposterWord: string;
    source: string;
  } | null>(null);
  const [testingAi, setTestingAi] = useState(false);

  const handleTextChange = (value: string) => {
    setRawList(value);
    onChangePairs(parseCustomWordPairs(value));
  };

  const handleTestGenerate = async () => {
    if (disabled || testingAi) return;
    soundEngine.playClick();
    hapticTap();
    setTestingAi(true);
    try {
      const res = await generateWordsApi({
        category: 'custom',
        customTopic: customTopic || 'Everyday life',
      });
      setPreviewPair(res);
    } catch {
      setPreviewPair(null);
    } finally {
      setTestingAi(false);
    }
  };

  return (
    <div className="mt-4 space-y-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60 p-4">
      <div>
        <label
          htmlFor="custom-topic-input"
          className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
        >
          AI Topic Prompt (used when Custom List is empty)
        </label>
        <div className="mt-1.5 flex gap-2">
          <input
            id="custom-topic-input"
            type="text"
            value={customTopic}
            disabled={disabled}
            maxLength={120}
            onChange={(e) => onChangeTopic(e.target.value)}
            placeholder="e.g., 90s Video Games, Coffee Shop Drinks, Marvel"
            className="w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 py-2 text-sm text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:border-indigo-500 focus:outline-none disabled:opacity-60"
          />
          {!disabled && (
            <button
              type="button"
              onClick={handleTestGenerate}
              disabled={testingAi}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5 text-indigo-500" aria-hidden="true" />
              <span>{testingAi ? 'Generating...' : 'Preview Pair'}</span>
            </button>
          )}
        </div>
        {previewPair && (
          <p className="mt-2 text-xs text-zinc-600 dark:text-zinc-400">
            Sample generated: <span className="font-medium text-zinc-900 dark:text-zinc-100">{previewPair.mainWord}</span>{' '}
            vs <span className="font-medium text-zinc-900 dark:text-zinc-100">{previewPair.imposterWord}</span>{' '}
            <span className="text-zinc-400">· {previewPair.source === 'gemini' ? 'Gemini AI' : 'Dictionary fallback'}</span>
          </p>
        )}
      </div>

      <div className="border-t border-zinc-200 dark:border-zinc-800 pt-3">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="custom-pairs-textarea"
            className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
          >
            Or Paste Custom Word Pairs (one per line: Main | Imposter)
          </label>
          <span className="text-xs tabular-nums text-zinc-500 dark:text-zinc-400">
            {customPairs.length} {customPairs.length === 1 ? 'pair' : 'pairs'}
          </span>
        </div>
        <textarea
          id="custom-pairs-textarea"
          rows={3}
          value={rawList}
          disabled={disabled}
          onChange={(e) => handleTextChange(e.target.value)}
          placeholder={'Espresso | Cold Brew\nBicycle | Scooter'}
          className="mt-1.5 w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 py-2 font-mono text-xs text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:border-indigo-500 focus:outline-none disabled:opacity-60"
        />
      </div>
    </div>
  );
}
