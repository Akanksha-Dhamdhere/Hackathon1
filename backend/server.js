require('dotenv').config({ path: require('path').join(__dirname, '.env') });
const express = require('express');
const cors = require('cors');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { makeSeed } = require('./seed');
const { answerQuestion } = require('./assistant');
const { MODEL_ID } = require('./embeddings');
const { ensureHistoricalVectorIndex, findHistoricalEvidence } = require('./vector-search');
const postgresStore = require('./postgres');

const app = express();
const PORT = Number(process.env.PORT || 4000);
const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(__dirname, 'data'));
const STORE_PATH = path.join(DATA_DIR, 'store.json');
const DATABASE_URL = process.env.DATABASE_URL;
const database = DATABASE_URL ? new (require('pg').Pool)({ connectionString: DATABASE_URL }) : null;
const CONFIDENCE_THRESHOLD = Number(process.env.CONFIDENCE_THRESHOLD || 0.55);
const DUPLICATE_THRESHOLD = Number(process.env.DUPLICATE_THRESHOLD || 0.42);
const DUPLICATE_WINDOW_DAYS = Number.isFinite(Number(process.env.DUPLICATE_WINDOW_DAYS))
  ? Math.max(1, Number(process.env.DUPLICATE_WINDOW_DAYS))
  : 30;
const sessions = new Map();
let vectorSearchReady = false;
const statuses = new Set(['submitted', 'under_review', 'assigned', 'in_progress', 'resolved', 'closed']);
const stopWords = new Set(['the', 'and', 'for', 'near', 'with', 'has', 'have', 'this', 'that', 'from', 'was', 'are', 'में', 'का', 'की', 'और', 'से', 'है', 'को', 'आहे', 'मध्ये', 'आणि', 'च्या']);
const categoryKeywords = {
  'Roads and Infrastructure': ['road', 'roads', 'pothole', 'potholes', 'footpath', 'sidewalk', 'रस्ता', 'रस्ते', 'रस्त्यावर', 'खड्डा', 'खड्डे', 'सड़क', 'सड़क', 'गड्ढा', 'गड्ढे'],
  'Water Supply': ['water', 'tap', 'faucet', 'पानी', 'पेयजल', 'जलापूर्ति', 'नल', 'पाणी', 'पाणीपुरवठा', 'पाण्याचा', 'पाईप', 'नळ', 'जल', 'गळती', 'लीकेज'],
  'Sanitation and Waste': ['garbage', 'waste', 'litter', 'dumping', 'कचरा', 'कूड़ा', 'कूडा'],
  'Drainage and Flooding': ['drain', 'drainage', 'flood', 'waterlogging', 'नाला', 'नाली', 'गटार', 'बाढ़', 'पूर'],
  'Street Lighting and Electricity': ['electricity', 'power', 'streetlight', 'streetlights', 'light', 'wire', 'electrical', 'वीज', 'बिजली', 'तार', 'लाईट', 'लाइट'],
  'Public Health Services': ['health', 'clinic', 'hospital', 'toilet', 'आरोग्य', 'दवाखाना', 'स्वास्थ्य', 'अस्पताल'],
  'Revenue and Land Records': ['property', 'land', 'certificate', 'record', 'मालमत्ता', 'जमीन', 'दाखला', 'प्रमाणपत्र'],
  'Rural Civic Services': ['village', 'gram', 'panchayat', 'ग्राम', 'पंचायत'],
  'Municipal Civic Services': ['park', 'municipal', 'public space', 'उद्यान', 'नगरपालिका'],
  'Women and Child Welfare': ['women', 'woman', 'child', 'children', 'harassment', 'महिला', 'स्त्री', 'बच्चा', 'बाल'],
  'Social Welfare': ['pension', 'benefit', 'welfare', 'पेन्शन', 'पेंशन', 'कल्याण'],
  Education: ['school', 'education', 'शाळा', 'शिक्षण', 'विद्यालय', 'स्कूल', 'शिक्षा'],
  Transport: ['bus', 'transport', 'shelter', 'वाहतूक', 'परिवहन', 'बस'],
  Agriculture: ['agriculture', 'crop', 'farm', 'irrigation', 'शेती', 'पीक', 'कृषि', 'फसल'],
  'Animal Husbandry': ['veterinary', 'animal', 'livestock', 'पशुवैद्यकीय', 'पशु', 'पशुधन'],
  'Food and Civil Supplies': ['ration', 'distribution', 'ration shop', 'राशन', 'रेशन'],
  'Public Safety': ['safety', 'safe', 'threat', 'danger', 'सुरक्षा', 'सुरक्षितता', 'धोका', 'खतरा'],
  'Disaster Management': ['flood', 'storm', 'disaster', 'बाढ़', 'पूर', 'चक्रीवादळ'],
  'District Coordination': ['unresolved', 'escalation', 'निराकरण'],
  Roads: ['road', 'roads', 'रस्ता', 'रस्ते', 'सड़क', 'सड़क'],
  Sanitation: ['garbage', 'waste', 'कचरा', 'कूड़ा', 'कूडा', 'स्वच्छता'],
  Electricity: ['electricity', 'power', 'वीज', 'बिजली'],
  Drainage: ['drain', 'drainage', 'नाला', 'नाली', 'गटार'],
  'Public Transport': ['bus', 'transport', 'बस', 'वाहतूक', 'परिवहन'],
  'Health Services': ['health', 'clinic', 'hospital', 'आरोग्य', 'दवाखाना', 'स्वास्थ्य', 'अस्पताल'],
  Property: ['property', 'land', 'मालमत्ता', 'जमीन', 'जमीन', 'संपत्ति'],
  Environment: ['environment', 'tree', 'pollution', 'पर्यावरण', 'झाड', 'झाडे', 'प्रदूषण', 'पेड़'],
  'Public Services': ['certificate', 'certificate', 'records', 'दाखला', 'प्रमाणपत्र', 'प्रमाण', 'रिकॉर्ड']
};

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
let store;
if (fs.existsSync(STORE_PATH)) {
  store = JSON.parse(fs.readFileSync(STORE_PATH, 'utf8'));
} else {
  store = makeSeed();
  persist();
}
if (!Array.isArray(store.users)) {
  store.users = [];
  persist();
}

function persist() {
  const tempPath = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(store, null, 2), 'utf8');
  fs.renameSync(tempPath, STORE_PATH);
}

