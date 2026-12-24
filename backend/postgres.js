const departmentColumns = [
  'department_id', 'department_name', 'service_scope', 'jurisdiction_type',
  'jurisdiction_mapping', 'contact_email_demo', 'contact_channel',
  'mock_webhook_id', 'is_real_contact', 'notes'
];

const categoryColumns = [
  'category_id', 'category', 'subcategory', 'responsible_department_id',
  'responsible_department', 'default_assignee', 'sla_days', 'sensitive',
  'identity_hiding', 'default_priority', 'auto_resolution_allowed', 'policy_note'
];

const historyColumns = [
  'grievance_id', 'complaint_text', 'category_id', 'category', 'subcategory',
  'department_id', 'broad_location_taluka', 'broad_location_locality',
  'submission_date', 'resolution_date', 'status', 'resolution_text',
  'citizen_feedback', 'priority', 'sla_days', 'sensitive', 'identity_hiding',
  'resolution_actor', 'ai_auto_closed', 'data_origin'
];

const schemaStatements = [
  `CREATE TABLE IF NOT EXISTS citizens (
    user_id TEXT PRIMARY KEY,
    full_name TEXT NOT NULL,
    age INTEGER NOT NULL CHECK (age BETWEEN 1 AND 120),
    phone TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    gender TEXT NOT NULL CHECK (gender IN ('male', 'female')),
    profession TEXT NOT NULL CHECK (profession IN ('student', 'farmer', 'teacher', 'other_citizen')),
    address TEXT NOT NULL,
    password_salt TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE
  )`,
  `CREATE INDEX IF NOT EXISTS citizens_created_at_idx ON citizens (created_at DESC)`,
  `CREATE TABLE IF NOT EXISTS departments (
    department_id TEXT PRIMARY KEY,
    department_name TEXT NOT NULL,
    service_scope TEXT NOT NULL,
    jurisdiction_type TEXT NOT NULL,
    jurisdiction_mapping TEXT NOT NULL,
    contact_email_demo TEXT NOT NULL,
    contact_channel TEXT NOT NULL,
    mock_webhook_id TEXT NOT NULL,
    is_real_contact BOOLEAN NOT NULL,
    notes TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS grievance_categories (
    category_id TEXT PRIMARY KEY,
    category TEXT NOT NULL,
    subcategory TEXT NOT NULL,
    responsible_department_id TEXT NOT NULL REFERENCES departments(department_id),
    responsible_department TEXT NOT NULL,
    default_assignee TEXT NOT NULL,
    sla_days INTEGER NOT NULL CHECK (sla_days > 0),
    sensitive BOOLEAN NOT NULL,
    identity_hiding BOOLEAN NOT NULL,
    default_priority TEXT NOT NULL,
    auto_resolution_allowed BOOLEAN NOT NULL,
    policy_note TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS historical_grievances (
    grievance_id TEXT PRIMARY KEY,
    complaint_text TEXT NOT NULL,
    category_id TEXT NOT NULL REFERENCES grievance_categories(category_id),
    category TEXT NOT NULL,
    subcategory TEXT NOT NULL,
    department_id TEXT NOT NULL REFERENCES departments(department_id),
    broad_location_taluka TEXT NOT NULL,
    broad_location_locality TEXT NOT NULL,
    submission_date DATE NOT NULL,
    resolution_date DATE,
    status TEXT NOT NULL,
    resolution_text TEXT NOT NULL,
    citizen_feedback TEXT NOT NULL,
    priority TEXT NOT NULL,
    sla_days INTEGER NOT NULL CHECK (sla_days > 0),
    sensitive BOOLEAN NOT NULL,
    identity_hiding BOOLEAN NOT NULL,
    resolution_actor TEXT NOT NULL,
    ai_auto_closed BOOLEAN NOT NULL,
    data_origin TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS historical_grievances_search_idx
    ON historical_grievances USING GIN (to_tsvector('simple', complaint_text))`,
  `CREATE INDEX IF NOT EXISTS historical_grievances_category_idx
    ON historical_grievances (category_id, submission_date DESC)`,
  `CREATE TABLE IF NOT EXISTS historical_grievance_embeddings (
    grievance_id TEXT PRIMARY KEY REFERENCES historical_grievances(grievance_id) ON DELETE CASCADE,
    model_id TEXT NOT NULL,
    content_hash TEXT NOT NULL,
    embedding REAL[] NOT NULL,
    embedded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (array_length(embedding, 1) = 384)
  )`,
  `CREATE INDEX IF NOT EXISTS historical_grievance_embeddings_model_idx
    ON historical_grievance_embeddings (model_id)`,
  `CREATE OR REPLACE FUNCTION jansetu_cosine_similarity(left_vector REAL[], right_vector REAL[])
    RETURNS DOUBLE PRECISION
    LANGUAGE SQL IMMUTABLE STRICT PARALLEL SAFE
    AS $$
      SELECT CASE
        WHEN array_length(left_vector, 1) IS NULL
          OR array_length(left_vector, 1) <> array_length(right_vector, 1) THEN NULL
        ELSE (
          SELECT SUM(left_vector[position]::DOUBLE PRECISION * right_vector[position]::DOUBLE PRECISION)
            / NULLIF(SQRT(
              SUM(POWER(left_vector[position]::DOUBLE PRECISION, 2))
              * SUM(POWER(right_vector[position]::DOUBLE PRECISION, 2))
            ), 0)
          FROM generate_subscripts(left_vector, 1) AS positions(position)
        )
      END
    $$`,
  `CREATE OR REPLACE VIEW assistant_knowledge AS
    SELECT c.category_id, c.category, c.subcategory, c.sla_days,
      c.sensitive, c.identity_hiding, c.default_priority,
      c.auto_resolution_allowed, c.policy_note, c.responsible_department_id,
      c.responsible_department, c.default_assignee, d.department_id,
      d.department_name, d.service_scope,
      COUNT(h.grievance_id)::INTEGER AS historical_case_count
    FROM grievance_categories c
    JOIN departments d ON d.department_id = c.responsible_department_id
    LEFT JOIN historical_grievances h ON h.category_id = c.category_id
    GROUP BY c.category_id, d.department_id`
];

