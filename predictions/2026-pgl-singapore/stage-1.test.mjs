// Hindsight only: never load these results into the pre-stage model.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { toCard, score } from '../../skills/cs2-major-pickem/scripts/swiss.mjs';

test('Singapore Stage 1: exactly 3 middle hits, 10 slots, no alternate in the snapshot passed', () => {
  const input = JSON.parse(readFileSync(new URL('stage-1-input.json', import.meta.url)));
  const names = input.teams.map(t => t.name);
  // HLTV event 9303, frozen labels: PARIVISION = PVISION, BC.Game = GOSH.
  const result = toCard(names, [
    ['Ninjas in Pyjamas', 'FlyQuest'],
    ['PVISION', 'Eternal Fire', 'Liquid', '100 Thieves', 'Lynn Vision', 'Imperial'],
    ['GOSH', 'DENDELE'],
  ]);
  const picks = toCard(names, input.cards['final card']);
  assert.deepEqual(picks.map((mask,i) => names.filter((_,j) => (mask & result[i]) & (1 << j))),
    [[], ['PVISION', 'Liquid', 'Eternal Fire'], []]);
  assert.equal(score(picks, result), 3);
  const total = Object.values(input.cards).map(card => score(toCard(names, card), result));
  assert.equal(total.length, 10);
  assert.equal(Math.max(...total), 4);
});
