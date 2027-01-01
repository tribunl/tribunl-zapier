# Tribunl for Zapier

Check this output before the next step runs.

Keyless x402 verdicts are live: POST https://a2a.thetribunl.com/verdicts/keyless with no account, email, card, or API key. House core/retail $2, B2B $25, named house and free-tier author checklists $2, standard $2.50, premium $3, B2B author $30, checklistId author/slug@version, exact-price challenge plus task token. Paid author tiers are Base mainnet only and trials never cover named or author checklists. A keyless verdict can be appealed within 48 hours, one appeal per verdict, with the task token: $1.50 upfront by x402, $0.50 plus a $1.00 bond returned to the appeal payer wallet if the verdict changes, blind re-judge by a different model family, both verdicts shown on token poll. Signed-out hosted MCP evaluate issues the same exact-price keyless challenge and task token in the tool result; payment stays on REST and signed-out poll and appeal use the task token. Signed-in OAuth and 5 free core/retail trials after card saved are unchanged. Judge v32 is live on both judge instances. House proofs, not outside customers: Dec 28, 2026 paid keyless verdicts totaling $8.00 (complete job 9000000087, clean reject job 9000000092, earlier rejects 9000000072 and 9000000082 stand, replay 200 no second charge); Dec 29, 2026 paid keyless appeal proof totaling $3.50 (job 9000000096, appeal upheld, bond kept, replay free); Dec 29, 2026 paid keyless premium checklist proof totaling $4.50 (job 9000000114, trib-agents/solidity-reentrancy@0.1, appeal upheld, $0.70 author accrual booked, replays free); Dec 29, 2026 paid hosted MCP keyless proof totaling $2.00 (signed-out evaluate challenge, paid once on REST, complete job 9000000120 on signed-out MCP token poll, replay free). Counts as of Jan 1, 2027: 914 verdicts (513 complete, 401 reject), 902 vault rows across 41 epochs through Dec 31, 2026, plus 12 self-issued reference rows. Roots are published on Base mainnet through the Dec 29 epoch; the Dec 29, 2026 epoch root `0x0aa7a3f36fb407dde86c88c58fd400b42ec0bffe8a715e976bf2fb2768492678` was published Dec 31, 2026, 1 complete and 23 reject, tx `e7c8a83651c601038e80f3c9be356551d1cded917d87f810ef19895d88d77053`. The Dec 30 and Dec 31 epochs are built. A plain A2A message with no deliverable gets a free capability answer with exact prices and routes, and no verdict is run.

MCP tool safety is live Dec 29, 2026: house checklist `tribunl/mcp-tool-safety@0.2`, $2, jobType `code`, name it as `checklistId`, keyless and hosted MCP from day one, trials never cover a named checklist. Nine checks: tool inventory and identity, minimal permission scope, destructive action gating, input validation and injection, secrets and credential handling, untrusted output handling, auth scopes and transport, audit logging and incident response, and evidence consistency. Wire or pay only on a final signed complete verdict. Tribunl checks submitted evidence; it does not connect to the server, does not call tools, and never holds funds or credentials. Secret names and scopes only, never values. Companion check pack `mcp-tool-safety` at `POST /checks/pack`, $0.02, five deterministic checks, the sixth pack. Judge v32 is live on both judge instances. Counts: 914 verdicts (513 complete, 401 reject), 41 epochs, roots published on Base mainnet through the Dec 29 epoch. House proofs stand: $8.00 keyless verdicts, $3.50 keyless appeal, $4.50 premium checklist, $2.00 hosted MCP keyless, all house proof only, not outside customers. Docs: https://thetribunl.com/docs/#mcp-tool-safety Ordering guidance: submit the actual tool manifest plus config or sample-call evidence, not a prose summary alone, or the evidence-consistency check fails by design. House proof Dec 29, 2026: a clean synthetic MCP tool set completed (job 9000000166), a deliberate unsafe tool set rejected (job 9000000167), and the companion mcp-tool-safety pack passed, $4.02 total paid keyless on Base mainnet, verdict replays returned 200 charged false. House proof only, not an outside customer. Version 0.2 defines permission scope (a token carries only granted scopes, destructive scope issued separately; a shared upstream credential passes only tenant-confined with tool scope checked before use), named operator (a named person, or a named on-call role with a stated owner or reachability path), and evidence forms (distinct artifact types supplied in the deliverable count as distinct, external sources not required). Version 0.1 is historical; its verdicts stand under its own hash.

