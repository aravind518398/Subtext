import 'dotenv/config';
import express from 'express';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, WebSocket } from 'ws';
import { generateWordPair } from './server/geminiWords';
import { RoomError, RoomStore } from './server/roomStore';
import { normalizeRoomCode } from './src/game/rules';
import type { CategoryId } from './src/game/types';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const roomStore = new RoomStore();

interface RoomSubscriber {
  playerId: string;
  send: (payload: string) => void;
  close: () => void;
}

const roomSubscribers = new Map<string, Set<RoomSubscriber>>();

function subscribeToRoom(code: string, sub: RoomSubscriber): () => void {
  const key = normalizeRoomCode(code);
  let set = roomSubscribers.get(key);
  if (!set) {
    set = new Set();
    roomSubscribers.set(key, set);
  }
  set.add(sub);
  return () => {
    set?.delete(sub);
    if (set && set.size === 0) {
      roomSubscribers.delete(key);
    }
  };
}

function broadcastRoom(code: string) {
  const key = normalizeRoomCode(code);
  const subs = roomSubscribers.get(key);
  if (!subs || subs.size === 0) return;

  let room;
  try {
    room = roomStore.getRoomOrThrow(key);
  } catch {
    return;
  }

  for (const sub of subs) {
    try {
      const publicState = roomStore.toPublicState(room, sub.playerId);
      sub.send(JSON.stringify({ type: 'room:state', room: publicState }));
    } catch {
      // Ignore closed subscriber
    }
  }
}

function extractAuth(req: express.Request): { playerId: string; token: string } {
  const headerId = req.header('x-player-id');
  const headerToken = req.header('x-player-token');
  const body = (req.body ?? {}) as Record<string, unknown>;
  const playerId =
    typeof headerId === 'string' && headerId
      ? headerId
      : typeof body.playerId === 'string'
        ? body.playerId
        : '';
  const token =
    typeof headerToken === 'string' && headerToken
      ? headerToken
      : typeof body.token === 'string'
        ? body.token
        : '';
  return { playerId, token };
}

