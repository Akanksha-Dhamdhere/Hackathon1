const test = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const net = require('node:net');

async function availablePort() {
  const listener = net.createServer();
  await new Promise((resolve, reject) => {
    listener.once('error', reject);
    listener.listen(0, '127.0.0.1', resolve);
  });
  const port = listener.address().port;
  await new Promise((resolve) => listener.close(resolve));
  return port;
}

test('citizen, officer and admin workflows enforce policy and preserve traceable history', async (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'jansetu-api-'));
  const dataDir = path.join(root, 'data');
  const port = await availablePort();
  const server = spawn(process.execPath, [path.join(__dirname, 'server.js')], {
    cwd: path.join(__dirname, '..'),
    env: {
      ...process.env,
      PORT: String(port),
      DATA_DIR: dataDir,
      DATABASE_URL: '',
      ADMIN_SETUP_SECRET: 'test-admin-setup-secret-123456',
      CONFIDENCE_THRESHOLD: '0.55',
      DUPLICATE_THRESHOLD: '0.42',
      DUPLICATE_WINDOW_DAYS: '30'
    },
    stdio: 'ignore'
  });
  const baseUrl = `http://127.0.0.1:${port}`;

  t.after(async () => {
    if (server.exitCode === null) {
      const exited = new Promise((resolve) => server.once('exit', resolve));
      server.kill();
      await exited;
    }
    fs.rmSync(root, { recursive: true, force: true });
  });

  let ready = false;
  for (let attempt = 0; attempt < 100; attempt += 1) {
    if (server.exitCode !== null) throw new Error(`API server exited with code ${server.exitCode}`);
    try {
      const response = await fetch(`${baseUrl}/api/health`);
      if (response.ok) {
        ready = true;
        break;
      }
    } catch (error) {
      if (attempt === 99) throw error;
    }
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  assert.equal(ready, true, 'API server should become ready');

  async function request(url, { token, ...options } = {}) {
    const response = await fetch(`${baseUrl}${url}`, {
      ...options,
      headers: {
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers || {})
      }
    });
    return { response, data: await response.json() };
  }

  const rootResponse = await request('/');
  assert.equal(rootResponse.response.status, 200);
  assert.equal(rootResponse.data.health, '/api/health');

  const authStatus = await request('/api/auth/status');
  assert.equal(authStatus.data.admin_signup_available, true);
  const badAdminSetup = await request('/api/auth/signup', {
    method: 'POST',
    body: JSON.stringify({
      role: 'admin',
      display_name: 'First Admin',
      email: 'first.admin@example.invalid',
      password: 'Strong-Admin-Password-123!',
      setup_secret: 'incorrect-secret'
    })
  });
  assert.equal(badAdminSetup.response.status, 403);

  const adminSession = await request('/api/auth/signup', {
    method: 'POST',
    body: JSON.stringify({
      role: 'admin',
      display_name: 'First Admin',
      email: 'first.admin@example.invalid',
      password: 'Strong-Admin-Password-123!',
      setup_secret: 'test-admin-setup-secret-123456'
    })
  });
  assert.equal(adminSession.response.status, 201);
  assert.equal(adminSession.data.user.role, 'admin');
  assert.equal(Object.hasOwn(adminSession.data.user, 'password_hash'), false);
  const repeatedAdminSetup = await request('/api/auth/signup', {
    method: 'POST',
    body: JSON.stringify({
      role: 'admin',
      display_name: 'Second Admin',
      email: 'second.admin@example.invalid',
      password: 'Another-Strong-Password-123!',
      setup_secret: 'test-admin-setup-secret-123456'
    })
  });
  assert.equal(repeatedAdminSetup.response.status, 409);

  const officerSignup = await request('/api/auth/signup', {
    method: 'POST',
    body: JSON.stringify({
      role: 'officer',
      display_name: 'Demo Officer',
      email: 'officer@example.invalid',
      password: 'Strong-Officer-Password-123!'
    })
  });
  assert.equal(officerSignup.response.status, 201);
  const wrongPortalLogin = await request('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({
      role: 'admin',
      email: 'officer@example.invalid',
      password: 'Strong-Officer-Password-123!'
    })
  });
  assert.equal(wrongPortalLogin.response.status, 401);
  const officerSession = await request('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({
      role: 'officer',
      email: 'officer@example.invalid',
      password: 'Strong-Officer-Password-123!'
    })
  });
  assert.equal(officerSession.response.status, 200);
  const badPasswordLogin = await request('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({
      role: 'officer',
      email: 'officer@example.invalid',
      password: 'incorrect-password'
    })
  });
  assert.equal(badPasswordLogin.response.status, 401);
  const demoStaffLogin = await request('/api/auth/demo', {
    method: 'POST',
    body: JSON.stringify({ role: 'officer' })
  });
  assert.equal(demoStaffLogin.response.status, 403);
  const signedOut = await request('/api/auth/logout', {
    method: 'POST',
    token: officerSignup.data.token
  });
  assert.equal(signedOut.data.status, 'signed_out');
  const revokedSession = await request('/api/grievances', { token: officerSignup.data.token });
  assert.equal(revokedSession.response.status, 401);

  const adminCreatedUser = await request('/api/admin/users', {
    method: 'POST',
    token: adminSession.data.token,
    body: JSON.stringify({
      role: 'admin',
      display_name: 'Second Admin',
      email: 'second.admin@example.invalid',
      password: 'Another-Strong-Password-123!'
    })
  });
  assert.equal(adminCreatedUser.response.status, 201);
  const protectedUsers = await request('/api/admin/users', { token: officerSession.data.token });
  assert.equal(protectedUsers.response.status, 403);

  const storedUsers = JSON.parse(fs.readFileSync(path.join(dataDir, 'store.json'), 'utf8')).users;
  assert.ok(storedUsers.every((user) => user.password_hash && !('password' in user)));
  assert.doesNotMatch(fs.readFileSync(path.join(dataDir, 'store.json'), 'utf8'), /test-admin-setup-secret-123456/);

  const invalidCitizenSignup = await request('/api/auth/signup', {
    method: 'POST',
    body: JSON.stringify({ role: 'citizen', email: 'citizen@example.invalid', password: 'Strong-Citizen-Password-123!' })
  });
  assert.equal(invalidCitizenSignup.response.status, 400);
  const citizenSignup = await request('/api/auth/signup', {
    method: 'POST',
    body: JSON.stringify({
      role: 'citizen',
      display_name: 'Demo Citizen',
      age: 29,
      phone: '9876543210',
      email: 'citizen@example.invalid',
      gender: 'female',
      profession: 'teacher',
      address: '12 Sample Road, Nanded',
      password: 'Strong-Citizen-Password-123!'
    })
  });
  assert.equal(citizenSignup.response.status, 201);
  assert.equal(citizenSignup.data.role, 'citizen');
  assert.equal(citizenSignup.data.display_name, 'Demo Citizen');
  assert.equal(Object.hasOwn(citizenSignup.data.user, 'phone'), false);
  assert.equal(Object.hasOwn(citizenSignup.data.user, 'address'), false);
  const persistedCitizen = JSON.parse(fs.readFileSync(path.join(dataDir, 'store.json'), 'utf8'))
    .users.find((user) => user.email === 'citizen@example.invalid');
  assert.equal(persistedCitizen.age, 29);
  assert.equal(persistedCitizen.profession, 'teacher');
  assert.ok(persistedCitizen.password_hash);
  assert.equal(Object.hasOwn(persistedCitizen, 'password'), false);
  const citizenLogin = await request('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({
      role: 'citizen',
      email: 'citizen@example.invalid',
      password: 'Strong-Citizen-Password-123!'
    })
  });
  assert.equal(citizenLogin.response.status, 200);
  const incorrectCitizenLogin = await request('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({
      role: 'citizen',
      email: 'citizen@example.invalid',
      password: 'incorrect-password'
    })
  });
  assert.equal(incorrectCitizenLogin.response.status, 401);
  const demoCitizenLogin = await request('/api/auth/demo', {
    method: 'POST',
    body: JSON.stringify({ role: 'citizen' })
  });
  assert.equal(demoCitizenLogin.response.status, 403);
  const citizenToken = citizenSignup.data.token;
  const secondCitizen = await request('/api/auth/signup', {
    method: 'POST',
    body: JSON.stringify({
      role: 'citizen',
      display_name: 'Second Citizen',
      age: 34,
      phone: '9123456789',
      email: 'second.citizen@example.invalid',
      gender: 'male',
      profession: 'farmer',
      address: '34 Example Lane, Nanded',
      password: 'Another-Citizen-Password-456!'
    })
  });
  assert.equal(secondCitizen.response.status, 201);
  const historyRecords = await request('/api/grievances/history', { token: citizenToken });
  assert.ok(historyRecords.data.records.every((record) => !record.sensitive && !record.identity_hiding));
  const searchedHistory = await request('/api/grievances/history?q=safety', { token: citizenToken });
  assert.ok(searchedHistory.data.records.every((record) => !record.sensitive && !record.identity_hiding));
  const anonymousAssistant = await request('/api/assistant/chat', {
    method: 'POST',
    body: JSON.stringify({ question: 'hello', language: 'en' })
  });
  assert.equal(anonymousAssistant.response.status, 401);
  const staffAssistant = await request('/api/assistant/chat', {
    method: 'POST',
    token: officerSession.data.token,
    body: JSON.stringify({ question: 'hello', language: 'en' })
  });
  assert.equal(staffAssistant.response.status, 200);
  assert.match(staffAssistant.data.answer, /^Hello!/);
  const englishGreeting = await request('/api/assistant/chat', {
    method: 'POST',
    token: citizenToken,
    body: JSON.stringify({ question: 'hii', language: 'en' })
  });
  assert.match(englishGreeting.data.answer, /^Hello!/);
  assert.equal(englishGreeting.data.privacy_note.includes('not stored'), true);
  const hindiGreeting = await request('/api/assistant/chat', {
    method: 'POST',
    token: citizenToken,
    body: JSON.stringify({ question: 'नमस्ते', language: 'hi' })
  });
  assert.match(hindiGreeting.data.answer, /^नमस्ते!/);
  const marathiAnswer = await request('/api/assistant/chat', {
    method: 'POST',
    token: citizenToken,
    body: JSON.stringify({ question: 'पाणी विभाग कोणता?', language: 'mr' })
  });
  assert.match(marathiAnswer.data.answer, /पाणीपुरवठा/);
  assert.doesNotMatch(marathiAnswer.data.answer, /Water Supply/);
  assert.deepEqual(marathiAnswer.data.sources, ['श्रेणी सूची · CAT-001']);
  const translatedAnswer = await request('/api/assistant/chat', {
    method: 'POST',
    token: citizenToken,
    body: JSON.stringify({
      question: 'मराठीत भाषांतर करा',
      source_question: 'Who handles water supply?',
      language: 'mr'
    })
  });
  assert.equal(translatedAnswer.data.language, 'mr');
  assert.match(translatedAnswer.data.answer, /पाणीपुरवठा/);
  assert.doesNotMatch(translatedAnswer.data.answer, /Water Supply/);

  const complaint = 'Water supply has been stopped for several days. Nanded residents need drinking water. Contact 9876543210 or citizen@example.com. This is affecting the whole neighbourhood while residents wait for the responsible team to inspect and restore the service.';
  const preview = await request('/api/grievances/preview', {
    method: 'POST',
    token: citizenToken,
    body: JSON.stringify({ complaint_text: complaint, location_taluka: 'Nanded', language: 'en' })
  });
  assert.equal(preview.response.status, 200);
  assert.equal(preview.data.urgency.level, 'medium');
  assert.equal(preview.data.summary, 'Water supply has been stopped for several days.');
  assert.ok(preview.data.category_id);
  assert.ok(preview.data.historical_delay.sample_size > 0);
  assert.ok(preview.data.historical_delay.late_rate >= 0 && preview.data.historical_delay.late_rate <= 1);
  assert.ok(preview.data.trace_url);

  const missingLocation = await request('/api/grievances/preview', {
    method: 'POST',
    token: citizenToken,
    body: JSON.stringify({ complaint_text: complaint, language: 'en' })
  });
  assert.equal(missingLocation.response.status, 400);

  const marathiPreview = await request('/api/grievances/preview', {
    method: 'POST',
    token: citizenToken,
    body: JSON.stringify({
      complaint_text: 'माझ्या परिसरात पाणी अनेक दिवस बंद आहे.',
      location_taluka: 'Nanded',
      language: 'hi'
    })
  });
  assert.equal(marathiPreview.data.language, 'mr');
  assert.equal(marathiPreview.data.category, 'Water Supply');
  assert.ok(marathiPreview.data.confidence >= 0.55, JSON.stringify(marathiPreview.data));

  const hindiPreview = await request('/api/grievances/preview', {
    method: 'POST',
    token: citizenToken,
    body: JSON.stringify({
      complaint_text: 'पानी कई दिनों से बंद है, लोगों को पानी नहीं मिल रहा।',
      location_taluka: 'Nanded',
      language: 'hi'
    })
  });
  assert.equal(hindiPreview.data.language, 'hi');
  assert.equal(hindiPreview.data.category, 'Water Supply');
  assert.ok(hindiPreview.data.confidence >= 0.55);

  const lowConfidencePreview = await request('/api/grievances/preview', {
    method: 'POST',
    token: citizenToken,
    body: JSON.stringify({
      complaint_text: 'Please help me understand an issue that needs review.',
      location_taluka: 'Nanded',
      language: 'en'
    })
  });
  assert.equal(lowConfidencePreview.data.human_review_required, true);
  assert.ok(lowConfidencePreview.data.policy_reasons.some((reason) => reason.includes('confidence')));

  const publicTrace = await fetch(new URL(preview.data.trace_url, baseUrl));
  const traceBody = await publicTrace.text();
  assert.equal(publicTrace.status, 200);
  assert.match(traceBody, /policy outcomes only/);
  assert.doesNotMatch(traceBody, /Nanded|Water supply has been stopped/);

  const unconfirmed = await request('/api/grievances', {
    method: 'POST',
    token: citizenToken,
    body: JSON.stringify({ complaint_text: complaint, location_taluka: 'Nanded' })
  });
  assert.equal(unconfirmed.response.status, 400);

  const created = await request('/api/grievances', {
    method: 'POST',
    token: citizenToken,
    body: JSON.stringify({
      complaint_text: complaint,
      category_id: preview.data.category_id,
      location_taluka: 'Nanded',
      language: 'en',
      confirmed: true
    })
  });
  assert.equal(created.response.status, 201);
  assert.match(created.data.tracking_token, /^\d{10}$/);
  assert.ok(created.data.grievance.historical_delay.sample_size > 0);
  assert.equal(created.data.grievance.ai_summary, preview.data.summary);
  assert.equal(created.data.grievance.summary_method, 'extractive_rules');
  const grievanceId = created.data.grievance.grievance_id;
  const staffQueue = await request('/api/grievances', { token: officerSession.data.token });
  const staffRecord = staffQueue.data.records.find((record) => record.grievance_id === grievanceId);
  assert.equal(staffRecord.assigned_department_name, 'Water Supply & Sanitation');
  assert.match(staffRecord.complaint_text, /\[redacted phone\]/);
  assert.match(staffRecord.complaint_text, /\[redacted email\]/);
  assert.doesNotMatch(staffRecord.complaint_text, /9876543210|citizen@example\.com/);
  assert.equal(Object.hasOwn(staffRecord, 'citizen_user_id'), false);
  const staffDetail = await request(`/api/grievances/${grievanceId}`, { token: officerSession.data.token });
  assert.doesNotMatch(staffDetail.data.complaint_text, /9876543210|citizen@example\.com/);
  const tracked = await request(`/api/grievances/${grievanceId}/track?access_token=${encodeURIComponent(created.data.tracking_token)}`, { token: citizenToken });
  assert.equal(tracked.response.status, 200);
  assert.equal(tracked.data.status, created.data.grievance.status);
  const deadlineAlerts = await request('/api/alerts', { token: officerSession.data.token });
  assert.ok(deadlineAlerts.data.alerts.some((alert) => alert.grievance_id === grievanceId));
  const citizenDeadlineAlerts = await request('/api/citizen/alerts', { token: citizenToken });
  assert.ok(citizenDeadlineAlerts.data.alerts.some((alert) => alert.grievance_id === grievanceId));
  const otherCitizenAlerts = await request('/api/citizen/alerts', { token: secondCitizen.data.token });
  assert.equal(otherCitizenAlerts.data.alerts.length, 0);
  const todayAnswer = await request('/api/assistant/chat', {
    method: 'POST',
    token: officerSession.data.token,
    body: JSON.stringify({ question: "Show me today's complaints", language: 'en' })
  });
  assert.equal(todayAnswer.response.status, 200);
  assert.match(todayAnswer.data.answer, new RegExp(created.data.grievance.reference));
  assert.match(todayAnswer.data.answer, /Water Supply & Sanitation/);
  assert.match(todayAnswer.data.answer, /Officer 01/);
  assert.match(todayAnswer.data.answer, /Received: .*IST/);
  const dashboardMetrics = await request('/api/dashboard/analytics', { token: officerSession.data.token });
  assert.ok(dashboardMetrics.data.total_live >= 1);
  assert.ok(Object.keys(dashboardMetrics.data.department_workload).length >= 1);

  const duplicate = await request('/api/grievances/preview', {
    method: 'POST',
    token: citizenToken,
    body: JSON.stringify({ complaint_text: complaint, location_taluka: 'Nanded', language: 'en' })
  });
  assert.equal(duplicate.data.duplicate_suggestion.grievance_id, grievanceId);
  assert.equal(duplicate.data.duplicate_suggestion.window_days, 30);

  const repeated = await request('/api/grievances', {
    method: 'POST',
    token: citizenToken,
    body: JSON.stringify({
      complaint_text: complaint,
      category_id: preview.data.category_id,
      location_taluka: 'Nanded',
      language: 'en',
      confirmed: true
    })
  });
  assert.equal(repeated.response.status, 201);
  assert.equal(repeated.data.grievance.duplicate_suggestion.grievance_id, grievanceId);

  const unauthorizedIncident = await request('/api/incidents', {
    method: 'POST',
    token: citizenToken,
    body: JSON.stringify({ grievance_ids: [grievanceId, repeated.data.grievance.grievance_id], review_confirmed: true })
  });
  assert.equal(unauthorizedIncident.response.status, 403);

  const incident = await request('/api/incidents', {
    method: 'POST',
    token: officerSession.data.token,
    body: JSON.stringify({
      grievance_ids: [grievanceId, repeated.data.grievance.grievance_id],
      review_confirmed: true
    })
  });
  assert.equal(incident.response.status, 201);
  assert.equal(incident.data.incident.grievance_ids.length, 2);
  const incidentList = await request('/api/incidents', { token: officerSession.data.token });
  assert.ok(incidentList.data.incidents.some((item) => item.incident_id === incident.data.incident.incident_id));

  const assignment = await request(`/api/grievances/${grievanceId}/assign`, {
    method: 'PATCH',
    token: officerSession.data.token,
    body: JSON.stringify({ department_id: 'DEPT-002', officer: 'Demo Officer' })
  });
  assert.equal(assignment.response.status, 200);
  assert.equal(assignment.data.grievance.assigned_department_id, 'DEPT-002');
  assert.equal(assignment.data.grievance.assigned_officer, 'Demo Officer');
  assert.equal(assignment.data.grievance.tracking_token_hash, undefined);
  assert.equal(assignment.data.grievance.citizen_user_id, undefined);

  const workOrder = await request('/api/work-orders', {
    method: 'POST',
    token: officerSession.data.token,
    body: JSON.stringify({ grievance_id: grievanceId })
  });
  assert.equal(workOrder.response.status, 201);
  assert.equal(workOrder.data.work_order.grievance_id, grievanceId);
  assert.equal(workOrder.data.work_order.external_contacted, false);

  const resolved = await request(`/api/grievances/${grievanceId}/status`, {
    method: 'PATCH',
    token: officerSession.data.token,
    body: JSON.stringify({ status: 'resolved', resolution_text: 'The service was restored and checked.' })
  });
  assert.equal(resolved.response.status, 200);
  assert.equal(resolved.data.grievance.tracking_token_hash, undefined);
  assert.equal(resolved.data.grievance.citizen_user_id, undefined);

  const confirmed = await request(`/api/grievances/${grievanceId}/confirm-resolution`, {
    method: 'POST',
    token: citizenToken,
    body: JSON.stringify({ access_token: created.data.tracking_token })
  });
  assert.equal(confirmed.data.status, 'closed');

  const dispute = await request(`/api/grievances/${grievanceId}/dispute`, {
    method: 'POST',
    token: citizenToken,
    body: JSON.stringify({
      access_token: created.data.tracking_token,
      reason: 'The water supply issue is still happening in our area.'
    })
  });
  assert.equal(dispute.response.status, 201);
  assert.equal(dispute.data.status, 'under_review');
  assert.equal(dispute.data.previous_resolution, 'The service was restored and checked.');

  const categories = await request('/api/categories');
  const sensitiveCategory = categories.data.find((category) => category.sensitive);
  assert.ok(sensitiveCategory);
  const sensitivePreview = await request('/api/grievances/preview', {
    method: 'POST',
    token: citizenToken,
    body: JSON.stringify({
      complaint_text: 'I need help with a sensitive safety concern.',
      category_id: sensitiveCategory.category_id,
      location_taluka: 'Nanded',
      language: 'en'
    })
  });
  assert.equal(sensitivePreview.data.human_review_required, true);
  assert.match(sensitivePreview.data.route, /^Human review;/);
  const sensitive = await request('/api/grievances', {
    method: 'POST',
    token: citizenToken,
    body: JSON.stringify({
      complaint_text: 'I need help with a sensitive safety concern.',
      category_id: sensitiveCategory.category_id,
      location_taluka: 'Nanded',
      confirmed: true
    })
  });
  assert.equal(sensitive.data.grievance.sensitive, true);
  assert.equal(sensitive.data.grievance.status, 'under_review');

  const adminRecords = await request('/api/admin/records', { token: adminSession.data.token });
  assert.equal(adminRecords.response.status, 200);
  assert.ok(adminRecords.data.assignments.length);
  assert.ok(adminRecords.data.disputes.length);
  const auditEvents = await request('/api/audit-logs', { token: adminSession.data.token });
  assert.ok(auditEvents.data.logs.some((entry) => entry.affected_record_id === grievanceId));
});
