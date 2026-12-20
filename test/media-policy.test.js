import test from 'node:test';
import assert from 'node:assert/strict';
import { isReusableLicense, isTrustedHttpsUrl } from '../lib/media-policy.js';

test('recognizes public-domain and supported free license labels', () => {
  for (const license of ['CC0', 'CC0 1.0', 'Public domain', 'PD', 'CC BY 4.0', 'CC BY-SA 3.0', 'GFDL 1.2', 'GNU Free Documentation License', 'Free Art License 1.3']) {
    assert.equal(isReusableLicense(license), true, `expected ${license} to be accepted`);
  }
});

test('does not enable downloads for missing, non-commercial, no-derivatives, or unknown licenses', () => {
  for (const license of ['', 'Unknown', 'All rights reserved', 'CC BY-NC 4.0', 'CC BY-NC-SA 4.0', 'CC BY-ND 4.0']) {
    assert.equal(isReusableLicense(license), false, `expected ${license || '(empty)'} to be rejected`);
  }
});

test('accepts trusted HTTPS subdomains but rejects lookalike hosts and unsafe URLs', () => {
  assert.equal(isTrustedHttpsUrl('https://upload.wikimedia.org/media/file.jpg', 'wikimedia.org'), true);
  assert.equal(isTrustedHttpsUrl('https://en.wikipedia.org/wiki/Topic', 'wikipedia.org'), true);
  assert.equal(isTrustedHttpsUrl('http://upload.wikimedia.org/media/file.jpg', 'wikimedia.org'), false);
  assert.equal(isTrustedHttpsUrl('https://evilwikimedia.org/file.jpg', 'wikimedia.org'), false);
  assert.equal(isTrustedHttpsUrl('https://user@upload.wikimedia.org/file.jpg', 'wikimedia.org'), false);
  assert.equal(isTrustedHttpsUrl('https://upload.wikimedia.org:444/file.jpg', 'wikimedia.org'), false);
});
