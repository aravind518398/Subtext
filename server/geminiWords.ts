import { GoogleGenAI, Type } from '@google/genai';
import { STATIC_DICTIONARY } from '../src/game/dictionary';
import { pickNonRepeatingPair } from '../src/game/rules';
import type { CategoryId } from '../src/game/types';

export interface GeneratedWordResult {
  mainWord: string;
  imposterWord: string;
  source: 'gemini' | 'dictionary';
}

const CATEGORY_LABELS: Record<Exclude<CategoryId, 'custom'>, string> = {
  everyday: 'Everyday Objects (household items, tools, clothing, daily gear)',
  pop_culture: 'Pop Culture (movies, TV shows, musicians, video games, streaming)',
  food_drink: 'Food & Drink (popular dishes, desserts, coffee, snacks, cuisines)',
  travel: 'Travel & Places (transit, landmarks, lodging, packing, adventures)',
  tech: 'Technology & Digital (devices, software, apps, gadgets, internet)',
  animals: 'Animals & Nature (mammals, birds, sea creatures, insects, wildlife)',
};

let cachedClient: GoogleGenAI | null = null;

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedClient;
}

function getFallbackPair(
  category: CategoryId,
  excludeWords: Set<string>
): GeneratedWordResult {
  const dictKey: Exclude<CategoryId, 'custom'> =
    category === 'custom' ? 'everyday' : category;
  const pool = STATIC_DICTIONARY[dictKey] ?? STATIC_DICTIONARY.everyday;
  const picked = pickNonRepeatingPair(pool, excludeWords) ?? pool[0];
  return {
    mainWord: picked.mainWord,
    imposterWord: picked.imposterWord,
    source: 'dictionary',
  };
}

export async function generateWordPair(params: {
  category: CategoryId;
  customTopic?: string;
  excludeWords?: string[];
}): Promise<GeneratedWordResult> {
  const excludeSet = new Set(
    (params.excludeWords ?? []).map((w) => w.trim().toLowerCase()).filter(Boolean)
  );

  const ai = getGeminiClient();
  if (!ai) {
    return getFallbackPair(params.category, excludeSet);
  }

  const topicDescription =
    params.category === 'custom' && params.customTopic?.trim()
      ? `Custom topic: "${params.customTopic.trim().slice(0, 120)}"`
      : CATEGORY_LABELS[params.category === 'custom' ? 'everyday' : params.category];

  const avoidList = Array.from(excludeSet).slice(-40);
  const avoidInstruction =
    avoidList.length > 0
      ? `Do NOT use any of these previously used words: ${avoidList.join(', ')}.`
      : '';

  const prompt = [
    `Generate one word pair for a social deduction "Undercover / Imposter" word game.`,
    `Category: ${topicDescription}.`,
    `Rules:`,
    `1. "mainWord" is given to the majority of players.`,
    `2. "imposterWord" is given to the imposter. It must be closely related and contextually similar enough that subtle clues can overlap (e.g., "Bicycle" and "Scooter", or "Espresso" and "Cold Brew"), yet clearly distinct.`,
    `3. Both must be concise, universally recognizable nouns or short phrases (1-3 words), and NOT identical or simple plural variants.`,
    avoidInstruction,
  ]
    .filter(Boolean)
    .join('\n');

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        systemInstruction:
          'You generate balanced, clever word pairs for a party social deduction game. Return strictly valid JSON.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            mainWord: {
              type: Type.STRING,
              description: 'The main secret word for the majority players.',
            },
            imposterWord: {
              type: Type.STRING,
              description: 'A closely related decoy word for the imposter.',
            },
          },
          required: ['mainWord', 'imposterWord'],
        },
      },
    });

    const rawText = (response.text ?? '').trim();
    if (!rawText) {
      return getFallbackPair(params.category, excludeSet);
    }

    const parsed = JSON.parse(rawText) as { mainWord?: unknown; imposterWord?: unknown };
    const mainWord = typeof parsed.mainWord === 'string' ? parsed.mainWord.trim() : '';
    const imposterWord =
      typeof parsed.imposterWord === 'string' ? parsed.imposterWord.trim() : '';

    if (
      !mainWord ||
      !imposterWord ||
      mainWord.toLowerCase() === imposterWord.toLowerCase() ||
      excludeSet.has(mainWord.toLowerCase()) ||
      excludeSet.has(imposterWord.toLowerCase())
    ) {
      return getFallbackPair(params.category, excludeSet);
    }

    return {
      mainWord,
      imposterWord,
      source: 'gemini',
    };
  } catch (err) {
    console.warn('Gemini word generation fallback triggered:', err instanceof Error ? err.message : err);
    return getFallbackPair(params.category, excludeSet);
  }
}
