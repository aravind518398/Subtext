import crypto from 'node:crypto';
import {
  assignRolesAndWords,
  clampImposterCount,
  generateRoomCode,
  MAX_PLAYERS,
  MIN_PLAYERS,
  normalizeRoomCode,
  pickNonRepeatingPair,
  validatePlayerName,
} from '../src/game/rules';
import type {
  ClueEntry,
  Player,
  PublicRoomState,
  RoomSettings,
  RoundPhase,
} from '../src/game/types';

export interface InternalPlayer extends Player {
  token: string;
}

export interface InternalRoom {
  code: string;
  phase: RoundPhase;
  roundNumber: number;
  settings: RoomSettings;
  players: InternalPlayer[];
  clues: ClueEntry[];
  roundStartedAt: number | null;
  roundEndsAt: number | null;
  assignments: Record<string, string>;
  imposterIds: string[];
  currentPair: {
    mainWord: string;
    imposterWord: string;
    source: 'gemini' | 'dictionary' | 'custom';
  } | null;
  usedWords: Set<string>;
  updatedAt: number;
}

export class RoomError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export class RoomStore {
  private rooms = new Map<string, InternalRoom>();

  createRoom(hostNameRaw: string): {
    room: InternalRoom;
    player: InternalPlayer;
  } {
    const check = validatePlayerName(hostNameRaw);
    if (!check.valid) {
      throw new RoomError(400, check.error ?? 'Invalid display name.');
    }

    let code = generateRoomCode();
    let guard = 0;
    while (this.rooms.has(code) && guard < 20) {
      code = generateRoomCode();
      guard++;
    }

    const host: InternalPlayer = {
      id: crypto.randomUUID(),
      token: crypto.randomBytes(24).toString('hex'),
      name: check.sanitized,
      isHost: true,
      connected: true,
      joinedAt: Date.now(),
    };

    const room: InternalRoom = {
      code,
      phase: 'lobby',
      roundNumber: 0,
      settings: {
        category: 'everyday',
        customTopic: '',
        customPairs: [],
        imposterCount: 1,
        roundTimerSeconds: 180,
      },
      players: [host],
      clues: [],
      roundStartedAt: null,
      roundEndsAt: null,
      assignments: {},
      imposterIds: [],
      currentPair: null,
      usedWords: new Set<string>(),
      updatedAt: Date.now(),
    };

    this.rooms.set(code, room);
    this.pruneOldRooms();
    return { room, player: host };
  }

  getRoomOrThrow(rawCode: string): InternalRoom {
    const code = normalizeRoomCode(rawCode);
    const room = this.rooms.get(code);
    if (!room) {
      throw new RoomError(404, 'Room not found. Check the code and try again.');
    }
    return room;
  }

  authenticatePlayer(room: InternalRoom, playerId: string, token: string): InternalPlayer {
    const player = room.players.find((p) => p.id === playerId && p.token === token);
    if (!player) {
      throw new RoomError(401, 'Session expired or unauthorized player.');
    }
    return player;
  }

  joinRoom(rawCode: string, playerNameRaw: string): {
    room: InternalRoom;
    player: InternalPlayer;
  } {
    const room = this.getRoomOrThrow(rawCode);
    const check = validatePlayerName(playerNameRaw);
    if (!check.valid) {
      throw new RoomError(400, check.error ?? 'Invalid display name.');
    }

    if (room.players.length >= MAX_PLAYERS) {
      throw new RoomError(400, `Room is full (maximum ${MAX_PLAYERS} players).`);
    }

    const duplicate = room.players.some(
      (p) => p.name.toLowerCase() === check.sanitized.toLowerCase()
    );
    if (duplicate) {
      throw new RoomError(409, `The name "${check.sanitized}" is already taken in this room.`);
    }

    const player: InternalPlayer = {
      id: crypto.randomUUID(),
      token: crypto.randomBytes(24).toString('hex'),
      name: check.sanitized,
      isHost: false,
      connected: true,
      joinedAt: Date.now(),
    };

    room.players.push(player);
    room.updatedAt = Date.now();
    return { room, player };
  }

