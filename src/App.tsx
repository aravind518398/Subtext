import { useCallback, useEffect, useRef, useState } from 'react';
import { HomeScreen, type PassAndPlayConfig } from './components/HomeScreen';
import { OnlineLobbyScreen } from './components/OnlineLobbyScreen';
import { OnlineRevealScreen } from './components/OnlineRevealScreen';
import { OnlineRoundScreen } from './components/OnlineRoundScreen';
import { PassAndPlayFlow, type LocalRoundState } from './components/PassAndPlayFlow';
import { RulesModal } from './components/RulesModal';
import { ToastBanner } from './components/ToastBanner';
import { TopBar } from './components/TopBar';
import { STATIC_DICTIONARY } from './game/dictionary';
import {
  assignRolesAndWords,
  normalizeRoomCode,
  pickNonRepeatingPair,
} from './game/rules';
import type { PublicRoomState, RoomSettings } from './game/types';
import {
  backToLobbyApi,
  createRoomApi,
  fetchRoomApi,
  generateWordsApi,
  joinRoomApi,
  leaveRoomApi,
  revealRoundApi,
  startRoundApi,
  submitClueApi,
  updateSettingsApi,
  type AuthSession,
} from './lib/api';
import { soundEngine } from './lib/sound';
import { useTheme } from './lib/theme';
import { useRoomSync } from './lib/useRoomSync';

const SESSION_STORAGE_KEY = 'subtext_online_session';

function loadSavedSession(): AuthSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AuthSession>;
    if (
      typeof parsed.roomCode === 'string' &&
      typeof parsed.playerId === 'string' &&
      typeof parsed.token === 'string' &&
      typeof parsed.playerName === 'string'
    ) {
      return parsed as AuthSession;
    }
  } catch {
    // Ignore
  }
  return null;
}

function saveSession(session: AuthSession | null) {
  if (typeof window === 'undefined') return;
  try {
    if (session) {
      window.sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    } else {
      window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
    }
  } catch {
    // Ignore
  }
}

