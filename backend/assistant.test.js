const test = require('node:test');
const assert = require('node:assert/strict');
const { makeSeed } = require('./seed');
const { answerQuestion, detectLanguage } = require('./assistant');
const { readDatasets } = require('./import-csv');

const data = makeSeed();
const sourceData = readDatasets();

test('assistant answers greetings in English, Hindi, and Marathi', () => {
  assert.match(answerQuestion('hii', 'en', data).answer, /^Hello!/);
  assert.match(answerQuestion('नमस्ते', 'hi', data).answer, /^नमस्ते!/);
  assert.match(answerQuestion('नमस्कार', 'mr', data).answer, /^नमस्कार!/);
});

test('assistant grounds category answers in the category and department records', () => {
  const response = answerQuestion('Who handles road potholes?', 'en', data);
  assert.match(response.answer, /Roads/);
  assert.match(response.answer, /Public Works Department/);
  assert.match(response.answer, /demo timeline is 3 day/);
  assert.deepEqual(response.sources, ['Category master · CAT-003']);
});

test('assistant handles complaint guidance and privacy questions in the selected language', () => {
  assert.match(answerQuestion('How do I submit a grievance?', 'en', data).answer, /choose “Speak a complaint”/);
  assert.match(answerQuestion('संवेदनशील तक्रारीची गोपनीयता काय?', 'mr', data).answer, /मानवी तपासणी आवश्यक/);
});

test('assistant can render a previous question answer in the explicitly requested language', () => {
  const response = answerQuestion('Who handles water supply?', 'mr', sourceData, { forceLanguage: true });
  assert.equal(response.language, 'mr');
  assert.match(response.answer, /पाणीपुरवठा/);
  assert.doesNotMatch(response.answer, /Water Supply/);
});

test('assistant detects the language of Devanagari questions', () => {
  assert.equal(detectLanguage('पानी की शिकायत कहाँ दर्ज करें?', 'en'), 'hi');
  assert.equal(detectLanguage('माझी तक्रार कुठे नोंदवू?', 'en'), 'mr');
});

test('assistant uses the supplied problem-statement data and applies sensitive-category safeguards', () => {
  const roadAnswer = answerQuestion('Who handles potholes on roads?', 'en', sourceData);
  assert.match(roadAnswer.answer, /Public Works Department/);
  assert.match(roadAnswer.answer, /5 day/);
  assert.deepEqual(roadAnswer.sources, ['Category master · C001']);

  const sensitiveAnswer = answerQuestion('Who handles an exposed electrical wire?', 'en', sourceData);
  assert.match(sensitiveAnswer.answer, /human review/);
  assert.match(sensitiveAnswer.answer, /cannot be automatically closed/);
  assert.deepEqual(sensitiveAnswer.sources, ['Category master · C010']);

  const marathiWaterAnswer = answerQuestion('पाणी विभाग कोणता?', 'mr', sourceData);
  assert.match(marathiWaterAnswer.answer, /पाणीपुरवठा/);
  assert.doesNotMatch(marathiWaterAnswer.answer, /Water Supply/);
});

test('assistant recognizes Marathi tap-supply terms for water service guidance', () => {
  const response = answerQuestion('नळ पाणी बंद आहे', 'mr', sourceData);
  assert.match(response.answer, /पाणीपुरवठा/);
  const categoryId = response.sources[0].split('·').pop().trim();
  assert.equal(sourceData.categories.find((category) => category.category_id === categoryId).category, 'Water Supply');
});

test('assistant matches general lighting terms to Street Lighting and Electricity', () => {
  const response = answerQuestion('Light issues in our hostel area', 'en', sourceData);
  assert.equal(response.intent, 'category');
  assert.match(response.answer, /Electricity Distribution Department/);
});

test('assistant requests and grounds semantic retrieval for similar-case questions', () => {
  const question = 'How have pipe leakage complaints been handled in similar cases?';
  assert.equal(answerQuestion(question, 'en', sourceData).intent, 'historical_search');
  const response = answerQuestion(question, 'en', {
    ...sourceData,
    historicalMatches: [{ category_id: 'C003', matched_count: 2 }]
  });
  assert.equal(response.intent, 'historical_matches');
  assert.deepEqual(response.sources, ['Category master · C003']);
  assert.match(response.answer, /found 2 similar public demo record/);
});

test('assistant does not force an unrelated category match from generic complaint words', () => {
  const response = answerQuestion('Bhokar Town no seating', 'en', sourceData);
  assert.equal(response.intent, 'fallback');
});

test('staff assistant summarizes complaints received today with time, department, officer, and progress', () => {
  const todayGrievances = [{
    reference: 'JS-2026-ABC123',
    created_at: '2026-12-24T06:15:00.000Z',
    assigned_department_name: 'Water Supply Department',
    assigned_officer: 'Officer 01',
    status: 'in_progress',
    complaint_text: 'private complaint details'
  }];
  for (const prompt of ["Show me today's complaints", 'show me todays complaints', 'today’s complaints']) {
    const response = answerQuestion(prompt, 'en', {
      ...sourceData,
      todayGrievances
    });
    assert.equal(response.intent, 'today_grievances');
    assert.match(response.answer, /JS-2026-ABC123/);
    assert.match(response.answer, /11:45 am IST/i);
    assert.match(response.answer, /Water Supply Department/);
    assert.match(response.answer, /Officer 01/);
    assert.match(response.answer, /In progress/);
    assert.doesNotMatch(response.answer, /private complaint details/);
  }
});

test('assistant does not falsely match generic complaint wording to District Coordination', () => {
  const response = answerQuestion('show me all complaints', 'en', sourceData);
  assert.equal(response.intent, 'fallback');
});

test('assistant handles Romanized Marathi today queries, tracking phrasing, SLA, and Marathi potholes', () => {
  const todayGrievances = [{
    reference: 'JS-2026-XYZ123',
    created_at: '2026-12-24T06:15:00.000Z',
    assigned_department_name: 'Water Supply Department',
    assigned_officer: 'Officer 01',
    status: 'under_review'
  }];
  const marathiToday = answerQuestion('aajchya takrari dakhva', 'en', { ...sourceData, todayGrievances });
  assert.equal(marathiToday.intent, 'today_grievances');
  assert.equal(marathiToday.language, 'mr');
  assert.match(marathiToday.answer, /JS-2026-XYZ123/);

  const whereIs = answerQuestion('where is my complaint', 'en', sourceData);
  assert.match(whereIs.answer, /Track a concern/);

  const sla = answerQuestion('what is my SLA deadline', 'en', sourceData);
  assert.equal(sla.intent, 'sla');

  const marathiPothole = answerQuestion('रस्त्यावर खड्डे आहेत', 'mr', sourceData);
  assert.equal(marathiPothole.intent, 'category');
  assert.match(marathiPothole.sources[0], /C001|C002/);
});
