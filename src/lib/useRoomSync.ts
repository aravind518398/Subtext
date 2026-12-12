import { useEffect, useRef, useState } from 'react';
import type { PublicRoomState } from '../game/types';
import { fetchRoomApi, type AuthSession } from './api';

export function useRoomSync(
  session: AuthSession | null,
  onRoomUpdate: (room: PublicRoomState) => void,
  onSessionLost: (message: string) => void
) {
  const [connectionStatus, setConnectionStatus] = useState<
    'connecting' | 'connected' | 'reconnecting'
  >('connecting');

  const onUpdateRef = useRef(onRoomUpdate);
  const onLostRef = useRef(onSessionLost);
  onUpdateRef.current = onRoomUpdate;
  onLostRef.current = onSessionLost;

  useEffect(() => {
    if (!session) return;

    let closed = false;
    let ws: WebSocket | null = null;
    let sse: EventSource | null = null;
    let reconnectTimer: number | null = null;
    let attempt = 0;

    const handleIncomingState = (room: PublicRoomState) => {
      setConnectionStatus('connected');
      onUpdateRef.current(room);
    };

    const connectSseFallback = () => {
      if (closed) return;
      const params = new URLSearchParams({
        playerId: session.playerId,
        token: session.token,
      });
      sse = new EventSource(
        `/api/room/${encodeURIComponent(session.roomCode)}/events?${params.toString()}`
      );
      sse.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data) as {
            type?: string;
            room?: PublicRoomState;
          };
          if (msg.type === 'room:state' && msg.room) {
            handleIncomingState(msg.room);
          }
        } catch {
          // Ignore malformed event
        }
      };
      sse.onerror = () => {
        setConnectionStatus('reconnecting');
      };
    };

    const connectWs = () => {
      if (closed) return;
      setConnectionStatus(attempt === 0 ? 'connecting' : 'reconnecting');

      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const params = new URLSearchParams({
        code: session.roomCode,
        playerId: session.playerId,
        token: session.token,
      });
      const wsUrl = `${proto}//${window.location.host}/ws?${params.toString()}`;

      try {
        ws = new WebSocket(wsUrl);
      } catch {
        connectSseFallback();
        return;
      }

      ws.onopen = () => {
        attempt = 0;
        setConnectionStatus('connected');
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(String(event.data)) as {
            type?: string;
            room?: PublicRoomState;
          };
          if (msg.type === 'room:state' && msg.room) {
            handleIncomingState(msg.room);
          }
        } catch {
          // Ignore
        }
      };

      ws.onclose = async (ev) => {
        if (closed) return;
        if (ev.code === 1008) {
          onLostRef.current('Room closed or session expired.');
          return;
        }
        setConnectionStatus('reconnecting');
        attempt += 1;

        try {
          const res = await fetchRoomApi(session.roomCode, {
            playerId: session.playerId,
            token: session.token,
          });
          handleIncomingState(res.room);
        } catch {
          // Room might have disappeared
        }

        if (attempt >= 3 && !sse) {
          connectSseFallback();
          return;
        }

        const delay = Math.min(5000, 600 * Math.pow(1.5, attempt));
        reconnectTimer = window.setTimeout(connectWs, delay);
      };

      ws.onerror = () => {
        // Handled by onclose
      };
    };

    connectWs();

    return () => {
      closed = true;
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      if (ws) ws.close();
      if (sse) sse.close();
    };
  }, [session?.roomCode, session?.playerId, session?.token]);

  return { connectionStatus };
}
