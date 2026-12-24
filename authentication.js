'use strict';

/*
 * Custom (API key) authentication.
 *
 * The user connects with a Tribunl API key. The key reaches perform
 * functions as bundle.authData.apiKey and is added to requests by the
 * beforeRequest middleware in index.js.
 *
 * The connection test calls GET /account/me on DEFAULT_BASE_URL
 * (https://a2a.thetribunl.com), which validates the key and returns
 * the account profile used for the connection label.
 */

const { DEFAULT_BASE_URL } = require('./lib/tribunl');
const { parseResponse } = require('./lib/client');

const test = async (z, bundle) => {
  const response = await z.request({
    url: `${DEFAULT_BASE_URL}/account/me`,
    method: 'GET',
    headers: { 'A2A-Version': '1.0' },
  });
  return parseResponse(response) || {};
};

module.exports = {
  type: 'custom',
  test,
  fields: [
    {
      key: 'apiKey',
      label: 'API Key',
      type: 'password',
      required: true,
      helpText:
        'Tribunl API key from your Tribunl account at https://thetribunl.com. Trials: 5 free verdicts per account after a card is saved, core and retail checklists only.',
    },
  ],
  connectionLabel: '{{email}}',
};