function id(prefix) {
  return `${prefix}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
}

function audit(actor, action, recordId, rule, summary, agent = 'HUMAN') {
  const entry = {
    audit_id: id('AUD'), trace_id: crypto.randomBytes(16).toString('hex'),
    actor, actor_type: agent, action,
    affected_record_id: recordId, policy_rule: rule, summary,
    timestamp: new Date().toISOString()
  };
  store.audit_logs.unshift(entry);
  return entry;
}

function requireAuth(req, res, next) {
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  const session = sessions.get(token);
  if (!session) return res.status(401).json({ error: 'Sign in with a demo role to continue.' });
  req.actor = session;
  next();
}

function allowRoles(...roles) {
  return (req, res, next) => roles.includes(req.actor.role)
    ? next()
    : res.status(403).json({ error: 'This action is not permitted for your demo role.' });
}

function safeUser(user) {
  const { user_id, display_name, email, role, created_at, active } = user;
  return { user_id, display_name, email, role, created_at, active };
}

function validateStaffDetails(body) {
  const displayName = String(body.display_name || '').trim();
  const email = String(body.email || '').trim().toLowerCase();
  const password = String(body.password || '');
  if (displayName.length < 2 || displayName.length > 80) {
    return { error: 'Enter a name between 2 and 80 characters.' };
  }
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { error: 'Enter a valid email address.' };
  }
  if (password.length < 12 || password.length > 128) {
    return { error: 'Use a password between 12 and 128 characters.' };
  }
  if (store.users.some((user) => user.email === email)) {
    return { error: 'An account with that email already exists.' };
  }
  return { displayName, email, password };
}

async function citizenEmailExists(email) {
  if (database) return postgresStore.citizenEmailExists(database, email);
  return store.users.some((user) => user.role === 'citizen' && user.email === email);
}

function validateCitizenDetails(body) {
  const displayName = String(body.display_name || '').trim();
  const email = String(body.email || '').trim().toLowerCase();
  const password = String(body.password || '');
  const age = Number(body.age);
  const phone = String(body.phone || '').trim();
  const gender = String(body.gender || '');
  const profession = String(body.profession || '');
  const address = String(body.address || '').trim();
  const phoneDigits = phone.replace(/[\s()-]/g, '');
  if (displayName.length < 2 || displayName.length > 80) {
    return { error: 'Enter a name between 2 and 80 characters.' };
  }
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { error: 'Enter a valid email address.' };
  }
  if (!Number.isInteger(age) || age < 1 || age > 120) {
    return { error: 'Enter an age between 1 and 120.' };
  }
  if (!/^\+?\d{10,15}$/.test(phoneDigits)) {
    return { error: 'Enter a phone number with 10 to 15 digits.' };
  }
  if (!['male', 'female'].includes(gender)) {
    return { error: 'Choose male or female.' };
  }
  if (!['student', 'farmer', 'teacher', 'other_citizen'].includes(profession)) {
    return { error: 'Choose a profession from the list.' };
  }
  if (address.length < 5 || address.length > 300) {
    return { error: 'Enter an address between 5 and 300 characters.' };
  }
  if (password.length < 12 || password.length > 128) {
    return { error: 'Use a password between 12 and 128 characters.' };
  }
  if (store.users.some((user) => user.email === email)) {
    return { error: 'An account with that email already exists.' };
  }
  return { displayName, email, password, age, phone: phoneDigits, gender, profession, address };
}

function createStaffUser({ displayName, email, password, role }) {
  const passwordSalt = crypto.randomBytes(16).toString('hex');
  const user = {
    user_id: id('USR'),
    display_name: displayName,
    email,
    role,
    password_salt: passwordSalt,
    password_hash: crypto.scryptSync(password, passwordSalt, 64).toString('hex'),
    created_at: new Date().toISOString(),
    active: true
  };
  store.users.push(user);
  return user;
}

function createCitizenUser(details) {
  const passwordSalt = crypto.randomBytes(16).toString('hex');
  const user = {
    user_id: id('USR'),
    display_name: details.displayName,
    email: details.email,
    role: 'citizen',
    age: details.age,
    phone: details.phone,
    gender: details.gender,
    profession: details.profession,
    address: details.address,
    password_salt: passwordSalt,
    password_hash: crypto.scryptSync(details.password, passwordSalt, 64).toString('hex'),
    created_at: new Date().toISOString(),
    active: true
  };
  return user;
}

function startSession(user) {
  const token = crypto.randomBytes(32).toString('hex');
  const session = {
    role: user.role,
    actor: user.display_name,
    userId: user.user_id,
    displayName: user.display_name,
    createdAt: new Date().toISOString()
  };
  sessions.set(token, session);
  return { token, role: user.role, display_name: user.display_name };
}

function secretsMatch(supplied, configured) {
  if (!supplied || !configured) return false;
  const suppliedHash = crypto.createHash('sha256').update(String(supplied)).digest();
  const configuredHash = crypto.createHash('sha256').update(String(configured)).digest();
  return crypto.timingSafeEqual(suppliedHash, configuredHash);
}

function tokens(text) {
  return String(text || '').toLowerCase().normalize('NFKC')
    .match(/[\p{L}\p{M}\p{N}]+/gu)?.filter((word) => word.length > 1 && !stopWords.has(word)) || [];
}

function redactPersonalDetails(text) {
  return String(text || '')
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, '[redacted email]')
    .replace(/\b(?:\+?91[\s-]?)?[6-9](?:[\s-]?\d){9}\b/g, '[redacted phone]')
    .replace(/\b\d{12}\b/g, '[redacted ID]');
}

function trackingTokenMatches(supplied, storedHash) {
  if (!supplied || !storedHash) return false;
  const suppliedHash = crypto.createHash('sha256').update(String(supplied)).digest();
  const expectedHash = Buffer.from(String(storedHash), 'hex');
  return expectedHash.length === suppliedHash.length && crypto.timingSafeEqual(suppliedHash, expectedHash);
}

function staffSafeGrievance(grievance) {
  const { tracking_token_hash, citizen_user_id, ...safeGrievance } = grievance;
  return {
    ...safeGrievance,
    complaint_text: redactPersonalDetails(grievance.complaint_text),
    ai_summary: redactPersonalDetails(grievance.ai_summary),
    similar_cases: (grievance.similar_cases || []).map((record) => ({
      ...record,
      complaint_text: redactPersonalDetails(record.complaint_text),
      resolution_text: redactPersonalDetails(record.resolution_text)
    }))
  };
}

function similarity(left, right) {
  const a = new Map();
  const b = new Map();
  tokens(left).forEach((word) => a.set(word, (a.get(word) || 0) + 1));
  tokens(right).forEach((word) => b.set(word, (b.get(word) || 0) + 1));
  if (!a.size || !b.size) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  a.forEach((value, word) => {
    normA += value * value;
    dot += value * (b.get(word) || 0);
  });
  b.forEach((value) => { normB += value * value; });
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

function languageOf(text, selectedLanguage) {
  if (/[ळऱय़]/.test(text) || /(आहे|नाही|तक्रार|पाणी|माझा|माझी)/.test(text)) return 'mr';
  if (/(है|हैं|हूँ|था|थी|नहीं|शिकायत|पानी|दिनों|मेरा|मेरी|कृपया)/.test(text)) return 'hi';
  if (/[\u0900-\u097F]/.test(text)) return selectedLanguage === 'mr' ? 'mr' : 'hi';
  if (selectedLanguage === 'hi' || selectedLanguage === 'mr') return selectedLanguage;
  return 'en';
}

function urgencyFor(text) {
  const value = String(text || '');
  if (/\b(urgent|emergency|immediate|danger|threat|unsafe|fire|accident)\b|आणीबाणी|धोका|तातडी|आग|अपघात|तत्काल|खतरा|असुरक्षित|धमकी/i.test(value)) {
    return { level: 'high', reason: 'Urgent or safety-related language was detected.' };
  }
  if (/\b(several days|repeated|outage|stopped|blocked|not working)\b|अनेक दिवस|वारंवार|बंद|अडथळा|काम करत नाही|कई दिन|बार-बार|बंद|रुका हुआ/i.test(value)) {
    return { level: 'medium', reason: 'A continuing or repeated service issue was detected.' };
  }
  return { level: 'low', reason: 'No urgent language was detected.' };
}

function extractiveSummary(text, maxLength = 160) {
  const normalized = String(text || '').replace(/\s+/g, ' ').trim();
  if (normalized.length <= maxLength) return normalized;
  const firstSentence = normalized.match(/[^.!?।]+[.!?।]?/u)?.[0]?.trim() || normalized;
  if (firstSentence.length <= maxLength) return firstSentence;
  const shortened = firstSentence.slice(0, maxLength).replace(/\s+\S*$/, '').trim();
  return `${shortened || firstSentence.slice(0, maxLength).trim()}…`;
}

function findCategory(text, requestedId) {
  const requested = store.categories.find((category) => category.category_id === requestedId);
  if (requested) return { category: requested, confidence: 0.92, method: 'citizen-confirmed selection' };
  const words = tokens(text);
  let best = null;
  store.categories.forEach((category) => {
    const phrase = tokens(`${category.category} ${category.subcategory}`);
    const phraseHits = phrase.filter((word) => words.includes(word)).length;
    const aliases = categoryKeywords[category.category] || [];
    const aliasHit = aliases.some((word) => words.includes(word));
    const score = Math.max(
      phrase.length ? phraseHits / phrase.length : 0,
      aliasHit ? 0.72 : 0
    );
    if (!best || score > best.score) best = { category, score };
  });
  return {
    category: best?.category || store.categories[0],
    confidence: Math.min(0.9, Math.max(0.3, best?.score || 0.42)),
    method: best?.score >= 0.72 ? 'multilingual keyword category suggestion' : 'rule-based category suggestion'
  };
}

function evidenceFor(text, location = {}) {
  return store.history.filter((record) => {
    const category = store.categories.find((entry) => entry.category_id === record.category_id);
    return !record.sensitive && !record.identity_hiding && !category?.sensitive && !category?.identity_hiding;
  }).map((record) => {
    const textScore = similarity(text, record.complaint_text);
    const locationMatch = location.taluka && location.taluka.toLowerCase() === record.broad_location_taluka.toLowerCase();
    return {
      grievance_id: record.grievance_id,
      complaint_text: redactPersonalDetails(record.complaint_text),
      similarity: Number((textScore + (locationMatch ? 0.12 : 0)).toFixed(3)),
      status: record.status,
      resolution_text: redactPersonalDetails(record.resolution_text),
      category_id: record.category_id,
      broad_location_taluka: record.broad_location_taluka,
      submission_date: record.submission_date
    };
  }).sort((a, b) => b.similarity - a.similarity).slice(0, 5);
}

async function historicalEvidenceFor(text, location = {}, limit = 5, preferredCategoryId = '') {
  if (database && vectorSearchReady) {
    const rows = await findHistoricalEvidence(database, text, location, limit, preferredCategoryId);
    return rows.map((record) => ({
      ...record,
      complaint_text: redactPersonalDetails(record.complaint_text),
      resolution_text: redactPersonalDetails(record.resolution_text)
    }));
  }
  return evidenceFor(text, location).slice(0, limit);
}

function locationFromBody(body) {
  return {
    taluka: String(body.location_taluka || '').trim(),
    locality: String(body.location_locality || '').trim()
  };
}

function routingFor(category, location) {
  const department = store.departments.find((entry) => entry.department_id === category.responsible_department_id);
  if (!department) return { department: null, jurisdictionMatch: false, serviceScopeAvailable: false, permitted: false };
  const knownTaluka = store.history.some((record) => record.broad_location_taluka.toLowerCase() === location.taluka.toLowerCase());
  const jurisdictionMatch = knownTaluka || String(department.jurisdiction_mapping || '').toLowerCase().includes(location.taluka.toLowerCase());
  const serviceScopeAvailable = Boolean(String(department.service_scope || '').trim());
  return { department, jurisdictionMatch, serviceScopeAvailable, permitted: jurisdictionMatch && serviceScopeAvailable };
}

function policyFor(category, confidence, routing) {
  const reasons = [];
  let humanReview = false;
  if (category.sensitive) {
    reasons.push('Sensitive category: mandatory human review; automatic closure is prohibited.');
    humanReview = true;
  }
  if (category.identity_hiding) reasons.push('Identity-hiding policy applies; citizen identity is not shown in staff views.');
  if (confidence < CONFIDENCE_THRESHOLD) {
    reasons.push(`Classification confidence is below the ${CONFIDENCE_THRESHOLD.toFixed(2)} review threshold.`);
    humanReview = true;
  }
  if (!category.auto_resolution_allowed) reasons.push('Category policy does not permit automated resolution.');
  if (routing && !routing.permitted) {
    reasons.push(!routing.jurisdictionMatch
      ? 'Broad jurisdiction could not be verified; routing requires human review.'
      : 'Department service scope is incomplete; routing requires human review.');
    humanReview = true;
  }
  if (!humanReview) reasons.push('Policy checks passed for routine assignment; officer review remains available.');
  return { humanReview, reasons };
}

function duplicateSuggestionFor(text, location, now = new Date()) {
  const currentTime = new Date(now).getTime();
  const windowMs = DUPLICATE_WINDOW_DAYS * 86400000;
  const matches = store.grievances
    .filter((record) => record.location_taluka.toLowerCase() === location.taluka.toLowerCase())
    .map((record) => ({
      record,
      age: currentTime - new Date(record.created_at).getTime(),
      score: similarity(text, record.complaint_text)
    }))
    .filter((match) => Number.isFinite(match.age) && match.age >= 0 && match.age <= windowMs && match.score >= DUPLICATE_THRESHOLD)
    .sort((a, b) => b.score - a.score);
  if (!matches.length) return null;
  return {
    grievance_id: matches[0].record.grievance_id,
    reference: matches[0].record.reference,
    similarity: Number(matches[0].score.toFixed(3)),
    window_days: DUPLICATE_WINDOW_DAYS,
    requires_human_confirmation: true
  };
}

function getOpenAlert(grievance) {
  if (['resolved', 'closed'].includes(grievance.status)) return null;
  const remainingMs = new Date(grievance.sla_due_date).getTime() - Date.now();
  const remainingDays = Math.ceil(remainingMs / 86400000);
  if (remainingDays > 2) return null;
  return {
    grievance_id: grievance.grievance_id,
    reference: grievance.reference,
    type: remainingDays < 0 ? 'overdue' : 'approaching',
    days_remaining: remainingDays,
    due_date: grievance.sla_due_date,
    recommendation: remainingDays < 0 ? 'Review overdue case and consider escalation.' : 'Review approaching deadline and confirm next action.'
  };
}

function historicalDelayFor(categoryId) {
  const resolvedCases = store.history.filter((record) =>
    record.category_id === categoryId &&
    String(record.status).toLowerCase() === 'resolved' &&
    record.submission_date &&
    record.resolution_date
  );
  const lateCases = resolvedCases.filter((record) => {
    const elapsedDays = (Date.parse(record.resolution_date) - Date.parse(record.submission_date)) / 86400000;
    return Number.isFinite(elapsedDays) && elapsedDays > Number(record.sla_days);
  });
  return {
    sample_size: resolvedCases.length,
    late_cases: lateCases.length,
    late_rate: resolvedCases.length
      ? Number((lateCases.length / resolvedCases.length).toFixed(3))
      : null
  };
}

app.use(cors());
app.use(express.json({ limit: '2mb' }));

app.get('/', (req, res) => res.json({
  service: 'JanSetu grievance redressal API',
  status: 'ok',
  health: '/api/health',
  frontend: 'http://localhost:5173',
  documentation: 'See README.md for the available API routes.'
}));
app.get('/api/health', (req, res) => res.json({
  status: 'ok',
  mode: DATABASE_URL ? 'PostgreSQL reference data' : 'local demonstration data',
  vector_search: vectorSearchReady ? 'enabled' : 'not configured',
  embedding_model: vectorSearchReady ? MODEL_ID : null,
  dataset_counts: {
    categories: store.categories.length,
    departments: store.departments.length,
    historical_grievances: store.history.length
  }
}));
app.get('/api/auth/status', (req, res) => {
  const adminExists = store.users.some((user) => user.role === 'admin' && user.active);
  res.json({
    admin_initialized: adminExists,
    admin_signup_available: !adminExists && Boolean(process.env.ADMIN_SETUP_SECRET)
  });
});
app.post('/api/auth/signup', async (req, res, next) => {
  try {
    const role = String(req.body?.role || '');
    if (role === 'citizen') {
      const details = validateCitizenDetails(req.body || {});
      if (details.error) return res.status(400).json({ error: details.error });
      if (database && await citizenEmailExists(details.email)) {
        return res.status(409).json({ error: 'An account with that email already exists.' });
      }
      const user = createCitizenUser(details);
      if (database) {
        const savedUser = await postgresStore.createCitizenAccount(database, user);
        if (!savedUser) return res.status(409).json({ error: 'An account with that email already exists.' });
        Object.assign(user, savedUser);
      } else {
        store.users.push(user);
      }
      audit('CITIZEN', 'citizen_account.registered', user.user_id, 'AUTH-01',
        `Citizen account registered in ${database ? 'PostgreSQL' : 'the local account store'}.`);
      persist();
      return res.status(201).json({ ...startSession(user), user: safeUser(user) });
    }
    if (!['officer', 'admin'].includes(role)) {
      return res.status(400).json({ error: 'Choose the citizen, officer, or administrator portal.' });
    }
    const details = validateStaffDetails(req.body || {});
    if (details.error) return res.status(400).json({ error: details.error });
    if (database && await citizenEmailExists(details.email)) {
      return res.status(400).json({ error: 'An account with that email already exists.' });
    }
    if (role === 'admin') {
      const adminExists = store.users.some((user) => user.role === 'admin' && user.active);
      if (adminExists) {
        return res.status(409).json({ error: 'Administrator registration is closed. Ask an existing administrator to create your account.' });
      }
      if (!process.env.ADMIN_SETUP_SECRET || process.env.ADMIN_SETUP_SECRET.length < 16) {
        return res.status(503).json({ error: 'Administrator setup is not configured. Set ADMIN_SETUP_SECRET to at least 16 characters and restart the API.' });
      }
      if (!secretsMatch(req.body?.setup_secret, process.env.ADMIN_SETUP_SECRET)) {
        return res.status(403).json({ error: 'The administrator setup secret is incorrect.' });
      }
    }
    const user = createStaffUser({ ...details, role });
    audit(role === 'admin' ? 'ADMIN_BOOTSTRAP' : 'SYSTEM', 'staff_account.registered', user.user_id, 'AUTH-01',
      `${role} account registered.`);
    persist();
    res.status(201).json({ ...startSession(user), user: safeUser(user) });
  } catch (error) {
    next(error);
  }
});
app.post('/api/auth/login', async (req, res, next) => {
  try {
    const role = String(req.body?.role || '');
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    if (!['citizen', 'officer', 'admin'].includes(role) || !email || !password || password.length > 128) {
      return res.status(400).json({ error: 'Enter your email and password for the selected portal.' });
    }
    const user = role === 'citizen' && database
      ? await postgresStore.getCitizenAccountByEmail(database, email)
      : store.users.find((entry) => entry.email === email && entry.role === role && entry.active);
    const hash = user
      ? crypto.scryptSync(password, user.password_salt, 64)
      : crypto.scryptSync(password, 'unknown-account-salt', 64);
    const expectedHash = user ? Buffer.from(user.password_hash, 'hex') : Buffer.alloc(64);
    if (!user || expectedHash.length !== hash.length || !crypto.timingSafeEqual(hash, expectedHash)) {
      return res.status(401).json({ error: 'Email or password is incorrect for this portal.' });
    }
    res.json(startSession(user));
  } catch (error) {
    next(error);
  }
});
app.post('/api/auth/demo', (req, res) => {
  res.status(403).json({ error: 'Citizen access requires an account. Register or sign in with your email and password.' });
});
app.post('/api/auth/logout', requireAuth, (req, res) => {
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  sessions.delete(token);
  res.json({ status: 'signed_out' });
});
app.get('/api/categories', (req, res) => res.json(store.categories));
app.get('/api/departments', (req, res) => res.json(store.departments.map((department) => ({
  ...department,
  contact_email_demo: undefined,
  mock_webhook_id: undefined
}))));
app.get('/api/traces/:traceId', (req, res) => {
  const entries = store.audit_logs.filter((entry) => entry.trace_id === req.params.traceId);
  if (!entries.length) return res.status(404).json({ error: 'Trace not found.' });
  res.set('Cache-Control', 'no-store');
  res.json({
    trace_id: req.params.traceId,
    privacy_note: 'This trace contains policy outcomes only; complaint text, citizen identity, private location and model reasoning are excluded.',
    events: entries.map(({ actor_type, action, policy_rule, summary, timestamp }) => ({
      actor_type, action, policy_rule, summary, timestamp
    }))
  });
});

app.use('/api', requireAuth);

app.post('/api/assistant/chat', allowRoles('citizen', 'officer', 'admin'), (req, res, next) => {
  const question = String(req.body?.question || '').trim();
  if (!question || question.length > 500) {
    return res.status(400).json({ error: 'Ask a question between 1 and 500 characters.' });
  }
  const sourceQuestion = req.body?.source_question;
  if (sourceQuestion !== undefined && (
    typeof sourceQuestion !== 'string' ||
    !sourceQuestion.trim() ||
    sourceQuestion.trim().length > 500
  )) {
    return res.status(400).json({ error: 'The question to translate must be between 1 and 500 characters.' });
  }
  const language = String(req.body?.language || 'en');
  if (!['en', 'hi', 'mr'].includes(language)) {
    return res.status(400).json({ error: 'Choose English, Hindi, or Marathi.' });
  }
  const activeQuestion = sourceQuestion?.trim() || question;
  const answerOptions = sourceQuestion ? { forceLanguage: true } : undefined;
  function currentIndiaDate(value) {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).formatToParts(value);
    const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
    return `${values.year}-${values.month}-${values.day}`;
  }
  async function respond() {
    const today = currentIndiaDate(new Date());
    let context = req.actor.role === 'citizen'
      ? store
      : {
        ...store,
        todayGrievances: store.grievances.filter((grievance) =>
          currentIndiaDate(new Date(grievance.created_at)) === today
        )
      };
    let response = answerQuestion(activeQuestion, language, context, answerOptions);
    if (database && response.intent === 'dataset_stats') {
      context = { ...store, historySummary: await require('./postgres').getHistoryStats(database) };
    } else if (database && vectorSearchReady && ['fallback', 'historical_search'].includes(response.intent)) {
      const categorySuggestion = findCategory(activeQuestion);
      const preferredCategoryId = categorySuggestion.confidence >= CONFIDENCE_THRESHOLD
        ? categorySuggestion.category.category_id
        : '';
      const evidence = await findHistoricalEvidence(database, activeQuestion, {}, 5, preferredCategoryId);
      const categoryCounts = new Map();
      evidence.forEach((record) => categoryCounts.set(
        record.category_id,
        (categoryCounts.get(record.category_id) || 0) + 1
      ));
      context = {
        ...store,
        historicalMatches: [...categoryCounts].map(([category_id, matched_count]) => ({
          category_id,
          matched_count
        }))
      };
    }
    if (context !== store) response = answerQuestion(activeQuestion, language, context, answerOptions);
    const { intent, ...publicResponse } = response;
    res.json({
      ...publicResponse,
      data_source: DATABASE_URL ? 'PostgreSQL reference data' : 'local demonstration data',
      privacy_note: 'Chat messages are not stored. Historical complaint text is not returned.'
    });
  }
  respond().catch(next);
});

app.get('/api/admin/users', allowRoles('admin'), (req, res) => {
  res.json({ users: store.users.map(safeUser) });
});
app.post('/api/admin/users', allowRoles('admin'), async (req, res, next) => {
  try {
    const role = String(req.body?.role || '');
    if (!['officer', 'admin'].includes(role)) {
      return res.status(400).json({ error: 'Choose the officer or administrator role.' });
    }
    const details = validateStaffDetails(req.body || {});
    if (details.error) return res.status(400).json({ error: details.error });
    if (database && await citizenEmailExists(details.email)) {
      return res.status(400).json({ error: 'An account with that email already exists.' });
    }
    const user = createStaffUser({ ...details, role });
    audit(req.actor.actor, 'staff_account.created', user.user_id, 'AUTH-02',
      `${role} account created by an administrator.`);
    persist();
    res.status(201).json({ user: safeUser(user) });
  } catch (error) {
    next(error);
  }
});

app.post('/api/grievances/preview', allowRoles('citizen'), async (req, res, next) => {
  try {
  const body = req.body || {};
  const complaint = String(body.complaint_text || '').trim();
  const location = locationFromBody(body);
  if (complaint.length < 12) return res.status(400).json({ error: 'Please provide at least 12 characters describing the issue.' });
  if (complaint.length > 5000) return res.status(400).json({ error: 'Please keep the complaint description under 5,000 characters.' });
  if (!location.taluka) return res.status(400).json({ error: 'A broad taluka/location is required before review.' });
  if (location.taluka.length > 120 || location.locality.length > 120) {
    return res.status(400).json({ error: 'Location fields must be 120 characters or fewer.' });
  }
  const classification = findCategory(complaint, body.category_id);
  const routing = routingFor(classification.category, location);
  if (!routing.department) return res.status(422).json({ error: 'No responsible department is configured for this category.' });
  const policy = policyFor(classification.category, classification.confidence, routing);
  const urgency = urgencyFor(complaint);
  const trace = audit('AI_SYSTEM', 'intake.assessed', null, 'BR-01, BR-08',
    `Category confidence ${classification.confidence.toFixed(2)}; urgency ${urgency.level}; ${policy.humanReview ? 'human review required' : 'routine review permitted'}.`,
    'AI_SYSTEM');
  persist();
  res.json({
    category_id: classification.category.category_id,
    category: classification.category.category,
    subcategory: classification.category.subcategory,
    confidence: Number(classification.confidence.toFixed(2)),
    method: classification.method,
    summary: extractiveSummary(complaint),
    priority: classification.category.default_priority,
    urgency,
    historical_delay: historicalDelayFor(classification.category.category_id),
    language: languageOf(complaint, ['hi', 'mr'].includes(body.language) ? body.language : 'en'),
    route: policy.humanReview
      ? `Human review; ${routing.permitted ? 'mock department assignment only' : 'not routed'}`
      : 'Officer assignment (mock only)',
    department_name: routing.permitted ? routing.department.department_name : 'Pending jurisdiction review',
    human_review_required: policy.humanReview,
    policy_reasons: policy.reasons,
    similar_cases: await historicalEvidenceFor(
      complaint,
      location,
      3,
      classification.confidence >= CONFIDENCE_THRESHOLD ? classification.category.category_id : ''
    ),
    duplicate_suggestion: duplicateSuggestionFor(complaint, location),
    trace_url: `/api/traces/${trace.trace_id}`
  });
  } catch (error) {
    next(error);
  }
});

app.get('/api/grievances/history', async (req, res, next) => {
  try {
  const query = String(req.query.q || '').trim();
  const categorySuggestion = query ? findCategory(query) : null;
  const preferredCategoryId = categorySuggestion?.confidence >= CONFIDENCE_THRESHOLD
    ? categorySuggestion.category.category_id
    : '';
  const evidence = query
    ? await historicalEvidenceFor(query, {}, 30, preferredCategoryId)
    : store.history.filter((record) => {
      const category = store.categories.find((entry) => entry.category_id === record.category_id);
      return !record.sensitive && !record.identity_hiding && !category?.sensitive && !category?.identity_hiding;
    }).slice(0, 30);
  res.json({ total: evidence.length, records: evidence.slice(0, 30) });
    } catch (error) {
      next(error);
    }
});

app.post('/api/grievances', allowRoles('citizen'), async (req, res, next) => {
    try {
  const body = req.body || {};
  const complaint = String(body.complaint_text || '').trim();
  const location = locationFromBody(body);
  if (!body.confirmed) return res.status(400).json({ error: 'Citizen confirmation is required before submission.' });
  if (complaint.length < 12) return res.status(400).json({ error: 'Please provide at least 12 characters describing the issue.' });
  if (complaint.length > 5000) return res.status(400).json({ error: 'Please keep the complaint description under 5,000 characters.' });
  if (!location.taluka) return res.status(400).json({ error: 'A broad taluka/location is required before submission.' });
  if (location.taluka.length > 120 || location.locality.length > 120) {
    return res.status(400).json({ error: 'Location fields must be 120 characters or fewer.' });
  }
  const classification = findCategory(complaint, body.category_id);
  const category = classification.category;
  const routing = routingFor(category, location);
  if (!routing.department) return res.status(422).json({ error: 'No responsible department is configured for this category.' });
  const policy = policyFor(category, classification.confidence, routing);
  const routingPermitted = routing.permitted;
  const department = routing.department;
  const trackingToken = String(crypto.randomInt(1000000000, 10000000000));
  const now = new Date();
  const due = new Date(now.getTime() + category.sla_days * 86400000);
  const urgency = urgencyFor(complaint);
  const grievance = {
    grievance_id: id('GRV'),
    reference: `JS-${now.getFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
    citizen_user_id: req.actor.userId || null,
    tracking_token_hash: crypto.createHash('sha256').update(trackingToken).digest('hex'),
    complaint_text: complaint,
    language: languageOf(complaint, ['hi', 'mr'].includes(body.language) ? body.language : 'en'),
    category_id: category.category_id,
    category: category.category,
    subcategory: category.subcategory,
    location_taluka: location.taluka,
    location_locality: location.locality,
    priority: category.default_priority,
    status: policy.humanReview ? 'under_review' : 'assigned',
    sensitive: category.sensitive,
    identity_hiding: category.identity_hiding,
    ai_confidence: Number(classification.confidence.toFixed(2)),
    urgency: urgency.level,
    urgency_reason: urgency.reason,
    urgency_is_recommendation: true,
    historical_delay: historicalDelayFor(category.category_id),
    ai_summary: extractiveSummary(complaint),
    summary_method: 'extractive_rules',
    sentiment: /urgent|danger|threat|unsafe|आणीबाणी|धोका/i.test(complaint) ? 'Needs attention' : 'Neutral',
    policy_reasons: policy.reasons,
    policy_rule: 'BR-01, BR-02, BR-03, BR-08',
    assigned_department_id: routingPermitted ? department.department_id : null,
    assigned_department_name: routingPermitted ? department.department_name : 'Pending jurisdiction review',
    assigned_officer: routingPermitted ? category.default_assignee : '',
    sla_days: category.sla_days,
    sla_due_date: due.toISOString(),
    created_at: now.toISOString(),
    updated_at: now.toISOString(),
    resolution_text: '',
    resolution_at: null,
    incident_id: null,
    similar_cases: await historicalEvidenceFor(
      complaint,
      location,
      5,
      classification.confidence >= CONFIDENCE_THRESHOLD ? category.category_id : ''
    ),
    duplicate_suggestion: duplicateSuggestionFor(complaint, location, now),
    source: 'live'
  };
  store.grievances.unshift(grievance);
  store.status_history.push({
    status_history_id: id('STH'), grievance_id: grievance.grievance_id,
    from_status: null, to_status: grievance.status, actor: req.actor.actor,
    note: 'Citizen-confirmed submission; deterministic policy checks applied.',
    created_at: now.toISOString()
  });
  if (routingPermitted) {
    store.assignments.push({
      assignment_id: id('ASN'), grievance_id: grievance.grievance_id,
      department_id: department.department_id, officer: category.default_assignee,
      assigned_by: 'AI_SYSTEM', created_at: now.toISOString(), mock: true
    });
    store.work_orders.push({
      work_order_id: id('WO'), grievance_id: grievance.grievance_id,
      department_id: department.department_id, status: 'mock_created',
      external_contacted: false, created_at: now.toISOString()
    });
  }
  store.notifications.unshift({
    notification_id: id('NTF'), grievance_id: grievance.grievance_id,
    channel: 'in-app demo', status: 'simulated', created_at: now.toISOString()
  });
  const trace = audit('AI_SYSTEM', 'grievance.created_and_routed', grievance.grievance_id, grievance.policy_rule,
    routingPermitted
      ? `Policy outcome: ${grievance.status}; assigned to ${department.department_name}; mock work order only.`
      : 'Policy outcome: human review; jurisdiction or department scope was not verified, so no assignment or work order was created.');
  persist();
  const { tracking_token_hash, citizen_user_id, ...safeGrievance } = grievance;
  res.status(201).json({
    grievance: safeGrievance,
    tracking_token: trackingToken,
    trace_url: `/api/traces/${trace.trace_id}`
  });
  } catch (error) {
    next(error);
  }
});

