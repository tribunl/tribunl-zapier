'use strict';

/*
 * Search: Get Verdict (staging).
 *
 * Polls one Tribunl task by ID and returns a one-item array with
 * the verdict object, held or final, so Paths can branch on
 * releasable. A held result is still returned as an item on
 * purpose: an empty search result would stop the Zap before the
 * hold branch could run. Pending is never releasable.
 *
 * Pair with a Delay step when Evaluate Output held with reason
 * timeout or pending, or when the appeal window needs to pass
 * before finality.
 */

const { getVerdict } = require('../lib/tribunl');
const { makeClient } = require('../lib/client');
const {
  agreementIdField,
  appealWaivedField,
  boolOr,
  failClosedField,
  finalityField,
  idempotencyKeyField,
  numberOr,
  verdictOutputFields,
  verdictSample,
} = require('../lib/fields');

const perform = async (z, bundle) => {
  const input = bundle.inputData || {};
  const result = await getVerdict(makeClient(z, bundle), {
    taskId: input.task_id,
    checklistId: input.checklist_id || null,
    agreementId: input.agreement_id || null,
    idempotencyKey: input.idempotency_key || null,
    finality: input.finality || 'appeal-window',
    appealWaived: boolOr(input.appeal_waived, false),
    waitForVerdict: boolOr(input.wait_for_verdict, false),
    pollTimeoutSeconds: numberOr(input.poll_timeout_seconds, 25),
    pollIntervalSeconds: numberOr(input.poll_interval_seconds, 5),
    failClosed: boolOr(input.fail_closed, true),
  });
  return [result];
};

module.exports = {
  key: 'get_verdict',
  noun: 'Verdict',
  display: {
    label: 'Get Verdict',
    description:
      'Poll a Tribunl task by ID. Returns the verdict and a releasable signal for branching. Pending, reject, and unsigned verdicts hold.',
  },
  operation: {
    perform,
    inputFields: [
      {
        key: 'task_id',
        label: 'Task ID',
        type: 'string',
        required: true,
        helpText: 'The taskId returned by Evaluate Output.',
      },
      agreementIdField,
      idempotencyKeyField,
      {
        key: 'checklist_id',
        label: 'Checklist ID',
        type: 'string',
        required: false,
        helpText: 'Optional. Echoed back for your records.',
      },
      finalityField,
      appealWaivedField,
      {
        key: 'wait_for_verdict',
        label: 'Wait for Verdict',
        type: 'boolean',
        required: false,
        default: 'false',
        helpText: 'Poll briefly inside this step instead of a single check.',
      },
      {
        key: 'poll_timeout_seconds',
        label: 'Poll Timeout (seconds)',
        type: 'integer',
        required: false,
        default: '25',
      },
      {
        key: 'poll_interval_seconds',
        label: 'Poll Interval (seconds)',
        type: 'integer',
        required: false,
        default: '5',
      },
      failClosedField,
    ],
    outputFields: verdictOutputFields,
    sample: verdictSample,
  },
};
