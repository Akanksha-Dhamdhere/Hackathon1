const languageCopy = {
  en: {
    greeting: 'Hello! I can explain complaint categories, responsible departments, demo service timelines, privacy safeguards, and how to submit or track a grievance.',
    howTo: 'To report an issue, choose “Speak a complaint” on the citizen page. Describe what happened, add your taluka, review the suggested category and policy route, then confirm before sending.',
    tracking: 'After submitting a grievance, save its reference number and one-time private access code. Use both in “Track a concern” to check updates. You can confirm a resolution or dispute it.',
    privacy: 'Sensitive and identity-protected categories require human review. This assistant does not decide legal responsibility, automatically close cases, or expose private historical complaint text.',
    sla: 'Demo service deadlines (SLA) depend on the complaint category and are shown in “Track a concern” and in-app alerts when a deadline is approaching or overdue. These are prototype timelines, not official government commitments.',
    stats: (total, resolved) => `The reference dataset contains ${total} historical demo records; ${resolved} are marked resolved. These are synthetic examples, not official government statistics.`,
    matches: (count, categories) => `I found ${count} similar public demo record(s) in these categories: ${categories.join(', ')}. Their complaint text is kept private; the records are synthetic examples, not official case outcomes.`,
    department: (category, department) => `${category} issues are handled by ${department}. Demo timeline and priority depend on the exact subcategory; ask about the specific issue for those details.`,
    category: (category, department, item, priority) => `${category} issues are routed to ${department}. The configured demo timeline is ${item.sla_days} day(s), with ${priority} priority.${item.sensitive ? ' This category is sensitive and must stay in human review; it cannot be automatically closed.' : item.identity_hiding ? ' Identity-hiding safeguards apply.' : ''} This is based on the supplied demo category master, not an official service commitment.`,
    fallback: 'I could not find a reliable answer in the supplied reference data. I can help with complaint categories, departments, configured demo timelines, privacy, submitting a grievance, or tracking one. Please ask a more specific question.',
    source: (id) => `Category master · ${id}`,
    todayHeading: (count) => `Complaints received today (India time): ${count}`,
    todayEmpty: 'No complaints have been received today (India time).',
    todayReceived: 'Received',
    todayDepartment: 'Department',
    todayOfficer: 'Officer',
    todayProgress: 'Progress'
  },
  hi: {
    greeting: 'नमस्ते! मैं शिकायत की श्रेणी, जिम्मेदार विभाग, डेमो समय-सीमा, गोपनीयता सुरक्षा और शिकायत दर्ज करने या उसकी स्थिति देखने में मदद कर सकता/सकती हूँ।',
    howTo: 'शिकायत दर्ज करने के लिए नागरिक पेज पर “Speak a complaint” चुनें। समस्या बताएं, अपना तालुका लिखें, सुझाई गई श्रेणी और नीति जाँचें, फिर भेजने से पहले पुष्टि करें।',
    tracking: 'शिकायत भेजने के बाद उसका संदर्भ नंबर और एक बार मिलने वाला निजी access code सुरक्षित रखें। “Track a concern” में दोनों डालकर अपडेट देखें। समाधान की पुष्टि या उस पर आपत्ति भी कर सकते हैं।',
    privacy: 'संवेदनशील और पहचान-सुरक्षित श्रेणियों की मानव समीक्षा आवश्यक है। यह सहायक कानूनी जिम्मेदारी तय नहीं करता, शिकायत अपने-आप बंद नहीं करता और पुराने निजी शिकायत-विवरण नहीं दिखाता।',
    sla: 'Demo समय-सीमा (SLA) शिकायत की श्रेणी पर निर्भर करती है। आप इसे “Track a concern” में देख सकते हैं; समय-सीमा पास आने या निकल जाने पर app में अलर्ट दिखता है। ये prototype समय-सीमाएँ हैं, आधिकारिक सेवा-गारंटी नहीं।',
    stats: (total, resolved) => `संदर्भ dataset में ${total} पुराने demo रिकॉर्ड हैं; इनमें ${resolved} को resolved दिखाया गया है। ये synthetic उदाहरण हैं, सरकारी आँकड़े नहीं।`,
    matches: (count, categories) => `मुझे इन श्रेणियों में ${count} मिलते-जुलते सार्वजनिक demo रिकॉर्ड मिले: ${categories.join(', ')}। शिकायत का मूल विवरण निजी रखा जाता है; ये synthetic उदाहरण हैं, आधिकारिक मामले नहीं।`,
    department: (category, department) => `${category} से जुड़ी शिकायतें ${department} संभालता है। Demo समय-सीमा और प्राथमिकता उप-श्रेणी के अनुसार बदलती है; सही विवरण के लिए समस्या की उप-श्रेणी पूछें।`,
    category: (category, department, item, priority) => `${category} से जुड़ी शिकायत ${department} को भेजी जाती है। निर्धारित demo समय-सीमा ${item.sla_days} दिन है और प्राथमिकता ${priority} है।${item.sensitive ? ' यह संवेदनशील श्रेणी है; मानव समीक्षा आवश्यक है और इसे अपने-आप बंद नहीं किया जा सकता।' : item.identity_hiding ? ' पहचान-सुरक्षा के नियम लागू हैं।' : ''} यह जानकारी दिए गए demo category master पर आधारित है, आधिकारिक सेवा-गारंटी नहीं।`,
    fallback: 'दिए गए reference data में इसका भरोसेमंद उत्तर नहीं मिला। मैं शिकायत की श्रेणी, विभाग, demo समय-सीमा, गोपनीयता, शिकायत दर्ज करने या स्थिति देखने में मदद कर सकता/सकती हूँ। कृपया थोड़ा विशिष्ट प्रश्न पूछें।',
    source: (id) => `श्रेणी सूची · ${id}`,
    todayHeading: (count) => `आज (भारतीय समय) प्राप्त शिकायतें: ${count}`,
    todayEmpty: 'आज (भारतीय समय) कोई शिकायत प्राप्त नहीं हुई।',
    todayReceived: 'प्राप्त समय',
    todayDepartment: 'विभाग',
    todayOfficer: 'अधिकारी',
    todayProgress: 'प्रगति'
  },
  mr: {
    greeting: 'नमस्कार! मी तक्रारीची श्रेणी, जबाबदार विभाग, डेमो मुदत, गोपनीयता-सुरक्षा आणि तक्रार नोंदवणे किंवा तिची स्थिती पाहणे याबद्दल मदत करू शकतो/शकते.',
    howTo: 'तक्रार नोंदवण्यासाठी नागरिक पेजवरील “Speak a complaint” निवडा. काय घडले ते सांगा, तालुका भरा, सुचवलेली श्रेणी व धोरण तपासा आणि पाठवण्यापूर्वी पुष्टी करा.',
    tracking: 'तक्रार पाठवल्यानंतर संदर्भ क्रमांक आणि एकदाच मिळणारा खाजगी access code जपून ठेवा. “Track a concern” मध्ये दोन्ही वापरून अपडेट पाहा. निराकरणाची पुष्टी किंवा त्यावर हरकतही नोंदवू शकता.',
    privacy: 'संवेदनशील आणि ओळख-संरक्षित श्रेणींसाठी मानवी तपासणी आवश्यक आहे. हा सहाय्यक कायदेशीर जबाबदारी ठरवत नाही, तक्रार आपोआप बंद करत नाही किंवा जुन्या खाजगी तक्रारींचा मजकूर दाखवत नाही.',
    sla: 'Demo मुदत (SLA) तक्रारीच्या श्रेणीवर अवलंबून असते. ती “Track a concern” मध्ये दिसते आणि मुदत जवळ आल्यास किंवा उलटल्यास app मध्ये अलर्ट दिसतो. ही prototype मुदत आहे, अधिकृत सरकारी हमी नाही.',
    stats: (total, resolved) => `संदर्भ dataset मध्ये ${total} ऐतिहासिक demo नोंदी आहेत; त्यापैकी ${resolved} resolved म्हणून नोंदल्या आहेत. ही synthetic उदाहरणे आहेत, अधिकृत सरकारी आकडेवारी नाही.`,
    matches: (count, categories) => `या श्रेणींमध्ये ${count} संबंधित सार्वजनिक demo नोंदी सापडल्या: ${categories.join(', ')}. तक्रारींचा मूळ मजकूर खाजगी ठेवला आहे; ही synthetic उदाहरणे आहेत, अधिकृत प्रकरणे नाहीत.`,
    department: (category, department) => `${category} विषयक तक्रारी ${department} हाताळतो. Demo मुदत आणि प्राधान्य उपश्रेणीनुसार बदलते; नेमक्या माहितीसाठी समस्येची उपश्रेणी विचारा.`,
    category: (category, department, item, priority) => `${category} विषयक तक्रार ${department} कडे पाठवली जाते. नोंदवलेली demo मुदत ${item.sla_days} दिवस असून प्राधान्य ${priority} आहे.${item.sensitive ? ' ही संवेदनशील श्रेणी आहे; मानवी तपासणी आवश्यक असून ती आपोआप बंद करता येत नाही.' : item.identity_hiding ? ' ओळख-संरक्षणाचे नियम लागू आहेत.' : ''} ही माहिती दिलेल्या demo category master वर आधारित आहे; अधिकृत सेवा-हमी नाही.`,
    fallback: 'दिलेल्या reference data मध्ये याचे खात्रीशीर उत्तर सापडले नाही. मी तक्रारीची श्रेणी, विभाग, demo मुदत, गोपनीयता, तक्रार नोंदवणे किंवा स्थिती पाहणे याबद्दल मदत करू शकतो/शकते. कृपया अधिक नेमका प्रश्न विचारा.',
    source: (id) => `श्रेणी सूची · ${id}`,
    todayHeading: (count) => `आज (भारतीय वेळेनुसार) प्राप्त तक्रारी: ${count}`,
    todayEmpty: 'आज (भारतीय वेळेनुसार) कोणतीही तक्रार प्राप्त झालेली नाही.',
    todayReceived: 'प्राप्त वेळ',
    todayDepartment: 'विभाग',
    todayOfficer: 'अधिकारी',
    todayProgress: 'प्रगती'
  }
};