app.get('/api/grievances', allowRoles('officer', 'admin'), (req, res) => {
  const records = store.grievances.map(staffSafeGrievance);
  res.json({ total: records.length, records });
});

app.get('/api/citizen/alerts', allowRoles('citizen'), (req, res) => {
  const alerts = store.grievances
    .filter((grievance) => grievance.citizen_user_id === req.actor.userId)
    .map((grievance) => {
      const alert = getOpenAlert(grievance);
      if (!alert) return null;
      return {
        ...alert,
        recommendation: alert.type === 'overdue'
          ? 'Your demo service deadline has passed. Check your case status.'
          : 'Your demo service deadline is approaching. Check your case status.'
      };
    })
    .filter(Boolean);
  res.json({ alerts });
});

app.get('/api/grievances/:id/track', allowRoles('citizen'), (req, res) => {
  const grievance = store.grievances.find((record) => record.grievance_id === req.params.id || record.reference === req.params.id);
  const supplied = String(req.query.access_token || '');
  if (!grievance || !trackingTokenMatches(supplied, grievance.tracking_token_hash)) {
    return res.status(404).json({ error: 'We could not verify this tracking reference and access code.' });
  }
  const history = store.status_history.filter((record) => record.grievance_id === grievance.grievance_id)
    .map(({ status_history_id, grievance_id, from_status, to_status, note, created_at }) => ({ status_history_id, grievance_id, from_status, to_status, note, created_at }));
  res.json({
    grievance_id: grievance.grievance_id,
    reference: grievance.reference,
    status: grievance.status,
    category: grievance.category,
    subcategory: grievance.subcategory,
    location_taluka: grievance.location_taluka,
    assigned_department_name: grievance.assigned_department_name,
    sla_due_date: grievance.sla_due_date,
    resolution_text: grievance.resolution_text,
    identity_hiding: grievance.identity_hiding,
    status_history: history
  });
});

