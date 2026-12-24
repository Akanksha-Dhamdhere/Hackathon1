const fs = require('fs');
const path = require('path');
const { makeSeed } = require('./seed');

const directory = path.resolve(process.argv[2] || process.env.DATASET_DIR || path.join(__dirname, 'data', 'import'));
const files = {
  categories: 'grievance_category_master.csv',
  history: 'mock_grievance_history.csv',
  departments: 'department_directory.csv'
};

function parseCsv(input) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  const text = input.replace(/^\uFEFF/, '');
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (quoted) {
      if (character === '"' && text[index + 1] === '"') {
        field += '"';
        index += 1;
      } else if (character === '"') {
        quoted = false;
      } else {
        field += character;
      }
    } else if (character === '"' && field.length === 0) {
      quoted = true;
    } else if (character === ',') {
      row.push(field);
      field = '';
    } else if (character === '\n' || character === '\r') {
      if (character === '\r' && text[index + 1] === '\n') index += 1;
      row.push(field);
      if (row.some((value) => value.length > 0)) rows.push(row);
      row = [];
      field = '';
    } else {
      field += character;
    }
  }
  if (quoted) throw new Error('CSV contains an unclosed quoted field.');
  if (field.length || row.length) {
    row.push(field);
    if (row.some((value) => value.length > 0)) rows.push(row);
  }
  if (rows.length < 2) throw new Error('CSV must include a header and at least one data row.');
  const headers = rows[0].map((header) => header.trim());
  if (new Set(headers).size !== headers.length || headers.some((header) => !header)) {
    throw new Error('CSV headers must be non-empty and unique.');
  }
  return rows.slice(1).map((values, rowIndex) => {
    if (values.length !== headers.length) throw new Error(`CSV row ${rowIndex + 2} has ${values.length} fields; expected ${headers.length}.`);
    return Object.fromEntries(headers.map((header, index) => [header, values[index].trim()]));
  });
}

function booleanValue(value, column) {
  const normalized = String(value).trim().toLowerCase();
  if (['true', '1', 'yes'].includes(normalized)) return true;
  if (['false', '0', 'no'].includes(normalized)) return false;
  throw new Error(`Invalid boolean value "${value}" in ${column}.`);
}

function numberValue(value, column) {
  const number = Number(value);
  if (!Number.isFinite(number)) throw new Error(`Invalid numeric value "${value}" in ${column}.`);
  return number;
}

function dateValue(value, column) {
  const normalized = String(value || '').trim();
  if (!normalized) return '';
  const match = /^(\d{2})-(\d{2})-(\d{4})$/.exec(normalized);
  const isoDate = match ? `${match[3]}-${match[2]}-${match[1]}` : normalized;
  const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  const date = parts ? new Date(Date.UTC(Number(parts[1]), Number(parts[2]) - 1, Number(parts[3]))) : null;
  if (!date || date.toISOString().slice(0, 10) !== isoDate) {
    throw new Error(`Invalid date value "${value}" in ${column}.`);
  }
  return isoDate;
}

function readRows(fileName) {
  const filePath = path.join(directory, fileName);
  if (!fs.existsSync(filePath)) throw new Error(`Missing required dataset: ${filePath}`);
  return parseCsv(fs.readFileSync(filePath, 'utf8'));
}

function normalizeCategories(rows) {
  return rows.map((row) => ({
    ...row,
    sla_days: numberValue(row.sla_days, 'sla_days'),
    sensitive: booleanValue(row.sensitive, 'sensitive'),
    identity_hiding: booleanValue(row.identity_hiding, 'identity_hiding'),
    auto_resolution_allowed: booleanValue(row.auto_resolution_allowed, 'auto_resolution_allowed')
  }));
}

function normalizeDepartments(rows) {
  return rows.map((row) => ({
    ...row,
    is_real_contact: booleanValue(row.is_real_contact, 'is_real_contact')
  }));
}

