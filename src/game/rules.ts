export const MAX_PLAYERS = 20;
export const MIN_PLAYERS = 3;

const ROOM_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export function normalizeRoomCode(input: string): string {
  return input.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function generateRoomCode(rng: () => number = Math.random): string {
  let code = '';
  for (let i = 0; i < 6; i++) {
    const idx = Math.floor(rng() * ROOM_CODE_ALPHABET.length);
    code += ROOM_CODE_ALPHABET[idx];
  }
  return code;
}

export function validatePlayerName(raw: string): {
  valid: boolean;
  sanitized: string;
  error?: string;
} {
  const sanitized = raw.trim().replace(/\s+/g, ' ');
  if (!sanitized) {
    return { valid: false, sanitized: '', error: 'Display name is required.' };
  }
  if (sanitized.length < 2) {
    return { valid: false, sanitized, error: 'Name must be at least 2 characters.' };
  }
  if (sanitized.length > 24) {
    return {
      valid: false,
      sanitized: sanitized.slice(0, 24),
      error: 'Name must be 24 characters or fewer.',
    };
  }
  return { valid: true, sanitized };
}

export function clampImposterCount(requested: number, playerCount: number): number {
  const safeRequested = Number.isFinite(requested) ? Math.floor(requested) : 1;
  if (playerCount <= 3) return 1;
  const maxImposters = Math.max(1, Math.floor((playerCount - 1) / 2));
  return Math.max(1, Math.min(safeRequested, maxImposters));
}

export function assignRolesAndWords<T extends { id: string }>(
  players: T[],
  requestedImposters: number,
  pair: { mainWord: string; imposterWord: string },
  rng: () => number = Math.random
): {
  assignments: Record<string, string>;
  imposterIds: string[];
} {
  if (players.length === 0) {
    return { assignments: {}, imposterIds: [] };
  }

  const count = clampImposterCount(requestedImposters, players.length);
  const indices = players.map((_, i) => i);

  for (let i = indices.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = indices[i];
    indices[i] = indices[j];
    indices[j] = tmp;
  }

  const imposterSet = new Set(indices.slice(0, count).map((idx) => players[idx].id));
  const assignments: Record<string, string> = {};
  const imposterIds: string[] = [];

  for (const player of players) {
    if (imposterSet.has(player.id)) {
      assignments[player.id] = pair.imposterWord;
      imposterIds.push(player.id);
    } else {
      assignments[player.id] = pair.mainWord;
    }
  }

  return { assignments, imposterIds };
}

export function pickNonRepeatingPair<T extends { mainWord: string; imposterWord: string }>(
  pool: T[],
  usedWords: Set<string>,
  rng: () => number = Math.random
): T | null {
  if (pool.length === 0) return null;

  const available = pool.filter(
    (item) =>
      !usedWords.has(item.mainWord.trim().toLowerCase()) &&
      !usedWords.has(item.imposterWord.trim().toLowerCase())
  );

  const candidates = available.length > 0 ? available : pool;
  const idx = Math.floor(rng() * candidates.length);
  return candidates[idx] ?? candidates[0];
}

export function parseCustomWordPairs(
  rawText: string
): Array<{ mainWord: string; imposterWord: string }> {
  const lines = rawText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const pairs: Array<{ mainWord: string; imposterWord: string }> = [];
  for (const line of lines) {
    const separatorMatch = line.match(/^(.+?)\s*(?:\||\/|,|->|-)\s*(.+)$/);
    if (!separatorMatch) continue;
    const mainWord = separatorMatch[1].trim();
    const imposterWord = separatorMatch[2].trim();
    if (mainWord && imposterWord && mainWord.toLowerCase() !== imposterWord.toLowerCase()) {
      pairs.push({ mainWord, imposterWord });
    }
  }
  return pairs;
}

export function formatCountdown(secondsRemaining: number): string {
  const clamped = Math.max(0, Math.floor(secondsRemaining));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