app.get('/api/grievances/:id', allowRoles('officer', 'admin'), (req, res) => {
  const grievance = store.grievances.find((record) => record.grievance_id === req.params.id);
  if (!grievance) return res.status(404).json({ error: 'Grievance not found.' });
  res.json({ ...staffSafeGrievance(grievance), status_history: store.status_history.filter((entry) => entry.grievance_id === grievance.grievance_id) });
});

app.patch('/api/grievances/:id/status', allowRoles('officer', 'admin'), (req, res) => {
  const grievance = store.grievances.find((record) => record.grievance_id === req.params.id);
  const nextStatus = String(req.body?.status || '');
  if (!grievance) return res.status(404).json({ error: 'Grievance not found.' });
  if (!statuses.has(nextStatus)) return res.status(400).json({ error: 'Unsupported status.' });
  if (nextStatus === 'closed') return res.status(409).json({ error: 'Cases cannot be closed directly; citizen verification is required.' });
  const resolution = String(req.body?.resolution_text || '').trim();
  if (nextStatus === 'resolved' && resolution.length < 8) {
    return res.status(400).json({ error: 'Add a concise resolution note before marking resolved.' });
  }
  const from = grievance.status;
  grievance.status = nextStatus;
  grievance.updated_at = new Date().toISOString();
  if (nextStatus === 'resolved') {
    grievance.resolution_text = resolution;
    grievance.resolution_at = grievance.updated_at;
  }
  store.status_history.push({
    status_history_id: id('STH'), grievance_id: grievance.grievance_id,
    from_status: from, to_status: nextStatus, actor: req.actor.actor,
    note: String(req.body?.note || req.body?.resolution_text || 'Status updated by authorized officer.'),
    created_at: grievance.updated_at
  });
  audit(req.actor.actor, 'grievance.status_updated', grievance.grievance_id, grievance.policy_rule,
    `${from} → ${nextStatus}.`);
  persist();
  res.json({ grievance: staffSafeGrievance(grievance) });
});

