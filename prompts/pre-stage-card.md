# Pre-Stage Card Prompt

```text
Use the cs2-major-pickem skill.

Create a pre-lock Pick'Em card for:
Major: <major name>
Stage: <stage name>

Rules:
- Verify this stage's in-game lock, editable tab and challenge rules; distinguish first match and convert times to UTC and local.
- Reuse one versioned card for the event/stage. If blocked, give only a provisional watchlist; after lock, audit only.
- For a supported format, run the stage preflight. Never claim a save from a draft or schedule reminders by default.
- Do not use stale memory alone.
- Confirm team list, opening matchups, BO1/BO3 format, prior qualifiers, and lock status.
- Verify the Swiss threshold first. Compare the pooled leader, scenario-floor challenger and rank baseline, including zero-extreme risk.
- Chase 6+ only when it does not materially reduce the 5-correct floor.
- Separate team quality from exact bucket probability.

Return:
- Stage key, revision, source timestamp, input cutoff, lock, save status and next action
- 3-0 picks
- 3-1/3-2 picks
- 0-3 picks
- Confidence by bucket
- Alternates with exact replacements
- Pass math
- Sources
```
