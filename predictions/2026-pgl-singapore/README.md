# PGL Singapore Major 2026

[Official schedule and bracket](https://www.pglesports.com/cs2/pgl-major-singapore-2026/) · [In-game Pick'Em challenge list mirrored by BLAST](https://blast.tv/major/pickems/)

## Stage 1

**Final pre-lock recommendation:** November 23, 2026 (UTC+8). **Forecast result: 3/10, missed.** The first matches began November 24 at noon local time. In-game submission and ticks are not verified by this archive.

| Bucket | Final picks |
| --- | --- |
| 3-0 | 100 Thieves, HEROIC |
| 3-1 / 3-2 | PVISION, Liquid, Ninjas in Pyjamas, FaZe, Eternal Fire, M80 |
| 0-3 | Chinggis Warriors, Lynn Vision |

**Scoring:** At least five exact-bucket hits across all ten picks, with no minimum per bucket. Non-deciding matches are BO1; advancement and elimination matches are BO3. There is no same-event form available before Stage 1.

### Pre-lock check

The final refresh used the [Pinnacle snapshot](https://pinnradar.com/pinnacle-odds/esports), [HLTV rankings](https://www.hltv.org/events/9303/pgl-major-singapore-2026-stage-1), [recent team form](https://www.hltv.org/news/46015/visualized-every-team-at-pgl-major-singapore-stage-1) and projected vetoes. Compared over 1,200 candidate cards and measured the finalists in 180,000 held-out simulations across three model settings. These are model estimates, not calibrated live success rates.

| Tested card | Estimated chance of at least 5 hits |
| --- | ---: |
| Final card | 33.5% |
| Exchange HEROIC and PVISION between sweep and middle | 33.4% |
| Exchange HEROIC and FaZe between sweep and middle | 33.2% |
| Replace Lynn Vision with Wildcard at 0-3 | 33.0% |
| Rank-first baseline (PVISION and Liquid at 3-0) | 30.1% |

If all opening favorites win, the [Swiss pairing rules](https://github.com/ValveSoftware/counter-strike_rules_and_regs/blob/main/major-supplemental-rulebook.md#swiss-bracket) pair 100 Thieves and PVISION in Round 2, so they cannot both sweep in that branch. Lynn Vision's strongest concern is a [projected Dust2 opener against 9z](https://www.hltv.org/matches/2400495/9z-vs-lynn-vision-pgl-major-singapore-2026-stage-1). The same card led in checks using [ScoreMon](https://scoremon.com/counter-strike/pgl-major-singapore-2026) and [exchange prices](https://polynyx.com/esports/counter-strike/pgl-major-singapore-stage-1-2026), and when map adjustments were omitted or doubled.

Reproduce the main pre-lock comparison using the [frozen snapshot](stage-1-input.json) from the repository root:

```sh
node skills/cs2-major-pickem/scripts/swiss.mjs predictions/2026-pgl-singapore/stage-1-input.json 12000 60000
```

### Stage 1 results

Scored December 14, 2026 from [HLTV's Stage 1 standings](https://www.hltv.org/events/9303/pgl-major-singapore-2026-stage-1) and [match results](https://www.hltv.org/major/matches). The original card and input file are unchanged. PARIVISION is PVISION in the snapshot; BC.Game is GOSH. Each team counts once.

| Final record | Teams |
| --- | --- |
| 3-0 | Ninjas in Pyjamas, FlyQuest |
| 3-1 | PARIVISION, Eternal Fire, Liquid |
| 3-2 | 100 Thieves, Lynn Vision, Imperial |
| 2-3 | M80, HEROIC, Wildcard |
| 1-3 | 9z, FaZe, Chinggis Warriors |
| 0-3 | BC.Game, DENDELE |

**0/2 sweep + 3/6 middle + 0/2 winless = 3/10.** Only the three 3-1 teams hit. NiP swept from the middle row; 100 Thieves and Lynn Vision both advanced 3-2 from opposite extremes. When two teams picked in the extremes finish in the middle, only four middle hits remain available. With no extreme hit this card could not pass.

**Retrospective diagnostic, not a new forecast.** Across the same 180,000 frozen-input draws, neither extreme bucket scored in 45,680 runs (25.38%); only 527 of those passed (1.15%). The pooled and training-floor selections coincided, with estimated pass rates of 32.64–34.63% across scenarios. Swapping HEROIC/PVISION reversed the order in some scenarios but actually scored 2/10. The rank-first card also scored 2/10. None of the ten named cards in the [snapshot](stage-1-input.json) passed (best 4/10). A small modeled edge did not protect against missing both extremes. This one event cannot validate a better model.

Run `node --test predictions/2026-pgl-singapore/stage-1.test.mjs` from the repository root to rescore the frozen picks independently of the simulator.

## Stage 2

No pre-lock card archived here. Scheduled November 28 to December 1.

## Stage 3

No pre-lock card archived here. Scheduled December 2 to 6 (all BO3).

## Playoffs

No pre-lock bracket archived here. Scheduled December 10 to 13. [Valve's notice](https://store.steampowered.com/news/app/730/view/694279538276829775) required all picks before the first playoff match.