app.patch('/api/grievances/:id/assign', allowRoles('officer', 'admin'), (req, res) => {
  const grievance = store.grievances.find((record) => record.grievance_id === req.params.id);
  const department = store.departments.find((entry) => entry.department_id === req.body?.department_id);
  if (!grievance) return res.status(404).json({ error: 'Grievance not found.' });
  if (!department) return res.status(400).json({ error: 'Choose a department from the directory.' });
  if (department.is_real_contact) return res.status(409).json({ error: 'External department contact is disabled in this prototype.' });
  const grievanceLocation = String(grievance.location_taluka || '').toLowerCase();
  const knownTaluka = store.history.some((record) => String(record.broad_location_taluka || '').toLowerCase() === grievanceLocation);
  const jurisdictionMatch = knownTaluka || String(department.jurisdiction_mapping || '').toLowerCase().includes(grievanceLocation);
  if (!String(department.service_scope || '').trim() || !jurisdictionMatch) {
    return res.status(422).json({ error: 'The department service scope or broad jurisdiction could not be verified.' });
  }
  const officer = String(req.body?.officer || '').trim() || 'Officer review queue';
  grievance.assigned_department_id = department.department_id;
  grievance.assigned_department_name = department.department_name;
  grievance.assigned_officer = officer;
  grievance.updated_at = new Date().toISOString();
  store.assignments.push({
    assignment_id: id('ASN'), grievance_id: grievance.grievance_id,
    department_id: department.department_id, officer, assigned_by: req.actor.actor,
    created_at: grievance.updated_at, mock: true
  });
  audit(req.actor.actor, 'grievance.reassigned', grievance.grievance_id, 'BR-13',
    `Reassigned to ${department.department_name}; no external contact was made.`);
  persist();
  res.json({ grievance: staffSafeGrievance(grievance) });
});