function normalizeHistory(rows) {
  return rows.map((row) => ({
    ...row,
    submission_date: dateValue(row.submission_date, 'submission_date'),
    resolution_date: dateValue(row.resolution_date, 'resolution_date'),
    sla_days: numberValue(row.sla_days, 'sla_days'),
    sensitive: booleanValue(row.sensitive, 'sensitive'),
    identity_hiding: booleanValue(row.identity_hiding, 'identity_hiding'),
    ai_auto_closed: booleanValue(row.ai_auto_closed, 'ai_auto_closed')
  }));
}

function uniqueIds(rows, key, label) {
  const values = rows.map((row) => row[key]);
  if (values.some((value) => !value) || new Set(values).size !== values.length) {
    throw new Error(`${label} must have non-empty, unique ${key} values.`);
  }
}

function validate(categories, departments, history) {
  uniqueIds(categories, 'category_id', 'Category data');
  uniqueIds(departments, 'department_id', 'Department data');
  uniqueIds(history, 'grievance_id', 'Historical data');
  const categoryIds = new Set(categories.map((row) => row.category_id));
  const departmentIds = new Set(departments.map((row) => row.department_id));
  categories.forEach((row) => {
    if (!departmentIds.has(row.responsible_department_id)) {
      throw new Error(`Category ${row.category_id} references missing department ${row.responsible_department_id}.`);
    }
  });
  history.forEach((row) => {
    if (!categoryIds.has(row.category_id)) throw new Error(`History record ${row.grievance_id} references missing category ${row.category_id}.`);
    if (!departmentIds.has(row.department_id)) throw new Error(`History record ${row.grievance_id} references missing department ${row.department_id}.`);
    const category = categories.find((entry) => entry.category_id === row.category_id);
    if ((row.sensitive || category.sensitive) && row.ai_auto_closed) {
      throw new Error(`Sensitive history record ${row.grievance_id} cannot be marked as AI auto-closed.`);
    }
  });
}

function readDatasets() {
  const categories = normalizeCategories(readRows(files.categories));
  const history = normalizeHistory(readRows(files.history));
  const departments = normalizeDepartments(readRows(files.departments));
  validate(categories, departments, history);
  return { categories, history, departments };
}

async function importDatasets() {
  const datasets = readDatasets();
  if (process.env.DATABASE_URL) {
    const { Pool } = require('pg');
    const { ensureSchema, importReferenceData } = require('./postgres');
    const pool = new Pool({ connectionString: process.env.DATABASE_URL });
    try {
      await ensureSchema(pool);
      await importReferenceData(pool, datasets);
      console.log(`Imported ${datasets.categories.length} categories, ${datasets.departments.length} departments and ${datasets.history.length} historical grievances into PostgreSQL.`);
      console.log('Reference tables were refreshed in one transaction; live grievance records were not changed.');
    } finally {
      await pool.end();
    }
    return;
  }
  const storePath = path.join(__dirname, 'data', 'store.json');
  const store = fs.existsSync(storePath)
    ? JSON.parse(fs.readFileSync(storePath, 'utf8'))
    : makeSeed();
  store.categories = datasets.categories;
  store.history = datasets.history;
  store.departments = datasets.departments;
  const temporaryPath = `${storePath}.tmp`;
  fs.writeFileSync(temporaryPath, JSON.stringify(store, null, 2), 'utf8');
  fs.renameSync(temporaryPath, storePath);

  console.log(`Imported ${datasets.categories.length} categories, ${datasets.departments.length} departments and ${datasets.history.length} historical grievances into the local JSON store.`);
  console.log('IDs preserved. Existing live grievances, status history, assignments, disputes and audit records were retained.');
}

if (require.main === module) {
  require('dotenv').config({ path: path.join(__dirname, '.env') });
  importDatasets().catch((error) => {
    console.error(`Dataset import failed: ${error.message}`);
    process.exitCode = 1;
  });
}

module.exports = {
  parseCsv, normalizeCategories, normalizeDepartments, normalizeHistory,
  validate, readDatasets, importDatasets, dateValue
};