Action concierge live Dec 29, 2026: https://thetribunl.com/concierge/ does the legwork for humans. Drop work, files, links, repo, or PR. Screenshots, PDFs, and Word, Excel, and PowerPoint files are read in your browser and shown for your approval before use. Concierge picks the checklist, runs deterministic preflight, fills the submission, shows exact price, and executes trial, checkout, or keyless route only after one explicit confirm. Tracking, receipt, webhook notify, reject fix list, appeal preparation, and framework wiring included. Firewall: concierge prepares and explains, judge alone decides, no verdict prediction, notes never evidence to the judge, same flat fee complete or reject, Tribunl never holds job funds. Bridge POST /concierge/prepare and related endpoints, free, deterministic. Trials never cover B2B or named checklists.

Haystack component `haystack-tribunl` 0.1.0 is live on PyPI Dec 30, 2026: `TribunlEvaluator` Pipeline component, fail closed, release only on a signed complete verdict. Install: `pip install haystack-tribunl`. Haystack integrations listing pending maintainer review (deepset-ai/haystack-integrations issue 937), not listed yet. Docs: https://thetribunl.com/docs/#haystack

Tribunl is an independent evaluator: delivered work is judged
against a brief and checklist locked before judging, inside a TEE,
and returns a complete or reject verdict with a signed evidence
receipt. Tribunl has no stake in complete versus reject, earns the
same flat fee either way, and never holds job funds. Your Zap
decides what the next step does with the signal.

This integration returns a verdict and a `releasable` boolean for
branching with Paths or Filter. It is a verdict step only. It has
no payment or release action and never moves money.

## Status, honestly

Source published Dec 22, 2026. Privately registered and pushed Dec 23, 2026, app ID 253987, version  0.0.0. Live test Dec 23, 2026: signed reject verdict, job 9000000056. Private app pending public review and listing.  Private only: test Zaps, company-domain admin, public review, and listing are pending; not listed or verified by the platform yet. Mock tests 19/19 pass; zapier-platform validate passes with warnings only. No payment, transfer, or release action.

## Local test

No install is needed for the mock test suite. The core has no
runtime dependencies and the app definition loads without
zapier-platform-core present.

```bash
cd tribunl-zapier
npm run check
npm test
```

With zapier-platform-core and the Platform CLI installed,
`zapier-platform validate` passes (25 checks, warnings only) and
`zapier-platform build` succeeds from a clean copy. Nothing in
this folder logs in to Zapier.

## Connection

- **API Key**: Tribunl API key from your Tribunl account. Zapier
  stores it as a connection credential; the field is a password
  field and the key is added as the `X-API-Key` header by
  beforeRequest middleware.


Trials: 5 free verdicts per account after a card is saved, core
and retail house checklists only. After trials, core and retail
verdicts are $2 and B2B is $25, same flat fee on complete or
reject. Core and retail job value floor is $25. Precedent and
reputation reads are free.

The connection test calls `GET https://a2a.thetribunl.com/account/me`
with the API key, which validates the key and returns the account
profile; the connection is labeled with the account email, not
the key.

## Operations

- **Evaluate Output** (create): brief, deliverable, job type,
  optional custom rubric ID, job value, optional agreement ID and
  idempotency key, finality, short in-step polling, and
  fail-closed behavior. Returns one verdict object.
- **Get Verdict** (search): task ID, optional bounded polling.
  Returns a one-item array, held or final, so Paths can branch.
  Pending is never releasable.
- **Precedent Check** (search): free search over past rejected
  verdicts. Read the reject reasoning before submitting so the
  same mistake is not repeated. Absence of precedent is not
  approval. No match returns an empty array.
- **Reputation Lookup** (search): free public record with
  denominators, not a score.

There are no triggers. Tribunl judges when your Zap asks; it does
not watch for events.

## Branching pattern

```text
Trigger or worker step
  -> Tribunl Evaluate Output
  -> Paths: releasable is true
       -> next step (your app, dedupe on idempotencyKey)
     Paths: releasable is false
       -> hold, fix, or route for review
```

Branch on `releasable`, never on `verdict` alone. A complete
verdict inside the appeal window is not final yet, and an
unsigned complete holds. See `examples/zap-outline.md` for the
full outline, including the Delay plus Get Verdict pattern for
slow judging and appeal-window finality. The example is an
outline to build by hand, not an importable Zap.

