const test = require('node:test');
const assert = require('node:assert/strict');
const { eligibleHistory, findHistoricalEvidence } = require('./vector-search');

test('vector index excludes sensitive, identity-hidden, and uncategorized history', () => {
  const categories = [
    { category_id: 'SAFE', sensitive: false, identity_hiding: false },
    { category_id: 'SENSITIVE', sensitive: true, identity_hiding: false },
    { category_id: 'HIDDEN', sensitive: false, identity_hiding: true }
  ];
  const history = [
    { grievance_id: '1', category_id: 'SAFE', complaint_text: 'water service stopped' },
    { grievance_id: '2', category_id: 'SENSITIVE', complaint_text: 'private case' },
    { grievance_id: '3', category_id: 'SAFE', complaint_text: 'protected case', identity_hiding: true },
    { grievance_id: '4', category_id: 'HIDDEN', complaint_text: 'hidden category case' },
    { grievance_id: '5', category_id: 'MISSING', complaint_text: 'uncategorized case' }
  ];

  assert.deepEqual(eligibleHistory(history, categories).map((record) => record.grievance_id), ['1']);
});

test('vector search returns empty results instead of throwing on PII-only text', async () => {
  const results = await findHistoricalEvidence({}, '9876543210 user@example.com');
  assert.deepEqual(results, []);
});