async function ensureSchema(pool) {
  for (const statement of schemaStatements) {
    await pool.query(statement);
  }
}

function citizenFromRow(row) {
  if (!row) return null;
  return {
    user_id: row.user_id,
    display_name: row.full_name,
    age: row.age,
    phone: row.phone,
    email: row.email,
    role: 'citizen',
    gender: row.gender,
    profession: row.profession,
    address: row.address,
    password_salt: row.password_salt,
    password_hash: row.password_hash,
    created_at: new Date(row.created_at).toISOString(),
    active: row.active
  };
}

async function createCitizenAccount(pool, user) {
  const result = await pool.query(
    `INSERT INTO citizens (
      user_id, full_name, age, phone, email, gender, profession, address,
      password_salt, password_hash, created_at, active
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
    ON CONFLICT (email) DO NOTHING
    RETURNING user_id, full_name, age, phone, email, gender, profession,
      address, password_salt, password_hash, created_at, active`,
    [
      user.user_id, user.display_name, user.age, user.phone, user.email,
      user.gender, user.profession, user.address, user.password_salt,
      user.password_hash, user.created_at, user.active
    ]
  );
  return citizenFromRow(result.rows[0]);
}

async function getCitizenAccountByEmail(pool, email) {
  const result = await pool.query(
    `SELECT user_id, full_name, age, phone, email, gender, profession,
      address, password_salt, password_hash, created_at, active
    FROM citizens
    WHERE email = $1 AND active = TRUE`,
    [email]
  );
  return citizenFromRow(result.rows[0]);
}

async function citizenEmailExists(pool, email) {
  const result = await pool.query(
    'SELECT EXISTS (SELECT 1 FROM citizens WHERE email = $1) AS email_exists',
    [email]
  );
  return result.rows[0].email_exists;
}

