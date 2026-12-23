'use strict';

/*
 * Tribunl core for the Zapier integration (staging).
 *
 * Check this output before the next step runs. The integration
 * returns a verdict and a releasable signal for Zap branching
 * (Paths or Filter). It never moves money, never signs a payment,
 * and has no payment or release action: the next step in the Zap
 * is the caller's own step, and it must dedupe on idempotencyKey.
 * Verdict step only, by design and by Zapier policy framing.
 *
 * releasable is true only on a final, signed, complete verdict:
 * immediate finality chosen up front, a recorded appeal waiver, or
 * the 48 hour appeal window passed. Reject, pending, payment
 * required, judge error, timeout, malformed response, unknown
 * verdict, and unsigned verdict all hold with releasable false.
 * Fail closed everywhere.
 *
 * Transport is injected: send(path, { method, body }) must return
 * the parsed JSON body or throw. lib/client.js adapts z.request
 * to that shape; tests inject a mock. No live call runs in tests.
 */

const crypto = require('node:crypto');

const DEFAULT_BASE_URL = 'https://a2a.thetribunl.com';
const APPEAL_WINDOW_MS = 48 * 60 * 60 * 1000;
const TERMINAL_STATES = new Set([
  'completed',
  'failed',
  'canceled',
  'cancelled',
  'input-required',
  'auth-required',
]);
const HOUSE_CHECKLISTS = {
  research: 'core-research',
  code: 'core-code',
  data: 'core-data',
  retail: 'retail',
  b2b: 'b2b',
  core: 'core-research',
};

function sha256Hex(text) {
  return crypto.createHash('sha256').update(String(text), 'utf8').digest('hex');
}