function answerTodayGrievances(records, language) {
  const copy = languageCopy[language];
  if (!records.length) return copy.todayEmpty;
  const locale = language === 'mr' ? 'mr-IN' : language === 'hi' ? 'hi-IN' : 'en-IN';
  const statusLabels = {
    en: { submitted: 'Submitted', under_review: 'Human review', assigned: 'Assigned', in_progress: 'In progress', resolved: 'Resolved', closed: 'Closed' },
    hi: { submitted: 'दर्ज', under_review: 'मानव समीक्षा', assigned: 'सौंपा गया', in_progress: 'जारी है', resolved: 'समाधान हुआ', closed: 'बंद' },
    mr: { submitted: 'नोंदवले', under_review: 'मानवी तपासणी', assigned: 'सोपवले', in_progress: 'प्रगतीत', resolved: 'निराकरण झाले', closed: 'बंद' }
  }[language];
  const lines = records.map((record) => {
    const received = new Date(record.created_at).toLocaleTimeString(locale, {
      timeZone: 'Asia/Kolkata',
      hour: 'numeric',
      minute: '2-digit'
    });
    return `• ${record.reference} — ${copy.todayReceived}: ${received} IST — ${copy.todayDepartment}: ${record.assigned_department_name || 'Pending assignment'} — ${copy.todayOfficer}: ${record.assigned_officer || 'Not assigned'} — ${copy.todayProgress}: ${statusLabels[record.status] || record.status}`;
  });
  return `${copy.todayHeading(records.length)}\n${lines.join('\n')}`;
}

