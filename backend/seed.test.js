const test = require('node:test');
const assert = require('node:assert/strict');
const { makeSeed } = require('./seed');

test('synthetic seed mirrors the documented table sizes and safety checks', () => {
  const seed = makeSeed();
  const categoryIds = new Set(seed.categories.map((row) => row.category_id));
  const departmentIds = new Set(seed.departments.map((row) => row.department_id));

  assert.equal(seed.categories.length, 30);
  assert.equal(seed.departments.length, 20);
  assert.equal(seed.history.length, 800);
  assert.equal(seed.history.filter((row) => row.sensitive).length, 127);
  assert.equal(seed.history.filter((row) => row.resolution_date).length, 496);
  assert.equal(seed.history.filter((row) => row.sensitive && row.ai_auto_closed).length, 0);
  assert.ok(seed.categories.every((row) => departmentIds.has(row.responsible_department_id)));
  assert.ok(seed.history.every((row) => categoryIds.has(row.category_id) && departmentIds.has(row.department_id)));
});