  updateSettings(
    rawCode: string,
    playerId: string,
    token: string,
    partial: Partial<RoomSettings>
  ): InternalRoom {
    const room = this.getRoomOrThrow(rawCode);
    const caller = this.authenticatePlayer(room, playerId, token);
    if (!caller.isHost) {
      throw new RoomError(403, 'Only the host can change game settings.');
    }
    if (room.phase !== 'lobby') {
      throw new RoomError(400, 'Return to the lobby before changing settings.');
    }

    if (partial.category) {
      room.settings.category = partial.category;
    }
    if (typeof partial.customTopic === 'string') {
      room.settings.customTopic = partial.customTopic.trim().slice(0, 120);
    }
    if (Array.isArray(partial.customPairs)) {
      room.settings.customPairs = partial.customPairs
        .filter(
          (p) =>
            p &&
            typeof p.mainWord === 'string' &&
            typeof p.imposterWord === 'string' &&
            p.mainWord.trim() &&
            p.imposterWord.trim()
        )
        .slice(0, 100)
        .map((p) => ({
          mainWord: p.mainWord.trim().slice(0, 50),
          imposterWord: p.imposterWord.trim().slice(0, 50),
        }));
    }
    if (typeof partial.imposterCount === 'number') {
      room.settings.imposterCount = clampImposterCount(
        partial.imposterCount,
        Math.max(MIN_PLAYERS, room.players.length)
      );
    }
    if (typeof partial.roundTimerSeconds === 'number') {
      const allowedTimers = [0, 60, 120, 180, 300];
      room.settings.roundTimerSeconds = allowedTimers.includes(partial.roundTimerSeconds)
        ? partial.roundTimerSeconds
        : 180;
    }

    room.updatedAt = Date.now();
    return room;
  }

  startRoundWithPair(
    rawCode: string,
    playerId: string,
    token: string,
    pair: { mainWord: string; imposterWord: string; source: 'gemini' | 'dictionary' | 'custom' }
  ): InternalRoom {
    const room = this.getRoomOrThrow(rawCode);
    const caller = this.authenticatePlayer(room, playerId, token);
    if (!caller.isHost) {
      throw new RoomError(403, 'Only the host can start the round.');
    }
    if (room.players.length < MIN_PLAYERS) {
      throw new RoomError(
        400,
        `Need at least ${MIN_PLAYERS} players to start a round.`
      );
    }

    const { assignments, imposterIds } = assignRolesAndWords(
      room.players,
      room.settings.imposterCount,
      pair
    );

    room.phase = 'playing';
    room.roundNumber += 1;
    room.assignments = assignments;
    room.imposterIds = imposterIds;
    room.currentPair = pair;
    room.usedWords.add(pair.mainWord.trim().toLowerCase());
    room.usedWords.add(pair.imposterWord.trim().toLowerCase());
    room.clues = [];

    const now = Date.now();
    room.roundStartedAt = now;
    room.roundEndsAt =
      room.settings.roundTimerSeconds > 0
        ? now + room.settings.roundTimerSeconds * 1000
        : null;
    room.updatedAt = now;

    return room;
  }

  pickCustomPairIfReady(room: InternalRoom): {
    mainWord: string;
    imposterWord: string;
    source: 'custom';
  } | null {
    if (room.settings.category !== 'custom' || room.settings.customPairs.length === 0) {
      return null;
    }
    const picked = pickNonRepeatingPair(room.settings.customPairs, room.usedWords);
    if (!picked) return null;
    return {
      mainWord: picked.mainWord,
      imposterWord: picked.imposterWord,
      source: 'custom',
    };
  }

  submitClue(
    rawCode: string,
    playerId: string,
    token: string,
    rawText: string
  ): InternalRoom {
    const room = this.getRoomOrThrow(rawCode);
    const player = this.authenticatePlayer(room, playerId, token);
    if (room.phase !== 'playing') {
      throw new RoomError(400, 'Clues can only be submitted during an active round.');
    }

    const text = rawText.trim().replace(/\s+/g, ' ');
    if (!text) {
      throw new RoomError(400, 'Clue cannot be empty.');
    }
    if (text.length > 140) {
      throw new RoomError(400, 'Clue must be 140 characters or fewer.');
    }

    room.clues.push({
      id: crypto.randomUUID(),
      playerId: player.id,
      playerName: player.name,
      text,
      timestamp: Date.now(),
    });
    room.updatedAt = Date.now();
    return room;
  }