const localizedNames = {
  hi: {
    categories: {
      'Roads and Infrastructure': 'सड़क एवं आधारभूत संरचना',
      'Water Supply': 'जल आपूर्ति',
      'Sanitation and Waste': 'स्वच्छता एवं कचरा प्रबंधन',
      'Drainage and Flooding': 'जल निकासी एवं बाढ़',
      'Street Lighting and Electricity': 'स्ट्रीट लाइट एवं बिजली',
      'Public Health Services': 'सार्वजनिक स्वास्थ्य सेवाएँ',
      'Revenue and Land Records': 'राजस्व एवं भूमि अभिलेख',
      'Rural Civic Services': 'ग्रामीण नागरिक सेवाएँ',
      'Municipal Civic Services': 'नगरपालिका नागरिक सेवाएँ',
      'Women and Child Welfare': 'महिला एवं बाल कल्याण',
      'Social Welfare': 'सामाजिक कल्याण',
      Education: 'शिक्षा',
      Transport: 'परिवहन',
      Agriculture: 'कृषि',
      'Animal Husbandry': 'पशुपालन',
      'Food and Civil Supplies': 'खाद्य एवं नागरिक आपूर्ति',
      'Public Safety': 'सार्वजनिक सुरक्षा',
      'Disaster Management': 'आपदा प्रबंधन',
      'District Coordination': 'जिला समन्वय'
    },
    departments: {
      'Water Supply & Sanitation': 'जल आपूर्ति एवं स्वच्छता विभाग',
      'Public Works Department': 'लोक निर्माण विभाग',
      'Water Supply Department': 'जल आपूर्ति विभाग',
      'Sanitation Department': 'स्वच्छता विभाग',
      'Public Health Department': 'जन स्वास्थ्य विभाग',
      'Electricity Distribution Department': 'विद्युत वितरण विभाग',
      'Revenue Department': 'राजस्व विभाग',
      'Rural Development Department': 'ग्रामीण विकास विभाग',
      'Municipal Administration': 'नगरपालिका प्रशासन',
      'Women and Child Development Department': 'महिला एवं बाल विकास विभाग',
      'Social Justice Department': 'सामाजिक न्याय विभाग',
      'Education Department': 'शिक्षा विभाग',
      'Transport Department': 'परिवहन विभाग',
      'Agriculture Department': 'कृषि विभाग',
      'Animal Husbandry Department': 'पशुपालन विभाग',
      'Food and Civil Supplies Department': 'खाद्य एवं नागरिक आपूर्ति विभाग',
      'Police / Public Safety Liaison': 'पुलिस / सार्वजनिक सुरक्षा संपर्क विभाग',
      'District Women Support Cell': 'जिला महिला सहायता प्रकोष्ठ',
      'District Child Protection Unit': 'जिला बाल संरक्षण इकाई',
      'Disaster Management Cell': 'आपदा प्रबंधन प्रकोष्ठ',
      'District Grievance Coordination Cell': 'जिला शिकायत समन्वय प्रकोष्ठ'
    },
    priorities: { critical: 'अत्यंत उच्च', high: 'उच्च', medium: 'मध्यम', normal: 'सामान्य', low: 'कम' }
  },
  mr: {
    categories: {
      'Roads and Infrastructure': 'रस्ते व पायाभूत सुविधा',
      'Water Supply': 'पाणीपुरवठा',
      'Sanitation and Waste': 'स्वच्छता व कचरा व्यवस्थापन',
      'Drainage and Flooding': 'निचरा व पूर',
      'Street Lighting and Electricity': 'पथदिवे व वीज',
      'Public Health Services': 'सार्वजनिक आरोग्य सेवा',
      'Revenue and Land Records': 'महसूल व जमीन अभिलेख',
      'Rural Civic Services': 'ग्रामीण नागरी सेवा',
      'Municipal Civic Services': 'महानगरपालिका नागरी सेवा',
      'Women and Child Welfare': 'महिला व बालकल्याण',
      'Social Welfare': 'सामाजिक कल्याण',
      Education: 'शिक्षण',
      Transport: 'वाहतूक',
      Agriculture: 'शेती',
      'Animal Husbandry': 'पशुसंवर्धन',
      'Food and Civil Supplies': 'अन्न व नागरी पुरवठा',
      'Public Safety': 'सार्वजनिक सुरक्षितता',
      'Disaster Management': 'आपत्ती व्यवस्थापन',
      'District Coordination': 'जिल्हा समन्वय'
    },
    departments: {
      'Water Supply & Sanitation': 'पाणीपुरवठा व स्वच्छता विभाग',
      'Public Works Department': 'सार्वजनिक बांधकाम विभाग',
      'Water Supply Department': 'पाणीपुरवठा विभाग',
      'Sanitation Department': 'स्वच्छता विभाग',
      'Public Health Department': 'सार्वजनिक आरोग्य विभाग',
      'Electricity Distribution Department': 'वीज वितरण विभाग',
      'Revenue Department': 'महसूल विभाग',
      'Rural Development Department': 'ग्रामीण विकास विभाग',
      'Municipal Administration': 'महानगरपालिका प्रशासन',
      'Women and Child Development Department': 'महिला व बालविकास विभाग',
      'Social Justice Department': 'सामाजिक न्याय विभाग',
      'Education Department': 'शिक्षण विभाग',
      'Transport Department': 'वाहतूक विभाग',
      'Agriculture Department': 'कृषी विभाग',
      'Animal Husbandry Department': 'पशुसंवर्धन विभाग',
      'Food and Civil Supplies Department': 'अन्न व नागरी पुरवठा विभाग',
      'Police / Public Safety Liaison': 'पोलीस / सार्वजनिक सुरक्षितता संपर्क विभाग',
      'District Women Support Cell': 'जिल्हा महिला सहाय्यता कक्ष',
      'District Child Protection Unit': 'जिल्हा बाल संरक्षण युनिट',
      'Disaster Management Cell': 'आपत्ती व्यवस्थापन कक्ष',
      'District Grievance Coordination Cell': 'जिल्हा तक्रार समन्वय कक्ष'
    },
    priorities: { critical: 'अत्यंत उच्च', high: 'उच्च', medium: 'मध्यम', normal: 'सामान्य', low: 'कमी' }
  }
};

