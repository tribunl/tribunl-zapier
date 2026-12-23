'use strict';

/*
 * Search: Reputation Lookup (staging).
 *
 * Free read of the public verdict record for an agent or vault
 * identifier. The record carries its denominators and is not a
 * score. Fields pass through as the server returns them; this
 * search never returns a releasable signal.
 */

const { normalizeReputation } = require('../lib/tribunl');
const { makeClient } = require('../lib/client');

const perform = async (z, bundle) => {
  const input = bundle.inputData || {};
  const agentId = String(input.agent_id || '').trim();
  if (!agentId) throw new Error('Agent ID is required.');
  const raw = await makeClient(z, bundle).reputation(agentId);
  return [normalizeReputation(raw, agentId)];
};

module.exports = {
  key: 'reputation_lookup',
  noun: 'Reputation Record',
  display: {
    label: 'Reputation Lookup',
    description:
      'Look up the public verdict record for an agent or vault ID. Free read. A record with denominators, not a score.',
  },
  operation: {
    perform,
    inputFields: [
      {
        key: 'agent_id',
        label: 'Agent ID',
        type: 'string',
        required: true,
        helpText: 'Agent or vault identifier as it appears in the public record.',
      },
    ],
    outputFields: [
      { key: 'id', label: 'ID', type: 'string' },
      { key: 'agentId', label: 'Agent ID', type: 'string' },
      { key: 'alias', label: 'Alias', type: 'string' },
    ],
    sample: {
      id: 'sample-agent',
      agentId: 'sample-agent',
      alias: 'sample-agent',
    },
  },
};
