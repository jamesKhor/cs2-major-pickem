// Offline preflight only. No Steam access, scheduling, submission, or award inference.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { toCard } from './swiss.mjs';
import { scorePlayoffCard } from './coin.mjs';

const minute = 60000;
const states = ['draft', 'save-unconfirmed', 'saved-reported', 'saved-verified', 'opted-out'];
const stamp = s => {
  const iso = /^\d{4}-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,3})?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/;
  if (typeof s !== 'string' || !iso.test(s) || !Number.isFinite(Date.parse(s)) ||
      new Date(s.slice(0,10)).toISOString().slice(0,10) !== s.slice(0,10))
    throw Error('Invalid timestamp: use ISO date and time with Z or explicit offset');
  return Date.parse(s);
};

function identity({ key, revision, profile, field, aliases = {}, picks }) {
  const swiss = profile === 'swiss-262-5';
  const valid = t => typeof t === 'string' && t.trim() === t && t.length > 0;
  if (!Array.isArray(field) || field.length !== (swiss ? 16 : 8) ||
      !Array.from(field).every(valid) || new Set(field).size !== field.length)
    throw Error('Invalid field: supply distinct canonical IDs in verified seed order');
  if (!aliases || typeof aliases !== 'object' || Array.isArray(aliases) ||
      Object.entries(aliases).some(([a, t]) => !valid(a) || field.includes(a) || !field.includes(t)))
    throw Error('Invalid alias: map each alternate label directly to a canonical ID');
  const canonical = t => typeof t === 'string' && Object.hasOwn(aliases, t) ? aliases[t] : t;
  if (!Array.isArray(picks)) throw Error('Missing picks');
  let slots;
  if (swiss) {
    const normalized = picks.map(b => Array.isArray(b) ? b.map(canonical) : b);
    slots = toCard(field, normalized); // masks ignore order within each bucket
  } else {
    slots = picks.map(canonical);
    scorePlayoffCard(slots, slots, field); // validate the whole feeder path
  }
  if (!Number.isSafeInteger(revision) || revision < 1) throw Error('Invalid card revision');
  const hash = createHash('sha256').update(JSON.stringify([profile, field, slots])).digest('hex');
  return key + ':v' + revision + ':' + hash.slice(0, 12);
}

// Times are suggestions, not scheduled jobs. Re-check state before every delivery.
function plan(now, lock, sent) {
  const events = [['open', now], ['24h', lock - 1440 * minute], ['3h', lock - 180 * minute]];
  if (now >= lock - 180 * minute && !sent.includes('3h') && !sent.includes('24h'))
    events.push(['final', lock - 30 * minute]);
  const rows = [];
  for (const [tag, at] of events) {
    if (sent.includes(tag) || at < now || at >= lock) continue;
    if (rows.length && at - rows.at(-1).at < 15 * minute) continue;
    rows.push({ tag, at });
  }
  return rows;
}

export function preflight(input, now = Date.now()) {
  const { key, state, window: w, sent = [] } = input;
  if (!Number.isFinite(now)) throw Error('Invalid clock');
  if (typeof key !== 'string' || !/^[\w.-]+\/[\w.-]+$/.test(key)) throw Error('Use event-id/stage-id');
  if (!states.includes(state)) throw Error('Unknown save state');
  const result = { key, state, planUTC: [], tags: [], classification: 'unverified' };
  const hold = reason => ({ ...result, status: 'recheck', reason });
  if (state === 'opted-out' || state.startsWith('saved-')) return { ...result, status: 'stopped' };
  if (!w || w.key !== key || !['in-game', 'valve'].includes(w.source) || !w.lock)
    return hold('Missing or mismatched event/stage lock evidence');
  const lock = stamp(w.lock);
  result.lockUTC = new Date(lock).toISOString();
  if (!w.firstMatch || stamp(w.firstMatch) < lock)
    return hold('Check the stage opener and reconcile any earlier cutoff');
  const created = stamp(input.createdAt), cutoff = stamp(input.dataCutoff);
  if (cutoff > created || created > now) throw Error('Invalid cutoff or future card');
  if (created >= lock) result.classification = 'counterfactual';
  if (now >= lock) return { ...result, status: 'audit-only' };
  if (!w.checkedAt || w.open !== true) return hold('Confirm that the correct tab is editable');
  const age = now - stamp(w.checkedAt);
  if (age < 0 || age > 15 * minute) return hold('Refresh the in-game countdown');
  if (input.rulesVerified !== true || input.fieldVerified !== true ||
      !['swiss-262-5', 'playoff-421'].includes(input.profile))
    return hold('Check current rules, seeded field, openers and supported format');
  result.id = identity(input);
  result.classification = 'pre-lock';
  if (!Array.isArray(sent) || !sent.every(t => ['open','24h','3h','final'].includes(t)))
    throw Error('Invalid reminder history');
  if (input.reminders === true) {
    for (const { tag, at } of plan(now, lock, sent)) {
      result.tags.push(tag);
      result.planUTC.push(new Date(at).toISOString());
    }
  }
  return { ...result, status: 'ready-for-player' };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const input = JSON.parse(readFileSync(process.argv[2], 'utf8'));
    console.log(JSON.stringify(preflight(input), null, 2));
  } catch (err) {
    console.error('Preflight blocked:', err.message);
    process.exitCode = 1;
  }
}