const categoryConcepts = [
  { terms: ['water', 'tap', 'faucet', 'पाणी', 'पाणीपुरवठा', 'पाईप', 'नळ', 'पानी', 'पेयजल', 'नल', 'जल', 'pani'], matches: ['water'] },
  { terms: ['road', 'roads', 'pothole', 'potholes', 'रस्ता', 'रस्ते', 'रस्त्यावर', 'खड्डा', 'खड्डे', 'सड़क', 'सड़क', 'गड्ढा', 'गड्ढे'], matches: ['road', 'infrastructure'] },
  { terms: ['garbage', 'waste', 'कचरा', 'कूड़ा', 'कूडा'], matches: ['sanitation', 'waste'] },
  { terms: ['drain', 'drainage', 'नाला', 'नाली', 'गटार'], matches: ['drain', 'flood'] },
  { terms: ['electricity', 'electrical', 'power', 'wire', 'वीज', 'बिजली', 'streetlight', 'light', 'lights', 'lighting', 'लाईट', 'लाइट', 'विद्युत', 'तार'], matches: ['electricity', 'lighting'] },
  { terms: ['bus', 'transport', 'बस', 'वाहतूक', 'परिवहन'], matches: ['transport'] },
  { terms: ['safety', 'threat', 'सुरक्षा', 'धोका', 'खतरा'], matches: ['safety'] },
  { terms: ['child', 'children', 'मुल', 'बच्चा', 'बाल'], matches: ['child'] },
  { terms: ['women', 'woman', 'महिला', 'स्त्री'], matches: ['women'] },
  { terms: ['health', 'clinic', 'hospital', 'आरोग्य', 'स्वास्थ्य'], matches: ['health'] },
  { terms: ['school', 'education', 'शाळा', 'शिक्षण', 'स्कूल'], matches: ['education', 'school'] },
  { terms: ['land', 'property', 'जमीन', 'मालमत्ता', 'संपत्ति'], matches: ['land', 'revenue', 'property'] },
  { terms: ['park', 'parks', 'garden', 'उद्यान', 'बाग'], matches: ['municipal', 'park'] },
  { terms: ['pension', 'welfare', 'benefit', 'पेन्शन', 'पेंशन'], matches: ['welfare', 'social justice'] },
  { terms: ['crop', 'farm', 'agriculture', 'शेती', 'कृषि', 'फसल'], matches: ['agriculture'] },
  { terms: ['ration', 'राशन', 'रेशन'], matches: ['food', 'civil supplies', 'ration'] }
];

