import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWritingMessages, validateWritingInput, WRITING_FORMATS, WRITING_LENGTHS } from '../lib/writing.js';

test('accepts supported writing controls and bounds the long preset', () => {
  const result = validateWritingInput({ format: 'essay', mode: 'draft', length: 'long', topic: 'The role of public parks', audience: 'city planners', tone: 'thoughtful' });
  assert.equal(result.error, undefined);
  assert.equal(result.value.maxTokens, 2048);
  assert.equal(result.value.format, 'essay');
});

test('rejects missing or unsupported options and out-of-bounds text', () => {
  assert.ok(validateWritingInput(null).error);
  assert.ok(validateWritingInput({ format: 'image', mode: 'draft', length: 'standard', topic: 'test' }).error);
  assert.ok(validateWritingInput({ format: 'script', mode: 'rewrite', length: 'standard', topic: 'test' }).error);
  assert.ok(validateWritingInput({ format: 'script', mode: 'draft', length: 'unlimited', topic: 'test' }).error);
  assert.ok(validateWritingInput({ format: 'script', mode: 'draft', length: 'toString', topic: 'test' }).error);
  assert.ok(validateWritingInput({ format: 'script', mode: 'draft', length: '__proto__', topic: 'test' }).error);
  assert.ok(validateWritingInput({ format: 'script', mode: 'draft', length: 'standard', topic: 'x'.repeat(1201) }).error);
  assert.ok(validateWritingInput({ format: 'script', mode: 'draft', length: 'standard', topic: 'a'.repeat(3), audience: 'x'.repeat(121) }).error);
});

test('keeps allowlists fixed and constructs bounded, role-separated messages', () => {
  assert.deepEqual([...WRITING_FORMATS], ['script', 'essay', 'novel', 'article', 'poem', 'email', 'speech']);
  assert.deepEqual(WRITING_LENGTHS, { concise: 512, standard: 1024, long: 2048 });
  const checked = validateWritingInput({ format: 'novel', mode: 'outline', length: 'concise', topic: 'A lighthouse on Mars', audience: '', tone: 'mysterious' }).value;
  const messages = makeWritingMessages(checked);
  assert.equal(messages.length, 2);
  assert.equal(messages[0].role, 'system');
  assert.equal(messages[1].role, 'user');
  assert.match(messages[1].content, /Create a useful, well-structured outline/);
  assert.match(messages[1].content, /A lighthouse on Mars/);
  assert.match(messages[1].content, /mysterious/);
});
