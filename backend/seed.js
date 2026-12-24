const categoryNames = [
  ['Water Supply', 'No water supply'], ['Water Supply', 'Contaminated water'],
  ['Roads', 'Pothole or damaged road'], ['Public Safety', 'Harassment or threat'],
  ['Sanitation', 'Garbage not collected'], ['Electricity', 'Streetlight outage'],
  ['Drainage', 'Blocked drain'], ['Public Transport', 'Bus service issue'],
  ['Public Safety', 'Domestic violence support'], ['Health Services', 'Clinic service'],
  ['Education', 'School infrastructure'], ['Property', 'Property record'],
  ['Water Supply', 'Leaking pipeline'], ['Roads', 'Road obstruction'],
  ['Public Safety', 'Child protection support'], ['Sanitation', 'Public toilet issue'],
  ['Electricity', 'Power interruption'], ['Drainage', 'Waterlogging'],
  ['Public Transport', 'Bus stop maintenance'], ['Health Services', 'Public health concern'],
  ['Public Safety', 'Discrimination report'], ['Education', 'Scholarship concern'],
  ['Property', 'Building permission'], ['Agriculture', 'Crop support'],
  ['Agriculture', 'Irrigation issue'], ['Social Welfare', 'Pension or benefit'],
  ['Environment', 'Tree or pollution issue'], ['Public Safety', 'Personal safety concern'],
  ['Public Services', 'Certificate or records'], ['Public Services', 'Other civic service']
];

const departmentNames = [
  'Water Supply & Sanitation', 'Public Works Department', 'Municipal Sanitation',
  'Electricity Distribution', 'Drainage & Stormwater', 'Public Transport',
  'District Health Office', 'Education Department', 'Public Safety Cell',
  'Land Records Office', 'Agriculture Department', 'Social Welfare Office',
  'Environment & Parks', 'Citizen Services', 'Rural Development',
  'Urban Administration', 'Women & Child Support', 'Food & Civil Supplies',
  'Disaster Management', 'District Grievance Cell'
];

const departmentForCategory = {
  1: 1, 2: 1, 3: 2, 4: 9, 5: 3, 6: 4, 7: 5, 8: 6, 9: 17, 10: 7,
  11: 8, 12: 10, 13: 1, 14: 2, 15: 17, 16: 3, 17: 4, 18: 5, 19: 6,
  20: 7, 21: 9, 22: 8, 23: 10, 24: 11, 25: 11, 26: 12, 27: 13,
  28: 9, 29: 14, 30: 20
};

const locations = [
  'Nanded|Vazirabad', 'Nanded|Shivaji Nagar', 'Nanded|Taroda', 'Nanded|Waghala',
  'Nanded|Itwara', 'Nanded|Degloor Naka', 'Hadgaon|Hadgaon', 'Kinwat|Kinwat',
  'Loha|Loha', 'Kandhar|Kandhar', 'Mukhed|Mukhed', 'Biloli|Biloli',
  'Bhokar|Bhokar', 'Ardhapur|Ardhapur', 'Naigaon|Naigaon', 'Umri|Umri'
].map((location) => location.split('|'));

const templates = {
  'Water Supply': ['Residents report that {place} has had no reliable water supply for several days.', 'Water near {place} appears discoloured and residents request an inspection.'],
  Roads: ['A large pothole on the road near {place} is causing difficulty for commuters.', 'The road near {place} is damaged and needs inspection.'],
  'Public Safety': ['A resident is requesting confidential help regarding a safety concern near {place}.', 'Please review a safety concern reported in {place} with appropriate care.'],
  Sanitation: ['Waste has not been collected near {place} and is affecting the neighbourhood.', 'The public sanitation facility near {place} needs attention.'],
  Electricity: ['The streetlights near {place} have not been working after dark.', 'Residents near {place} report an interruption to electricity service.'],
  Drainage: ['A blocked drain near {place} is causing water to collect.', 'Drainage near {place} needs inspection after recent rainfall.'],
  'Public Transport': ['Residents report a public bus service issue near {place}.'],
  'Health Services': ['A resident has raised a concern about public health services near {place}.'],
  Education: ['A school-related service concern has been reported near {place}.'],
  Property: ['A resident needs help with a property record or service near {place}.'],
  Agriculture: ['A farming or irrigation service concern was reported near {place}.'],
  'Social Welfare': ['A resident requests assistance with a social welfare service near {place}.'],
  Environment: ['An environmental concern has been reported near {place}.'],
  'Public Services': ['A resident needs assistance with a civic service near {place}.']
};