export default function App() {
  const { theme, toggleTheme } = useTheme();
  const [muted, setMuted] = useState(() => soundEngine.isMuted());
  const [rulesOpen, setRulesOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [invitedRoomCode, setInvitedRoomCode] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const params = new URLSearchParams(window.location.search);
    const code = normalizeRoomCode(params.get('room') ?? '');
    return code.length >= 4 ? code : null;
  });

  const [session, setSession] = useState<AuthSession | null>(() => loadSavedSession());
  const [room, setRoom] = useState<PublicRoomState | null>(null);
  const prevPlayerCountRef = useRef<number>(0);
  const prevPhaseRef = useRef<string | null>(null);

  const [ppConfig, setPpConfig] = useState<PassAndPlayConfig | null>(null);
  const [localRound, setLocalRound] = useState<LocalRoundState | null>(null);
  const localUsedWordsRef = useRef<Set<string>>(new Set());

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 2600);
  }, []);

  const handleToggleMute = useCallback(() => {
    const next = !muted;
    soundEngine.setMuted(next);
    setMuted(next);
    if (!next) {
      soundEngine.playToggle(true);
    }
  }, [muted]);

  useEffect(() => {
    if (!session || room) return;
    let active = true;
    fetchRoomApi(session.roomCode, {
      playerId: session.playerId,
      token: session.token,
    })
      .then((res) => {
        if (!active) return;
        setRoom(res.room);
        prevPlayerCountRef.current = res.room.players.length;
        prevPhaseRef.current = res.room.phase;
      })
      .catch(() => {
        if (!active) return;
        saveSession(null);
        setSession(null);
        setRoom(null);
      });
    return () => {
      active = false;
    };
  }, [session, room]);

  const handleRoomUpdate = useCallback((nextRoom: PublicRoomState) => {
    if (
      prevPlayerCountRef.current > 0 &&
      nextRoom.players.length > prevPlayerCountRef.current
    ) {
      soundEngine.playPlayerJoined();
    }
    if (prevPhaseRef.current === 'lobby' && nextRoom.phase === 'playing') {
      soundEngine.playRoundStart();
    }
    prevPlayerCountRef.current = nextRoom.players.length;
    prevPhaseRef.current = nextRoom.phase;
    setRoom(nextRoom);
  }, []);

  const handleSessionLost = useCallback((message: string) => {
    saveSession(null);
    setSession(null);
    setRoom(null);
    setErrorMessage(message);
  }, []);

  const { connectionStatus } = useRoomSync(session, handleRoomUpdate, handleSessionLost);

  const dealPassAndPlayRound = useCallback(
    async (config: PassAndPlayConfig, nextRoundNum: number) => {
      setLoading(true);
      setErrorMessage(null);
      try {
        let pair: {
          mainWord: string;
          imposterWord: string;
          source: 'gemini' | 'dictionary' | 'custom';
        } | null = null;

        if (config.category === 'custom' && config.customPairs.length > 0) {
          const picked = pickNonRepeatingPair(
            config.customPairs,
            localUsedWordsRef.current
          );
          if (picked) {
            pair = { ...picked, source: 'custom' };
          }
        }

        if (!pair) {
          try {
            const generated = await generateWordsApi({
              category: config.category,
              customTopic: config.customTopic,
              excludeWords: Array.from(localUsedWordsRef.current),
            });
            pair = generated;
          } catch {
            const dictKey =
              config.category === 'custom' ? 'everyday' : config.category;
            const pool = STATIC_DICTIONARY[dictKey] ?? STATIC_DICTIONARY.everyday;
            const picked = pickNonRepeatingPair(pool, localUsedWordsRef.current) ?? pool[0];
            pair = {
              mainWord: picked.mainWord,
              imposterWord: picked.imposterWord,
              source: 'dictionary',
            };
          }
        }

        localUsedWordsRef.current.add(pair.mainWord.trim().toLowerCase());
        localUsedWordsRef.current.add(pair.imposterWord.trim().toLowerCase());

        const { assignments, imposterIds } = assignRolesAndWords(
          config.players,
          config.imposterCount,
          pair
        );

        setPpConfig(config);
        setLocalRound({
          roundNumber: nextRoundNum,
          players: config.players,
          assignments,
          imposterIds,
          mainWord: pair.mainWord,
          imposterWord: pair.imposterWord,
          source: pair.source,
          roundTimerSeconds: config.roundTimerSeconds,
        });
      } finally {
        setLoading(false);
      }
    },
    []
  );

  const autostartHandledRef = useRef(false);
  useEffect(() => {
    if (autostartHandledRef.current || typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1' && !session && !localRound) {
      autostartHandledRef.current = true;
      dealPassAndPlayRound(
        {
          players: [
            { id: 'demo-1', name: 'Alice' },
            { id: 'demo-2', name: 'Bob' },
            { id: 'demo-3', name: 'Charlie' },
            { id: 'demo-4', name: 'Dana' },
          ],
          category: 'everyday',
          customTopic: '',
          customPairs: [],
          imposterCount: 1,
          roundTimerSeconds: 180,
        },
        1
      );
    }
  }, [session, localRound, dealPassAndPlayRound]);

  useEffect(() => {
    let state = 'home';
    if (localRound) {
      state = 'pass_and_play';
    } else if (room) {
      state =
        room.phase === 'lobby'
          ? 'online_lobby'
          : room.phase === 'playing'
            ? 'online_playing'
            : 'online_reveal';
    }
    document.body.dataset.state = state;
  }, [localRound, room]);

  const handleCreateOnlineRoom = async (playerName: string) => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const res = await createRoomApi(playerName);
      const nextSession: AuthSession = {
        roomCode: res.room.code,
        playerId: res.playerId,
        token: res.token,
        playerName,
      };
      saveSession(nextSession);
      prevPlayerCountRef.current = res.room.players.length;
      prevPhaseRef.current = res.room.phase;
      setSession(nextSession);
      setRoom(res.room);
      setInvitedRoomCode(null);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to create room.');
    } finally {
      setLoading(false);
    }
  };

  const handleJoinOnlineRoom = async (code: string, playerName: string) => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const res = await joinRoomApi(code, playerName);
      const nextSession: AuthSession = {
        roomCode: res.room.code,
        playerId: res.playerId,
        token: res.token,
        playerName,
      };
      saveSession(nextSession);
      prevPlayerCountRef.current = res.room.players.length;
      prevPhaseRef.current = res.room.phase;
      setSession(nextSession);
      setRoom(res.room);
      setInvitedRoomCode(null);

      const url = new URL(window.location.href);
      if (url.searchParams.has('room')) {
        url.searchParams.delete('room');
        window.history.replaceState({}, '', url.toString());
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to join room.');
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateSettings = async (partial: Partial<RoomSettings>) => {
    if (!session) return;
    setErrorMessage(null);
    try {
      const res = await updateSettingsApi(session, partial);
      setRoom(res.room);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to update settings.');
    }
  };

  const handleStartOnlineRound = async () => {
    if (!session) return;
    setLoading(true);
    setErrorMessage(null);
    try {
      const res = await startRoundApi(session);
      setRoom(res.room);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to start round.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitClue = async (text: string) => {
    if (!session) return;
    setErrorMessage(null);
    try {
      const res = await submitClueApi(session, text);
      setRoom(res.room);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not send clue.');
    }
  };

  const handleRevealOnlineResults = async () => {
    if (!session) return;
    setLoading(true);
    setErrorMessage(null);
    try {
      const res = await revealRoundApi(session);
      setRoom(res.room);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not reveal results.');
    } finally {
      setLoading(false);
    }
  };

  const handleBackToLobby = async () => {
    if (!session) return;
    setLoading(true);
    setErrorMessage(null);
    try {
      const res = await backToLobbyApi(session);
      setRoom(res.room);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not return to lobby.');
    } finally {
      setLoading(false);
    }
  };

  const handleLeaveRoom = async () => {
    if (session) {
      try {
        await leaveRoomApi(session);
      } catch {
        // Ignore network errors when leaving
      }
    }
    saveSession(null);
    setSession(null);
    setRoom(null);
    setErrorMessage(null);
  };

  const handleLogoReset = () => {
    if (localRound) {
      setLocalRound(null);
      setPpConfig(null);
      localUsedWordsRef.current.clear();
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-zinc-50 text-zinc-950 dark:bg-[#09090b] dark:text-zinc-50 transition-colors duration-200">
      <TopBar
        theme={theme}
        onToggleTheme={toggleTheme}
        muted={muted}
        onToggleMute={handleToggleMute}
        onOpenRules={() => setRulesOpen(true)}
        onLogoClick={handleLogoReset}
      />

      {localRound ? (
        <PassAndPlayFlow
          round={localRound}
          loadingNext={loading}
          onPlayNextRound={async () => {
            if (!ppConfig) return;
            await dealPassAndPlayRound(ppConfig, localRound.roundNumber + 1);
          }}
          onExitToSetup={() => {
            setLocalRound(null);
            localUsedWordsRef.current.clear();
          }}
        />
      ) : room && session ? (
        room.phase === 'lobby' ? (
          <OnlineLobbyScreen
            room={room}
            myPlayerId={session.playerId}
            connectionStatus={connectionStatus}
            loading={loading}
            errorMessage={errorMessage}
            onUpdateSettings={handleUpdateSettings}
            onStartRound={handleStartOnlineRound}
            onLeaveRoom={handleLeaveRoom}
            onToast={showToast}
          />
        ) : room.phase === 'playing' ? (
          <OnlineRoundScreen
            room={room}
            myPlayerId={session.playerId}
            loading={loading}
            errorMessage={errorMessage}
            onSubmitClue={handleSubmitClue}
            onRevealResults={handleRevealOnlineResults}
          />
        ) : (
          <OnlineRevealScreen
            room={room}
            myPlayerId={session.playerId}
            loading={loading}
            onPlayNextRound={handleStartOnlineRound}
            onBackToLobby={handleBackToLobby}
          />
        )
      ) : (
        <HomeScreen
          invitedRoomCode={invitedRoomCode}
          onClearInvite={() => {
            setInvitedRoomCode(null);
            const url = new URL(window.location.href);
            url.searchParams.delete('room');
            window.history.replaceState({}, '', url.toString());
          }}
          onCreateOnlineRoom={handleCreateOnlineRoom}
          onJoinOnlineRoom={handleJoinOnlineRoom}
          onStartPassAndPlay={async (config) => {
            localUsedWordsRef.current.clear();
            await dealPassAndPlayRound(config, 1);
          }}
          loading={loading}
          errorMessage={errorMessage}
          onClearError={() => setErrorMessage(null)}
        />
      )}

      <RulesModal open={rulesOpen} onClose={() => setRulesOpen(false)} />
      <ToastBanner message={toast} />
    </div>
  );
}