app.get('/api/incidents', allowRoles('officer', 'admin'), (req, res) => {
  res.json({ incidents: store.incidents });
});

app.post('/api/incidents', allowRoles('officer', 'admin'), (req, res) => {
  if (!Array.isArray(req.body?.grievance_ids)) return res.status(400).json({ error: 'Select at least two separate grievances.' });
  const grievanceIds = [...new Set(req.body.grievance_ids.map(String))];
  if (!req.body?.review_confirmed) return res.status(400).json({ error: 'Human confirmation is required to create an incident group.' });
  if (grievanceIds.length < 2) return res.status(400).json({ error: 'Select at least two separate grievances.' });
  const records = grievanceIds.map((grievanceId) => store.grievances.find((record) => record.grievance_id === grievanceId));
  if (records.some((record) => !record)) return res.status(404).json({ error: 'One or more grievances were not found.' });
  if (new Set(records.map((record) => String(record.location_taluka || '').toLowerCase())).size > 1) {
    return res.status(422).json({ error: 'Incident groups must share the same broad taluka in this prototype.' });
  }
  const incident = {
    incident_id: id('INC'),
    title: String(req.body.title || 'Officer-reviewed common issue').slice(0, 120),
    status: 'human_confirmed',
    grievance_ids: grievanceIds,
    created_by: req.actor.actor,
    created_at: new Date().toISOString()
  };
  store.incidents.unshift(incident);
  records.forEach((record) => { record.incident_id = incident.incident_id; });
  audit(req.actor.actor, 'incident.group_created', incident.incident_id, 'BR-07',
    `Human-confirmed group; ${grievanceIds.length} individual grievance records remain separate.`);
  persist();
  res.status(201).json({ incident });
});

