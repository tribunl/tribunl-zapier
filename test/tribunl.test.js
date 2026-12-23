'use strict';

/*
 * Mock tests only. No live call, no judge spend, no trial, no
 * founder key. The transport is injected; the fake z object
 * records z.request options the way the adapter builds them.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const {
  createClient,
  deriveIdempotencyKey,
  evaluateOutput,
  getVerdict,
  normalizePrecedent,
  normalizeReputation,
  normalizeTask,
} = require('../lib/tribunl');
const { addApiKeyHeader, makeClient } = require('../lib/client');
const App = require('../index');

const NOW = Date.parse('2026-12-22T12:00:00Z');
const ROOT = path.join(__dirname, '..');

function verdictTask({ verdict = 'complete', leaf = '0xleaf', signer = '0xsigner', state = 'completed', appealDeadline = '2026-12-20T00:00:00Z' } = {}) {
  return {
    id: 'task-1',
    status: { state },
    artifacts: [
      { name: 'tribunl-verdict-text', parts: [{ text: `${verdict} summary` }] },
      {
        name: 'tribunl-verdict-data',
        parts: [
          {
            data: {
              verdict,
              leaf,
              tvfSigner: signer,
              receiptUrl: 'https://thetribunl.com/verdicts',
              checklistHash: '0xchecklist',
              appealDeadline,
              evidenceBundle: {
                jobId: 42,
                judgedAt: '2026-12-18T00:00:00Z',
                checks:
                  verdict === 'complete'
                    ? [{ id: 'claims-cited', result: 'pass', detail: 'ok' }]
                    : [{ id: 'claims-cited', result: 'fail', detail: 'unsupported claim' }],
              },
            },
          },
        ],
      },
    ],
  };
}

// Mock core transport: handler(path, options, callNumber) returns
// parsed JSON or throws.
function mockClient(handler) {
  const calls = [];
  const send = async (pathArg, options) => {
    calls.push({ path: pathArg, options });
    return handler(pathArg, options, calls.length);
  };
  return { client: createClient({ send }), calls };
}

// Fake Zapier z object: handler(options, callNumber) returns a
// z.request style response or throws like z.request does on
// non-2xx.
function fakeZ(handler) {
  const calls = [];
  return {
    calls,
    request: async (options) => {
      calls.push(options);
      return handler(options, calls.length);
    },
  };
}

const bundle = (inputData = {}) => ({
  authData: { apiKey: 'test-key' },
  inputData,
});

test('complete signed final verdict is releasable', async () => {
  const { client, calls } = mockClient(async (pathArg, options) => {
    if (options.method === 'POST') {
      return { result: { task: { id: 'task-1', status: { state: 'working' } } } };
    }
    return verdictTask();
  });
  const out = await evaluateOutput(
    client,
    { brief: 'Write it', deliverable: 'Done', jobType: 'research', jobValueUsd: 100 },
    { nowMs: NOW, sleepFn: async () => {} },
  );
  assert.equal(out.verdict, 'complete');
  assert.equal(out.releasable, true);
  assert.equal(out.state, 'final');
  assert.equal(out.leaf, '0xleaf');
  assert.equal(out.checklistHash, '0xchecklist');
  assert.ok(out.idempotencyKey.startsWith('tribunl-zapier-'));
  assert.equal(calls.length, 2);
  const submit = calls[0].options.body;
  assert.equal(submit.method, 'SendMessage');
  assert.equal(submit.params.message.messageId, out.idempotencyKey);
});

test('reject is never releasable and carries failed checks', async () => {
  const { client } = mockClient(async () => ({ result: { task: verdictTask({ verdict: 'reject' }) } }));
  const out = await evaluateOutput(
    client,
    { brief: 'Write it', deliverable: 'Wrong', finality: 'immediate' },
    { nowMs: NOW },
  );
  assert.equal(out.verdict, 'reject');
  assert.equal(out.releasable, false);
  assert.equal(out.reason, 'reject');
  assert.equal(out.failedChecks[0].id, 'claims-cited');
});

test('complete inside appeal window holds as pending-finality', () => {
  const out = normalizeTask(
    verdictTask({ appealDeadline: '2026-12-24T00:00:00Z' }),
    { nowMs: NOW, finality: 'appeal-window' },
  );
  assert.equal(out.verdict, 'complete');
  assert.equal(out.releasable, false);
  assert.equal(out.state, 'pending-finality');
  assert.equal(out.reason, 'appeal-window');
});

test('pending task is not releasable', async () => {
  const { client } = mockClient(async () => ({ id: 'task-9', status: { state: 'working' }, artifacts: [] }));
  const out = await getVerdict(client, { taskId: 'task-9', waitForVerdict: false }, { nowMs: NOW });
  assert.equal(out.releasable, false);
  assert.equal(out.state, 'pending');
  assert.equal(out.reason, 'pending');
});

test('unsigned complete is not releasable', () => {
  const out = normalizeTask(verdictTask({ leaf: null, signer: null }), {
    nowMs: NOW,
    finality: 'immediate',
  });
  assert.equal(out.verdict, 'complete');
  assert.equal(out.releasable, false);
  assert.equal(out.reason, 'unsigned-verdict');
  assert.equal(out.signed, false);
});

test('malformed terminal response and unknown verdict hold', () => {
  const malformed = normalizeTask(
    { id: 'task-2', status: { state: 'completed' }, artifacts: [] },
    { nowMs: NOW },
  );
  assert.equal(malformed.releasable, false);
  assert.equal(malformed.reason, 'malformed-response');
  const unknown = normalizeTask(verdictTask({ verdict: 'maybe' }), {
    nowMs: NOW,
    finality: 'immediate',
  });
  assert.equal(unknown.releasable, false);
  assert.equal(unknown.reason, 'unknown-verdict');
});

test('HTTP error fails closed by default and throws when failClosed is false', async () => {
  const { client } = mockClient(async () => {
    const err = new Error('Tribunl request failed: HTTP 500');
    err.status = 500;
    throw err;
  });
  const out = await evaluateOutput(client, { brief: 'B', deliverable: 'D' }, { nowMs: NOW });
  assert.equal(out.releasable, false);
  assert.equal(out.state, 'held');
  assert.match(out.detail, /HTTP 500/);
  await assert.rejects(
    evaluateOutput(client, { brief: 'B', deliverable: 'D', failClosed: false }, { nowMs: NOW }),
    /HTTP 500/,
  );
});

test('non-JSON transport body holds as malformed', async () => {
  const { client } = mockClient(async () => null);
  const out = await evaluateOutput(client, { brief: 'B', deliverable: 'D' }, { nowMs: NOW });
  assert.equal(out.releasable, false);
  assert.equal(out.reason, 'malformed-response');
});

test('idempotency derivation is stable and input-sensitive', () => {
  const a = deriveIdempotencyKey({ brief: 'B', deliverable: 'D', checklistId: 'core-research' });
  const b = deriveIdempotencyKey({ brief: 'B', deliverable: 'D', checklistId: 'core-research' });
  const c = deriveIdempotencyKey({ brief: 'B', deliverable: 'D2', checklistId: 'core-research' });
  const d = deriveIdempotencyKey({ brief: 'B', deliverable: 'D', checklistId: 'core-research', agreementId: 'a1' });
  assert.equal(a, b);
  assert.notEqual(a, c);
  assert.notEqual(a, d);
  assert.ok(a.startsWith('tribunl-zapier-'));
});

test('poll completes after pending states', async () => {
  let polls = 0;
  const { client } = mockClient(async () => {
    polls += 1;
    return polls < 3
      ? { id: 'task-1', status: { state: 'working' }, artifacts: [] }
      : verdictTask();
  });
  const out = await getVerdict(
    client,
    { taskId: 'task-1', waitForVerdict: true, pollTimeoutSeconds: 30, pollIntervalSeconds: 1 },
    { nowMs: NOW, sleepFn: async () => {} },
  );
  assert.equal(out.releasable, true);
  assert.equal(polls, 3);
});

test('poll timeout holds and carries the task id for later polling', async () => {
  const { client } = mockClient(async (pathArg, options) =>
    options.method === 'POST'
      ? { result: { task: { id: 'task-7', status: { state: 'working' } } } }
      : { id: 'task-7', status: { state: 'working' }, artifacts: [] },
  );
  const out = await evaluateOutput(
    client,
    { brief: 'B', deliverable: 'D', pollTimeoutSeconds: 0, pollIntervalSeconds: 1 },
    { nowMs: NOW, sleepFn: async () => {} },
  );
  assert.equal(out.releasable, false);
  assert.equal(out.reason, 'timeout');
  assert.equal(out.taskId, 'task-7');
});

test('precedent and reputation use free read endpoints and normalize honestly', async () => {
  const { client, calls } = mockClient(async (pathArg) =>
    pathArg.startsWith('/precedent')
      ? { denominator: { matched: 1 }, results: [{ outcome: 'reject', summary: 's' }] }
      : { alias: 'vault-007', complete: 4, total: 6 },
  );
  const precedent = normalizePrecedent(
    await client.precedent({ rubric: 'core-research', check: 'claims-cited' }),
  );
  assert.equal(precedent.length, 1);
  assert.equal(precedent[0].outcome, 'reject');
  assert.ok(precedent[0].id);
  assert.match(calls[0].path, /^\/precedent\?/);
  assert.match(calls[0].path, /outcome=reject/);
  const reputation = normalizeReputation(await client.reputation('vault-007'), 'vault-007');
  assert.equal(reputation.alias, 'vault-007');
  assert.equal(reputation.complete, 4);
  assert.equal(reputation.total, 6);
  assert.equal(reputation.id, 'vault-007');
  assert.match(calls[1].path, /^\/reputation\/vault-007$/);
  assert.deepEqual(normalizePrecedent({ results: [] }), []);
});

test('app definition shape: one create, three searches, no triggers, custom auth', () => {
  assert.equal(App.version, '0.0.1');
  assert.ok(App.platformVersion);
  assert.deepEqual(Object.keys(App.creates), ['evaluate_output']);
  assert.deepEqual(Object.keys(App.searches).sort(), ['get_verdict', 'precedent_check', 'reputation_lookup']);
  assert.deepEqual(Object.keys(App.triggers), []);
  assert.equal(App.authentication.type, 'custom');
  const apiKey = App.authentication.fields.find((f) => f.key === 'apiKey');
  assert.equal(apiKey.type, 'password');
  assert.equal(apiKey.required, true);
  assert.equal(typeof App.authentication.test, 'function');
  assert.equal(App.beforeRequest.length, 1);
  for (const op of [...Object.values(App.creates), ...Object.values(App.searches)]) {
    assert.ok(op.key && op.noun && op.display.label && op.display.description);
    assert.equal(typeof op.operation.perform, 'function');
    assert.ok(Array.isArray(op.operation.inputFields));
    assert.ok(Array.isArray(op.operation.outputFields));
    assert.ok(op.operation.sample && op.operation.sample.id);
  }
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  assert.equal(pkg.main, 'index.js');
  assert.ok(pkg.dependencies['zapier-platform-core']);
});

test('beforeRequest adds the API key header and never overwrites', () => {
  const req = { headers: {} };
  addApiKeyHeader(req, null, bundle());
  assert.equal(req.headers['X-API-Key'], 'test-key');
  const preset = { headers: { 'X-API-Key': 'already-set' } };
  addApiKeyHeader(preset, null, bundle());
  assert.equal(preset.headers['X-API-Key'], 'already-set');
  const noKey = { headers: {} };
  addApiKeyHeader(noKey, null, { authData: {} });
  assert.equal(noKey.headers['X-API-Key'], undefined);
});

test('evaluate create perform returns branching signal with mocked z.request', async () => {
  const z = fakeZ(async (options) =>
    options.method === 'POST'
      ? { status: 200, json: { result: { task: verdictTask({ appealDeadline: '2020-01-01T00:00:00Z' }) } } }
      : { status: 200, json: verdictTask({ appealDeadline: '2020-01-01T00:00:00Z' }) },
  );
  const out = await App.creates.evaluate_output.operation.perform(
    z,
    bundle({
      brief: 'Write it',
      deliverable: 'Done',
      job_type: 'research',
      job_value_usd: 100,
      agreement_id: 'agreement-1',
      finality: 'immediate',
      wait_for_verdict: true,
      fail_closed: true,
    }),
  );
  assert.equal(out.verdict, 'complete');
  assert.equal(out.releasable, true);
  assert.equal(out.agreementId, 'agreement-1');
  assert.equal(z.calls[0].url, 'https://a2a.thetribunl.com/');
  assert.equal(z.calls[0].method, 'POST');
  const submit = JSON.parse(z.calls[0].body);
  assert.equal(submit.method, 'SendMessage');
  assert.equal(submit.params.message.messageId, out.idempotencyKey);
});

test('get verdict search returns a one-item held array on HTTP error', async () => {
  const z = fakeZ(async () => {
    const err = new Error('HTTP 503');
    err.status = 503;
    throw err;
  });
  const out = await App.searches.get_verdict.operation.perform(
    z,
    bundle({ task_id: 'task-1', fail_closed: true }),
  );
  assert.equal(Array.isArray(out), true);
  assert.equal(out.length, 1);
  assert.equal(out[0].releasable, false);
  assert.equal(out[0].state, 'held');
  assert.equal(z.calls[0].url, 'https://a2a.thetribunl.com/tasks/task-1');
});

test('adapter parses content bodies and surfaces non-2xx status', async () => {
  const okZ = fakeZ(async () => ({ status: 200, content: JSON.stringify({ alias: 'v1' }) }));
  const record = await makeClient(okZ, bundle()).reputation('v1');
  assert.equal(record.alias, 'v1');
  const badZ = fakeZ(async () => ({ status: 500, json: { message: 'nope' } }));
  await assert.rejects(makeClient(badZ, bundle()).reputation('v1'), /nope/);
});

test('example outline branches on releasable and holds by default', () => {
  const outline = JSON.parse(
    fs.readFileSync(path.join(ROOT, 'examples', 'zap-outline.json'), 'utf8'),
  );
  const paths = outline.steps.find((s) => s.app === 'Paths').paths;
  assert.match(paths[0].condition, /releasable is true/);
  assert.ok(paths.some((p) => /releasable is false/.test(p.condition)));
  const md = fs.readFileSync(path.join(ROOT, 'examples', 'zap-outline.md'), 'utf8');
  assert.match(md, /Delay/);
  assert.match(md, /Get Verdict/);
});

test('staging copy scan: no banned words, no em dashes', () => {
  const banned = [
    'insur' + 'ance',
    'guaran' + 'tee',
    'cust' + 'ody',
    'we hold your ' + 'funds',
    'risk' + '-free',
  ];
  const emDash = '\u2014';
  const files = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === 'test' || entry.name === 'node_modules') continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(js|md|json)$/.test(entry.name)) files.push(full);
    }
  };
  walk(ROOT);
  assert.ok(files.length >= 10);
  for (const file of files) {
    const text = fs.readFileSync(file, 'utf8').toLowerCase();
    for (const word of banned) {
      assert.ok(!text.includes(word), `${file} contains banned word`);
    }
    assert.ok(!text.includes(emDash), `${file} contains an em dash`);
  }
});
