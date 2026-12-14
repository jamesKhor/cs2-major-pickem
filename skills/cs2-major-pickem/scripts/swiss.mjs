import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const sizes = [2, 6, 2];
const indices = Array.from({ length: 16 }, (_, i) => i);
const pop = new Uint8Array(1 << 16);
for (let i = 1; i < pop.length; i++) pop[i] = pop[i >>> 1] + (i & 1);
const latePairs = [
  '162534', '162435', '152634', '152436', '142635', '142536', '162345', '152346',
  '132645', '132546', '142356', '132456', '123645', '123546', '123456',
].map(r => r.match(/../g).map(p => [...p].map(n => Number(n) - 1)));

export function difficultyOrder(group, opponents, differential) {
  const points = Object.fromEntries(group.map(t => [t, opponents[t].reduce((s, o) => s + differential[o], 0)]));
  return group.sort((a, b) => points[b] - points[a] || a - b);
}

export function pairGroup(group, played, late) {
  const rematch = (a, b) => Boolean(played[a] & (1 << b));
  if (late) {
    const table = latePairs.map(row => row.map(([a, b]) => [group[a], group[b]]));
    return table.find(row => row.every(([a, b]) => !rematch(a, b))) ?? table[0];
  }
  function match(remaining) {
    if (!remaining.length) return [];
    const [a, ...rest] = remaining;
    for (let i = rest.length - 1; i >= 0; i--) {
      const b = rest[i];
      if (rematch(a, b)) continue;
      const tail = match(rest.filter(t => t !== b));
      if (tail) return [[a, b], ...tail];
    }
    return null;
  }
  return match(group) ?? group.slice(0, group.length / 2).map((a, i) => [a, group.at(-1 - i)]);
}

export function playStage(win, allBo3 = false) {
  const w = Array(16).fill(0), l = Array(16).fill(0), played = Array(16).fill(0);
  const opponents = indices.map(() => []);
  for (let r = 0; r < 5; r++) {
    const groups = new Map();
    const diff = w.map((v, i) => v - l[i]);
    let games = [];
    if (r === 0) games = indices.slice(0, 8).map(a => [a, a + 8]);
    else {
      for (const a of indices) {
        if (w[a] === 3 || l[a] === 3) continue;
        const group = groups.get(w[a]) ?? [];
        group.push(a);
        groups.set(w[a], group);
      }
      for (const group of groups.values()) {
        games.push(...pairGroup(difficultyOrder(group, opponents, diff), played, r >= 3));
      }
    }
    for (const [a, b] of games) {
      const bo3 = allBo3 || w[a] === 2 || l[a] === 2;
      const aWins = win(a, b, bo3, r);
      w[aWins ? a : b]++;
      l[aWins ? b : a]++;
      played[a] |= 1 << b;
      played[b] |= 1 << a;
      opponents[a].push(b);
      opponents[b].push(a);
    }
  }
  const buckets = [0, 0, 0];
  for (const t of indices) {
    const k = w[t] === 3 ? Number(l[t] > 0) : w[t] === 0 ? 2 : -1;
    if (k >= 0) buckets[k] |= 1 << t;
  }
  return buckets;
}

export function toCard(teams, buckets) {
  if (!Array.isArray(buckets) || buckets.length !== sizes.length ||
      !sizes.every((size, i) => Array.isArray(buckets[i]) && buckets[i].length === size)) {
    throw Error('Expected 2/6/2 picks');
  }
  const seen = new Set();
  return buckets.map(bucket => Array.from(bucket).reduce((mask, name) => {
    const t = teams.indexOf(name);
    if (t < 0 || seen.has(t)) throw Error(`Unknown or duplicate pick: ${name}`);
    seen.add(t);
    return mask | (1 << t);
  }, 0));
}

export function score([a, b, c], [x, y, z]) {
  return pop[a & x] + pop[b & y] + pop[c & z];
}

