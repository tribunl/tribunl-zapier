'use strict';

/*
 * Tribunl Zapier integration (staging).
 *
 * Check this output before the next step runs. One create
 * (Evaluate Output) and three searches (Get Verdict, Precedent
 * Check, Reputation Lookup). No triggers. Verdict step only:
 * nothing here moves money or releases anything. Branch on the
 * releasable boolean with Paths or Filter.
 *
 * Staging only, built Dec 22, 2026. Not registered, not pushed,
 * not listed, no live proof. See README.md and build-report.md.
 */

const authentication = require('./authentication');
const evaluateOutput = require('./creates/evaluate_output');
const getVerdict = require('./searches/get_verdict');
const precedentCheck = require('./searches/precedent_check');
const reputationLookup = require('./searches/reputation_lookup');
const { addApiKeyHeader } = require('./lib/client');

// zapier-platform-core is pinned in package.json but is not
// installed in this staging folder, so local tests can load the
// app definition without it. At push time the installed package
// supplies the real platform version. The fallback string must
// be rechecked against the pinned version before any push.
function platformVersion() {
  try {
    return require('zapier-platform-core').version;
  } catch {
    return '19.4.0';
  }
}

const App = {
  version: require('./package.json').version,
  platformVersion: platformVersion(),
  authentication,
  flags: { cleanInputData: false },
  beforeRequest: [addApiKeyHeader],
  afterResponse: [],
  triggers: {},
  searches: {
    [getVerdict.key]: getVerdict,
    [precedentCheck.key]: precedentCheck,
    [reputationLookup.key]: reputationLookup,
  },
  creates: {
    [evaluateOutput.key]: evaluateOutput,
  },
  resources: {},
};

module.exports = App;