async function migrateCitizenAccounts(pool, users) {
  if (!users.length) return;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    for (const user of users) {
      await client.query(
        `INSERT INTO citizens (
          user_id, full_name, age, phone, email, gender, profession, address,
          password_salt, password_hash, created_at, active
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
        ON CONFLICT (email) DO NOTHING`,
        [
          user.user_id, user.display_name, user.age, user.phone, user.email,
          user.gender, user.profession, user.address, user.password_salt,
          user.password_hash, user.created_at, user.active
        ]
      );
    }
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function insertRows(client, table, columns, rows) {
  const batchSize = 100;
  for (let offset = 0; offset < rows.length; offset += batchSize) {
    const batch = rows.slice(offset, offset + batchSize);
    const values = [];
    const tuples = batch.map((row) => `(${columns.map((column) => {
      const value = row[column];
      values.push(column.endsWith('_date') && value === '' ? null : value);
      return `$${values.length}`;
    }).join(', ')})`);
    await client.query(
      `INSERT INTO ${table} (${columns.join(', ')}) VALUES ${tuples.join(', ')}`,
      values
    );
  }
}

async function importReferenceData(pool, datasets) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('DELETE FROM historical_grievances');
    await client.query('DELETE FROM grievance_categories');
    await client.query('DELETE FROM departments');
    await insertRows(client, 'departments', departmentColumns, datasets.departments);
    await insertRows(client, 'grievance_categories', categoryColumns, datasets.categories);
    await insertRows(client, 'historical_grievances', historyColumns, datasets.history);
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function loadReferenceData(pool) {
  const [categories, departments, history] = await Promise.all([
    pool.query(
      `SELECT category_id, category, subcategory, responsible_department_id,
        responsible_department, default_assignee, sla_days, sensitive,
        identity_hiding, default_priority, auto_resolution_allowed, policy_note,
        department_id, department_name, service_scope, historical_case_count
      FROM assistant_knowledge ORDER BY category_id`
    ),
    pool.query(
      `SELECT department_id, department_name, service_scope, jurisdiction_type,
        jurisdiction_mapping, contact_email_demo, contact_channel,
        mock_webhook_id, is_real_contact, notes
      FROM departments ORDER BY department_id`
    ),
    pool.query(
      `SELECT grievance_id, complaint_text, category_id, category, subcategory,
        department_id, broad_location_taluka, broad_location_locality,
        to_char(submission_date, 'YYYY-MM-DD') AS submission_date,
        COALESCE(to_char(resolution_date, 'YYYY-MM-DD'), '') AS resolution_date,
        status, resolution_text, citizen_feedback, priority, sla_days,
        sensitive, identity_hiding, resolution_actor, ai_auto_closed, data_origin
      FROM historical_grievances ORDER BY grievance_id`
    )
  ]);
  return {
    categories: categories.rows.map(({
      department_id, department_name, service_scope, historical_case_count, ...category
    }) => category),
    departments: departments.rows,
    history: history.rows
  };
}

async function getHistoryStats(pool) {
  const result = await pool.query(
    `SELECT COUNT(*)::INTEGER AS total,
      COUNT(*) FILTER (WHERE LOWER(status) = 'resolved')::INTEGER AS resolved
    FROM historical_grievances`
  );
  return result.rows[0];
}

async function searchHistoricalKnowledge(pool, question) {
  const result = await pool.query(
    `SELECT h.category_id, COUNT(*)::INTEGER AS matched_count
    FROM historical_grievances h
    JOIN grievance_categories c ON c.category_id = h.category_id
    WHERE h.sensitive = FALSE AND h.identity_hiding = FALSE
      AND c.sensitive = FALSE AND c.identity_hiding = FALSE
      AND to_tsvector('simple', h.complaint_text) @@ websearch_to_tsquery('simple', $1)
    GROUP BY h.category_id
    ORDER BY matched_count DESC, h.category_id
    LIMIT 3`,
    [question]
  );
  return result.rows;
}

async function searchHistoricalVectors(pool, embedding, modelId, taluka, preferredCategoryId = '', limit = 5) {
  const result = await pool.query(
    `WITH scored_history AS (
      SELECT h.grievance_id, h.complaint_text, h.resolution_text, h.category_id,
        h.broad_location_taluka, h.submission_date,
        jansetu_cosine_similarity(e.embedding, $1::REAL[]) AS semantic_similarity
      FROM historical_grievance_embeddings e
      JOIN historical_grievances h ON h.grievance_id = e.grievance_id
      JOIN grievance_categories c ON c.category_id = h.category_id
      WHERE e.model_id = $2
        AND h.sensitive = FALSE AND h.identity_hiding = FALSE
        AND c.sensitive = FALSE AND c.identity_hiding = FALSE
    )
    SELECT grievance_id, complaint_text, resolution_text, category_id,
      broad_location_taluka, submission_date, semantic_similarity AS similarity,
      LEAST(1.0, semantic_similarity + CASE
        WHEN $3 <> '' AND LOWER(broad_location_taluka) = LOWER($3) THEN 0.12
        ELSE 0
      END + CASE WHEN $4 <> '' AND category_id = $4 THEN 0.18 ELSE 0 END) AS relevance_score
    FROM scored_history
    WHERE semantic_similarity >= 0.3
    ORDER BY relevance_score DESC, grievance_id
    LIMIT $5`,
    [embedding, modelId, taluka, preferredCategoryId, limit]
  );
  return result.rows;
}

module.exports = {
  ensureSchema,
  createCitizenAccount,
  getCitizenAccountByEmail,
  citizenEmailExists,
  migrateCitizenAccounts,
  importReferenceData,
  loadReferenceData,
  getHistoryStats,
  searchHistoricalKnowledge,
  searchHistoricalVectors
};