const resolutions = [
  'Inspection request logged; the responsible team was notified for review.',
  'The matter was reviewed and the service team recorded a follow-up action.',
  'A field assessment was requested; the case was updated after officer review.',
  'The department provided an update and requested additional time to complete review.'
];

function makeCategories() {
  const sensitiveIds = new Set([4, 9, 15, 21, 28]);
  const noAutoIds = new Set([4, 9, 15, 21, 28]);
  return categoryNames.map(([category, subcategory], index) => {
    const categoryId = `CAT-${String(index + 1).padStart(3, '0')}`;
    const sensitive = sensitiveIds.has(index + 1);
    return {
      category_id: categoryId,
      category,
      subcategory,
      responsible_department_id: `DEPT-${String(departmentForCategory[index + 1]).padStart(3, '0')}`,
      default_assignee: `Officer ${String((index % 12) + 1).padStart(2, '0')}`,
      sla_days: (index % 15) + 1,
      sensitive,
      identity_hiding: sensitive || [2, 10, 26].includes(index + 1),
      default_priority: sensitive ? 'High' : index % 4 === 0 ? 'Medium' : 'Normal',
      auto_resolution_allowed: !noAutoIds.has(index + 1),
      policy_note: sensitive
        ? 'Sensitive category: restrict identity access and require human review.'
        : 'Demonstration policy only; officer review remains available.'
    };
  });
}

function makeDepartments() {
  return departmentNames.map((department_name, index) => ({
    department_id: `DEPT-${String(index + 1).padStart(3, '0')}`,
    department_name,
    service_scope: `${department_name} service requests and local follow-up`,
    jurisdiction_type: 'District',
    jurisdiction_mapping: 'Nanded',
    contact_email_demo: `mock-dept-${index + 1}@example.invalid`,
    contact_channel: 'Mock dashboard',
    mock_webhook_id: `MOCK-WEBHOOK-${String(index + 1).padStart(3, '0')}`,
    is_real_contact: false,
    notes: 'Synthetic demonstration entry; never contact externally.'
  }));
}

function makeHistory(categories) {
  const talukas = locations.map(([taluka]) => taluka);
  return Array.from({ length: 800 }, (_, index) => {
    const category = categories[index % categories.length];
    const [taluka, locality] = locations[index % locations.length];
    const templatesForCategory = templates[category.category] || templates['Public Services'];
    const complaintText = templatesForCategory[index % templatesForCategory.length].replace('{place}', locality);
    const submission = new Date(Date.UTC(2024, 0, 1 + index * 2));
    const resolved = index < 496;
    const sensitive = index < 127;
    const day = (date) => date.toISOString().slice(0, 10);
    const resolutionDate = resolved ? new Date(submission.getTime() + (2 + (index % 12)) * 86400000) : null;
    return {
      grievance_id: `HIST-${String(index + 1).padStart(4, '0')}`,
      complaint_text: complaintText,
      category_id: category.category_id,
      department_id: category.responsible_department_id,
      broad_location_taluka: taluka || talukas[index % talukas.length],
      broad_location_locality: locality,
      submission_date: day(submission),
      resolution_date: resolutionDate ? day(resolutionDate) : '',
      status: resolved ? 'resolved' : 'in_progress',
      resolution_text: resolved ? resolutions[index % resolutions.length] : '',
      citizen_feedback: resolved ? ['Helpful', 'Satisfied', 'Pending feedback'][index % 3] : '',
      priority: category.default_priority,
      sla_days: category.sla_days,
      sensitive,
      identity_hiding: sensitive || category.identity_hiding,
      resolution_actor: resolved ? 'OFFICER' : '',
      ai_auto_closed: false
    };
  });
}

function makeSeed() {
  const categories = makeCategories();
  return {
    categories,
    departments: makeDepartments(),
    history: makeHistory(categories),
    users: [],
    grievances: [],
    incidents: [],
    assignments: [],
    work_orders: [],
    status_history: [],
    disputes: [],
    notifications: [],
    audit_logs: []
  };
}

module.exports = { makeSeed };
