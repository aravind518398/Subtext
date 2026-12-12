import type { CategoryId, PublicRoomState, RoomSettings } from '../game/types';

export interface AuthSession {
  roomCode: string;
  playerId: string;
  token: string;
  playerName: string;
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });

  const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export async function generateWordsApi(params: {
  category: CategoryId;
  customTopic?: string;
  excludeWords?: string[];
}): Promise<{ mainWord: string; imposterWord: string; source: 'gemini' | 'dictionary' }> {
  return requestJson('/api/generate-words', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export async function createRoomApi(playerName: string): Promise<{
  playerId: string;
  token: string;
  room: PublicRoomState;
}> {
  return requestJson('/api/room/create', {
    method: 'POST',
    body: JSON.stringify({ playerName }),
  });
}

export async function joinRoomApi(
  code: string,
  playerName: string
): Promise<{
  playerId: string;
  token: string;
  room: PublicRoomState;
}> {
  return requestJson('/api/room/join', {
    method: 'POST',
    body: JSON.stringify({ code, playerName }),
  });
}

export async function fetchRoomApi(
  code: string,
  auth?: { playerId: string; token: string }
): Promise<{ room: PublicRoomState }> {
  return requestJson(`/api/room/${encodeURIComponent(code)}`, {
    method: 'GET',
    headers: auth
      ? {
          'x-player-id': auth.playerId,
          'x-player-token': auth.token,
        }
      : undefined,
  });
}

export async function updateSettingsApi(
  auth: AuthSession,
  settings: Partial<RoomSettings>
): Promise<{ room: PublicRoomState }> {
  return requestJson(`/api/room/${encodeURIComponent(auth.roomCode)}/settings`, {
    method: 'POST',
    headers: {
      'x-player-id': auth.playerId,
      'x-player-token': auth.token,
    },
    body: JSON.stringify({ settings }),
  });
}

export async function startRoundApi(
  auth: AuthSession
): Promise<{ room: PublicRoomState }> {
  return requestJson(`/api/room/${encodeURIComponent(auth.roomCode)}/start`, {
    method: 'POST',
    headers: {
      'x-player-id': auth.playerId,
      'x-player-token': auth.token,
    },
    body: JSON.stringify({}),
  });
}

export async function submitClueApi(
  auth: AuthSession,
  text: string
): Promise<{ room: PublicRoomState }> {
  return requestJson(`/api/room/${encodeURIComponent(auth.roomCode)}/clue`, {
    method: 'POST',
    headers: {
      'x-player-id': auth.playerId,
      'x-player-token': auth.token,
    },
    body: JSON.stringify({ text }),
  });
}

export async function revealRoundApi(
  auth: AuthSession
): Promise<{ room: PublicRoomState }> {
  return requestJson(`/api/room/${encodeURIComponent(auth.roomCode)}/reveal`, {
    method: 'POST',
    headers: {
      'x-player-id': auth.playerId,
      'x-player-token': auth.token,
    },
    body: JSON.stringify({}),
  });
}

export async function backToLobbyApi(
  auth: AuthSession
): Promise<{ room: PublicRoomState }> {
  return requestJson(`/api/room/${encodeURIComponent(auth.roomCode)}/back-to-lobby`, {
    method: 'POST',
    headers: {
      'x-player-id': auth.playerId,
      'x-player-token': auth.token,
    },
    body: JSON.stringify({}),
  });
}

export async function leaveRoomApi(auth: AuthSession): Promise<void> {
  await requestJson(`/api/room/${encodeURIComponent(auth.roomCode)}/leave`, {
    method: 'POST',
    headers: {
      'x-player-id': auth.playerId,
      'x-player-token': auth.token,
    },
    body: JSON.stringify({}),
  });
}