  revealRound(rawCode: string, playerId: string, token: string): InternalRoom {
    const room = this.getRoomOrThrow(rawCode);
    const caller = this.authenticatePlayer(room, playerId, token);
    if (!caller.isHost) {
      throw new RoomError(403, 'Only the host can reveal the round results.');
    }
    if (room.phase !== 'playing') {
      throw new RoomError(400, 'No active round to reveal.');
    }

    room.phase = 'reveal';
    room.updatedAt = Date.now();
    return room;
  }

  backToLobby(rawCode: string, playerId: string, token: string): InternalRoom {
    const room = this.getRoomOrThrow(rawCode);
    const caller = this.authenticatePlayer(room, playerId, token);
    if (!caller.isHost) {
      throw new RoomError(403, 'Only the host can return the room to lobby.');
    }

    room.phase = 'lobby';
    room.assignments = {};
    room.imposterIds = [];
    room.currentPair = null;
    room.clues = [];
    room.roundStartedAt = null;
    room.roundEndsAt = null;
    room.updatedAt = Date.now();
    return room;
  }

  setPlayerConnection(
    rawCode: string,
    playerId: string,
    token: string,
    connected: boolean
  ): InternalRoom | null {
    const code = normalizeRoomCode(rawCode);
    const room = this.rooms.get(code);
    if (!room) return null;
    const player = room.players.find((p) => p.id === playerId && p.token === token);
    if (!player) return null;
    player.connected = connected;
    room.updatedAt = Date.now();
    return room;
  }

  leaveRoom(rawCode: string, playerId: string, token: string): InternalRoom | null {
    const code = normalizeRoomCode(rawCode);
    const room = this.rooms.get(code);
    if (!room) return null;
    const idx = room.players.findIndex((p) => p.id === playerId && p.token === token);
    if (idx === -1) return null;

    const wasHost = room.players[idx].isHost;
    room.players.splice(idx, 1);

    if (room.players.length === 0) {
      this.rooms.delete(code);
      return null;
    }

    if (wasHost) {
      const nextHost = room.players.find((p) => p.connected) ?? room.players[0];
      nextHost.isHost = true;
    }

    room.updatedAt = Date.now();
    return room;
  }

  toPublicState(room: InternalRoom, viewerPlayerId: string): PublicRoomState {
    const publicPlayers: Player[] = room.players.map(
      ({ id, name, isHost, connected, joinedAt }) => ({
        id,
        name,
        isHost,
        connected,
        joinedAt,
      })
    );

    const isPlayingOrReveal = room.phase === 'playing' || room.phase === 'reveal';
    const myWord = isPlayingOrReveal
      ? room.assignments[viewerPlayerId] ?? null
      : null;

    const revealData =
      room.phase === 'reveal' && room.currentPair
        ? {
            mainWord: room.currentPair.mainWord,
            imposterWord: room.currentPair.imposterWord,
            imposterIds: [...room.imposterIds],
            imposterNames: room.imposterIds.map(
              (id) => room.players.find((p) => p.id === id)?.name ?? 'Player'
            ),
            source: room.currentPair.source,
          }
        : null;

    return {
      code: room.code,
      phase: room.phase,
      roundNumber: room.roundNumber,
      settings: { ...room.settings },
      players: publicPlayers,
      clues: [...room.clues],
      roundStartedAt: room.roundStartedAt,
      roundEndsAt: room.roundEndsAt,
      myWord,
      wordSource: isPlayingOrReveal ? room.currentPair?.source ?? null : null,
      revealData,
    };
  }

  private pruneOldRooms() {
    const cutoff = Date.now() - 6 * 60 * 60 * 1000;
    for (const [code, room] of this.rooms.entries()) {
      if (room.updatedAt < cutoff) {
        this.rooms.delete(code);
      }
    }
  }
}