export function openingScoreUpperBound([sweep, , winless]) {
  const openerCollisions = mask => pop[(mask & 255) & (mask >>> 8)];
  return 10 - openerCollisions(sweep) - openerCollisions(winless);
}

const sigmoid = x => 1 / (1 + Math.exp(-x));
const logit = p => Math.log(p / (1 - p));

function rng(seed) {
  return () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let x = Math.imul(seed ^ seed >>> 15, seed | 1);
    x ^= x + Math.imul(x ^ x >>> 7, x | 61);
    return ((x ^ x >>> 14) >>> 0) / 4294967296;
  };
}

function simulate(input, scenario, count, seed) {
  const random = rng(seed);
  const { marketWeight, formWeight, bo3Scale, teamNoise, strengthScale } = scenario;
  const power = input.teams.map(({ hltv, vrs, form = 0 }) =>
    -0.72 * strengthScale * Math.log(Math.sqrt(hltv * vrs) / 25) + formWeight * form);
  const opener = input.openers.map(([a, b]) => logit(b / (a + b)));
  const openScale = input.allBo3 ? bo3Scale : 1;
  // Shrink opener residuals before transferring them to later opponents.
  for (let t = 0; t < 8; t++) {
    const change = marketWeight * (opener[t] / openScale - (power[t] - power[t + 8])) * 0.25;
    power[t] += change;
    power[t + 8] -= change;
  }
  if (!power.every(Number.isFinite)) throw Error('Scenario produced non-finite team strengths');
  const output = new Uint16Array(3 * count);
  for (let i = 0; i < count; i++) {
    const drift = indices.map(() => teamNoise * (random() + random() + random() + random() - 2) * Math.sqrt(3));
    const buckets = playStage((a, b, bo3, round) => {
      const scale = bo3 ? bo3Scale : 1;
      const raw = (power[a] - power[b]) * scale;
      const base = round === 0
        ? raw * (1 - marketWeight) + opener[a] * marketWeight + (input.vetoLogit?.[a] ?? 0) * formWeight
        : raw;
      const logOdds = base + scale * (drift[a] - drift[b]);
      if (!Number.isFinite(logOdds)) throw Error('Scenario produced non-finite match log odds');
      return random() < sigmoid(logOdds);
    }, input.allBo3);
    output.set(buckets, 3 * i);
  }
  return output;
}

function rates(trials) {
  const counts = sizes.map(() => indices.map(() => 0));
  for (let i = 0; i < trials.length; i++) {
    let mask = trials[i];
    while (mask) {
      const bit = mask & -mask;
      counts[i % 3][31 - Math.clz32(bit)]++;
      mask ^= bit;
    }
  }
  return counts.map(row => row.map(n => n / (trials.length / 3)));
}

function evaluate([a, b, c], trials, details = false) {
  let passes = 0, sum = 0, doubleSlide = 0, slidePass = 0, doubleFail = 0, failPass = 0;
  let noExtreme = 0, noExtremePass = 0;
  const histogram = Array(11).fill(0);
  for (let i = 0; i < trials.length; i += 3) {
    const sweeps = pop[a & trials[i]];
    const winless = pop[c & trials[i + 2]];
    const total = sweeps + pop[b & trials[i + 1]] + winless;
    passes += total >= 5;
    sum += total;
    if (!details) continue;
    histogram[total]++;
    if (!sweeps) {
      doubleFail++;
      failPass += total >= 5;
    }
    if (!sweeps && !winless) {
      noExtreme++;
      noExtremePass += total >= 5;
    }
    if ((a & trials[i + 1]) === a) {
      doubleSlide++;
      slidePass += total >= 5;
    }
  }
  const n = trials.length / 3;
  return { pass: passes / n, mean: sum / n, ...(details && { histogram,
    noExtreme: noExtreme / n, passGivenNoExtreme: noExtreme ? noExtremePass / noExtreme : null,
    doubleSlide: doubleSlide / n, passGivenDoubleSlide: doubleSlide ? slidePass / doubleSlide : null,
    doubleFail: doubleFail / n, passGivenDoubleFail: doubleFail ? failPass / doubleFail : null }) };
}

