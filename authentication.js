'use strict';

/*
 * Custom (API key) authentication (staging).
 *
 * The user connects with a Tribunl API key. The key reaches
 * perform functions as bundle.authData.apiKey and is added to
 * requests by the beforeRequest middleware in index.js.
 *
 * Staging uncertainty: the test call hits the bridge /health
 * route, the same route the n8n staging credential test uses.
 * That proves the bridge is reachable with the connection
 * applied. Whether /health rejects a bad key, and whether a
 * dedicated authenticated profile route exists, must be verified
 * before any push. Do not claim the test validates the key until
 * that check has run.
 */

const { baseUrlFrom, parseResponse } = require('./lib/client');

const test = async (z, bundle) => {
  const response = await z.request({
    url: `${baseUrlFrom(bundle)}/health`,
    method: 'GET',
  });
  return parseResponse(response) || {};
};

module.exports = {
  type: 'custom',
  fields: [
    {
      key: 'apiKey',
      label: 'API Key',
      type: 'password',
      required: true,
      helpText:
        'Tribunl API key from your Tribunl account at https://thetribunl.com. Trials: 5 free verdicts per account after a card is saved, core and retail checklists only.',
    },
    {
      key: 'baseUrl',
      label: 'Base URL',
      type: 'string',
      required: false,
      helpText:
        'Leave blank for https://a2a.thetribunl.com. Change only if Tribunl gives you another bridge URL.',
    },
  ],
  test,
};
