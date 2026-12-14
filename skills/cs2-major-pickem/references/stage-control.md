# Stage control: one event, one stage, one current card

## Before the first pick

1. Confirm the Major, year, event ID, player’s intended stage and local time zone. At each transition **clear** the old deadline, field, state and reminder plan. Recheck the next stage as soon as the preceding field is final. A player opting out of a Major stops all its stages. Do not restart it on a scheduled check.
2. Record in private: stage-tab identity, observed countdown/time and clock precision, verified Valve notice, organizer schedule and source URLs with check times. Convert the lock to UTC and the player's local date, time and zone including DST. Keep the first match in a separate field. Relative deadlines need a timestamped observation; for rounded displays allow for rounding. Never use screenshot upload time as capture time. If the game only says “before play begins,” use a conservative **planning bound**, not a fictitious exact lock.
3. Verify Viewer Pass rules and current activation separately. Copy the event's actual slot counts, exact buckets, scoring thresholds, playoff path and lock structure, participation/accuracy dependencies and coin tiers. Missing, contradictory or unsupported rules → provisional only, specifying the gap. Interpret the [Valve competition rulebook](https://github.com/ValveSoftware/counter-strike_rules_and_regs/blob/main/major-supplemental-rulebook.md) for match format, not coin ticks.
4. Confirm the seeded field, openers and all aliases from the event roster. Map each logo/name to **one canonical ID**; use those IDs for simulation, saved picks and final records. Same ID twice is not an extra pick. Ambiguity blocks a final card. In playoffs, verify seed order **and** which quarterfinals feed each semifinal; changing an early winner requires rechecking every dependent slot.

## Private preflight

From the skill folder, run `node scripts/stage.mjs <private-card.json>` with a fresh clock. This is an offline consistency check, not a source verifier, Steam client, scheduler or submission tool. The example is synthetic; replace all fields. Never upload credentials, private account IDs or unredacted screenshots.

```json
{
  "key":"example-2030/swiss-2", "revision":1, "profile":"swiss-262-5",
  "createdAt":"2030-01-01T02:56:00Z", "dataCutoff":"2030-01-01T02:55:00Z",
  "window":{
    "key":"example-2030/swiss-2", "source":"in-game", "open":true,
    "checkedAt":"2030-01-01T10:59:00+08:00",
    "lock":"2030-01-02T12:00:00+08:00", "firstMatch":"2030-01-02T04:15:00Z"
  },
  "rulesVerified":true, "fieldVerified":true,
  "field":["A","B","C","D","E","F","G","H","I","J","K","L","M","N","O","P"],
  "aliases":{"Team A":"A"},
  "picks":[["Team A","B"],["C","D","E","F","G","H"],["O","P"]],
  "state":"draft", "reminders":false, "sent":[]
}
```

- Derive `key` from the request and `window.key` independently from the lock evidence. Never just copy one to the other. `source` is `in-game` or `valve` for an exact stage-specific cutoff; `open` refers to current editability in-game. Check again after 15 minutes or a change, and immediately before any save prompt. Resolve conflicts against the earliest plausible cutoff. If only schedule data exists, give the player a planning bound and ask for the correct tab, not a false all-clear.
- The two confirmed profiles are `swiss-262-5` (2/6/2, five hits, 16 seeded teams) and `playoff-421` (eight in seed order, seven winners in [calculator order](coin-math.md), one lock, missions 2/1/1). Only set both verification flags after checking the current format and data. Reject invalid picks; retest the full replacement card. The helper does not confirm the player's pass or validate external sources.
- Freeze input source links, odds/rank timestamps, evidence cutoff, model revision, publication time and one canonical snapshot keyed by the returned ID in a private ledger. Keep the same revision and ID across reminders. The checksum ignores Swiss order inside buckets, not changes to seeds or picks. On meaningful new evidence only, preserve the old snapshot, increment revision, record what changed and why, and show the precise swap if time remains. No retries with fresh contradictory picks. Don't silently overwrite a saved version. Don't suggest a post-save change unless the player specifically opted into material revisions and could still act.

## Timing and save discipline

- If traveling, find the last practical desktop session before lock. Confirm access early; Steam Link is an option only if already paired and available. If the event card is not yet editable, distinguish the prior locked tab from the new tab. Recheck opening when authorized; do not claim an unsaved or inaccessible card is submitted.
- On explicit opt-in, plan at verified opening, T−24h and T−3h **for this lock only**. Skip expired times and merge nearby prompts. For a late opening, use now and at most one useful final check (T−30m if enough time remains). `planUTC` and corresponding `tags` are candidate times only. If no scheduling capability, give the times and say nothing is scheduled.
- Persist sent tags per event/stage, not per revision. Reconcile existing scheduled jobs by key + tag before scheduling; replace rather than duplicate on a changed cutoff. At each wake re-read the ledger, refresh the stage window, suppress stale jobs, and only mark sent after actual delivery. Do not re-plan a late opening for an already-open stage. No catch-up bursts. Stop immediately on an explicit save, opt-out, or lock. A closed window never gets a save prompt.
- `draft` → `save-unconfirmed` if attempted without confirmation. Have the **player** save, reopen the correct event/stage on the same account and compare each slot. A clear player statement is `saved-reported`; persistent card observed and matched is `saved-verified`. Both silence reminders even with no fresh screen. If mismatched, retain the actual saved picks separately and flag the difference. Don't infer a save from an editable filled grid, a “yes” to a different question, or a stage result.
- Post-lock: freeze history. Track **published forecast score**, **saved-card score** and **awarded ticks** independently. Include only timestamped, pre-lock, uncontaminated predictions in forecast performance. An unsaved forecast can be graded but earns no automatic credit. A 9/10 reconstruction after round two is a counterfactual, never nine earned hits. Require game evidence for credited missions; otherwise show conditional ranges, including missing submission and linked accuracy opportunities. Preserve unknowns rather than treating them as zeros.

Historical example only: the [Singapore organizer schedule](https://www.pglesports.com/cs2/pgl-major-singapore-2026/) had Stage 2 in November and playoffs in December. [Valve's playoff notice](https://store.steampowered.com/news/app/730/view/694279538276829775) required the entire bracket before the first playoff match; there was no new semifinal lock. Recheck each future Major.
