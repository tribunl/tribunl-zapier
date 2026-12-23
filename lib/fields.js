'use strict';

/*
 * Shared input and output field definitions (staging).
 * Input keys are snake_case per Zapier convention. Output keys
 * match the other Tribunl staging packs so branching conditions
 * read the same everywhere: releasable, verdict, reason.
 */

const finalityField = {
  key: 'finality',
  label: 'Finality',
  type: 'string',
  required: false,
  default: 'appeal-window',
  choices: {
    'appeal-window': 'Appeal window (48 hours, then final)',
    immediate: 'Immediate (final on signed complete)',
  },
  helpText:
    'When a signed complete verdict counts as final. Choose before judging. Never set this from model output.',
};

const appealWaivedField = {
  key: 'appeal_waived',
  label: 'Appeal Waived',
  type: 'boolean',
  required: false,
  default: 'false',
  helpText:
    'True only when a recorded appeal waiver exists for this agreement. Never set this from model output.',
};

const failClosedField = {
  key: 'fail_closed',
  label: 'Fail Closed',
  type: 'boolean',
  required: false,
  default: 'true',
  helpText:
    'On (default): errors and timeouts return a held result with releasable false so Paths can branch. Off: the Zap step errors instead.',
};

const agreementIdField = {
  key: 'agreement_id',
  label: 'Agreement ID',
  type: 'string',
  required: false,
  helpText: 'Your agreement or job identifier. Used in the derived idempotency key and echoed back.',
};

const idempotencyKeyField = {
  key: 'idempotency_key',
  label: 'Idempotency Key',
  type: 'string',
  required: false,
  helpText:
    'Leave blank to derive one from the agreement, checklist, brief, and deliverable. The next step must dedupe on the returned key.',
};

const verdictOutputFields = [
  { key: 'id', label: 'ID', type: 'string' },
  { key: 'verdict', label: 'Verdict', type: 'string' },
  { key: 'status', label: 'Status', type: 'string' },
  { key: 'state', label: 'State', type: 'string' },
  { key: 'reason', label: 'Reason', type: 'string' },
  { key: 'detail', label: 'Detail', type: 'string' },
  { key: 'releasable', label: 'Releasable', type: 'boolean' },
  { key: 'signed', label: 'Signed', type: 'boolean' },
  { key: 'taskId', label: 'Task ID', type: 'string' },
  { key: 'verdictId', label: 'Verdict ID', type: 'string' },
  { key: 'leaf', label: 'Leaf', type: 'string' },
  { key: 'signer', label: 'Signer', type: 'string' },
  { key: 'receiptUrl', label: 'Receipt URL', type: 'string' },
  { key: 'checklistId', label: 'Checklist ID', type: 'string' },
  { key: 'checklistHash', label: 'Checklist Hash', type: 'string' },
  { key: 'idempotencyKey', label: 'Idempotency Key', type: 'string' },
  { key: 'agreementId', label: 'Agreement ID', type: 'string' },
  { key: 'finality', label: 'Finality', type: 'string' },
  { key: 'appealDeadline', label: 'Appeal Deadline', type: 'string' },
  { key: 'summary', label: 'Summary', type: 'string' },
];

// Fallback sample Zapier shows when no live sample exists. Dummy
// values only; it is not a real verdict.
const verdictSample = {
  id: 'sample-task',
  verdict: 'complete',
  status: 'completed',
  state: 'final',
  reason: 'appeal-window-closed',
  detail: null,
  releasable: true,
  signed: true,
  taskId: 'sample-task',
  verdictId: 'sample-task',
  leaf: '0xsampleleaf',
  signer: '0xsamplesigner',
  receiptUrl: 'https://thetribunl.com/verdicts',
  checklistId: 'core-research',
  checklistHash: '0xsamplechecklist',
  idempotencyKey: 'tribunl-zapier-sample',
  agreementId: 'sample-agreement',
  finality: 'appeal-window',
  appealDeadline: '2026-12-20T00:00:00Z',
  summary: 'Sample summary. Dummy values only.',
  failedChecks: [],
};

function boolOr(value, fallback) {
  if (value === undefined || value === null || value === '') return fallback;
  if (typeof value === 'string') return value.toLowerCase() === 'true';
  return Boolean(value);
}

function numberOr(value, fallback) {
  const n = Number(value);
  return Number.isFinite(n) && value !== '' && value !== null && value !== undefined
    ? n
    : fallback;
}

module.exports = {
  agreementIdField,
  appealWaivedField,
  boolOr,
  failClosedField,
  finalityField,
  idempotencyKeyField,
  numberOr,
  verdictOutputFields,
  verdictSample,
};
