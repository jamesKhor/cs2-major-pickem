import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { preflight } from './stage.mjs';
import { forecast, robustIndex } from './swiss.mjs';

const now = Date.parse('2030-01-01T03:00:00Z');
const field = Array.from({ length: 16 }, (_, i) => 'T' + (i + 1));
const card = {
  key: 'example-2030/swiss-2', revision: 1, profile: 'swiss-262-5',
  field, aliases: { 'Team One': 'T1' },
  picks: [['Team One', 'T2'], field.slice(2, 8), ['T15','T16']],
  createdAt: '2030-01-01T02:56:00Z', dataCutoff: '2030-01-01T02:55:00Z',
  rulesVerified: true, fieldVerified: true, state: 'draft', reminders: true,
};
const window = {
  key: card.key, source: 'in-game', checkedAt: '2030-01-01T10:59:00+08:00',
  open: true, lock: '2030-01-02T12:00:00+08:00', firstMatch: '2030-01-02T04:15:00Z',
};
const check = (c = {}, w = {}, at = now) => preflight({ ...card, ...c, window: { ...window, ...w } }, at);

test('open window produces a plan, not a save or tick; normalize to UTC', () => {
  const r = check();
  assert.equal(r.status, 'ready-for-player');
  assert.equal(r.state, 'draft');
  assert.deepEqual(r.planUTC, ['2030-01-01T03:00:00.000Z', '2030-01-01T04:00:00.000Z', '2030-01-02T01:00:00.000Z']);
  assert.deepEqual(check({ reminders: false }).planUTC, []);
  assert.deepEqual(check({ sent: ['open', '24h'] }).planUTC, ['2030-01-02T01:00:00.000Z']);
  assert.deepEqual(check({ sent: ['open', '24h', '3h'] }).planUTC, []);
});

test('a playoff date cannot unlock Swiss, and schedule alone is not a lock', () => {
  for (const w of [{ key: 'example-2030/playoffs' }, { source: 'organizer' },
    { checkedAt: '2030-01-01T02:00:00Z' }, { open: false }, { lock: null },
    { firstMatch: '2030-01-01T03:45:00Z' }]) {
    assert.equal(check({}, w).status, 'recheck');
    assert.deepEqual(check({}, w).planUTC, []);
  }
  for (const c of [{ fieldVerified: false }, { rulesVerified: false }, { profile: 'future' }])
    assert.equal(check(c).status, 'recheck');
});

test('reject ambiguous dates, stale forecasts and lookahead; never send at lock', () => {
  for (const lock of ['2030-01-02T12:00:00', '2030-02-30T12:00:00Z', 'not-a-date'])
    assert.throws(() => check({}, { lock }), /timestamp/);
  assert.throws(() => check({ dataCutoff: '2030-01-01T02:57:00Z' }), /cutoff/);
  const t = Date.parse(window.lock);
  assert.equal(check({}, {}, t).status, 'audit-only');
  assert.equal(check({}, {}, t + 1000).planUTC.length, 0);
  assert.equal(check({ createdAt: window.lock }, {}, t).classification, 'counterfactual');
});

test('late opens do not backfill past reminders or pile on at the boundary', () => {
  const at = Date.parse(window.lock) - 2 * 3600000;
  const w = { checkedAt: new Date(at).toISOString() };
  const late = check({}, w, at).planUTC;
  assert.deepEqual(late, [w.checkedAt, '2030-01-02T03:30:00.000Z']);
  assert.deepEqual(check({ sent: ['open', 'final'] }, w, at).planUTC, []);
  const near = Date.parse(window.lock) - 5 * 60000;
  assert.equal(check({}, { checkedAt: new Date(near).toISOString() }, near).planUTC.length, 1);
});

test('explicit stop or reported save silences all prompts; never promote a report to verification', () => {
  for (const state of ['opted-out', 'saved-reported', 'saved-verified']) {
    assert.deepEqual(check({ state }).planUTC, []);
    assert.equal(check({ state }).state, state);
    assert.equal(check({ state }, { open: false }).status, 'stopped');
    assert.equal(preflight({ key: card.key, state }, now).status, 'stopped');
  }
  assert.throws(() => check({ state: 'yes' }), /state/);
});