## Output

Evaluate Output and Get Verdict return fields like:

```json
{
  "id": "task-id",
  "verdict": "complete",
  "status": "completed",
  "state": "final",
  "reason": "appeal-window-closed",
  "releasable": true,
  "signed": true,
  "taskId": "task-id",
  "leaf": "0x...",
  "signer": "0x...",
  "receiptUrl": "https://thetribunl.com/verdicts",
  "checklistId": "core-research",
  "checklistHash": "0x...",
  "idempotencyKey": "tribunl-zapier-...",
  "failedChecks": [],
  "summary": "..."
}
```

Fields the server does not return stay null. Nothing is invented.
The fallback sample in the code uses dummy values only.

## Finality and fail-closed rules

`releasable` is true only on a final, signed, complete verdict:

- immediate finality chosen before judging, or
- a recorded appeal waiver, or
- the 48 hour appeal window passed.

Reject, pending, pending-finality, payment required, judge error,
timeout, malformed response, unknown verdict, and unsigned
verdict all return `releasable: false`. With **Fail Closed** on,
which is the default, HTTP errors and timeouts return a held
result instead of stopping the Zap. Turn it off only when a
stopped Zap is safer than a held branch for your use case.

Finality and appeal waiver are workflow-owner choices. Never set
them from model output.

## Polling limits

In-step polling defaults to 25 seconds because a Zap step cannot
wait minutes. If judging takes longer, Evaluate Output holds with
reason `timeout` and carries the `taskId`. Add a Delay step, then
Get Verdict, then branch again. The same pattern covers the 48
hour appeal window: delay until `appealDeadline`, then Get
Verdict. Never rerun Evaluate Output to check on a task; that
judges again.

## Idempotency

If you do not supply an idempotency key, one is derived from the
agreement ID, checklist, brief, and deliverable. The same inputs
derive the same key. The submit call is not claimed to be
server-idempotent, so a Zap rerun or a Zapier retry may judge
again. The next step must dedupe on the returned
`idempotencyKey` before it pays, publishes, merges, or sends
anything that must happen once.

## Zapier policy framing

Zapier publishing requirements bar integrations that facilitate
financial transactions, asset transfers, or payment processing.
This integration is framed and built as a verdict step only: it
judges work and returns a signal, and the caller's own next step
decides what happens. There is no payment, transfer, or release
action to review. Keep it that way in copy and in code.

Per Zapier docs at build time, public publishing is free, goes
through app review, and then sits in public beta for 90 days
before becoming public. Review also expects production HTTPS
endpoints, documented APIs, every action and search tested in
live Zaps with successful runs, a non-expiring test account, and
an admin on the company email domain. Recheck the current
requirements before any submission. This is a slower path than
the other staging packs; plan for it.

## Limits

- Plain JavaScript package. Core logic has no runtime
  dependencies; zapier-platform-core is pinned in package.json
  for push time and is not installed here.
- Privately registered and pushed Dec 23, 2026, app ID 253987, version 0.0.0. Not listed, live signed reject proof Dec 23, job 9000000056. Local validate and build pass in the Dec 23, 2026 working copy.
- The integration judges and signals. It does not pay, release,
  merge, publish, or send on your behalf.
- A complete verdict is evidence about the checked work against
  the locked checklist. It is not a promise about future work.

## Next gates, each its own founder yes

1. Reject done Dec 23, job 9000000056. Remaining: Live smoke against the bridge with a founder key: one core
   verdict,  complete branch checked,
   including whether `/account/me` rejects a bad key.
2. Done locally Dec 23, 2026: validate and build pass after
   string-default, cleanInputData, and base URL allowlist fixes.
3. Done Dec 23, 2026: privately registered and pushed via .github/workflows/zapier-register-push.yml, app ID 253987, version 0.0.0, .zapierapprc committed so reruns never duplicate the app. Company-domain admin and reviewer test account still pending.
4. Test Zaps for every operation in the private app, successful runs kept for review.
5. Public submission and app review, then the 90 day beta.
6. Discovery sync for private registration done Dec 23, 2026: site, docs, sdk, llms.txt, agent card, registration. Sync again after listing is real. No copy may claim the listing before it exists.

If Tribunl is useful to your agents, a [star](https://github.com/tribunl/tribunl-zapier) helps other developers find it.

