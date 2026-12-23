# Example Zap outline (staging)

Staging outline only. This is not an importable Zap and the
Tribunl integration is not listed on Zapier. Build the steps by
hand in the Zap editor once a private version exists. The JSON
file next to this one carries the same outline in structured
form for review.

## Pattern: check this output before the next step runs

```text
1. Trigger or worker step
   (any app: new row, webhook, AI step, form submit)
   Output: brief, deliverable

2. Tribunl: Evaluate Output
   Brief:        mapped from step 1
   Deliverable:  mapped from step 1
   Job Type:     research
   Finality:     appeal-window (default)
   Wait:         on, poll timeout 25 seconds
   Fail Closed:  on (default)

3. Paths
   Path A condition: releasable is true
     4A. Next step (your app, your code)
         Dedupe on idempotencyKey from step 2 before anything
         that must happen once.
   Path B condition: releasable is false
     4B. Hold and fix
         Route by reason: reject, pending, pending-finality,
         timeout, unsigned-verdict, malformed-response, error.
         Send failedChecks and summary to whoever fixes it.
```

Path B is the default for every outcome that is not a final,
signed, complete verdict. Never branch on verdict alone:
a complete verdict inside the appeal window is not final yet,
and an unsigned complete holds.

## Slow judging or appeal window: Delay plus Get Verdict

A Zap step cannot wait minutes, and the appeal window is 48
hours. When step 2 holds with reason `pending`, `timeout`, or
`pending-finality`, do not rerun Evaluate Output. Instead:

```text
2. Tribunl: Evaluate Output (as above)
3. Paths
   Path A: releasable is true -> next step
   Path B: state is pending or pending-finality, or reason is timeout
     4B. Delay (minutes for judging, or until appealDeadline)
     5B. Tribunl: Get Verdict (task_id from step 2)
     6B. Paths again on releasable from step 5B
   Path C: everything else -> hold and fix
```

Pass the same finality, agreement_id, and idempotency_key into
Get Verdict so the signal and the dedupe key stay consistent.

## Optional: precedent before submitting

```text
1. Trigger or worker step
2. Tribunl: Precedent Check (rubric: core-research, check: claims-cited)
   Continue if not found: on
3. Fix known reject patterns from the precedent rows
4. Tribunl: Evaluate Output
5. Paths on releasable
```

No precedent rows is not approval. Precedent is history, not a
verdict on this deliverable.

## Rules that keep the Zap safe

- Branch on `releasable`, never on `verdict` alone.
- The next step dedupes on `idempotencyKey`. A Zap rerun may
  judge again; the submit call is not claimed to be
  server-idempotent.
- Finality and appeal waiver are workflow-owner choices. Never
  map them from model output.
- Keep Fail Closed on unless a stopped Zap is safer than a held
  branch for your use case.
- This integration returns a verdict signal only. It never
  moves money and has no payment or release action. What the
  next step does with the signal is your step, in your Zap.
