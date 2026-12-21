import test from 'node:test';
import assert from 'node:assert/strict';
import {
  summarizeCompletedMatch,
  upsertMatchRecord,
  removeMatchRecord,
  computeLibraryStats
} from '../src/engine/match-stats.js';
import { createWordPool } from '../src/services/word-pool.js';
import { PACKS, WORDS } from '../words.js';

test('summarizeCompletedMatch handles classic win, round win, draw, and early stop', () => {
  const classicWin = {
    gameId: 'g-1',
    phase: 'finished',
    mode: 'classic',
    playStyle: 'teams',
    targetScore: 30,
    createdAt: '2026-12-17T20:00:00.000Z',
    teams: [
      { name: 'Мандарины', players: ['Аня', 'Саша'], color: '#c93838', score: 31, turns: 4 },
      { name: 'Хлопушки', players: ['Дима', 'Катя'], color: '#2e6b3e', score: 26, turns: 4 }
    ],
    turnHistory: [
      { teamIndex: 0, teamName: 'Мандарины', correct: 7, skipped: 1, net: 6, words: new Array(8).fill({}) },
      { teamIndex: 1, teamName: 'Хлопушки', correct: 5, skipped: 0, net: 5, words: new Array(5).fill({}) }
    ]
  };
  const s1 = summarizeCompletedMatch(classicWin, '2026-12-17T20:15:00.000Z');
  assert.equal(s1.winnerName, 'Мандарины');
  assert.equal(s1.winnerIndex, 0);
  assert.equal(s1.isDraw, false);
  assert.equal(s1.stoppedEarly, false);
  assert.equal(s1.totalGuessed, 12);
  assert.equal(s1.totalWords, 13);
  assert.deepEqual(s1.bestTurn, { teamName: 'Мандарины', net: 6, correct: 7 });
  assert.equal(s1.durationMs, 15 * 60 * 1000);

  const roundWin = {
    gameId: 'g-2',
    phase: 'roundFinished',
    mode: 'custom',
    scoreMode: 'round',
    roundCount: 3,
    teams: [
      { name: 'А', players: ['1', '2'], score: 10, turns: 2 },
      { name: 'Б', players: ['3', '4'], score: 8, turns: 2 }
    ],
    roundHistory: [{ winnerIndex: 1 }, { winnerIndex: 1 }, { winnerIndex: 0 }],
    turnHistory: []
  };
  const s2 = summarizeCompletedMatch(roundWin);
  assert.equal(s2.scoreMode, 'round');
  assert.equal(s2.winnerIndex, 1);
  assert.equal(s2.teams[1].score, 2);

  const drawMatch = {
    gameId: 'g-3',
    phase: 'drawFinished',
    mode: 'classic',
    drawAccepted: true,
    targetScore: 30,
    teams: [{ name: 'А', score: 30 }, { name: 'Б', score: 30 }],
    turnHistory: []
  };
  const s3 = summarizeCompletedMatch(drawMatch);
  assert.equal(s3.isDraw, true);
  assert.equal(s3.winnerIndex, null);
  assert.equal(s3.winnerName, null);

  const stoppedMatch = {
    gameId: 'g-4',
    phase: 'stopped',
    mode: 'classic',
    targetScore: 30,
    teams: [{ name: 'А', score: 9 }, { name: 'Б', score: 4 }],
    turnHistory: []
  };
  const s4 = summarizeCompletedMatch(stoppedMatch);
  assert.equal(s4.stoppedEarly, true);
});

test('upsertMatchRecord deduplicates by gameId and removeMatchRecord deletes cleanly', () => {
  const rec1 = { gameId: 'id-1', winnerName: 'А', totalGuessed: 10, bestTurn: { net: 5 } };
  const rec2 = { gameId: 'id-2', winnerName: 'Б', totalGuessed: 12, bestTurn: { net: 7 } };

  let list = upsertMatchRecord([], rec1);
  list = upsertMatchRecord(list, rec2);
  assert.equal(list.length, 2);
  assert.equal(list[0].gameId, 'id-2');

  // Re-recording the same gameId updates without duplicating
  list = upsertMatchRecord(list, { ...rec1, totalGuessed: 14 });
  assert.equal(list.length, 2);
  assert.equal(list[0].gameId, 'id-1');
  assert.equal(list[0].totalGuessed, 14);

  list = removeMatchRecord(list, 'id-2');
  assert.deepEqual(list.map(x => x.gameId), ['id-1']);
});

test('computeLibraryStats excludes draws and stopped games from victory leaderboard', () => {
  const stats = computeLibraryStats([
    { gameId: '1', winnerName: 'Мандарины', winnerIndex: 0, isDraw: false, stoppedEarly: false, totalGuessed: 20, totalWords: 22, bestTurn: { net: 6 }, teams: [{ name: 'Мандарины', color: '#c93838' }] },
    { gameId: '2', winnerName: 'Мандарины', winnerIndex: 0, isDraw: false, stoppedEarly: false, totalGuessed: 18, totalWords: 20, bestTurn: { net: 9 }, teams: [{ name: 'Мандарины', color: '#c93838' }] },
    { gameId: '3', winnerName: null, winnerIndex: null, isDraw: true, stoppedEarly: false, totalGuessed: 15, totalWords: 17, bestTurn: { net: 5 }, teams: [] },
    { gameId: '4', winnerName: 'Хлопушки', winnerIndex: 0, isDraw: false, stoppedEarly: true, totalGuessed: 5, totalWords: 6, bestTurn: { net: 3 }, teams: [] }
  ]);
  assert.equal(stats.totalRecorded, 4);
  assert.equal(stats.totalCompleted, 3);
  assert.equal(stats.draws, 1);
  assert.equal(stats.totalGuessed, 58);
  assert.equal(stats.bestTurn.net, 9);
  assert.deepEqual(stats.leaders, [{ name: 'Мандарины', wins: 2, color: '#c93838' }]);
});

test('wordPool.getBreakdown accurately tracks non-adult, 18+, and seen deduction per category', () => {
  const pool = createWordPool(WORDS);
  const full = pool.getBreakdown(PACKS, 'mixed');
  const adultPack = PACKS.find(p => p.optIn);
  const normalWord = WORDS.find(w => w.category !== adultPack.id);
  const adultWord = WORDS.find(w => w.category === adultPack.id);

  assert.equal(full.freshPlayable, full.totalPlayable);
  assert.equal(full.totalPlayable + full.adultTotal, WORDS.filter(w => !/\s/u.test(w.text)).length);
  assert.equal(full.usedPlayable, 0);

  pool.markSeen(normalWord.family);
  pool.markSeen(adultWord.family);

  const after = pool.getBreakdown(PACKS, 'mixed');
  const expectedNormalDrop = WORDS.filter(w => !/\s/u.test(w.text) && w.category !== adultPack.id && w.family === normalWord.family).length;
  const expectedAdultDrop = WORDS.filter(w => !/\s/u.test(w.text) && w.category === adultPack.id && w.family === adultWord.family).length;
  assert.equal(after.usedPlayable, expectedNormalDrop);
  assert.equal(after.freshPlayable, full.totalPlayable - expectedNormalDrop);
  assert.equal(after.adultUsed, expectedAdultDrop);
  assert.equal(after.freshPlayable, pool.countFresh({ mode: 'classic', categories: [] }));

  const hardOnly = pool.getBreakdown(PACKS, 'hard');
  assert.equal(hardOnly.totalPlayable, WORDS.filter(w => !/\s/u.test(w.text) && w.category !== adultPack.id && w.difficulty === 'hard').length);
});
