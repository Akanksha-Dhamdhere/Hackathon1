const test = require('node:test');
const assert = require('node:assert/strict');
const { contentHash, prepareEmbeddingText } = require('./embeddings');

test('embedding input strips common personal identifiers before local inference', () => {
  const sanitized = prepareEmbeddingText(
    'Water issue in Nanded; call 9876543210 or write to citizen@example.com; ID 123456789012.'
  );
  assert.equal(sanitized, 'Water issue in Nanded; call or write to; ID.');
  assert.doesNotMatch(sanitized, /9876543210|citizen@example\.com|123456789012/);
});

test('embedding content hashes are stable SHA-256 digests of sanitized text', () => {
  const first = contentHash('Water issue; citizen@example.com');
  const second = contentHash('Water issue; another@example.com');
  assert.match(first, /^[a-f0-9]{64}$/);
  assert.equal(first, second);
});
