'use strict';

/*
 * Create: Evaluate Output (staging).
 *
 * Submits brief plus deliverable for judging and returns the
 * verdict object for Paths or Filter branching. This is a verdict
 * step only: it has no payment or release action and never moves
 * money. Branch on releasable. Every outcome that is not a final,
 * signed, complete verdict returns releasable false.
 *
 * Polling inside the step is short by default (25 seconds)
 * because a Zap step cannot wait minutes. If judging takes
 * longer, the result holds with reason timeout and carries the
 * taskId: add a Delay step, then Get Verdict, then branch.
 */

const { evaluateOutput } = require('../lib/tribunl');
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
  return evaluateOutput(makeClient(z, bundle), {
    brief: input.brief,
    deliverable: input.deliverable,
    jobType: input.job_type || 'research',
    rubric: input.rubric || null,
    jobValueUsd: numberOr(input.job_value_usd, 100),
    agreementId: input.agreement_id || null,
    idempotencyKey: input.idempotency_key || null,
    finality: input.finality || 'appeal-window',
    appealWaived: boolOr(input.appeal_waived, false),
    waitForVerdict: boolOr(input.wait_for_verdict, true),
    pollTimeoutSeconds: numberOr(input.poll_timeout_seconds, 25),
    pollIntervalSeconds: numberOr(input.poll_interval_seconds, 5),
    failClosed: boolOr(input.fail_closed, true),
  });
};

module.exports = {
  key: 'evaluate_output',
  noun: 'Verdict',
  display: {
    label: 'Evaluate Output',
    description:
      'Judge delivered work against a brief and checklist. Returns a complete or reject verdict and a releasable signal for branching. Verdict only: this step never moves money.',
  },
  operation: {
    perform,
    inputFields: [
      {
        key: 'brief',
        label: 'Brief',
        type: 'text',
        required: true,
        helpText: 'The brief or instructions the work was done against. Locked before judging.',
      },
      {
        key: 'deliverable',
        label: 'Deliverable',
        type: 'text',
        required: true,
        helpText: 'The delivered output to check, for example the previous step output.',
      },
      {
        key: 'job_type',
        label: 'Job Type',
        type: 'string',
        required: false,
        default: 'research',
        choices: {
          research: 'Research (core)',
          code: 'Code (core)',
          data: 'Data (core)',
          retail: 'Retail',
          b2b: 'B2B',
        },
        helpText:
          'House checklist to judge against. Core and retail verdicts are $2 after trials, B2B is $25, same flat fee on complete or reject. Core and retail job value floor is $25.',
      },
      {
        key: 'rubric',
        label: 'Custom Rubric ID',
        type: 'string',
        required: false,
        helpText: 'Optional custom rubric identifier. Overrides the house checklist.',
      },
      {
        key: 'job_value_usd',
        label: 'Job Value (USD)',
        type: 'number',
        required: false,
        default: '100',
        helpText: 'Value of the job being checked. Used for checklist routing, not for any payment.',
      },
      agreementIdField,
      idempotencyKeyField,
      finalityField,
      appealWaivedField,
      {
        key: 'wait_for_verdict',
        label: 'Wait for Verdict',
        type: 'boolean',
        required: false,
        default: 'true',
        helpText:
          'Poll briefly inside this step. Off returns pending with a taskId to poll later with Get Verdict.',
      },
      {
        key: 'poll_timeout_seconds',
        label: 'Poll Timeout (seconds)',
        type: 'integer',
        required: false,
        default: '25',
        helpText:
          'Keep this short. On timeout the result holds and carries the taskId for a Delay plus Get Verdict pattern.',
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