const nonSpecificTerms = new Set([
  'and', 'area', 'case', 'complaint', 'complaints', 'concern', 'damaged', 'department', 'district',
  'facility', 'grievance', 'grievances', 'issue', 'local', 'management', 'maintenance', 'near',
  'need', 'needs', 'public', 'reported', 'request', 'resident', 'service',
  'services', 'the', 'town'
]);

function localizedName(value, language, kind) {
  return localizedNames[language]?.[kind]?.[value] || value;
}

function localizedPriority(value, language) {
  const priority = String(value || 'normal').toLowerCase();
  return localizedNames[language]?.priorities?.[priority] || priority;
}

function detectLanguage(text, selectedLanguage) {
  if (/(आहे|नाही|तक्रार|माझा|माझी|पाणी|कृपया|कशी|कुठे)/.test(text)) return 'mr';
  if (/(है|हैं|नहीं|शिकायत|पानी|कैसे|कहाँ|कृपया|मेरा|मेरी)/.test(text)) return 'hi';
  if (/[\u0900-\u097f]/.test(text)) return selectedLanguage === 'mr' ? 'mr' : 'hi';
  const romanized = text.toLowerCase();
  if (/\b(namaskar|takrar|takarar|takrari|aajchya|aajchi|aajche|dakhva|kashi|kuthe|ahe|aahe|majhi|mazi)\b/.test(romanized)) return 'mr';
  if (/\b(namaste|shikayat|shikayate|aaj|aajka|aajki|aajke|dikhao|kaise|kahan|pani|kripya)\b/.test(romanized)) return 'hi';
  return ['en', 'hi', 'mr'].includes(selectedLanguage) ? selectedLanguage : 'en';
}