test('normalize by event ID, not logos: aliases never create extra slots or revisions', () => {
  const picks = [['T2','T1'], field.slice(2,8).reverse(), ['T16','T15']];
  assert.equal(check().id, check({ picks }).id);
  assert.notEqual(check().id, check({ revision: 2 }).id);
  assert.notEqual(check().id, check({ picks: [picks[0], picks[1], ['T14','T16']] }).id);
  assert.throws(() => check({ aliases: { T2: 'T1' } }), /alias/);
  assert.throws(() => check({ picks: [['T1','Team One'], picks[1], picks[2]] }), /duplicate/);
  assert.throws(() => check({ field: [...field, 'T17'] }), /field/);
  assert.throws(() => check({ picks: [picks[0], picks[1], ['T14']] }), /2\/6\/2/);
});

test('timing changes replace old plans, never replay an already sent milestone', () => {
  const r = check({ sent: ['open', '24h'], revision: 2 }, { lock: '2030-01-02T03:00:00Z' });
  assert.deepEqual(r.tags, ['3h']);
  assert.deepEqual(r.planUTC, ['2030-01-02T00:00:00.000Z']);
  assert.equal(check({ sent: ['open', '24h', '3h'] }, { lock: '2030-01-02T03:00:00Z' }).planUTC.length, 0);
});

test('one playoff plan, all seven slots, no champion outside the selected path', () => {
  const key = 'example-2030/playoffs';
  const p = { key, profile: 'playoff-421', field: field.slice(0,8), picks: ['T1','T4','T2','T3','T1','T2','T1'] };
  assert.equal(check(p, { key }).status, 'ready-for-player');
  assert.throws(() => check({ ...p, picks: [...p.picks.slice(0,6),'T8'] }, { key }), /bracket/);
  assert.throws(() => check({ ...p, picks: p.picks.slice(0,4) }, { key }), /bracket/);
});

test('scenario floor breaks near ties only, never a large aggregate loss', () => {
  const rates = [[.50,.30], [.396,.396], [.393,.393]];
  assert.equal(robustIndex(rates), 1);
  assert.equal(robustIndex([rates[0], rates[2]]), 0);
  assert.equal(robustIndex([[.4,.4], [.4,.4]]), 0);
});

test('the robust finalist is selected on training only; evaluation draw count cannot change it', () => {
  const input = {
    teams: field.map((name,i) => ({ name, hltv: i+1, vrs: i+1 })),
    allBo3: false, openers: Array.from({ length: 8 }, () => [2,2]),
    scenarios: [0,1].map(i => ({ name: 's'+i, marketWeight: i, formWeight: 1, bo3Scale: 1.3,
      teamNoise: 0.1, strengthScale: 1 })),
  };
  const a = forecast(input, 100, 100), b = forecast(input, 100, 200);
  assert.deepEqual(a.sensitivity.challenger.card, b.sensitivity.challenger.card);
  assert.equal(a.sensitivity.delta, a.sensitivity.challenger.pass - a.cards[0].pass);
  assert.equal(a.sensitivity.floor, Math.min(...Object.values(a.sensitivity.challenger.byScenario)));
  assert.equal(typeof a.sensitivity.leadFlips, 'boolean');
  const risk = a.cards[0].noExtreme;
  assert.ok(risk >= 0 && risk <= a.cards[0].doubleFail);
  assert.equal(a.cards[0].passGivenNoExtreme === null, risk === 0);
  if (risk > 0) assert.ok(a.cards[0].passGivenNoExtreme >= 0 && a.cards[0].passGivenNoExtreme <= 1);
});

test('the skill distinguishes prediction quality, player credit and separate playoff rules', () => {
  const skill = readFileSync(new URL('../SKILL.md', import.meta.url), 'utf8');
  for (const phrase of ['saved-reported', 'counterfactual', 'audit-only', 'stage.mjs', 'sensitivity', 'planUTC'])
    assert.ok(skill.includes(phrase), phrase);
  assert.doesNotMatch(skill, /Every prediction or audit must include pass-threshold math/);
});
