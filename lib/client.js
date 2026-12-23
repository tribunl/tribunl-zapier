'use strict';

/*
 * Zapier transport adapter (staging).
 *
 * Wraps z.request into the send(path, { method, body }) shape the
 * core expects. The API key header is added by the beforeRequest
 * middleware in index.js, not here, so Zapier can also apply the
 * connection credentials outside Zaps. This adapter never prints
 * the key.
 *
 * Staging note: the exact z.request response and error shapes
 * have not been live-verified against Zapier. The adapter reads
 * response.json when present, falls back to parsing
 * response.content, and normalizes thrown errors (z.request
 * throws on non-2xx by default) into errors carrying .status.
 * Every failure path still lands in the core fail-closed hold.
 */

const { DEFAULT_BASE_URL, createClient } = require('./tribunl');

function baseUrlFrom(bundle) {
  const raw =
    bundle && bundle.authData && typeof bundle.authData.baseUrl === 'string'
      ? bundle.authData.baseUrl.trim()
      : '';
  return (raw || DEFAULT_BASE_URL).replace(/\/+$/, '');
}

function parseResponse(response) {
  if (!response || typeof response !== 'object') return null;
  if (response.json !== undefined && response.json !== null) return response.json;
  if (typeof response.content === 'string' && response.content) {
    try {
      return JSON.parse(response.content);
    } catch {
      return null;
    }
  }
  return null;
}

function normalizeError(err) {
  if (err && (err.status || err.code)) return err;
  const status =
    (err && err.response && err.response.status) ||
    (err && err.statusCode) ||
    null;
  const message =
    (err && err.message) || 'Tribunl request failed. Holding.';
  const wrapped = new Error(message);
  if (status) wrapped.status = status;
  if (/timed?\s?out|timeout/i.test(message)) wrapped.code = 'timeout';
  return wrapped;
}

function makeSend(z, bundle) {
  const root = baseUrlFrom(bundle);
  return async function send(path, { method = 'GET', body } = {}) {
    let response;
    try {
      response = await z.request({
        url: `${root}${path}`,
        method,
        headers: { 'Content-Type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch (err) {
      throw normalizeError(err);
    }
    const status = response && response.status;
    const parsed = parseResponse(response);
    if (typeof status === 'number' && (status < 200 || status >= 300)) {
      const detail =
        (parsed && parsed.error && (parsed.error.message || JSON.stringify(parsed.error))) ||
        (parsed && parsed.message) ||
        `HTTP ${status}`;
      const err = new Error(`Tribunl request failed: ${detail}`);
      err.status = status;
      throw err;
    }
    return parsed;
  };
}

function makeClient(z, bundle) {
  return createClient({ send: makeSend(z, bundle) });
}

// beforeRequest middleware: add the connection API key as the
// X-API-Key header on every z.request call. Registered in
// index.js. Never overwrites a header that is already set.
function addApiKeyHeader(request, z, bundle) {
  const apiKey =
    bundle && bundle.authData && typeof bundle.authData.apiKey === 'string'
      ? bundle.authData.apiKey.trim()
      : '';
  if (apiKey) {
    request.headers = request.headers || {};
    if (!request.headers['X-API-Key']) request.headers['X-API-Key'] = apiKey;
  }
  return request;
}

module.exports = { addApiKeyHeader, baseUrlFrom, makeClient, makeSend, normalizeError, parseResponse };