function matchedCategory(question, categories) {
  const normalized = question.toLowerCase().normalize('NFKC');
  const words = new Set(normalized.match(/[\p{L}\p{M}\p{N}]+/gu) || []);
  [...words].forEach((word) => {
    if (/^[a-z]{5,}s$/.test(word)) words.add(word.slice(0, -1));
  });
  const concept = categoryConcepts.find(({ terms }) =>
    terms.some((term) => words.has(term))
  );
  const matches = categories.map((category) => {
    const searchable = `${category.category} ${category.subcategory}`.toLowerCase();
    const categoryTerms = String(category.category)
      .toLowerCase()
      .split(/[^a-z0-9]+/).filter((word) => word.length > 2 && !nonSpecificTerms.has(word));
    const categoryWords = new Set(categoryTerms);
    const categoryScore = categoryTerms.reduce((score, word) =>
      words.has(word) ? score + word.length : score, 0);
    const subcategoryTerms = String(category.subcategory).toLowerCase()
      .split(/[^a-z0-9]+/).filter((word) => word.length > 2 && !nonSpecificTerms.has(word));
    const subcategoryMatches = subcategoryTerms.filter((word) =>
      words.has(word) && !categoryWords.has(word));
    const subcategoryScore = subcategoryMatches.reduce((score, word) =>
      words.has(word) ? score + word.length : score, 0);
    const conceptScore = concept && concept.matches.some((term) => searchable.includes(term)) ? 8 : 0;
    return { category, score: Math.max(categoryScore + subcategoryScore, conceptScore), detailed: subcategoryScore > 0 };
  }).sort((left, right) => right.score - left.score);
  return matches[0]?.score > 0 ? matches[0] : null;
}

