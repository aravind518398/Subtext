export type GameMode = 'online' | 'pass-and-play';

export type CategoryId =
  | 'everyday'
  | 'pop_culture'
  | 'food_drink'
  | 'travel'
  | 'tech'
  | 'animals'
  | 'custom';

export interface WordPair {
  mainWord: string;
  imposterWord: string;
  category?: string;
  source?: 'gemini' | 'dictionary' | 'custom';
}

export interface RoomSettings {
  category: CategoryId;
  customTopic: string;
  customPairs: Array<{ mainWord: string; imposterWord: string }>;
  imposterCount: number;
  roundTimerSeconds: number;
}

export interface Player {
  id: string;
  name: string;
  isHost: boolean;
  connected: boolean;
  joinedAt: number;
}

export interface ClueEntry {
  id: string;
  playerId: string;
  playerName: string;
  text: string;
  timestamp: number;
}

export type RoundPhase = 'lobby' | 'playing' | 'reveal';

export interface RevealData {
  mainWord: string;
  imposterWord: string;
  imposterIds: string[];
  imposterNames: string[];
  source: 'gemini' | 'dictionary' | 'custom';
}

export interface PublicRoomState {
  code: string;
  phase: RoundPhase;
  roundNumber: number;
  settings: RoomSettings;
  players: Player[];
  clues: ClueEntry[];
  roundStartedAt: number | null;
  roundEndsAt: number | null;
  myWord: string | null;
  wordSource: 'gemini' | 'dictionary' | 'custom' | null;
  revealData: RevealData | null;
}

export interface CategoryMeta {
  id: CategoryId;
  label: string;
  hint: string;
}

export const CATEGORIES: CategoryMeta[] = [
  { id: 'everyday', label: 'Everyday Objects', hint: 'Household items, tools, daily gear' },
  { id: 'pop_culture', label: 'Pop Culture', hint: 'Movies, music, games, icons' },
  { id: 'food_drink', label: 'Food & Drink', hint: 'Dishes, desserts, beverages' },
  { id: 'travel', label: 'Travel & Places', hint: 'Transit, landmarks, luggage' },
  { id: 'tech', label: 'Tech & Digital', hint: 'Devices, apps, hardware' },
  { id: 'animals', label: 'Animals & Nature', hint: 'Wildlife, pets, marine life' },
  { id: 'custom', label: 'Custom List / Topic', hint: 'Your pairs or AI custom topic' },
];