function handleRouteError(res: express.Response, err: unknown) {
  if (err instanceof RoomError) {
    res.status(err.status).json({ error: err.message });
    return;
  }
  console.error('Server route error:', err);
  res.status(500).json({ error: 'Internal server error.' });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '256kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/generate-words', async (req, res) => {
    try {
      const body = (req.body ?? {}) as {
        category?: CategoryId;
        customTopic?: string;
        excludeWords?: string[];
      };
      const category: CategoryId = body.category ?? 'everyday';
      const result = await generateWordPair({
        category,
        customTopic: typeof body.customTopic === 'string' ? body.customTopic : '',
        excludeWords: Array.isArray(body.excludeWords)
          ? body.excludeWords.filter((w): w is string => typeof w === 'string')
          : [],
      });
      res.json(result);
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.post('/api/room/create', (req, res) => {
    try {
      const playerName =
        typeof req.body?.playerName === 'string' ? req.body.playerName : '';
      const { room, player } = roomStore.createRoom(playerName);
      res.status(201).json({
        playerId: player.id,
        token: player.token,
        room: roomStore.toPublicState(room, player.id),
      });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.post('/api/room/join', (req, res) => {
    try {
      const code = typeof req.body?.code === 'string' ? req.body.code : '';
      const playerName =
        typeof req.body?.playerName === 'string' ? req.body.playerName : '';
      const { room, player } = roomStore.joinRoom(code, playerName);
      broadcastRoom(room.code);
      res.json({
        playerId: player.id,
        token: player.token,
        room: roomStore.toPublicState(room, player.id),
      });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.get('/api/room/:code', (req, res) => {
    try {
      const room = roomStore.getRoomOrThrow(req.params.code);
      const { playerId, token } = extractAuth(req);
      const queryId = typeof req.query.playerId === 'string' ? req.query.playerId : '';
      const queryToken = typeof req.query.token === 'string' ? req.query.token : '';
      const pid = playerId || queryId;
      const tok = token || queryToken;
      if (pid && tok) {
        roomStore.authenticatePlayer(room, pid, tok);
      }
      res.json({
        room: roomStore.toPublicState(room, pid),
      });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.post('/api/room/:code/settings', (req, res) => {
    try {
      const { playerId, token } = extractAuth(req);
      const room = roomStore.updateSettings(
        req.params.code,
        playerId,
        token,
        req.body?.settings ?? {}
      );
      broadcastRoom(room.code);
      res.json({ room: roomStore.toPublicState(room, playerId) });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.post('/api/room/:code/start', async (req, res) => {
    try {
      const { playerId, token } = extractAuth(req);
      const existing = roomStore.getRoomOrThrow(req.params.code);
      roomStore.authenticatePlayer(existing, playerId, token);

      const customPair = roomStore.pickCustomPairIfReady(existing);
      const pair =
        customPair ??
        (await generateWordPair({
          category: existing.settings.category,
          customTopic: existing.settings.customTopic,
          excludeWords: Array.from(existing.usedWords),
        }));

      const room = roomStore.startRoundWithPair(
        req.params.code,
        playerId,
        token,
        pair
      );
      broadcastRoom(room.code);
      res.json({ room: roomStore.toPublicState(room, playerId) });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.post('/api/room/:code/clue', (req, res) => {
    try {
      const { playerId, token } = extractAuth(req);
      const text = typeof req.body?.text === 'string' ? req.body.text : '';
      const room = roomStore.submitClue(req.params.code, playerId, token, text);
      broadcastRoom(room.code);
      res.json({ room: roomStore.toPublicState(room, playerId) });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.post('/api/room/:code/reveal', (req, res) => {
    try {
      const { playerId, token } = extractAuth(req);
      const room = roomStore.revealRound(req.params.code, playerId, token);
      broadcastRoom(room.code);
      res.json({ room: roomStore.toPublicState(room, playerId) });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.post('/api/room/:code/back-to-lobby', (req, res) => {
    try {
      const { playerId, token } = extractAuth(req);
      const room = roomStore.backToLobby(req.params.code, playerId, token);
      broadcastRoom(room.code);
      res.json({ room: roomStore.toPublicState(room, playerId) });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.post('/api/room/:code/leave', (req, res) => {
    try {
      const { playerId, token } = extractAuth(req);
      const room = roomStore.leaveRoom(req.params.code, playerId, token);
      if (room) {
        broadcastRoom(room.code);
      }
      res.json({ ok: true });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  app.get('/api/room/:code/events', (req, res) => {
    const code = normalizeRoomCode(req.params.code);
    const playerId = typeof req.query.playerId === 'string' ? req.query.playerId : '';
    const token = typeof req.query.token === 'string' ? req.query.token : '';

    try {
      const room = roomStore.getRoomOrThrow(code);
      roomStore.authenticatePlayer(room, playerId, token);
      roomStore.setPlayerConnection(code, playerId, token, true);

      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders();

      const sendSse = (payload: string) => {
        res.write(`data: ${payload}\n\n`);
      };

      const unsubscribe = subscribeToRoom(code, {
        playerId,
        send: sendSse,
        close: () => res.end(),
      });

      sendSse(
        JSON.stringify({
          type: 'room:state',
          room: roomStore.toPublicState(room, playerId),
        })
      );
      broadcastRoom(code);

      const keepAlive = setInterval(() => {
        res.write(': ping\n\n');
      }, 20000);

      req.on('close', () => {
        clearInterval(keepAlive);
        unsubscribe();
      });
    } catch (err) {
      handleRouteError(res, err);
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws: WebSocket, req) => {
    const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);
    const code = normalizeRoomCode(url.searchParams.get('code') ?? '');
    const playerId = url.searchParams.get('playerId') ?? '';
    const token = url.searchParams.get('token') ?? '';

    try {
      const room = roomStore.getRoomOrThrow(code);
      roomStore.authenticatePlayer(room, playerId, token);
      roomStore.setPlayerConnection(code, playerId, token, true);

      const unsubscribe = subscribeToRoom(code, {
        playerId,
        send: (payload) => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(payload);
          }
        },
        close: () => ws.close(),
      });

      ws.send(
        JSON.stringify({
          type: 'room:state',
          room: roomStore.toPublicState(room, playerId),
        })
      );
      broadcastRoom(code);

      ws.on('close', () => {
        unsubscribe();
        const updated = roomStore.setPlayerConnection(code, playerId, token, false);
        if (updated) {
          broadcastRoom(code);
        }
      });
    } catch {
      ws.close(1008, 'Unauthorized');
    }
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Subtext server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