function answerQuestion(question, selectedLanguage, data, options = {}) {
  const text = String(question || '').trim();
  const language = options.forceLanguage ? selectedLanguage : detectLanguage(text, selectedLanguage);
  const copy = languageCopy[language];
  const normalized = text.toLowerCase().replace(/[.!?,،؟\s]+/g, ' ').trim();
  const isGreeting = /^(hi+|hello+|hey+|hii+|good morning|good afternoon|good evening|namaste|namaskar|नमस्ते|नमस्कार|हाय|हेलो|नमस्कार जी)$/.test(normalized);

  if (isGreeting) return { language, answer: copy.greeting, sources: [] };
  const asksAboutToday = /(?:\btoday(?:['’]?s)?\b|\baaj(?:chya|chi|che|ka|ki|ke)?\b|आज|આજ)/i.test(text) &&
    /(complaint|grievance|case|takrar|takarar|shikayat|तक्रार|शिकायत|केस)/i.test(text);
  if (asksAboutToday) {
    if (!Array.isArray(data.todayGrievances)) {
      return { language, answer: copy.fallback, sources: [], intent: 'today_grievances' };
    }
    return {
      language,
      answer: answerTodayGrievances(data.todayGrievances, language),
      sources: [],
      intent: 'today_grievances'
    };
  }
  if (/(how.*(file|submit|register|report)|submit.*(complaint|grievance)|तक्रार.*(कशी|कुठे|नोंद)|शिकायत.*(कैसे|कहाँ|दर्ज)|नोंदवायची)/i.test(text)) {
    return { language, answer: copy.howTo, sources: [] };
  }
  if (/(track|status|reference number|access code|where is my (?:complaint|grievance|case)|(?:check|find) my (?:complaint|grievance|case)|स्थिती|मागोवा|संदर्भ क्रमांक|स्थिति|शिकायत नंबर|शिकायत की स्थिति)/i.test(text)) {
    return { language, answer: copy.tracking, sources: [] };
  }
  if (/(\bsla\b|deadline|time.?limit|समय.?सीमा|मुदत)/i.test(text)) {
    return { language, answer: copy.sla, sources: [], intent: 'sla' };
  }
  if (/(privacy|private|identity|sensitive|गोपनीय|ओळख|संवेदनशील|पहचान|निजी)/i.test(text)) {
    return { language, answer: copy.privacy, sources: [] };
  }
  if (/(how many|dataset|historical|कितने|आँकड़े|आंकड़े|एकूण|किती|इतिहास|डेटा)/i.test(text)) {
    const history = data.history || [];
    const summary = data.historySummary || {
      total: history.length,
      resolved: history.filter((record) => String(record.status).toLowerCase() === 'resolved').length
    };
    return { language, answer: copy.stats(summary.total, summary.resolved), sources: [], intent: 'dataset_stats' };
  }
  const wantsHistoricalSearch = /(similar (?:cases?|records?|complaints?)|previous (?:cases?|complaints?)|past (?:cases?|complaints?)|handled before|मिलते.?जुलते मामले|पिछले मामले|पुराने मामले|समान प्रकरण|जुन्या तक्रारी|मागील प्रकरण)/i.test(text);
  if (wantsHistoricalSearch && !data.historicalMatches?.length) {
    return { language, answer: copy.fallback, sources: [], intent: 'historical_search' };
  }

  if (data.historicalMatches?.length) {
    const categoriesById = new Map((data.categories || []).map((item) => [
      item.category_id,
      localizedName(item.category, language, 'categories')
    ]));
    const count = data.historicalMatches.reduce((total, item) => total + item.matched_count, 0);
    const categoryNames = [...new Set(data.historicalMatches
      .map((item) => categoriesById.get(item.category_id))
      .filter(Boolean))];
    if (categoryNames.length) {
      return {
        language,
        answer: copy.matches(count, categoryNames),
        sources: data.historicalMatches.map((item) => copy.source(item.category_id)),
        intent: 'historical_matches'
      };
    }
  }
  const categoryMatch = matchedCategory(text, data.categories || []);
  if (categoryMatch) {
    const { category } = categoryMatch;
    const department = (data.departments || []).find(
      (item) => item.department_id === category.responsible_department_id
    );
    const sourceDepartmentName = department?.department_name || category.department_name || category.responsible_department || 'the configured department';
    const categoryName = localizedName(category.category, language, 'categories');
    const departmentName = localizedName(sourceDepartmentName, language, 'departments');
    const priority = localizedPriority(category.default_priority, language);
    return {
      language,
      answer: categoryMatch.detailed
        ? copy.category(categoryName, departmentName, category, priority)
        : copy.department(categoryName, departmentName),
      sources: [copy.source(category.category_id)],
      category_id: category.category_id,
      intent: 'category'
    };
  }
  return { language, answer: copy.fallback, sources: [], intent: 'fallback' };
}

module.exports = { answerQuestion, detectLanguage, matchedCategory };