const cmp = (a, b) => b.pass - a.pass || b.mean - a.mean;
const maskOf = ts => ts.reduce((m, t) => m | (1 << t), 0);
const top = (row, n, excluded = 0) => indices.filter(t => !(excluded & (1 << t)))
  .sort((a, b) => row[b] - row[a]).slice(0, n);

function candidates(trials, initial, rankingSets = [rates(trials)]) {
  const seen = new Map();
  const add = card => {
    const key = card.join('/');
    if (!seen.has(key)) seen.set(key, { card, ...evaluate(card, trials) });
    return seen.get(key);
  };
  for (const c of initial) add(c);
  for (const [hi, mid, lo] of rankingSets) {
    const highs = top(hi, 7), lows = top(lo, 7);
    for (const [i, h] of highs.entries()) for (const j of highs.slice(i + 1)) {
      const a = maskOf([h, j]);
      for (const [k, p] of lows.entries()) for (const q of lows.slice(k + 1)) {
        const c = maskOf([p, q]);
        if (!(a & c)) add([a, maskOf(top(mid, 6, a | c)), c]);
      }
    }
  }
  const starts = [...seen.values()].sort(cmp).slice(0, 12);
  for (let best of starts) {
    for (let step = 0; step < 12; step++) {
      const [a, b, c] = best.card;
      const buckets = [a, b, c, 65535 ^ (a | b | c)];
      const groups = buckets.map(m => indices.filter(t => m & (1 << t)));
      let next = best;
      for (let x = 0; x < 3; x++) for (let y = x + 1; y < 4; y++) {
        for (const i of groups[x]) for (const j of groups[y]) {
          const swap = (1 << i) | (1 << j);
          const card = buckets.map((m, k) => k === x || k === y ? m ^ swap : m).slice(0, 3);
          const result = add(card);
          if (cmp(result, next) < 0) next = result;
        }
      }
      if (next === best) break;
      best = next;
    }
  }
  return [...seen.values()].sort(cmp);
}

function join(trials) {
  const union = new Uint16Array(trials.reduce((n, t) => n + t.length, 0));
  let offset = 0;
  for (const t of trials) {
    union.set(t, offset);
    offset += t.length;
  }
  return union;
}

function validateInput(input, nTrain, nTest) {
  const positiveInteger = x => Number.isSafeInteger(x) && x > 0;
  const positive = x => Number.isFinite(x) && x > 0;
  const nonnegative = x => Number.isFinite(x) && x >= 0;
  const named = name => typeof name === 'string' && name.trim().length > 0;
  const validDecimal = x => Number.isFinite(x) && x > 1;
  if (![nTrain, nTest].every(positiveInteger)) throw Error('Training and evaluation draws must be positive integers');
  if (typeof input?.allBo3 !== 'boolean') throw Error('allBo3 must be true or false');
  if (!Array.isArray(input.teams) || input.teams.length !== 16 ||
      !Array.from(input.teams).every(t => t && named(t.name) && positiveInteger(t.hltv) && positiveInteger(t.vrs) &&
        (t.form === undefined || Number.isFinite(t.form))) || new Set(input.teams.map(t => t.name)).size !== 16) {
    throw Error('Need 16 distinct teams with positive integer rankings and finite form adjustments');
  }
  if (!Array.isArray(input.openers) || input.openers.length !== 8 || !Array.from(input.openers).every(o =>
    Array.isArray(o) && o.length === 2 && validDecimal(o[0]) && validDecimal(o[1]) && Number.isFinite(logit(o[1] / (o[0] + o[1]))))) {
    throw Error('Need eight opener pairs with valid two-sided decimal prices');
  }
  if (input.vetoLogit !== undefined && (!Array.isArray(input.vetoLogit) || input.vetoLogit.length !== 8 ||
      !Array.from(input.vetoLogit).every(Number.isFinite))) throw Error('vetoLogit must have eight finite adjustments');
  if (input.cards !== undefined && (!input.cards || typeof input.cards !== 'object' || Array.isArray(input.cards))) {
    throw Error('Expected cards to be an object keyed by card name');
  }
  if (!Array.isArray(input.scenarios) || !input.scenarios.length || !Array.from(input.scenarios).every(s =>
    s && named(s.name) && nonnegative(s.marketWeight) && s.marketWeight <= 1 && nonnegative(s.formWeight) &&
    positive(s.bo3Scale) && nonnegative(s.teamNoise) && positive(s.strengthScale)) ||
    new Set(input.scenarios.map(s => s.name)).size !== input.scenarios.length) {
    throw Error('Need uniquely named scenarios with valid marketWeight, formWeight, bo3Scale, teamNoise, and strengthScale');
  }
}

