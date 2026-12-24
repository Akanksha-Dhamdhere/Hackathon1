const test = require('node:test');
const assert = require('node:assert/strict');
const { parseCsv, validate, readDatasets, dateValue } = require('./import-csv');

test('CSV parser preserves commas, escaped quotes, and embedded newlines', () => {
  const rows = parseCsv('id,description\r\n1,"Water, ""safe"" check\nrequested"\r\n');
  assert.deepEqual(rows, [{ id: '1', description: 'Water, "safe" check\nrequested' }]);
});

test('dataset validation rejects broken category and department joins', () => {
  const categories = [{
    category_id: 'CAT-1',
    responsible_department_id: 'DEPT-1'
  }];
  const departments = [{ department_id: 'DEPT-1' }];
  const history = [{
    grievance_id: 'HIST-1',
    category_id: 'CAT-1',
    department_id: 'DEPT-MISSING'
  }];

  assert.throws(() => validate(categories, departments, history), /references missing department/);
});

test('dataset validation rejects duplicate source IDs', () => {
  const categories = [
    { category_id: 'CAT-1', responsible_department_id: 'DEPT-1' },
    { category_id: 'CAT-1', responsible_department_id: 'DEPT-1' }
  ];

  assert.throws(() => validate(categories, [{ department_id: 'DEPT-1' }], []), /unique category_id/);
});

test('source datasets are validated and retain their documented row counts', () => {
  const datasets = readDatasets();
  assert.equal(datasets.categories.length, 30);
  assert.equal(datasets.departments.length, 20);
  assert.equal(datasets.history.length, 800);
  assert.equal(datasets.history[0].submission_date, '2025-07-17');
  assert.equal(datasets.history.filter((row) => row.sensitive && row.ai_auto_closed).length, 0);
});

test('dataset date normalization rejects invalid calendar dates', () => {
  assert.equal(dateValue('09-05-2026', 'submission_date'), '2026-05-09');
  assert.throws(() => dateValue('31-02-2026', 'submission_date'), /Invalid date value/);
});

test('dataset validation rejects AI auto-closure for sensitive records', () => {
  const categories = [{
    category_id: 'CAT-1',
    responsible_department_id: 'DEPT-1',
    sensitive: true
  }];
  const departments = [{ department_id: 'DEPT-1' }];
  const history = [{
    grievance_id: 'HIST-1',
    category_id: 'CAT-1',
    department_id: 'DEPT-1',
    ai_auto_closed: true
  }];
  assert.throws(() => validate(categories, departments, history), /cannot be marked as AI auto-closed/);
});