app.post('/api/grievances/:id/confirm-resolution', allowRoles('citizen'), (req, res) => {
  const grievance = store.grievances.find((record) => record.grievance_id === req.params.id || record.reference === req.params.id);
  const token = String(req.body?.access_token || '');
  if (!grievance || !trackingTokenMatches(token, grievance.tracking_token_hash)) {
    return res.status(404).json({ error: 'We could not verify this tracking reference and access code.' });
  }
  if (grievance.status !== 'resolved') {
    return res.status(409).json({ error: 'Only a resolved case can be confirmed.' });
  }
  const previous = grievance.status;
  grievance.status = 'closed';
  grievance.updated_at = new Date().toISOString();
  store.status_history.push({
    status_history_id: id('STH'), grievance_id: grievance.grievance_id,
    from_status: previous, to_status: 'closed', actor: req.actor.actor,
    note: 'Citizen confirmed the resolution; the case was closed after verification.',
    created_at: grievance.updated_at
  });
  store.notifications.unshift({
    notification_id: id('NTF'), grievance_id: grievance.grievance_id,
    channel: 'officer dashboard', status: 'simulated_resolution_confirmation',
    created_at: grievance.updated_at
  });
  audit(req.actor.actor, 'grievance.resolution_confirmed', grievance.grievance_id, 'BR-11',
    'Citizen verified the officer resolution; the case was closed after confirmation.');
  persist();
  res.json({ status: grievance.status, resolution_text: grievance.resolution_text });
});