function strOrNull(value) {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

function checklistIdFor(jobType, rubric) {
  if (rubric) return 'custom-rubric';
  return HOUSE_CHECKLISTS[jobType] || jobType || 'core-research';
}

// Stable across reruns of the same brief, deliverable, checklist,
// and agreement, so a downstream step can dedupe on it. The submit
// call is not claimed to be server-idempotent: a Zap rerun or a
// Zapier retry may judge again, which is why the key is returned
// on every output.
function deriveIdempotencyKey({ brief, deliverable, checklistId, agreementId }) {
  return (
    'tribunl-zapier-' +
    sha256Hex(
      [agreementId || '', checklistId || '', brief || '', deliverable || ''].join('\n'),
    ).slice(0, 48)
  );
}

function normalizeState(raw) {
  if (!raw) return '';
  return String(raw)
    .trim()
    .toLowerCase()
    .replace(/^task_state_/, '')
    .replace(/_/g, '-');
}

function taskState(task) {
  if (!task || typeof task !== 'object') return '';
  const raw =
    (task.status && task.status.state) ||
    task.state ||
    (typeof task.status === 'string' ? task.status : '') ||
    '';
  return normalizeState(raw);
}

function artifactParts(artifact) {
  if (!artifact || typeof artifact !== 'object') return [];
  if (Array.isArray(artifact.parts)) return artifact.parts;
  const parts = [];
  if (typeof artifact.text === 'string') parts.push({ text: artifact.text });
  if (artifact.data && typeof artifact.data === 'object') parts.push({ data: artifact.data });
  return parts;
}

// Parse a Tribunl A2A task into verdict fields. Unknown upstream
// fields stay null, never invented.
function parseVerdictTask(task) {
  const artifacts = task && Array.isArray(task.artifacts) ? task.artifacts : [];
  let summary = '';
  let data = null;
  for (const artifact of artifacts) {
    const name = String((artifact && artifact.name) || '');
    for (const part of artifactParts(artifact)) {
      if (name === 'tribunl-verdict-text' && typeof part.text === 'string') {
        summary = part.text;
      }
      if (name === 'tribunl-verdict-data' && part.data && typeof part.data === 'object') {
        data = part.data;
      }
    }
  }
  if (!data) {
    for (const artifact of artifacts) {
      for (const part of artifactParts(artifact)) {
        if (part.data && typeof part.data === 'object' && part.data.verdict) data = part.data;
      }
    }
  }
  if (!data && task && typeof task === 'object' && task.verdict) data = task;
  if (!summary && data && typeof data.summary === 'string') summary = data.summary;
  const bundle = (data && data.evidenceBundle) || {};
  const checks = Array.isArray(bundle.checks)
    ? bundle.checks
    : Array.isArray(data && data.checks)
      ? data.checks
      : [];
  const failedChecks = checks
    .filter((c) => String((c && c.result) || '').toLowerCase() !== 'pass')
    .map((c) => ({
      id: String((c && c.id) || 'check'),
      result: String((c && c.result) || 'fail'),
      detail: String((c && (c.detail || c.reason)) || ''),
    }));
  const leaf =
    data && data.leaf !== undefined && data.leaf !== null
      ? typeof data.leaf === 'string'
        ? data.leaf
        : JSON.stringify(data.leaf)
      : null;
  return {
    verdict: data && data.verdict ? String(data.verdict).toLowerCase() : null,
    summary: summary || null,
    leaf: leaf || null,
    signer:
      strOrNull(data && data.tvfSigner) ||
      strOrNull(bundle.tvfSigner) ||
      strOrNull(bundle.evaluator) ||
      strOrNull(data && data.signer) ||
      null,
    receiptUrl: strOrNull(data && data.receiptUrl),
    checklistHash:
      strOrNull(data && data.checklistHash) ||
      strOrNull(data && data.rubricHash) ||
      strOrNull(bundle.checklistHash),
    judgedAt: strOrNull(bundle.judgedAt) || strOrNull(data && data.judgedAt),
    appealDeadline: strOrNull(data && data.appealDeadline),
    jobId: bundle.jobId ? String(bundle.jobId) : null,
    failedChecks,
    data,
  };
}

// Pay on Complete finality rule. releasable is true only for a
// signed complete that is final. This function never throws.
function computeRelease({ verdict, leaf, signer, finality, appealWaived, appealDeadline, judgedAt, nowMs }) {
  const held = (state, reason) => ({ state, reason, releasable: false });
  if (verdict === 'reject') return held('held', 'reject');
  if (verdict !== 'complete') return held('held', 'unknown-verdict');
  if (!leaf || !signer) return held('held', 'unsigned-verdict');
  if (finality === 'immediate' || appealWaived) {
    return { state: 'final', reason: appealWaived ? 'appeal-waived' : 'immediate-finality', releasable: true };
  }
  let deadlineMs = appealDeadline ? Date.parse(appealDeadline) : Number.NaN;
  if (!Number.isFinite(deadlineMs) && judgedAt) {
    const judgedMs = Date.parse(judgedAt);
    if (Number.isFinite(judgedMs)) deadlineMs = judgedMs + APPEAL_WINDOW_MS;
  }
  if (!Number.isFinite(deadlineMs)) return held('held', 'unknown-finality');
  if (nowMs >= deadlineMs) {
    return { state: 'final', reason: 'appeal-window-closed', releasable: true };
  }
  return held('pending-finality', 'appeal-window');
}

function heldOutput(reason, detail, extra = {}) {
  const taskId = extra.taskId || null;
  return {
    id: taskId || extra.idempotencyKey || 'held',
    verdict: extra.verdict || null,
    status: extra.status || 'held',
    state: 'held',
    reason,
    detail: detail || null,
    releasable: false,
    signed: false,
    taskId,
    verdictId: taskId,
    leaf: extra.leaf || null,
    signer: extra.signer || null,
    receiptUrl: extra.receiptUrl || null,
    checklistId: extra.checklistId || null,
    checklistHash: extra.checklistHash || null,
    idempotencyKey: extra.idempotencyKey || null,
    agreementId: extra.agreementId || null,
    finality: extra.finality || 'appeal-window',
    appealDeadline: extra.appealDeadline || null,
    failedChecks: extra.failedChecks || [],
    summary: extra.summary || null,
  };
}

function normalizeTask(task, opts = {}) {
  const state = taskState(task);
  const taskId =
    (task && (task.id || task.taskId)) ? String(task.id || task.taskId) : opts.taskId || null;
  const parsed = parseVerdictTask(task);
  const base = {
    taskId,
    checklistId: opts.checklistId || null,
    idempotencyKey: opts.idempotencyKey || null,
    agreementId: opts.agreementId || null,
    finality: opts.finality || 'appeal-window',
  };
  if (!TERMINAL_STATES.has(state) && !parsed.verdict) {
    return {
      ...heldOutput('pending', 'Verdict is not final yet. Poll again before the next step runs.', {
        ...base,
        status: state || 'pending',
      }),
      status: state || 'pending',
      state: 'pending',
    };
  }
  if (state === 'failed' || state === 'canceled' || state === 'cancelled') {
    return heldOutput('judge-error', `Tribunl task ended in state ${state}.`, base);
  }
  if (state === 'input-required' || state === 'auth-required') {
    return heldOutput('payment-required', 'Tribunl task needs payment or input before judging.', {
      ...base,
      status: 'payment_required',
    });
  }
  if (!parsed.verdict) {
    return heldOutput('malformed-response', 'Tribunl response carried no verdict. Holding.', base);
  }
  const release = computeRelease({
    verdict: parsed.verdict,
    leaf: parsed.leaf,
    signer: parsed.signer,
    finality: base.finality,
    appealWaived: Boolean(opts.appealWaived),
    appealDeadline: parsed.appealDeadline,
    judgedAt: parsed.judgedAt,
    nowMs: opts.nowMs !== undefined ? opts.nowMs : Date.now(),
  });
  const out = {
    id: taskId || parsed.jobId || base.idempotencyKey || 'verdict',
    verdict: parsed.verdict,
    status: state || 'completed',
    state: release.state,
    reason: release.reason,
    detail: null,
    releasable: release.releasable,
    signed: Boolean(parsed.leaf && parsed.signer),
    taskId,
    verdictId: taskId || parsed.jobId,
    jobId: parsed.jobId,
    leaf: parsed.leaf,
    signer: parsed.signer,
    receiptUrl: parsed.receiptUrl,
    checklistId: base.checklistId,
    checklistHash: parsed.checklistHash,
    idempotencyKey: base.idempotencyKey,
    agreementId: base.agreementId,
    finality: base.finality,
    appealDeadline: parsed.appealDeadline,
    judgedAt: parsed.judgedAt,
    failedChecks: parsed.failedChecks,
    summary: parsed.summary,
  };
  if (opts.includeRaw) out.raw = task;
  return out;
}

// send(path, { method, body }) resolves to parsed JSON or throws
// an error carrying .status and/or .code. A null or non-object
// body is malformed and holds.
function createClient({ send }) {
  if (typeof send !== 'function') throw new Error('No transport available.');

  async function request(path, { method = 'GET', body } = {}) {
    const parsed = await send(path, { method, body });
    if (parsed && typeof parsed === 'object' && parsed.error) {
      throw new Error(
        `Tribunl request failed: ${parsed.error.message || JSON.stringify(parsed.error)}`,
      );
    }
    if (parsed === null || parsed === undefined || typeof parsed !== 'object') {
      const err = new Error('Tribunl response was not valid JSON. Holding.');
      err.code = 'malformed-response';
      throw err;
    }
    return parsed;
  }

  return {
    async submit({ brief, deliverable, jobType, jobValueUsd, rubric, idempotencyKey }) {
      const data = { brief, deliverable, sources: [], jobType, jobValueUsd, idempotencyKey };
      if (rubric) data.rubric = rubric;
      const payload = {
        jsonrpc: '2.0',
        id: idempotencyKey,
        method: 'SendMessage',
        params: {
          message: {
            messageId: idempotencyKey,
            role: 'ROLE_USER',
            parts: [{ text: brief }, { data }],
          },
        },
      };
      const body = await request('/', { method: 'POST', body: payload });
      const task =
        (body && body.result && (body.result.task || body.result)) || (body && body.task) || null;
      const taskId = task && (task.id || task.taskId);
      if (!taskId) {
        const err = new Error('Tribunl submit returned no task id. Holding.');
        err.code = 'malformed-response';
        throw err;
      }
      return { taskId: String(taskId), task };
    },
    async pollOnce(taskId) {
      const body = await request(`/tasks/${encodeURIComponent(taskId)}`);
      return (body && body.result && (body.result.task || body.result)) || (body && body.task) || body;
    },
    async precedent({ q, rubric, check, outcome = 'reject', limit = 5 }) {
      const params = new URLSearchParams();
      if (q) params.set('q', q);
      if (rubric) params.set('rubric', rubric);
      if (check) params.set('check', check);
      if (outcome) params.set('outcome', outcome);
      params.set('limit', String(limit));
      return request(`/precedent?${params.toString()}`);
    },
    async reputation(agentId) {
      return request(`/reputation/${encodeURIComponent(agentId)}`);
    },
  };
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function pollToTerminal({ client, taskId, timeoutSeconds, intervalSeconds, sleepFn }) {
  const deadline = Date.now() + Math.max(0, timeoutSeconds) * 1000;
  let lastTask = null;
  for (;;) {
    lastTask = await client.pollOnce(taskId);
    const state = taskState(lastTask);
    if (TERMINAL_STATES.has(state) || parseVerdictTask(lastTask).verdict) return lastTask;
    if (Date.now() >= deadline) {
      const err = new Error(
        `Timed out after ${timeoutSeconds}s waiting for Tribunl task ${taskId} (last state: ${state || 'unknown'}). Poll with Get Verdict before the next step runs.`,
      );
      err.code = 'timeout';
      err.task = lastTask;
      err.taskId = taskId;
      throw err;
    }
    await (sleepFn || sleep)(Math.max(0, intervalSeconds) * 1000);
  }
}

async function evaluateOutput(client, input, deps = {}) {
  const brief = String(input.brief || '').trim();
  const deliverable = String(input.deliverable || '');
  if (!brief) throw new Error('Brief is required.');
  if (!deliverable.trim()) throw new Error('Deliverable is required.');
  const jobType = String(input.jobType || 'research').toLowerCase();
  const checklistId = checklistIdFor(jobType, input.rubric);
  const idempotencyKey =
    strOrNull(input.idempotencyKey) ||
    deriveIdempotencyKey({
      brief,
      deliverable,
      checklistId,
      agreementId: input.agreementId,
    });
  const opts = {
    checklistId,
    idempotencyKey,
    agreementId: strOrNull(input.agreementId),
    finality: input.finality || 'appeal-window',
    appealWaived: Boolean(input.appealWaived),
    includeRaw: Boolean(input.includeRaw),
    nowMs: deps.nowMs,
  };
  let submittedTaskId = null;
  try {
    const { taskId, task } = await client.submit({
      brief,
      deliverable,
      jobType,
      jobValueUsd: Number(input.jobValueUsd || 100),
      rubric: strOrNull(input.rubric),
      idempotencyKey,
    });
    submittedTaskId = taskId;
    let finalTask = task;
    if (input.waitForVerdict !== false && !TERMINAL_STATES.has(taskState(task))) {
      finalTask = await pollToTerminal({
        client,
        taskId,
        timeoutSeconds: Number(input.pollTimeoutSeconds ?? 25),
        intervalSeconds: Number(input.pollIntervalSeconds ?? 5),
        sleepFn: deps.sleepFn,
      });
    }
    return normalizeTask(finalTask, { ...opts, taskId });
  } catch (err) {
    if (input.failClosed === false) throw err;
    return heldOutput(err.code || 'error', err.message, {
      ...opts,
      taskId: err.taskId || submittedTaskId,
    });
  }
}

async function getVerdict(client, input, deps = {}) {
  const taskId = String(input.taskId || '').trim();
  if (!taskId) throw new Error('Task ID is required.');
  const opts = {
    taskId,
    checklistId: strOrNull(input.checklistId),
    idempotencyKey: strOrNull(input.idempotencyKey),
    agreementId: strOrNull(input.agreementId),
    finality: input.finality || 'appeal-window',
    appealWaived: Boolean(input.appealWaived),
    includeRaw: Boolean(input.includeRaw),
    nowMs: deps.nowMs,
  };
  try {
    let task;
    if (input.waitForVerdict) {
      task = await pollToTerminal({
        client,
        taskId,
        timeoutSeconds: Number(input.pollTimeoutSeconds ?? 25),
        intervalSeconds: Number(input.pollIntervalSeconds ?? 5),
        sleepFn: deps.sleepFn,
      });
    } else {
      task = await client.pollOnce(taskId);
    }
    return normalizeTask(task, opts);
  } catch (err) {
    if (input.failClosed === false) throw err;
    return heldOutput(err.code || 'error', err.message, opts);
  }
}

// Precedent search output: one Zapier search item per past verdict
// the server returns. Fields pass through as returned; only an id
// is added when the server row has none, so Zapier can map items.
// No rows means an empty array, which is the Zapier search shape
// for no match. Absence of precedent is not approval.
function normalizePrecedent(raw) {
  const rows = raw && Array.isArray(raw.results) ? raw.results : [];
  return rows.map((row, index) => {
    const item = row && typeof row === 'object' ? { ...row } : { value: row };
    if (item.id === undefined || item.id === null) {
      item.id = String(item.verdictId || item.taskId || item.leaf || `precedent-${index + 1}`);
    }
    return item;
  });
}

// Reputation lookup output: the public record as returned, with
// denominators intact. It is a record, not a score. Nothing is
// added beyond an id for Zapier mapping.
function normalizeReputation(raw, agentId) {
  const item = raw && typeof raw === 'object' ? { ...raw } : {};
  if (item.id === undefined || item.id === null) item.id = String(agentId);
  if (item.agentId === undefined) item.agentId = String(agentId);
  return item;
}

module.exports = {
  DEFAULT_BASE_URL,
  TERMINAL_STATES,
  checklistIdFor,
  computeRelease,
  createClient,
  deriveIdempotencyKey,
  evaluateOutput,
  getVerdict,
  heldOutput,
  normalizePrecedent,
  normalizeReputation,
  normalizeTask,
  parseVerdictTask,
  pollToTerminal,
  taskState,
};
