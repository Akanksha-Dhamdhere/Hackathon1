const test = require('node:test');
const assert = require('node:assert/strict');
const { readDatasets } = require('./import-csv');
const {
  ensureSchema,
  createCitizenAccount,
  getCitizenAccountByEmail,
  citizenEmailExists,
  migrateCitizenAccounts,
  importReferenceData,
  searchHistoricalVectors
} = require('./postgres');

test('PostgreSQL schema includes the assistant retrieval view and history search index', async () => {
  const statements = [];
  await ensureSchema({
    query: async (statement) => { statements.push(statement); }
  });
  assert.ok(statements.some((statement) => statement.includes('CREATE OR REPLACE VIEW assistant_knowledge')));
  assert.ok(statements.some((statement) => statement.includes('historical_grievances_search_idx')));
  assert.ok(statements.some((statement) => statement.includes('historical_grievance_embeddings')));
  assert.ok(statements.some((statement) => statement.includes('jansetu_cosine_similarity')));
  assert.ok(statements.some((statement) => statement.includes('CREATE TABLE IF NOT EXISTS citizens')));
  assert.ok(statements.some((statement) => statement.includes('email TEXT NOT NULL UNIQUE')));
});

test('citizen accounts are inserted and retrieved from PostgreSQL without exposing password fields', async () => {
  const row = {
    user_id: 'USR-CITIZEN1',
    full_name: 'Demo Citizen',
    age: 29,
    phone: '9876543210',
    email: 'citizen@example.invalid',
    gender: 'female',
    profession: 'teacher',
    address: '12 Sample Road, Nanded',
    password_salt: 'salt',
    password_hash: 'hash',
    created_at: new Date('2026-12-24T00:00:00.000Z'),
    active: true
  };
  const calls = [];
  const pool = {
    async query(statement, values) {
      calls.push({ statement, values });
      if (statement.startsWith('INSERT INTO citizens')) return { rows: [row] };
      if (statement.startsWith('SELECT EXISTS')) return { rows: [{ email_exists: true }] };
      return { rows: [row] };
    }
  };
  const created = await createCitizenAccount(pool, {
    user_id: row.user_id,
    display_name: row.full_name,
    age: row.age,
    phone: row.phone,
    email: row.email,
    gender: row.gender,
    profession: row.profession,
    address: row.address,
    password_salt: row.password_salt,
    password_hash: row.password_hash,
    created_at: row.created_at.toISOString(),
    active: row.active
  });
  const loaded = await getCitizenAccountByEmail(pool, row.email);

  assert.equal(created.user_id, row.user_id);
  assert.equal(created.display_name, row.full_name);
  assert.equal(created.role, 'citizen');
  assert.equal(loaded.email, row.email);
  assert.equal(await citizenEmailExists(pool, row.email), true);
  assert.ok(calls[0].statement.includes('INSERT INTO citizens'));
  assert.equal(calls[0].values.includes('Strong-Citizen-Password-123!'), false);
});

test('legacy local citizen accounts are migrated transactionally to PostgreSQL', async () => {
  const calls = [];
  const client = {
    async query(statement, values = []) { calls.push({ statement, values }); },
    release() { calls.push({ statement: 'RELEASE' }); }
  };
  await migrateCitizenAccounts({ connect: async () => client }, [{
    user_id: 'USR-CITIZEN1',
    display_name: 'Demo Citizen',
    age: 29,
    phone: '9876543210',
    email: 'citizen@example.invalid',
    gender: 'female',
    profession: 'teacher',
    address: '12 Sample Road, Nanded',
    password_salt: 'salt',
    password_hash: 'hash',
    created_at: '2026-12-24T00:00:00.000Z',
    active: true
  }]);

  assert.equal(calls[0].statement, 'BEGIN');
  const insert = calls.find((call) => call.statement.startsWith('INSERT INTO citizens'));
  assert.ok(insert);
  assert.ok(insert.statement.includes('ON CONFLICT (email) DO NOTHING'));
  assert.ok(calls.some((call) => call.statement === 'COMMIT'));
  assert.equal(calls[calls.length - 1].statement, 'RELEASE');
});

test('historical vector retrieval enforces privacy filters and uses PostgreSQL cosine similarity', async () => {
  let executed;
  const expected = [{ grievance_id: 'H-1', similarity: 0.81 }];
  const pool = {
    async query(statement, values) {
      executed = { statement, values };
      return { rows: expected };
    }
  };
  const embedding = Array.from({ length: 384 }, () => 0.01);
  const results = await searchHistoricalVectors(pool, embedding, 'test-model', 'Nanded', 'C004', 4);

  assert.deepEqual(results, expected);
  assert.match(executed.statement, /jansetu_cosine_similarity/);
  assert.match(executed.statement, /h\.sensitive = FALSE AND h\.identity_hiding = FALSE/);
  assert.match(executed.statement, /c\.sensitive = FALSE AND c\.identity_hiding = FALSE/);
  assert.deepEqual(executed.values, [embedding, 'test-model', 'Nanded', 'C004', 4]);
});

test('PostgreSQL dataset import is transactional and maps empty resolution dates to NULL', async () => {
  const calls = [];
  const client = {
    async query(statement, values = []) {
      calls.push({ statement, values });
    },
    release() { calls.push({ statement: 'RELEASE' }); }
  };
  await importReferenceData({ connect: async () => client }, readDatasets());

  assert.equal(calls[0].statement, 'BEGIN');
  assert.ok(calls.some((call) => call.statement === 'COMMIT'));
  assert.equal(calls[calls.length - 1].statement, 'RELEASE');
  const historyInsert = calls.find((call) => call.statement.startsWith('INSERT INTO historical_grievances'));
  const columns = historyInsert.statement.match(/historical_grievances \(([^)]+)\)/)[1].split(', ');
  const resolutionDateIndex = columns.indexOf('resolution_date');
  assert.notEqual(resolutionDateIndex, -1);
  assert.ok(historyInsert.values.some((value, index) =>
    index % columns.length === resolutionDateIndex && value === null
  ));
});
