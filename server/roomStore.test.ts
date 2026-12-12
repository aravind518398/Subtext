import test from 'node:test';
import assert from 'node:assert/strict';
import { RoomError, RoomStore } from './roomStore';

test('room creation, joining, host-only settings, and stealth word distribution', () => {
  const store = new RoomStore();
  const { room, player: host } = store.createRoom('Alice');
  assert.equal(room.players.length, 1);
  assert.equal(host.isHost, true);

  const { player: bob } = store.joinRoom(room.code, 'Bob');
  const { player: charlie } = store.joinRoom(room.code, 'Charlie');
  assert.equal(room.players.length, 3);

  assert.throws(
    () => store.updateSettings(room.code, bob.id, bob.token, { category: 'tech' }),
    (err: unknown) => err instanceof RoomError && err.status === 403
  );

  store.updateSettings(room.code, host.id, host.token, {
    category: 'tech',
    roundTimerSeconds: 120,
  });
  assert.equal(room.settings.category, 'tech');

  store.startRoundWithPair(room.code, host.id, host.token, {
    mainWord: 'Keyboard',
    imposterWord: 'Trackpad',
    source: 'dictionary',
  });

  const hostView = store.toPublicState(room, host.id);
  const bobView = store.toPublicState(room, bob.id);
  const charlieView = store.toPublicState(room, charlie.id);

  assert.equal(hostView.revealData, null);
  assert.equal(bobView.revealData, null);
  assert.ok(hostView.myWord);
  assert.ok(bobView.myWord);
  assert.ok(charlieView.myWord);

  const words = [hostView.myWord, bobView.myWord, charlieView.myWord];
  assert.equal(words.filter((w) => w === 'Trackpad').length, 1);
  assert.equal(words.filter((w) => w === 'Keyboard').length, 2);

  store.submitClue(room.code, bob.id, bob.token, 'I use it every day at my desk.');
  assert.equal(store.toPublicState(room, host.id).clues.length, 1);

  store.revealRound(room.code, host.id, host.token);
  const revealView = store.toPublicState(room, bob.id);
  assert.equal(revealView.phase, 'reveal');
  assert.equal(revealView.revealData?.mainWord, 'Keyboard');
  assert.equal(revealView.revealData?.imposterWord, 'Trackpad');
  assert.equal(revealView.revealData?.imposterIds.length, 1);
});

test('host transfer when host leaves room', () => {
  const store = new RoomStore();
  const { room, player: host } = store.createRoom('Alice');
  const { player: bob } = store.joinRoom(room.code, 'Bob');

  store.leaveRoom(room.code, host.id, host.token);
  assert.equal(room.players.length, 1);
  assert.equal(room.players[0].id, bob.id);
  assert.equal(room.players[0].isHost, true);
});