// Candidate order is pooled training rank. Within 0.5 percentage point of
// the leader, prefer the highest worst-scenario pass rate; retain order on ties.
export function robustIndex(rows) {
  const mean = row => row.reduce((sum, p) => sum + p, 0) / row.length;
  const cutoff = mean(rows[0]) - 0.005;
  return rows.reduce((best, row, i) =>
    mean(row) >= cutoff && Math.min(...row) > Math.min(...rows[best]) ? i : best, 0);
}

export function forecast(input, nTrain = 4500, nTest = 25000) {
  validateInput(input, nTrain, nTest);
  const names = input.teams.map(t => t.name);
  const named = Object.entries(input.cards ?? {}).map(([label, card]) => [label, toCard(names, card)]);
  const training = input.scenarios.map((s, i) => simulate(input, s, nTrain, 45147 + i * 371));
  const pooled = join(training);
  const trainingRates = training.map(rates);
  const variants = training.map((t, i) => candidates(t, named.map(([, c]) => c), [trainingRates[i]])[0].card);
  const search = candidates(pooled, [...named.map(([, c]) => c), ...variants], [rates(pooled), ...trainingRates]);
  // Select before generating held-out trials. Do not optimize on evaluation results.
  const near = search.filter(c => c.pass >= search[0].pass - 0.005);
  const robust = near[robustIndex(near.map(({ card }) => training.map(t => evaluate(card, t).pass)))];
  const testing = input.scenarios.map((s, i) => simulate(input, s, nTest, 902681 + i * 971));
  const heldOut = join(testing);
  const render = (label, card) => ({ label, card: card.map(m => names.filter((_, i) => m & (1 << i))),
    openingScoreUpperBound: openingScoreUpperBound(card),
    ...evaluate(card, heldOut, true), byScenario: Object.fromEntries(testing.map((t, i) =>
      [input.scenarios[i].name, evaluate(card, t).pass])) });
  const testRates = rates(heldOut);
  const leader = render('pooled search #1', search[0].card);
  const challenger = render('training floor choice', robust.card);
  const differences = input.scenarios.map(s => challenger.byScenario[s.name] - leader.byScenario[s.name]);
  const sensitivity = {
    challenger, delta: challenger.pass - leader.pass,
    floor: Math.min(...Object.values(challenger.byScenario)),
    leaderFloor: Math.min(...Object.values(leader.byScenario)),
    leadFlips: Math.min(...differences) < 0 && Math.max(...differences) > 0,
  };
  return { searchCount: search.length, trials: heldOut.length / 3, sensitivity,
    bucketRates: names.map((name, i) => [name, ...testRates.map(r => r[i])]),
    cards: [leader, ...search.slice(1, 8).map(({ card }, i) => render(`pooled search #${i + 2}`, card)),
      ...variants.map((card, i) => render(input.scenarios[i].name, card)),
      ...named.map(([label, card]) => render(label, card))] };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [, , file, training, evaluation] = process.argv;
  const input = JSON.parse(readFileSync(file, 'utf8'));
  console.log(JSON.stringify(forecast(input, training === undefined ? undefined : Number(training),
    evaluation === undefined ? undefined : Number(evaluation)), null, 2));
}