app.post('/api/grievances/:id/dispute', allowRoles('citizen'), (req, res) => {
  const grievance = store.grievances.find((record) => record.grievance_id === req.params.id || record.reference === req.params.id);
  const token = String(req.body?.access_token || '');
  if (!grievance || !trackingTokenMatches(token, grievance.tracking_token_hash)) {
    return res.status(404).json({ error: 'We could not verify this tracking reference and access code.' });
  }
  if (grievance.status !== 'resolved' && grievance.status !== 'closed') {
    return res.status(409).json({ error: 'A dispute can be submitted after an officer marks the case resolved.' });
  }
  const dispute = {
    dispute_id: id('DSP'), grievance_id: grievance.grievance_id,
    reason: String(req.body?.reason || '').trim().slice(0, 1000),
    status: 'open', created_at: new Date().toISOString()
  };
  if (dispute.reason.length < 8) return res.status(400).json({ error: 'Please provide a little more detail about the dispute.' });
  store.disputes.unshift(dispute);
  const previous = grievance.status;
  grievance.status = 'under_review';
  grievance.updated_at = dispute.created_at;
  store.status_history.push({
    status_history_id: id('STH'), grievance_id: grievance.grievance_id,
    from_status: previous, to_status: 'under_review', actor: 'CITIZEN',
    note: 'Citizen dispute filed; prior resolution retained for officer review.',
    created_at: dispute.created_at
  });
  store.notifications.unshift({
    notification_id: id('NTF'), grievance_id: grievance.grievance_id,
    channel: 'officer dashboard', status: 'simulated_dispute_alert', created_at: dispute.created_at
  });
  audit('CITIZEN', 'grievance.resolution_disputed', grievance.grievance_id, 'BR-11, BR-12',
    'Dispute recorded; previous resolution and status history retained.');
  persist();
  res.status(201).json({ dispute, status: grievance.status, previous_resolution: grievance.resolution_text });
});

app.post('/api/work-orders', allowRoles('officer', 'admin'), (req, res) => {
  const grievance = store.grievances.find((record) => record.grievance_id === req.body?.grievance_id);
  if (!grievance) return res.status(404).json({ error: 'Grievance not found.' });
  const workOrder = {
    work_order_id: id('WO'), grievance_id: grievance.grievance_id,
    department_id: grievance.assigned_department_id, status: 'mock_created',
    external_contacted: false, created_at: new Date().toISOString()
  };
  store.work_orders.unshift(workOrder);
  audit(req.actor.actor, 'mock_work_order.created', workOrder.work_order_id, grievance.policy_rule,
    'Mock work order created; no external department was contacted.');
  persist();
  res.status(201).json({ work_order: workOrder });
});

app.get('/api/alerts', allowRoles('officer', 'admin'), (req, res) => {
  const alerts = store.grievances.map(getOpenAlert).filter(Boolean);
  res.json({ alerts });
});

app.get('/api/audit-logs', allowRoles('officer', 'admin'), (req, res) => {
  const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 100));
  res.json({ logs: store.audit_logs.slice(0, limit), trace_note: 'Each event has a locally accessible, redacted trace link.' });
});

app.get('/api/dashboard/analytics', allowRoles('officer', 'admin'), (req, res) => {
  const grievances = store.grievances;
  const byDepartment = {};
  grievances.forEach((grievance) => {
    byDepartment[grievance.assigned_department_name] = (byDepartment[grievance.assigned_department_name] || 0) + 1;
  });
  const statusCounts = {};
  grievances.forEach((grievance) => {
    statusCounts[grievance.status] = (statusCounts[grievance.status] || 0) + 1;
  });
  res.json({
    total_live: grievances.length,
    open: grievances.filter((record) => !['resolved', 'closed'].includes(record.status)).length,
    human_review: grievances.filter((record) => record.status === 'under_review').length,
    sensitive: grievances.filter((record) => record.sensitive).length,
    incidents: store.incidents.length,
    alerts: grievances.map(getOpenAlert).filter(Boolean).length,
    status_counts: statusCounts,
    department_workload: byDepartment,
    history_records: store.history.length,
    source_note: 'History is synthetic demonstration data, not official government records.'
  });
});

app.get('/api/admin/records', allowRoles('admin'), (req, res) => {
  res.json({
    assignments: store.assignments.slice(-200).reverse(),
    work_orders: store.work_orders.slice(0, 200),
    disputes: store.disputes,
    notifications: store.notifications.slice(0, 200)
  });
});

app.use((err, req, res, next) => {
  if (err?.type === 'entity.parse.failed' || (err?.status === 400 && 'body' in err)) {
    return res.status(400).json({ error: 'Invalid JSON request body.' });
  }
  if (err?.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Request payload is too large.' });
  }
  console.error(err);
  res.status(500).json({ error: 'An unexpected server error occurred.' });
});

async function startServer() {
  if (database) {
    await postgresStore.ensureSchema(database);
    const localCitizenAccounts = store.users.filter((user) => user.role === 'citizen');
    await postgresStore.migrateCitizenAccounts(database, localCitizenAccounts);
    if (localCitizenAccounts.length) {
      store.users = store.users.filter((user) => user.role !== 'citizen');
      persist();
    }
    const referenceData = await postgresStore.loadReferenceData(database);
    if (!referenceData.categories.length || !referenceData.departments.length || !referenceData.history.length) {
      throw new Error('PostgreSQL reference tables are empty. Run npm run import:data with DATABASE_URL configured.');
    }
    store.categories = referenceData.categories;
    store.departments = referenceData.departments;
    store.history = referenceData.history;
    const vectorIndex = await ensureHistoricalVectorIndex(database, store.categories, store.history);
    vectorSearchReady = true;
    console.log(`Local vector search ready: ${vectorIndex.indexed} eligible cases indexed with ${MODEL_ID}${vectorIndex.generated ? `; generated ${vectorIndex.generated} embeddings` : ''}.`);
  }
  app.listen(PORT, () => {
    console.log(`JanSetu API listening at http://localhost:${PORT}`);
    console.log(`Loaded ${store.categories.length} categories, ${store.departments.length} departments and ${store.history.length} historical records from ${DATABASE_URL ? 'PostgreSQL' : 'the local demonstration store'}.`);
  });
}

startServer().catch(async (error) => {
  console.error(`JanSetu API could not start: ${error.message}`);
  if (database) await database.end();
  process.exitCode = 1;
});
