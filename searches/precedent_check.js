'use strict';

/*
 * Search: Precedent Check (staging).
 *
 * Free read over past rejected verdicts. Read the reject
 * reasoning before submitting so the same mistake is not
 * repeated. Absence of precedent is not approval, and this
 * search never returns a releasable signal.
 *
 * Returns one item per server row, or an empty array when
 * nothing matches, which is the Zapier search shape for no
 * match. Turn on continue-if-not-found in the Zap if the flow
 * must proceed with no precedent.
 */

const { normalizePrecedent } = require('../lib/tribunl');
const { makeClient } = require('../lib/client');
const { numberOr } = require('../lib/fields');

const perform = async (z, bundle) => {
  const input = bundle.inputData || {};
  const raw = await makeClient(z, bundle).precedent({
    q: input.query || null,
    rubric: input.rubric || null,
    check: input.check || null,
    outcome: input.outcome || 'reject',
    limit: numberOr(input.limit, 5),
  });
  return normalizePrecedent(raw);
};

module.exports = {
  key: 'precedent_check',
  noun: 'Precedent',
  display: {
    label: 'Precedent Check',
    description:
      'Search past rejected verdicts for the same checklist or check. Free read. No match is not approval.',
  },
  operation: {
    perform,
    inputFields: [
      {
        key: 'query',
        label: 'Query',
        type: 'string',
        required: false,
        helpText: 'Free text to match against past verdicts.',
      },
      {
        key: 'rubric',
        label: 'Checklist or Rubric',
        type: 'string',
        required: false,
        helpText: 'For example core-research.',
      },
      {
        key: 'check',
        label: 'Check ID',
        type: 'string',
        required: false,
        helpText: 'For example claims-cited.',
      },
      {
        key: 'outcome',
        label: 'Outcome',
        type: 'string',
        required: false,
        default: 'reject',
        choices: {
          reject: 'Reject',
          complete: 'Complete',
        },
      },
      {
        key: 'limit',
        label: 'Limit',
        type: 'integer',
        required: false,
        default: '5',
      },
    ],
    outputFields: [
      { key: 'id', label: 'ID', type: 'string' },
      { key: 'outcome', label: 'Outcome', type: 'string' },
      { key: 'verdict', label: 'Verdict', type: 'string' },
      { key: 'summary', label: 'Summary', type: 'string' },
      { key: 'receiptUrl', label: 'Receipt URL', type: 'string' },
    ],
    sample: {
      id: 'sample-precedent',
      outcome: 'reject',
      verdict: 'reject',
      summary: 'Sample precedent row. Dummy values only.',
      receiptUrl: 'https://thetribunl.com/verdicts',
    },
  },
};
