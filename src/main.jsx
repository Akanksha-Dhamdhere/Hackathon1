import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Activity, AlertTriangle, ArrowDownRight, ArrowRight, ArrowUpRight, AudioLines, BadgeCheck,
  Bell, ChevronDown, CircleHelp, Clock3, FileText, Filter, Globe2, LayoutDashboard, MapPin,
  Bot, Menu, MessageSquareText, Mic, Search, Send, ShieldCheck, Siren, Sparkles, Users, Volume2, X
} from 'lucide-react';
import './styles.css';
import './voice.css';
import './assistant.css';
import './accessibility.css';

const API = '/api';
const fmtDate = (value) => value ? new Date(value).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : '—';
const timeGreeting = (date = new Date()) => {
  const hour = date.getHours();
  return hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
};
const timeAgo = (value) => {
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 60000));
  return minutes < 1 ? 'Just now' : minutes < 60 ? `${minutes}m ago` : `${Math.floor(minutes / 60)}h ago`;
};
function priorityRank(priority) {
  return ({ critical: 0, high: 1, medium: 2, normal: 3, low: 4 })[String(priority || 'normal').toLowerCase()] ?? 3;
}

function comparePriority(a, b) {
  const priorityDifference = priorityRank(a.priority) - priorityRank(b.priority);
  if (priorityDifference) return priorityDifference;
  const dueDifference = new Date(a.sla_due_date || 0).getTime() - new Date(b.sla_due_date || 0).getTime();
  if (dueDifference) return dueDifference;
  return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
}
const citizenLanguageCopy = {
  en: {
    headline: 'How can we help?', intro: 'Speak your complaint. We will help it reach the right team.',
    language: 'Choose your language', report: 'Speak a complaint', reportHint: 'Tap, talk, and review. No typing needed.',
    startAction: 'Start now', track: 'Track a concern', trackHint: 'Listen to updates or ask us to review a decision.', trackAction: 'Track now',
    privacy: 'Your privacy comes first', privacyHint: 'A person reviews sensitive concerns. Your identity is protected when required.',
    voiceTitle: 'You can speak your complaint', voiceHint: 'No typing is needed.',
    hearSteps: 'Hear steps', hearDraft: 'Hear my draft', complaintStep: 'What happened?', complaintHint: 'Choose Hindi or Marathi above before speaking to get the matching script.',
    speakComplaint: 'Tap to speak your complaint', areaStep: 'Where did it happen?', areaHint: 'Say the name of your taluka or area.',
    areaLabel: 'Taluka or area', speakArea: 'Say your area', localLabel: 'Locality (optional)',
    privacyVoice: 'Allow microphone access. Your browser processes audio; check the words before sending.',
    listenComplaint: 'Listen to my complaint', listenArea: 'Listen to my area', transcriptAdded: 'Your words are written below. Please check them.',
    noTyping: 'You can speak or type your complaint.', chooseCategory: 'Optional: choose a category if you know it',
    category: 'Suggested category', categoryHint: 'It is okay to leave this blank.',
    reviewTitle: 'Review your complaint', reviewHint: 'Listen or check the details. Nothing is sent until you confirm.',
    reviewDraft: 'Review my complaint', backEdit: 'Change details', confirmSubmit: 'Send my complaint',
    confirmed: 'I checked these details and want to send my complaint.',
    reviewConcern: 'CONCERN', reviewLanguage: 'LANGUAGE', reviewLocation: 'LOCATION',
    reviewCategory: 'SUGGESTED CATEGORY', reviewRoute: 'REVIEW ROUTE',
    reviewCategoryPending: 'Suggested when submitted', reviewRoutePending: 'Confirmed after policy checks',
    reviewRouteHuman: 'Human review',
    reviewRouteAssignment: 'Officer assignment (mock only)', reviewUrgency: 'SUGGESTED URGENCY',
    reviewPriority: 'CATEGORY PRIORITY', reviewConfidence: 'CLASSIFICATION CONFIDENCE',
    urgencyHigh: 'High', urgencyMedium: 'Medium', urgencyLow: 'Low',
    priorityCritical: 'Critical', priorityHigh: 'High', priorityMedium: 'Medium', priorityNormal: 'Normal', priorityLow: 'Low',
    reviewPolicy: 'Backend policy checks use the category master. Historical examples support, but never override, current policy.',
    reviewUrgencyNote: 'Urgency is a recommendation; category priority and policy rules control routing.',
    reviewTrace: 'View privacy-safe decision trace',
    reviewHistoryDelay: 'Historical SLA overrun (category)',
    reviewHistoryDelayHint: 'Resolved synthetic records in this category that exceeded their configured SLA.',
    reviewDuplicate: 'Possible related report',
    reviewLoading: 'Checking details…',
    privacyFooter: 'Your identity is handled according to category policy.',
    sensitiveTitle: 'This category is sensitive',
    sensitiveHint: 'Your identity will be protected, and this will stay in human review.',
    trackingEyebrow: 'SECURE CITIZEN TRACKING',
    trackingLoaded: 'Your case, at a glance.',
    trackingEmpty: 'Follow your concern.',
    trackingInstruction: 'Use your reference number and private access code. Keep the access code safe.',
    referenceNumber: 'Reference number', accessCode: 'Private access code',
    trackCaseAction: 'Track case', checkingAction: 'Checking…',
    saveCode: 'Save your private access code',
    saveCodeHint: 'It is shown only once and is required to track or dispute your case.',
    demoDue: 'Demo SLA due', officerUpdate: 'Officer update',
    deadlineAlertTitle: 'SLA deadline alert',
    deadlineAlert: (reference, due, overdue) => `${reference} · ${overdue ? 'Deadline passed' : 'Due soon'} · ${due}`,
    confirmResolution: 'Confirm resolution', resolutionConfirmed: 'Resolution confirmed. The case is now closed.',
    disputeResolution: 'Dispute this resolution', cancelDispute: 'Cancel dispute',
    disputeReason: 'Tell us what remains unresolved', disputeSubmit: 'Submit dispute',
    disputeRecorded: 'Dispute recorded. The case is back in human review.'
  },
  hi: {
    headline: 'हम आपकी कैसे मदद करें?', intro: 'बोलकर अपनी शिकायत बताएं। हम इसे सही टीम तक पहुँचाएँगे।',
    language: 'अपनी भाषा चुनें', report: 'बोलकर शिकायत दर्ज करें', reportHint: 'बोलें और जाँचें। टाइप करने की ज़रूरत नहीं।',
    startAction: 'शुरू करें', track: 'शिकायत की स्थिति देखें', trackHint: 'अपडेट सुनें या फैसले की दोबारा जाँच माँगें।', trackAction: 'स्थिति देखें',
    privacy: 'आपकी गोपनीयता सबसे पहले', privacyHint: 'संवेदनशील शिकायतें व्यक्ति द्वारा जाँची जाती हैं। ज़रूरत पड़ने पर पहचान सुरक्षित रहती है।',
    voiceTitle: 'आप बोलकर शिकायत दर्ज कर सकते हैं', voiceHint: 'टाइप करने की ज़रूरत नहीं है।',
    hearSteps: 'निर्देश सुनें', hearDraft: 'मेरा मसौदा सुनें', complaintStep: 'क्या हुआ?', complaintHint: 'सही लिपि में लिखने के लिए बोलने से पहले ऊपर हिंदी या मराठी चुनें।',
    speakComplaint: 'शिकायत बोलने के लिए दबाएँ', areaStep: 'यह कहाँ हुआ?', areaHint: 'अपने तालुका या क्षेत्र का नाम बोलें।',
    areaLabel: 'तालुका या क्षेत्र', speakArea: 'क्षेत्र बोलें', localLabel: 'इलाका (ज़रूरी नहीं)',
    privacyVoice: 'माइक्रोफ़ोन की अनुमति दें। आपका ब्राउज़र आवाज़ को समझेगा; भेजने से पहले लिखे शब्द जाँचें।',
    listenComplaint: 'अपनी शिकायत सुनें', listenArea: 'अपना क्षेत्र सुनें', transcriptAdded: 'आपके बोले हुए शब्द लिखे गए हैं। कृपया जाँचें।',
    noTyping: 'आप बोलकर या टाइप करके शिकायत बता सकते हैं।', chooseCategory: 'वैकल्पिक: पता हो तो श्रेणी चुनें',
    category: 'सुझाई गई श्रेणी', categoryHint: 'इसे खाली छोड़ना ठीक है।',
    reviewTitle: 'अपनी शिकायत जाँचें', reviewHint: 'विवरण सुनें या जाँचें। पुष्टि से पहले कुछ नहीं भेजा जाएगा।',
    reviewDraft: 'शिकायत जाँचें', backEdit: 'विवरण बदलें', confirmSubmit: 'शिकायत भेजें',
    confirmed: 'मैंने विवरण जाँच लिए हैं और शिकायत भेजना चाहता/चाहती हूँ।',
    reviewConcern: 'शिकायत', reviewLanguage: 'भाषा', reviewLocation: 'स्थान',
    reviewCategory: 'सुझाई गई श्रेणी', reviewRoute: 'समीक्षा का तरीका',
    reviewCategoryPending: 'भेजने पर सुझाव मिलेगा', reviewRoutePending: 'नीति जाँच के बाद पुष्टि होगी',
    reviewRouteHuman: 'मानव समीक्षा',
    reviewRouteAssignment: 'अधिकारी को सौंपना (केवल डेमो)', reviewUrgency: 'सुझाई गई तात्कालिकता',
    reviewPriority: 'श्रेणी की प्राथमिकता', reviewConfidence: 'वर्गीकरण विश्वास',
    urgencyHigh: 'उच्च', urgencyMedium: 'मध्यम', urgencyLow: 'कम',
    priorityCritical: 'अत्यंत उच्च', priorityHigh: 'उच्च', priorityMedium: 'मध्यम', priorityNormal: 'सामान्य', priorityLow: 'कम',
    reviewPolicy: 'नीति जाँच श्रेणी सूची पर आधारित है। पुराने उदाहरण केवल सहायता करते हैं, वर्तमान नीति को नहीं बदलते।',
    reviewUrgencyNote: 'तात्कालिकता केवल सुझाव है; श्रेणी की प्राथमिकता और नीति नियम रूट तय करते हैं।',
    reviewTrace: 'गोपनीयता-सुरक्षित निर्णय ट्रेस देखें',
    reviewHistoryDelay: 'श्रेणी में पुराने SLA उल्लंघन',
    reviewHistoryDelayHint: 'इस श्रेणी के कितने हल किए गए synthetic मामलों में निर्धारित SLA से अधिक समय लगा।',
    reviewDuplicate: 'संभवतः संबंधित शिकायत',
    reviewLoading: 'विवरण जाँचा जा रहा है…',
    privacyFooter: 'आपकी पहचान श्रेणी की नीति के अनुसार सुरक्षित रखी जाएगी।',
    sensitiveTitle: 'यह संवेदनशील श्रेणी है',
    sensitiveHint: 'आपकी पहचान सुरक्षित रहेगी और मानव समीक्षा होगी।',
    trackingEyebrow: 'सुरक्षित शिकायत ट्रैकिंग',
    trackingLoaded: 'आपकी शिकायत की स्थिति।',
    trackingEmpty: 'अपनी शिकायत की प्रगति देखें।',
    trackingInstruction: 'स्थिति देखने के लिए संदर्भ संख्या और निजी पहुँच कोड डालें। कोड सुरक्षित रखें।',
    referenceNumber: 'संदर्भ संख्या', accessCode: 'निजी पहुँच कोड',
    trackCaseAction: 'स्थिति देखें', checkingAction: 'जाँच हो रही है…',
    saveCode: 'निजी पहुँच कोड सुरक्षित रखें',
    saveCodeHint: 'यह केवल एक बार दिखता है और स्थिति या विवाद देखने के लिए ज़रूरी है।',
    demoDue: 'डेमो समय-सीमा', officerUpdate: 'अधिकारी का अपडेट',
    deadlineAlertTitle: 'SLA समय-सीमा सूचना',
    deadlineAlert: (reference, due, overdue) => `${reference} · ${overdue ? 'समय-सीमा बीत गई' : 'समय-सीमा पास है'} · ${due}`,
    confirmResolution: 'समाधान की पुष्टि करें', resolutionConfirmed: 'समाधान की पुष्टि हुई। शिकायत बंद है।',
    disputeResolution: 'समाधान पर आपत्ति करें', cancelDispute: 'आपत्ति रद्द करें',
    disputeReason: 'क्या समस्या अभी भी बाकी है?', disputeSubmit: 'आपत्ति भेजें',
    disputeRecorded: 'आपत्ति दर्ज हुई। शिकायत मानव समीक्षा में वापस गई।'
  },
  mr: {
    headline: 'आम्ही तुम्हाला कशी मदत करू?', intro: 'बोलून तक्रार सांगा. आम्ही ती योग्य विभागापर्यंत पोहोचवू.',
    language: 'तुमची भाषा निवडा', report: 'बोलून तक्रार नोंदवा', reportHint: 'बोला आणि तपासा. टाइप करण्याची गरज नाही.',
    startAction: 'सुरू करा', track: 'तक्रारीची स्थिती पाहा', trackHint: 'अपडेट ऐका किंवा निर्णयाची पुन्हा तपासणी मागा.', trackAction: 'स्थिती पाहा',
    privacy: 'तुमची गोपनीयता महत्त्वाची', privacyHint: 'संवेदनशील तक्रारी व्यक्ती तपासते. गरज असल्यास ओळख सुरक्षित ठेवली जाते.',
    voiceTitle: 'तुम्ही बोलून तक्रार सांगू शकता', voiceHint: 'टाइप करण्याची गरज नाही.',
    hearSteps: 'सूचना ऐका', hearDraft: 'माझी तक्रार ऐका', complaintStep: 'काय घडले?', complaintHint: 'योग्य लिपीत मजकूर मिळवण्यासाठी बोलण्यापूर्वी वर हिंदी किंवा मराठी निवडा.',
    speakComplaint: 'तक्रार बोलण्यासाठी दाबा', areaStep: 'हे कुठे घडले?', areaHint: 'तुमच्या तालुक्याचे किंवा परिसराचे नाव सांगा.',
    areaLabel: 'तालुका किंवा परिसर', speakArea: 'परिसर सांगा', localLabel: 'वस्ती (ऐच्छिक)',
    privacyVoice: 'मायक्रोफोनची परवानगी द्या. ब्राउझर आवाज समजून घेईल; पाठवण्यापूर्वी लिहिलेले शब्द तपासा.',
    listenComplaint: 'माझी तक्रार ऐका', listenArea: 'माझा परिसर ऐका', transcriptAdded: 'तुमचे बोललेले शब्द लिहिले आहेत. कृपया तपासा.',
    noTyping: 'तुम्ही बोलून किंवा टाइप करून तक्रार सांगू शकता.', chooseCategory: 'ऐच्छिक: माहिती असल्यास श्रेणी निवडा',
    category: 'सुचवलेली श्रेणी', categoryHint: 'हे रिकामे ठेवले तरी चालेल.',
    reviewTitle: 'तुमची तक्रार तपासा', reviewHint: 'तपशील ऐका किंवा तपासा. पुष्टी करण्यापूर्वी काहीही पाठवले जाणार नाही.',
    reviewDraft: 'तक्रार तपासा', backEdit: 'तपशील बदला', confirmSubmit: 'तक्रार पाठवा',
    confirmed: 'मी तपशील तपासले आहेत आणि तक्रार पाठवू इच्छितो/इच्छिते.',
    reviewConcern: 'तक्रार', reviewLanguage: 'भाषा', reviewLocation: 'ठिकाण',
    reviewCategory: 'सुचवलेली श्रेणी', reviewRoute: 'तपासणीचा मार्ग',
    reviewCategoryPending: 'पाठवल्यानंतर सूचना मिळेल', reviewRoutePending: 'धोरण तपासणीनंतर निश्चित होईल',
    reviewRouteHuman: 'मानवी तपासणी',
    reviewRouteAssignment: 'अधिकाऱ्याकडे पाठवणे (फक्त डेमो)', reviewUrgency: 'सुचवलेली तातडी',
    reviewPriority: 'श्रेणीचे प्राधान्य', reviewConfidence: 'वर्गीकरण विश्वास',
    urgencyHigh: 'उच्च', urgencyMedium: 'मध्यम', urgencyLow: 'कमी',
    priorityCritical: 'अत्यंत उच्च', priorityHigh: 'उच्च', priorityMedium: 'मध्यम', priorityNormal: 'सामान्य', priorityLow: 'कमी',
    reviewPolicy: 'धोरण तपासणी श्रेणी सूचीवर आधारित आहे. जुनी उदाहरणे मदत करतात, पण सध्याचे धोरण बदलत नाहीत.',
    reviewUrgencyNote: 'तातडी ही सूचना आहे; श्रेणीचे प्राधान्य आणि धोरण नियम मार्ग ठरवतात.',
    reviewTrace: 'गोपनीयता-सुरक्षित निर्णय ट्रेस पहा',
    reviewHistoryDelay: 'श्रेणीतील ऐतिहासिक SLA ओलांडणे',
    reviewHistoryDelayHint: 'या श्रेणीतील किती निकाली synthetic प्रकरणांना निर्धारित SLA पेक्षा जास्त वेळ लागला.',
    reviewDuplicate: 'संभाव्य संबंधित तक्रार',
    reviewLoading: 'तपशील तपासत आहे…',
    privacyFooter: 'तुमची ओळख श्रेणीच्या धोरणानुसार हाताळली जाईल.',
    sensitiveTitle: 'ही संवेदनशील श्रेणी आहे',
    sensitiveHint: 'तुमची ओळख सुरक्षित ठेवली जाईल आणि मानवी तपासणी होईल.',
    trackingEyebrow: 'सुरक्षित तक्रार तपासणी',
    trackingLoaded: 'तुमच्या तक्रारीची स्थिती.',
    trackingEmpty: 'तुमच्या तक्रारीची प्रगती पहा.',
    trackingInstruction: 'स्थिती पाहण्यासाठी संदर्भ क्रमांक आणि खाजगी प्रवेश कोड वापरा. कोड सुरक्षित ठेवा.',
    referenceNumber: 'संदर्भ क्रमांक', accessCode: 'खाजगी प्रवेश कोड',
    trackCaseAction: 'स्थिती पहा', checkingAction: 'तपासत आहे…',
    saveCode: 'खाजगी प्रवेश कोड सुरक्षित ठेवा',
    saveCodeHint: 'हा कोड फक्त एकदाच दिसतो; स्थिती किंवा विवादासाठी तो आवश्यक आहे.',
    demoDue: 'डेमो मुदत', officerUpdate: 'अधिकाऱ्याचा संदेश',
    deadlineAlertTitle: 'SLA मुदतीची सूचना',
    deadlineAlert: (reference, due, overdue) => `${reference} · ${overdue ? 'मुदत संपली' : 'मुदत जवळ आली'} · ${due}`,
    confirmResolution: 'निराकरणाची पुष्टी करा', resolutionConfirmed: 'निराकरणाची पुष्टी झाली. तक्रार बंद आहे.',
    disputeResolution: 'निराकरणाबद्दल आक्षेप नोंदवा', cancelDispute: 'आक्षेप रद्द करा',
    disputeReason: 'अजून कोणती समस्या बाकी आहे?', disputeSubmit: 'आक्षेप पाठवा',
    disputeRecorded: 'आक्षेप नोंदवला. तक्रार मानवी तपासणीसाठी परत पाठवली.'
  }
};

function App() {
  const [role, setRole] = useState('');
  const [token, setToken] = useState('');
  const [profileName, setProfileName] = useState('');
  const [page, setPage] = useState('overview');
  const [menuOpen, setMenuOpen] = useState(false);
  const [categories, setCategories] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [grievances, setGrievances] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [citizenAlerts, setCitizenAlerts] = useState([]);
  const [analytics, setAnalytics] = useState({});
  const [incidents, setIncidents] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [adminRecords, setAdminRecords] = useState({ assignments: [], work_orders: [], disputes: [], notifications: [] });
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selected, setSelected] = useState(null);
  const [toast, setToast] = useState('');
  const [loading, setLoading] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showTrack, setShowTrack] = useState(false);
  const [trackResult, setTrackResult] = useState(null);
  const [showAssistant, setShowAssistant] = useState(false);
  const [citizenLanguage, setCitizenLanguage] = useState('en');
  const [demoMode, setDemoMode] = useState(false);

  const toastTimerRef = useRef(null);
  const notify = useCallback((message) => {
    setToast(message);
    window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(''), 4200);
  }, []);

  useEffect(() => () => window.clearTimeout(toastTimerRef.current), []);

  const api = useCallback(async (url, options = {}) => {
    const response = await fetch(`${API}${url}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers || {})
      }
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || `Request failed (${response.status})`);
    return data;
  }, [token]);

  const loadData = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      if (role === 'citizen') {
        const alertData = await api('/citizen/alerts');
        setCitizenAlerts(alertData.alerts || []);
        return;
      }
      const [queue, alertData, metrics, incidentData, logs, adminData, accountData] = await Promise.all([
        api('/grievances'), api('/alerts'), api('/dashboard/analytics'), api('/incidents'), api('/audit-logs?limit=8'),
        role === 'admin' ? api('/admin/records') : Promise.resolve(null),
        role === 'admin' ? api('/admin/users') : Promise.resolve(null)
      ]);
      setGrievances(queue.records || []);
      setAlerts(alertData.alerts || []);
      setAnalytics(metrics);
      setIncidents(incidentData.incidents || []);
      setAuditLogs(logs.logs || []);
      if (adminData) setAdminRecords({ ...adminData, users: accountData?.users || [] });
    } catch (error) {
      notify(error.message);
    } finally {
      setLoading(false);
    }
  }, [api, notify, role, token]);

  useEffect(() => {
    const loadJsonArray = async (path) => {
      const response = await fetch(`${API}${path}`);
      if (!response.ok) throw new Error(`Failed to load ${path}`);
      const data = await response.json();
      if (!Array.isArray(data)) throw new Error(`Unexpected data format for ${path}`);
      return data;
    };
    Promise.all([loadJsonArray('/categories'), loadJsonArray('/departments')])
      .then(([categoryData, departmentData]) => {
        setCategories(categoryData);
        setDepartments(departmentData);
      })
      .catch(() => notify('Could not connect to the API. Start the project with npm run dev.'));
  }, [notify]);

  useEffect(() => { loadData(); }, [loadData]);

  function startSession(session) {
    setToken(session.token);
    setRole(session.role);
    setProfileName(session.display_name || 'Demo citizen');
    setPage(session.role === 'citizen' ? 'citizen' : 'overview');
    setSelected(null);
    setMenuOpen(false);
    setShowAssistant(false);
    setDemoMode(false);
  }

  async function signOut() {
    try {
      await api('/auth/logout', { method: 'POST' });
    } catch (error) {
      notify(error.message);
    } finally {
      setRole('');
      setToken('');
      setProfileName('');
      setShowAssistant(false);
      setCitizenAlerts([]);
      setAdminRecords({ assignments: [], work_orders: [], disputes: [], notifications: [], users: [] });
    }
  }

  async function refresh() { await loadData(); }

  const filtered = useMemo(() => grievances.filter((record) => {
    const matchesText = !search || `${record.reference} ${record.category} ${record.complaint_text} ${record.assigned_department_name}`.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = statusFilter === 'all' || record.status === statusFilter;
    return matchesText && matchesStatus;
  }).sort(comparePriority), [grievances, search, statusFilter]);

  const initials = role === 'admin' ? 'AD' : role === 'officer' ? 'OF' : 'CT';

  if (!role) return <Welcome
    api={api}
    language={citizenLanguage}
    setLanguage={setCitizenLanguage}
    onStaffAuthenticated={startSession}
  />;

  return (
    <div className="app-shell">
      <aside className={`sidebar ${menuOpen ? 'sidebar-open' : ''}`}>
        <div className="brand-row">
          <div className="brand-mark"><span>J</span><i /></div>
          <div><div className="brand-name">jansetu<span>.</span></div><div className="brand-sub">CITIZEN SERVICES</div></div>
          <button className="icon-btn mobile-close" onClick={() => setMenuOpen(false)} aria-label="Close menu"><X size={18} /></button>
        </div>
        <div className="workspace-label">WORKSPACE</div>
        <nav className="nav-list">
          {role === 'citizen' ? (
            <button className={`nav-item ${page === 'citizen' ? 'active' : ''}`} onClick={() => setPage('citizen')}><MessageSquareText size={18} /> My services</button>
          ) : <>
            <button className={`nav-item ${page === 'overview' ? 'active' : ''}`} onClick={() => setPage('overview')}><LayoutDashboard size={18} /> Overview</button>
            <button className={`nav-item ${page === 'grievances' ? 'active' : ''}`} onClick={() => setPage('grievances')}><FileText size={18} /> Grievances <span className="nav-count">{grievances.length}</span></button>
            <button className={`nav-item ${page === 'incidents' ? 'active' : ''}`} onClick={() => setPage('incidents')}><Users size={18} /> Incident groups</button>
            <button className={`nav-item ${page === 'alerts' ? 'active' : ''}`} onClick={() => setPage('alerts')}><Bell size={18} /> SLA alerts {alerts.length > 0 && <span className="nav-dot" />}</button>
            {role === 'admin' && <button className={`nav-item ${page === 'operations' ? 'active' : ''}`} onClick={() => setPage('operations')}><LayoutDashboard size={18} /> Admin operations</button>}
            {role === 'admin' && <button className={`nav-item ${page === 'audit' ? 'active' : ''}`} onClick={() => setPage('audit')}><Activity size={18} /> Audit trail</button>}
          </>}
        </nav>
        <div className="sidebar-bottom">
          <button
            type="button"
            className="prototype-card"
            onClick={() => {
              setMenuOpen(false);
              setShowAssistant((isOpen) => !isOpen);
            }}
            aria-haspopup="dialog"
            aria-expanded={showAssistant}
            aria-controls="jan-setu-assistant"
          >
            <div className="prototype-icon"><ShieldCheck size={17} /></div>
            <div><b>{featureInfoCopy[citizenLanguage].responsibleLabel}</b><span>{featureInfoCopy[citizenLanguage].responsibleSummary}</span></div>
            <span className="live-dot" />
          </button>
          <div className="profile-row">
            <div className="avatar">{initials}</div>
            <div className="profile-copy"><b>{profileName}</b><span>{role === 'citizen' ? 'Demo citizen' : role === 'admin' ? 'Administrator account' : 'Officer account'}</span></div>
            <button className="icon-btn profile-more" onClick={() => setDemoMode((current) => !current)} aria-label="Account options"><ChevronDown size={16} /></button>
          </div>
          {demoMode && <div className="role-switch"><button onClick={signOut}>Sign out</button></div>}
        </div>
      </aside>
      {menuOpen && <button className="scrim" onClick={() => setMenuOpen(false)} aria-label="Close navigation" />}
      <main className="main-area">
        <header className="topbar">
          <button className="icon-btn menu-trigger" onClick={() => setMenuOpen(true)} aria-label="Open menu"><Menu size={19} /></button>
          <div className="crumb"><span>Workspace</span><i>/</i><b>{pageLabel(page)}</b></div>
          <div className="top-actions">
            <span className="demo-badge"><span /> DEMO ENVIRONMENT</span>
            <button className="icon-btn top-bell" onClick={() => role === 'citizen' ? setShowTrack(true) : setPage('alerts')} aria-label={role === 'citizen' ? 'Track my complaint' : 'Open SLA alerts'}><Bell size={18} />{(role === 'citizen' ? citizenAlerts.length : alerts.length) > 0 && <i />}</button>
            <div className="avatar top-avatar">{initials}</div>
          </div>
        </header>
        {page === 'citizen'
          ? <CitizenHome language={citizenLanguage} setLanguage={setCitizenLanguage} setShowNew={setShowNew} setShowTrack={setShowTrack} alerts={citizenAlerts} />
          : page === 'overview'
            ? <Overview role={role} analytics={analytics} grievances={grievances} alerts={alerts} loading={loading} setPage={setPage} setSelected={setSelected} />
            : page === 'grievances'
              ? <GrievanceList records={filtered} search={search} setSearch={setSearch} statusFilter={statusFilter} setStatusFilter={setStatusFilter} setSelected={setSelected} loading={loading} />
              : page === 'alerts'
                ? <AlertsPage alerts={alerts} setSelected={(alert) => setSelected(grievances.find((item) => item.grievance_id === alert.grievance_id))} />
                : page === 'incidents'
                  ? <IncidentsPage incidents={incidents} grievances={grievances} api={api} notify={notify} refresh={refresh} />
                  : page === 'operations' && role === 'admin'
                    ? <AdminOperations records={adminRecords} departments={departments} analytics={analytics} api={api} notify={notify} refresh={refresh} />
                    : <AuditPage logs={auditLogs} />}
      </main>
      {selected && <GrievanceDrawer key={selected.grievance_id} grievance={selected} departments={departments} api={api} notify={notify} refresh={refresh} onClose={() => setSelected(null)} />}
      {showNew && <NewGrievanceModal initialLanguage={citizenLanguage} onLanguageChange={setCitizenLanguage} onClose={() => setShowNew(false)} categories={categories} api={api} notify={notify} onCreated={(result) => { setShowNew(false); setTrackResult(result); setShowTrack(true); }} />}
      {showTrack && <TrackModal result={trackResult} api={api} notify={notify} onClose={() => { setShowTrack(false); setTrackResult(null); }} language={citizenLanguage} />}
      {showAssistant && <JanSetuAssistant
        id="jan-setu-assistant"
        language={citizenLanguage}
        setLanguage={setCitizenLanguage}
        api={api}
        onClose={() => setShowAssistant(false)}
      />}
      {toast && <div className="toast"><BadgeCheck size={17} />{toast}</div>}
    </div>
  );
}

function pageLabel(page) {
  return ({ overview: 'Overview', grievances: 'Grievances', incidents: 'Incident groups', alerts: 'SLA alerts', operations: 'Admin operations', audit: 'Audit trail', citizen: 'My services' })[page] || 'Overview';
}

const welcomeCopy = {
  en: {
    chooseLanguage: 'Choose language', eyebrow: 'A BETTER WAY TO BE HEARD',
    headlineStart: 'Every concern', headlineContinuation: 'deserves a', headlineEnd: 'response.',
    intro: 'One place to raise a civic concern, follow its progress, and make sure it reaches the right people.',
    reviewed: 'Human-reviewed, always', routeTitle: 'Thoughtfully routed',
    routeHint: 'With clear, reviewable decisions', slogan: 'LISTEN. UNDERSTAND. ACT.',
    kicker: 'WELCOME TO JANSETU', chooseWorkspace: 'Choose your workspace',
    workspaceHint: 'Citizens use a demo portal. Staff sign in with their own account.',
    citizen: 'Citizen portal', citizenHint: 'Raise and track a concern',
    officer: 'Officer workspace', officerHint: 'Officer sign in or create account',
    admin: 'Administrator', adminHint: 'Administrator sign in or initial setup',
    security: 'Staff accounts are separate and password-protected.',
    back: 'Choose another workspace', adminPortal: 'Administrator portal',
    officerPortal: 'Officer portal', adminIntro: 'Sign in to administer grievance operations.',
    officerIntro: 'Sign in to review and manage assigned cases.',
    accountAccess: 'account access', signIn: 'Sign in', signUp: 'Sign up',
    fullName: 'Full name', workEmail: 'Work email', password: 'Password',
    confirmPassword: 'Confirm password', setupSecret: 'One-time admin setup secret',
    secretHint: 'The first administrator secret must be configured in the API environment.',
    passwordHint: 'Use at least 12 characters.', passwordMismatch: 'Passwords do not match.',
    pleaseWait: 'Please wait…', createAdmin: 'Create administrator account',
    createOfficer: 'Create officer account', signInAdmin: 'Sign in as administrator',
    signInOfficer: 'Sign in as officer',
    officerNote: 'Officer registration is open for this demo. Administrators can also create staff accounts.',
    adminNote: 'Only the first administrator can use this setup form. Additional staff accounts must be created by an administrator.',
    footerLeft: 'AGENTIC AI FOR INTELLIGENT GRIEVANCE REDRESSAL',
    footerRight: 'DESIGNED FOR PEOPLE, BUILT FOR TRUST'
  },
  hi: {
    chooseLanguage: 'भाषा चुनें', eyebrow: 'अपनी बात कहने का बेहतर तरीका',
    headlineStart: 'हर शिकायत', headlineContinuation: 'को मिले', headlineEnd: 'सही जवाब।',
    intro: 'नागरिक समस्या दर्ज करें, उसकी प्रगति देखें और उसे सही विभाग तक पहुँचाएँ।',
    reviewed: 'हमेशा मानवीय समीक्षा', routeTitle: 'सोच-समझकर सही विभाग तक',
    routeHint: 'स्पष्ट और जाँचने योग्य निर्णय', slogan: 'सुनें। समझें। कार्रवाई करें।',
    kicker: 'जनसेतु में आपका स्वागत है', chooseWorkspace: 'अपना पोर्टल चुनें',
    workspaceHint: 'नागरिक डेमो पोर्टल का उपयोग करें। कर्मचारी अपने खाते से साइन इन करें।',
    citizen: 'नागरिक पोर्टल', citizenHint: 'शिकायत दर्ज करें और स्थिति देखें',
    officer: 'अधिकारी कार्यक्षेत्र', officerHint: 'साइन इन करें या खाता बनाएँ',
    admin: 'प्रशासक', adminHint: 'साइन इन करें या पहला खाता बनाएँ',
    security: 'कर्मचारी खातों के लिए अलग पासवर्ड ज़रूरी है।',
    back: 'दूसरा पोर्टल चुनें', adminPortal: 'प्रशासक पोर्टल',
    officerPortal: 'अधिकारी पोर्टल', adminIntro: 'शिकायत संचालन के प्रबंधन के लिए साइन इन करें।',
    officerIntro: 'सौंपी गई शिकायतों की समीक्षा और प्रबंधन के लिए साइन इन करें।',
    accountAccess: 'खाता प्रवेश', signIn: 'साइन इन', signUp: 'खाता बनाएँ',
    fullName: 'पूरा नाम', workEmail: 'कार्य ईमेल', password: 'पासवर्ड',
    confirmPassword: 'पासवर्ड की पुष्टि करें', setupSecret: 'एक बार का प्रशासक सेटअप सीक्रेट',
    secretHint: 'पहले प्रशासक का सीक्रेट API environment में सेट होना चाहिए।',
    passwordHint: 'कम से कम 12 अक्षर रखें।', passwordMismatch: 'दोनों पासवर्ड मेल नहीं खाते।',
    pleaseWait: 'कृपया प्रतीक्षा करें…', createAdmin: 'प्रशासक खाता बनाएँ',
    createOfficer: 'अधिकारी खाता बनाएँ', signInAdmin: 'प्रशासक के रूप में साइन इन',
    signInOfficer: 'अधिकारी के रूप में साइन इन',
    officerNote: 'इस डेमो में अधिकारी पंजीकरण खुला है। प्रशासक भी कर्मचारी खाते बना सकते हैं।',
    adminNote: 'यह सेटअप केवल पहले प्रशासक के लिए है। अन्य खाते प्रशासक बनाएँगे।',
    footerLeft: 'शिकायत समाधान के लिए सहायक AI',
    footerRight: 'लोगों के लिए, भरोसे के साथ'
  },
  mr: {
    chooseLanguage: 'भाषा निवडा', eyebrow: 'तुमचे म्हणणे मांडण्याचा उत्तम मार्ग',
    headlineStart: 'प्रत्येक तक्रारीला', headlineContinuation: 'मिळेल', headlineEnd: 'योग्य उत्तर.',
    intro: 'नागरी समस्या नोंदवा, तिची प्रगती पाहा आणि ती योग्य विभागापर्यंत पोहोचवा.',
    reviewed: 'नेहमी मानवी तपासणी', routeTitle: 'विचारपूर्वक योग्य विभागाकडे',
    routeHint: 'स्पष्ट आणि तपासता येणारे निर्णय', slogan: 'ऐका. समजून घ्या. कृती करा.',
    kicker: 'जनसेतूमध्ये स्वागत आहे', chooseWorkspace: 'तुमचे पोर्टल निवडा',
    workspaceHint: 'नागरिक डेमो पोर्टल वापरू शकतात. कर्मचारी त्यांच्या खात्याने साइन इन करतात.',
    citizen: 'नागरिक पोर्टल', citizenHint: 'तक्रार नोंदवा आणि स्थिती पाहा',
    officer: 'अधिकारी कार्यक्षेत्र', officerHint: 'साइन इन करा किंवा खाते तयार करा',
    admin: 'प्रशासक', adminHint: 'साइन इन करा किंवा पहिले खाते सेट करा',
    security: 'कर्मचारी खात्यांसाठी स्वतंत्र पासवर्ड आवश्यक आहे.',
    back: 'दुसरे पोर्टल निवडा', adminPortal: 'प्रशासक पोर्टल',
    officerPortal: 'अधिकारी पोर्टल', adminIntro: 'तक्रार कामकाजाचे व्यवस्थापन करण्यासाठी साइन इन करा.',
    officerIntro: 'सोपवलेल्या तक्रारी तपासण्यासाठी आणि हाताळण्यासाठी साइन इन करा.',
    accountAccess: 'खाते प्रवेश', signIn: 'साइन इन', signUp: 'खाते तयार करा',
    fullName: 'पूर्ण नाव', workEmail: 'कार्यालयीन ईमेल', password: 'पासवर्ड',
    confirmPassword: 'पासवर्डची पुष्टी करा', setupSecret: 'एकदाच वापरायचा प्रशासक सेटअप सीक्रेट',
    secretHint: 'पहिल्या प्रशासकाचा सीक्रेट API environment मध्ये सेट करणे आवश्यक आहे.',
    passwordHint: 'किमान 12 अक्षरे वापरा.', passwordMismatch: 'दोन्ही पासवर्ड जुळत नाहीत.',
    pleaseWait: 'कृपया थांबा…', createAdmin: 'प्रशासक खाते तयार करा',
    createOfficer: 'अधिकारी खाते तयार करा', signInAdmin: 'प्रशासक म्हणून साइन इन',
    signInOfficer: 'अधिकारी म्हणून साइन इन',
    officerNote: 'या डेमोसाठी अधिकारी नोंदणी खुली आहे. प्रशासकही कर्मचारी खाती तयार करू शकतात.',
    adminNote: 'हे सेटअप फक्त पहिल्या प्रशासकासाठी आहे. इतर खाती प्रशासक तयार करतील.',
    footerLeft: 'तक्रार निवारणासाठी सहाय्यक AI',
    footerRight: 'लोकांसाठी, विश्वासाने'
  }
};

const featureHighlightCopy = {
  en: {
    eyebrow: 'FEATURE HIGHLIGHTS',
    title: 'What this prototype can do',
    subtitle: 'Core grievance workflows are visible and reviewable from intake through resolution.',
    note: 'Prototype limits: historical evidence uses a local multilingual embedding model; urgency and routing recommendations remain rules-based. No external LLM or hosted observability service is configured.',
    items: [
      ['Multilingual complaint intake', 'Type or speak in English, Hindi, or Marathi; review a structured draft before submission.'],
      ['Policy & human oversight', 'Category flags drive sensitive review, identity protection, confidence gates, and SLA policy.'],
      ['Historical evidence', 'Review similar synthetic cases, IDs, statuses, and resolutions; sensitive history is excluded.'],
      ['Duplicate incident review', 'Text, broad location, and time-window suggestions; officers confirm groups without merging records.'],
      ['Safe department routing', 'Check category mapping, service scope, and jurisdiction; assignments and work orders are mock-only.'],
      ['SLA & workload monitoring', 'See configured deadlines, historical late-case rates, approaching/overdue alerts, and department case counts.'],
      ['Citizen tracking & disputes', 'Use a private access code to see status history, confirm a resolution, or dispute it.'],
      ['Officer & admin controls', 'Review cases, reassign, update status, monitor operations, and manage staff accounts.'],
      ['Responsible AI & audit', 'Ask the assistant in three languages and inspect privacy-redacted action traces.']
    ]
  },
  hi: {
    eyebrow: 'मुख्य सुविधाएँ',
    title: 'इस प्रोटोटाइप में क्या कर सकते हैं',
    subtitle: 'शिकायत दर्ज करने से समाधान तक की मुख्य प्रक्रिया देखी और जाँची जा सकती है।',
    note: 'प्रोटोटाइप की सीमा: पुराने मामलों का साक्ष्य स्थानीय बहुभाषी embedding model से खोजा जाता है; urgency और routing सुझाव नियम-आधारित हैं। बाहरी LLM या hosted observability सेवा सेट नहीं है।',
    items: [
      ['बहुभाषी शिकायत दर्ज करना', 'अंग्रेज़ी, हिंदी या मराठी में लिखें/बोलें; भेजने से पहले संरचित मसौदा जाँचें।'],
      ['नीति और मानवीय निगरानी', 'श्रेणी के नियम संवेदनशील समीक्षा, पहचान-सुरक्षा, confidence और SLA जाँचते हैं।'],
      ['पुराने मामलों के साक्ष्य', 'मिलते-जुलते synthetic मामले, ID, स्थिति और समाधान देखें; संवेदनशील इतिहास छिपा रहता है।'],
      ['डुप्लिकेट समूह की समीक्षा', 'पाठ, व्यापक स्थान और समय के आधार पर सुझाव; अधिकारी बिना रिकॉर्ड मिलाए समूह की पुष्टि करते हैं।'],
      ['सुरक्षित विभाग रूटिंग', 'श्रेणी, सेवा-क्षेत्र और अधिकार-क्षेत्र जाँचें; असाइनमेंट और work order केवल demo हैं।'],
      ['SLA और कार्यभार निगरानी', 'डेमो समय-सीमा, पुराने मामलों की देरी-दर, आने वाले/पार हुए अलर्ट और विभाग के केस देखें।'],
      ['नागरिक tracking और विवाद', 'निजी access code से स्थिति देखें, समाधान की पुष्टि करें या आपत्ति दर्ज करें।'],
      ['अधिकारी और प्रशासक नियंत्रण', 'मामले देखें, पुनः असाइन करें, स्थिति बदलें, काम और कर्मचारी खाते सँभालें।'],
      ['Responsible AI और audit', 'तीन भाषाओं में सहायक से पूछें और गोपनीयता-सुरक्षित action traces देखें।']
    ]
  },
  mr: {
    eyebrow: 'महत्त्वाची वैशिष्ट्ये',
    title: 'या प्रोटोटाइपमध्ये काय करता येते',
    subtitle: 'तक्रार नोंदवण्यापासून निराकरणापर्यंतची मुख्य प्रक्रिया पाहता आणि तपासता येते.',
    note: 'प्रोटोटाइपची मर्यादा: जुन्या प्रकरणांचा शोध स्थानिक बहुभाषी embedding model वापरतो; तातडी व routing सूचना नियमाधारित आहेत. बाह्य LLM किंवा hosted observability सेवा जोडलेली नाही.',
    items: [
      ['बहुभाषिक तक्रार नोंदणी', 'इंग्रजी, हिंदी किंवा मराठीत टाइप/बोला; पाठवण्यापूर्वी मसुदा तपासा.'],
      ['धोरण आणि मानवी देखरेख', 'श्रेणीचे नियम संवेदनशील तपासणी, ओळख-सुरक्षा, confidence आणि SLA तपासतात.'],
      ['ऐतिहासिक प्रकरणांचा आधार', 'संबंधित synthetic प्रकरणे, ID, स्थिती व निराकरण पाहा; संवेदनशील इतिहास वगळला जातो.'],
      ['डुप्लिकेट गट तपासणी', 'मजकूर, व्यापक ठिकाण व कालावधीनुसार सूचना; अधिकारी नोंदी न मिसळता गट निश्चित करतात.'],
      ['सुरक्षित विभागाकडे पाठवणे', 'श्रेणी, सेवा-क्षेत्र व अधिकारक्षेत्र तपासा; नेमणूक आणि work order डेमोपुरते.'],
      ['SLA आणि कामाचा आढावा', 'डेमो मुदती, जुन्या प्रकरणांतील विलंबाचे प्रमाण, येणारे/ओलांडलेले अलर्ट आणि विभागनिहाय प्रकरणे पाहा.'],
      ['नागरिक tracking आणि हरकत', 'खाजगी access code वापरून स्थिती पाहा, निराकरण मान्य करा किंवा हरकत नोंदवा.'],
      ['अधिकारी आणि प्रशासक नियंत्रण', 'प्रकरणे तपासा, पुन्हा नेमा, स्थिती बदला, कामकाज व कर्मचारी खाती सांभाळा.'],
      ['Responsible AI आणि audit', 'तीन भाषांत सहाय्यकाला विचारा आणि गोपनीयता-सुरक्षित action traces तपासा.']
    ]
  }
};

const featureHighlightIcons = [MessageSquareText, ShieldCheck, Search, Users, MapPin, Clock3, CircleHelp, LayoutDashboard, Activity];

function FeatureHighlights({ language }) {
  const copy = featureHighlightCopy[language] || featureHighlightCopy.en;
  return <section className="feature-highlights" aria-labelledby="feature-highlights-title" lang={language}>
    <div className="feature-highlights-heading">
      <span>{copy.eyebrow}</span>
      <h2 id="feature-highlights-title">{copy.title}</h2>
      <p>{copy.subtitle}</p>
    </div>
    <div className="feature-highlights-grid">
      {copy.items.map(([title, description], index) => {
        const Icon = featureHighlightIcons[index];
        return <article className="feature-highlight-card" key={title}>
          <span className="feature-highlight-icon"><Icon size={18} /></span>
          <h3>{title}</h3>
          <p>{description}</p>
        </article>;
      })}
    </div>
    <p className="feature-highlights-note"><ShieldCheck size={15} />{copy.note}</p>
  </section>;
}

const featureInfoCopy = {
  en: {
    responsibleLabel: 'Responsible AI',
    responsibleSummary: 'Human oversight is on',
    openRoutingInfo: 'Learn how complaint routing works',
    close: 'Close',
    routing: {
      title: 'How thoughtful routing works',
      description: 'JanSetu uses the selected category and configured department directory to recommend a route. It does not contact a real department.',
      steps: [
        'The complaint category and department are checked against the supplied directory.',
        'Sensitive or uncertain complaints are held for human review.',
        'Eligible cases can receive a demo assignment and mock work order.',
        'An officer can review or reassign the case; every action is recorded.'
      ]
    }
  },
  hi: {
    responsibleLabel: 'ज़िम्मेदार AI',
    responsibleSummary: 'मानवीय निगरानी चालू है',
    openRoutingInfo: 'शिकायत सही विभाग तक कैसे पहुँचती है',
    close: 'बंद करें',
    routing: {
      title: 'शिकायत सही विभाग तक कैसे पहुँचती है',
      description: 'JanSetu चुनी गई श्रेणी और विभाग सूची के आधार पर सुझाव देता है। किसी वास्तविक विभाग से संपर्क नहीं किया जाता।',
      steps: [
        'श्रेणी और विभाग की जाँच दी गई सूची के अनुसार होती है।',
        'संवेदनशील या अनिश्चित शिकायतें मानवीय समीक्षा में जाती हैं।',
        'योग्य मामलों के लिए डेमो असाइनमेंट और नकली वर्क ऑर्डर बन सकता है।',
        'अधिकारी मामले की समीक्षा या पुनः असाइन कर सकता है; हर कार्रवाई दर्ज होती है।'
      ]
    }
  },
  mr: {
    responsibleLabel: 'जबाबदार AI',
    responsibleSummary: 'मानवीय देखरेख सुरू आहे',
    openRoutingInfo: 'तक्रार योग्य विभागापर्यंत कशी जाते',
    close: 'बंद करा',
    routing: {
      title: 'तक्रार योग्य विभागापर्यंत कशी जाते',
      description: 'JanSetu निवडलेली श्रेणी आणि विभाग निर्देशिकेनुसार मार्ग सुचवते. कोणत्याही खऱ्या विभागाशी संपर्क होत नाही.',
      steps: [
        'तक्रारीची श्रेणी आणि विभाग दिलेल्या निर्देशिकेनुसार तपासले जातात.',
        'संवेदनशील किंवा अनिश्चित तक्रारी मानवी तपासणीसाठी थांबतात.',
        'पात्र प्रकरणांसाठी डेमो नेमणूक आणि बनावट वर्क ऑर्डर तयार होऊ शकते.',
        'अधिकारी प्रकरण तपासू किंवा पुन्हा नेमू शकतो; प्रत्येक कृतीची नोंद होते.'
      ]
    }
  }
};

function FeatureInfoDialog({ type, language, onClose }) {
  const copy = featureInfoCopy[language] || featureInfoCopy.en;
  const content = copy[type];
  useEffect(() => {
    function closeOnEscape(event) {
      if (event.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [onClose]);

  return <div className="feature-info-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
    <section className="feature-info-dialog" role="dialog" aria-modal="true" aria-labelledby="feature-info-title" lang={language}>
      <div className="feature-info-heading">
        <span className="feature-info-icon"><ShieldCheck size={19} /></span>
        <button type="button" className="icon-btn" onClick={onClose} aria-label={copy.close}><X size={18} /></button>
      </div>
      <h2 id="feature-info-title">{content.title}</h2>
      <p>{content.description}</p>
      <ul>{content.steps.map((step) => <li key={step}>{step}</li>)}</ul>
      <button type="button" className="button button-dark full-width" onClick={onClose}>{copy.close}</button>
    </section>
  </div>;
}

function Welcome({ api, language, setLanguage, onStaffAuthenticated }) {
  const [staffRole, setStaffRole] = useState('');
  const [infoOpen, setInfoOpen] = useState(false);
  const copy = welcomeCopy[language];
  return (
    <div className="welcome" lang={language}>
      <div className="welcome-top">
        <div className="brand-mark"><span>J</span><i /></div>
        <div className="brand-name">jansetu<span>.</span></div>
        <span className="welcome-chip">HACKFUSION 4.0</span>
        <label className="welcome-language-control">
          <Globe2 size={15} aria-hidden="true" />
          <span className="visually-hidden">{copy.chooseLanguage}</span>
          <select aria-label={copy.chooseLanguage} value={language} onChange={(event) => setLanguage(event.target.value)}>
            <option value="en">English</option>
            <option value="hi">हिंदी</option>
            <option value="mr">मराठी</option>
          </select>
        </label>
      </div>
      <div className="welcome-content">
        <div className="welcome-copy">
          <div className="eyebrow"><span className="eyebrow-line" /> {copy.eyebrow}</div>
          <h1>{copy.headlineStart}<br />{copy.headlineContinuation} <em>{copy.headlineEnd}</em></h1>
          <p>{copy.intro}</p>
          <div className="welcome-points"><span><ShieldCheck size={17} /> {copy.reviewed}</span><span><Globe2 size={17} /> English · हिंदी · मराठी</span></div>
          <div className="welcome-visual"><div className="visual-circle circle-one" /><div className="visual-circle circle-two" /><button type="button" className="visual-note" onClick={() => setInfoOpen(true)} aria-label={featureInfoCopy[language].openRoutingInfo} aria-haspopup="dialog"><span className="note-icon"><Sparkles size={16} /></span><span><b>{copy.routeTitle}</b><small>{copy.routeHint}</small></span><ArrowUpRight size={17} /></button><div className="visual-number">01<span> / 03</span></div><div className="visual-caption">{copy.slogan}</div></div>
        </div>
        <div className="login-card">
          <div className="login-icon"><MessageSquareText size={20} /></div>
          <div className="login-kicker">{copy.kicker}</div>
          {staffRole ? <>
            <button className="auth-back" onClick={() => setStaffRole('')}>{copy.back}</button>
            <h2>{staffRole === 'admin' ? copy.adminPortal : staffRole === 'officer' ? copy.officerPortal : copy.citizen}</h2>
            <p>{staffRole === 'admin' ? copy.adminIntro : staffRole === 'officer' ? copy.officerIntro : citizenAuthCopy[language].intro}</p>
            {staffRole === 'citizen'
              ? <CitizenAuth api={api} onAuthenticated={onStaffAuthenticated} copy={citizenAuthCopy[language]} />
              : <StaffAuth role={staffRole} api={api} onAuthenticated={onStaffAuthenticated} copy={copy} />}
          </> : <>
            <h2>{copy.chooseWorkspace}</h2>
            <p>{copy.workspaceHint}</p>
            <button className="role-card" onClick={() => setStaffRole('citizen')}><span className="role-symbol citizen-symbol"><Users size={18} /></span><span><b>{copy.citizen}</b><small>{copy.citizenHint}</small></span><ArrowRight size={17} /></button>
            <button className="role-card" onClick={() => setStaffRole('officer')}><span className="role-symbol officer-symbol"><FileText size={18} /></span><span><b>{copy.officer}</b><small>{copy.officerHint}</small></span><ArrowRight size={17} /></button>
            <button className="role-card" onClick={() => setStaffRole('admin')}><span className="role-symbol admin-symbol"><LayoutDashboard size={18} /></span><span><b>{copy.admin}</b><small>{copy.adminHint}</small></span><ArrowRight size={17} /></button>
            <div className="login-foot"><ShieldCheck size={14} /> {copy.security}</div>
          </>}
        </div>
      </div>
      <FeatureHighlights language={language} />
      <div className="welcome-footer"><span>{copy.footerLeft}</span><span>{copy.footerRight}</span></div>
      {infoOpen && <FeatureInfoDialog type="routing" language={language} onClose={() => setInfoOpen(false)} />}
    </div>
  );
}

const citizenAuthCopy = {
  en: {
    intro: 'Create a citizen account or sign in with your registered email and password.',
    email: 'Email address', name: 'Full name', age: 'Age', phone: 'Phone number',
    gender: 'Gender', male: 'Male', female: 'Female', profession: 'Profession',
    student: 'Student', farmer: 'Farmer', teacher: 'Teacher', other: 'Other citizen',
    address: 'Address', password: 'Password', confirmPassword: 'Confirm password',
    createAccount: 'Create citizen account', signIn: 'Sign in',
    createTab: 'Register', passwordHint: 'Use at least 12 characters.',
    privacy: 'Your profile is stored in this local demo account store and is not shown in officer grievance views.',
    mismatch: 'Passwords do not match.', pleaseWait: 'Please wait…'
  },
  hi: {
    intro: 'नागरिक खाता बनाएँ या पंजीकृत ईमेल और पासवर्ड से साइन इन करें।',
    email: 'ईमेल पता', name: 'पूरा नाम', age: 'आयु', phone: 'फ़ोन नंबर',
    gender: 'लिंग', male: 'पुरुष', female: 'महिला', profession: 'पेशा',
    student: 'विद्यार्थी', farmer: 'किसान', teacher: 'शिक्षक', other: 'अन्य नागरिक',
    address: 'पता', password: 'पासवर्ड', confirmPassword: 'पासवर्ड की पुष्टि करें',
    createAccount: 'नागरिक खाता बनाएँ', signIn: 'साइन इन',
    createTab: 'पंजीकरण', passwordHint: 'कम से कम 12 अक्षर रखें।',
    privacy: 'आपकी प्रोफ़ाइल इस स्थानीय डेमो खाते में सुरक्षित है और अधिकारी की शिकायत सूची में नहीं दिखाई जाती।',
    mismatch: 'दोनों पासवर्ड मेल नहीं खाते।', pleaseWait: 'कृपया प्रतीक्षा करें…'
  },
  mr: {
    intro: 'नागरिक खाते तयार करा किंवा नोंदणीकृत ईमेल आणि पासवर्डने साइन इन करा.',
    email: 'ईमेल पत्ता', name: 'पूर्ण नाव', age: 'वय', phone: 'फोन नंबर',
    gender: 'लिंग', male: 'पुरुष', female: 'महिला', profession: 'व्यवसाय',
    student: 'विद्यार्थी', farmer: 'शेतकरी', teacher: 'शिक्षक', other: 'इतर नागरिक',
    address: 'पत्ता', password: 'पासवर्ड', confirmPassword: 'पासवर्डची पुष्टी करा',
    createAccount: 'नागरिक खाते तयार करा', signIn: 'साइन इन',
    createTab: 'नोंदणी', passwordHint: 'किमान 12 अक्षरे वापरा.',
    privacy: 'तुमची प्रोफाइल स्थानिक डेमो खात्यात साठवली जाते आणि अधिकारी तक्रार यादीत दाखवली जात नाही.',
    mismatch: 'दोन्ही पासवर्ड जुळत नाहीत.', pleaseWait: 'कृपया थांबा…'
  }
};

function CitizenAuth({ api, onAuthenticated, copy }) {
  const [mode, setMode] = useState('login');
  const [displayName, setDisplayName] = useState('');
  const [age, setAge] = useState('');
  const [phone, setPhone] = useState('');
  const [gender, setGender] = useState('');
  const [profession, setProfession] = useState('');
  const [address, setAddress] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const isSignup = mode === 'signup';

  async function submit(event) {
    event.preventDefault();
    setError('');
    if (isSignup && password !== confirmPassword) {
      setError(copy.mismatch);
      return;
    }
    setBusy(true);
    try {
      const body = { role: 'citizen', email, password };
      if (isSignup) Object.assign(body, {
        display_name: displayName,
        age: Number(age),
        phone,
        gender,
        profession,
        address
      });
      const session = await api(isSignup ? '/auth/signup' : '/auth/login', {
        method: 'POST',
        body: JSON.stringify(body)
      });
      onAuthenticated(session);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  return <div className="staff-auth">
    <div className="auth-tabs" role="tablist" aria-label="Citizen account access">
      <button type="button" className={mode === 'login' ? 'active' : ''} onClick={() => { setMode('login'); setError(''); }}>{copy.signIn}</button>
      <button type="button" className={mode === 'signup' ? 'active' : ''} onClick={() => { setMode('signup'); setError(''); }}>{copy.createTab}</button>
    </div>
    <form onSubmit={submit}>
      {isSignup && <>
        <label className="form-label">{copy.name}<input autoComplete="name" value={displayName} onChange={(event) => setDisplayName(event.target.value)} minLength="2" maxLength="80" required /></label>
        <div className="two-fields">
          <label className="form-label">{copy.age}<input type="number" min="1" max="120" step="1" value={age} onChange={(event) => setAge(event.target.value)} required /></label>
          <label className="form-label">{copy.phone}<input type="tel" autoComplete="tel" value={phone} onChange={(event) => setPhone(event.target.value)} minLength="10" maxLength="20" required /></label>
        </div>
        <div className="two-fields">
          <label className="form-label">{copy.gender}<select value={gender} onChange={(event) => setGender(event.target.value)} required><option value="">—</option><option value="male">{copy.male}</option><option value="female">{copy.female}</option></select></label>
          <label className="form-label">{copy.profession}<select value={profession} onChange={(event) => setProfession(event.target.value)} required><option value="">—</option><option value="student">{copy.student}</option><option value="farmer">{copy.farmer}</option><option value="teacher">{copy.teacher}</option><option value="other_citizen">{copy.other}</option></select></label>
        </div>
        <label className="form-label">{copy.address}<input autoComplete="street-address" value={address} onChange={(event) => setAddress(event.target.value)} minLength="5" maxLength="300" required /></label>
      </>}
      <label className="form-label">{copy.email}<input type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} maxLength="254" required /></label>
      <label className="form-label">{copy.password}<input type="password" autoComplete={isSignup ? 'new-password' : 'current-password'} value={password} onChange={(event) => setPassword(event.target.value)} minLength={isSignup ? 12 : 1} maxLength="128" required />{isSignup && <small className="field-hint">{copy.passwordHint}</small>}</label>
      {isSignup && <label className="form-label">{copy.confirmPassword}<input type="password" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} minLength="12" maxLength="128" required /></label>}
      {error && <div className="auth-error" role="alert">{error}</div>}
      <button className="button button-dark full-width auth-submit" disabled={busy}>{busy ? copy.pleaseWait : isSignup ? copy.createAccount : copy.signIn}</button>
    </form>
    {isSignup && <small className="auth-note">{copy.privacy}</small>}
  </div>;
}

function StaffAuth({ role, api, onAuthenticated, copy }) {
  const [mode, setMode] = useState('login');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [setupSecret, setSetupSecret] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const isSignup = mode === 'signup';
  const roleLabel = role === 'admin' ? copy.admin : copy.officer;

  async function submit(event) {
    event.preventDefault();
    setError('');
    if (isSignup && password !== confirmPassword) {
      setError(copy.passwordMismatch);
      return;
    }
    setBusy(true);
    try {
      const body = { role, email, password };
      if (isSignup) body.display_name = displayName;
      if (isSignup && role === 'admin') body.setup_secret = setupSecret;
      const session = await api(isSignup ? '/auth/signup' : '/auth/login', {
        method: 'POST',
        body: JSON.stringify(body)
      });
      onAuthenticated(session);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  return <div className="staff-auth">
    <div className="auth-tabs" role="tablist" aria-label={`${roleLabel} ${copy.accountAccess}`}>
      <button type="button" className={mode === 'login' ? 'active' : ''} onClick={() => { setMode('login'); setError(''); }}>{copy.signIn}</button>
      <button type="button" className={mode === 'signup' ? 'active' : ''} onClick={() => { setMode('signup'); setError(''); }}>{copy.signUp}</button>
    </div>
    <form onSubmit={submit}>
      {isSignup && <label className="form-label">{copy.fullName}<input autoComplete="name" value={displayName} onChange={(event) => setDisplayName(event.target.value)} minLength="2" maxLength="80" required /></label>}
      <label className="form-label">{copy.workEmail}<input type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} maxLength="254" required /></label>
      <label className="form-label">{copy.password}<input type="password" autoComplete={isSignup ? 'new-password' : 'current-password'} value={password} onChange={(event) => setPassword(event.target.value)} minLength={isSignup ? 12 : 1} maxLength="128" required />{isSignup && <small className="field-hint">{copy.passwordHint}</small>}</label>
      {isSignup && <label className="form-label">{copy.confirmPassword}<input type="password" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} minLength="12" maxLength="128" required /></label>}
      {isSignup && role === 'admin' && <label className="form-label">{copy.setupSecret}<input type="password" autoComplete="off" value={setupSecret} onChange={(event) => setSetupSecret(event.target.value)} required /><small className="field-hint">{copy.secretHint}</small></label>}
      {error && <div className="auth-error" role="alert">{error}</div>}
      <button className="button button-dark full-width auth-submit" disabled={busy}>{busy ? copy.pleaseWait : isSignup ? role === 'admin' ? copy.createAdmin : copy.createOfficer : role === 'admin' ? copy.signInAdmin : copy.signInOfficer}</button>
    </form>
    {isSignup && role === 'officer' && <small className="auth-note">{copy.officerNote}</small>}
    {isSignup && role === 'admin' && <small className="auth-note">{copy.adminNote}</small>}
  </div>;
}

function Overview({ role, analytics, grievances, alerts, loading, setPage, setSelected }) {
  const latest = [...grievances].sort(comparePriority).slice(0, 5);
  const departmentWorkload = Object.entries(analytics.department_workload || {}).sort((a, b) => b[1] - a[1]);
  const workload = departmentWorkload.slice(0, 16);
  const maximumWorkload = Math.max(1, ...workload.map(([, count]) => count));
  const total = analytics.total_live || 0;
  return (
    <div className="content">
      <div className="page-heading">
        <div><div className="eyebrow">LIVE OVERVIEW</div><h1>{timeGreeting()}, <em>{role === 'admin' ? 'Administrator.' : 'Officer.'}</em></h1><p>Here’s the pulse of your grievance workspace today.</p></div>
      </div>
      <div className="metrics-grid">
        <MetricCard label="Total grievances" value={total} icon={<FileText size={18} />} trend={`${analytics.history_records || 800} historical reference cases`} tone="blue" />
        <MetricCard label="Open cases" value={analytics.open || 0} icon={<Activity size={18} />} trend="Live cases requiring attention" tone="orange" />
        <MetricCard label="Human review" value={analytics.human_review || 0} icon={<Users size={18} />} trend="Sensitive or low-confidence" tone="violet" />
        <MetricCard label="SLA alerts" value={alerts.length} icon={<Clock3 size={18} />} trend={alerts.length ? 'Approaching or exceeded' : 'No deadlines at risk'} tone="rose" alert={alerts.length > 0} />
      </div>
      <div className="overview-grid">
        <section className="panel queue-panel">
          <div className="panel-head"><div><div className="section-eyebrow">PRIORITY-FIRST WORK</div><h2>Grievance queue <span className="count-pill">{grievances.length}</span></h2></div><button className="text-button" onClick={() => setPage('grievances')}>View all <ArrowRight size={15} /></button></div>
          <div className="table-scroll"><table><thead><tr><th>REFERENCE</th><th>CONCERN</th><th>DEPARTMENT</th><th>PRIORITY</th><th>STATUS</th><th>RECEIVED</th></tr></thead><tbody>
            {latest.map((record) => <tr key={record.grievance_id} onClick={() => setSelected(record)}><td><span className="reference">{record.reference}</span><small>{record.category}</small></td><td><span className="concern">{record.ai_summary}</span><small><MapPin size={11} /> {record.location_taluka}</small></td><td><span className="assignment-name">{record.assigned_department_name || 'Pending jurisdiction review'}</span><small>{record.assigned_officer || 'Officer review queue'}</small></td><td><PriorityPill priority={record.priority} /></td><td><StatusPill status={record.status} /></td><td className="muted-cell">{timeAgo(record.created_at)}</td></tr>)}
            {!latest.length && <tr><td colSpan="6"><EmptyState text={loading ? 'Loading the grievance queue…' : 'No live grievances yet. Create a demo case to see the workflow.'} /></td></tr>}
          </tbody></table></div>
        </section>
        <aside className="right-stack">
          <section className="panel attention-panel">
            <div className="panel-head"><div><div className="section-eyebrow">NEEDS A LOOK</div><h2>Attention center</h2></div><span className="attention-count">{alerts.length}</span></div>
            {alerts.slice(0, 3).map((alert) => <button className="attention-item" key={alert.grievance_id} onClick={() => setSelected(grievances.find((record) => record.grievance_id === alert.grievance_id))}><span className={`attention-icon ${alert.type}`}><AlertTriangle size={16} /></span><span><b>{alert.reference} · {alert.type === 'overdue' ? 'SLA exceeded' : 'Due soon'}</b><small>{alert.recommendation}</small></span><ArrowRight size={15} /></button>)}
            {!alerts.length && <div className="quiet-state"><BadgeCheck size={20} /><span><b>All clear for now</b><small>No approaching or exceeded deadlines.</small></span></div>}
            <button className="attention-link" onClick={() => setPage('alerts')}>Review all alerts <ArrowRight size={14} /></button>
          </section>
          <section className="panel ai-panel">
            <div className="ai-header"><span className="ai-orb"><Sparkles size={16} /></span><span><div className="section-eyebrow">ASSISTED, NOT AUTONOMOUS</div><h2>AI at a glance</h2></span><span className="ai-live"><i /> ACTIVE</span></div>
            <p>Recommendations are checked against category policy before any workflow action. Sensitive and uncertain cases stay with a person.</p>
            <div className="ai-footer"><span><ShieldCheck size={14} /> Policy gates enabled</span><span>BR-01 — BR-13</span></div>
          </section>
          <section className="workload-card"><div className="workload-top"><span>DEPARTMENT LOAD</span><ArrowUpRight size={15} /></div><div className="workload-value">{departmentWorkload.length}<small> departments with cases</small></div><div className="workload-bars" aria-label="Live case count by department">{workload.map(([name, count]) => <i key={name} title={`${name}: ${count} live cases`} style={{ height: `${Math.max(12, (count / maximumWorkload) * 100)}%` }} />)}</div><button onClick={() => setPage(role === 'admin' ? 'operations' : 'grievances')}>{role === 'admin' ? 'View department activity' : 'See workload in queue'} <ArrowRight size={14} /></button></section>
        </aside>
      </div>
      <div className="bottom-grid">
        <section className="panel lifecycle-panel"><div className="panel-head"><div><div className="section-eyebrow">A TRANSPARENT JOURNEY</div><h2>Grievance lifecycle</h2></div><span className="quiet-label">CURRENT WORKFLOW</span></div>
          <div className="lifecycle-steps">{[['01','Understand','Intake'],['02','Check','Policy'],['03','Route','Department'],['04','Review','Human'],['05','Verify','Citizen']].map(([number, title, caption], index) => <div className={`lifecycle-step ${index < 3 ? 'step-done' : ''}`} key={number}><span className="step-num">{index < 3 ? <BadgeCheck size={16} /> : number}</span><b>{title}</b><small>{caption}</small></div>)}</div>
        </section>
        <section className="panel integrity-panel"><div className="integrity-icon"><ShieldCheck size={20} /></div><div><div className="section-eyebrow">BUILT-IN SAFEGUARDS</div><h2>Every action leaves a trail.</h2><p>Human decisions, AI recommendations, status changes, and mock work orders are recorded for review.</p></div><button className="text-button" onClick={() => setPage('audit')}>Open audit trail <ArrowRight size={15} /></button></section>
      </div>
      <div className="data-notice"><span>i</span><b>Prototype data notice</b> Historical examples and SLA values are synthetic demonstration data, not official government records or service commitments.</div>
    </div>
  );
}

function MetricCard({ label, value, icon, trend, tone, alert }) {
  return <div className="metric-card"><div className={`metric-icon ${tone}`}>{icon}</div><div className="metric-label">{label}{alert && <span className="metric-alert">●</span>}</div><div className="metric-number">{value}</div><div className="metric-trend"><span className={`trend-mark ${tone}`}>{alert ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}</span>{trend}</div></div>;
}

const statusLabels = {
  en: { under_review: 'Human review', assigned: 'Assigned', in_progress: 'In progress', resolved: 'Resolved', closed: 'Closed', submitted: 'Submitted' },
  hi: { under_review: 'मानव समीक्षा', assigned: 'सौंपा गया', in_progress: 'जारी है', resolved: 'समाधान हुआ', closed: 'बंद', submitted: 'दर्ज' },
  mr: { under_review: 'मानवी तपासणी', assigned: 'सोपवले', in_progress: 'प्रगतीत', resolved: 'निराकरण झाले', closed: 'बंद', submitted: 'नोंदवले' }
};

function statusLabel(status, language = 'en') {
  return (statusLabels[language] || statusLabels.en)[status] || status;
}

function StatusPill({ status, language = 'en' }) {
  const label = statusLabel(status, language);
  return <span className={`status-pill status-${status}`}><i />{label}</span>;
}

function PriorityPill({ priority }) {
  const label = ['critical', 'high', 'medium', 'normal', 'low'].includes(String(priority || '').toLowerCase())
    ? String(priority).toLowerCase()
    : 'normal';
  return <span className={`priority-pill priority-${label}`} aria-label={`${label} complaint priority`}><i />{label}</span>;
}

function GrievanceList({ records, search, setSearch, statusFilter, setStatusFilter, setSelected, loading }) {
  return <div className="content">
    <div className="page-heading"><div><div className="eyebrow">CASE MANAGEMENT</div><h1>Grievance <em>queue.</em></h1><p>Highest-priority cases appear first; ties are ordered by nearest SLA deadline.</p></div></div>
    <section className="panel list-panel">
      <div className="list-toolbar"><div className="search-field"><Search size={16} /><input placeholder="Search reference, concern, department…" value={search} onChange={(event) => setSearch(event.target.value)} /></div><div className="filter-field"><Filter size={15} /><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="all">All statuses</option><option value="under_review">Human review</option><option value="assigned">Assigned</option><option value="in_progress">In progress</option><option value="resolved">Resolved</option><option value="closed">Closed</option></select></div><span className="results-count">{records.length} cases · Priority first</span></div>
      <div className="table-scroll"><table><thead><tr><th>REFERENCE</th><th>COMPLAINT</th><th>LOCATION</th><th>DEPARTMENT / OFFICER</th><th>PRIORITY / STATUS</th><th>DUE DATE</th></tr></thead><tbody>
        {records.map((record) => <tr key={record.grievance_id} onClick={() => setSelected(record)}><td><span className="reference">{record.reference}</span><small>{record.category} · {record.subcategory}</small></td><td><span className="concern">{record.ai_summary}</span>        {(record.sensitive || record.identity_hiding) && <small className="sensitive-label"><ShieldCheck size={11} /> Identity-protected case</small>}</td><td className="location-cell"><MapPin size={12} />{record.location_taluka}</td><td><span className="assignment-name">{record.assigned_department_name}</span><small>{record.assigned_officer}</small></td><td><div className="case-badges"><PriorityPill priority={record.priority} /><StatusPill status={record.status} /></div></td><td className="muted-cell">{fmtDate(record.sla_due_date)}</td></tr>)}
        {!records.length && <tr><td colSpan="6"><EmptyState text={loading ? 'Loading cases…' : 'No cases match your filters. Submit a demo grievance to populate the queue.'} /></td></tr>}
      </tbody></table></div>
      <div className="table-foot">Showing {records.length} live cases <span>Historical reference records are stored separately</span></div>
    </section>
  </div>;
}

function AlertsPage({ alerts, setSelected }) {
  return <div className="content"><div className="page-heading"><div><div className="eyebrow">DEADLINE MONITOR</div><h1>SLA <em>alerts.</em></h1><p>Review approaching and exceeded demo deadlines. These values are not official service commitments.</p></div><div className="demo-badge notice-badge"><span /> DEMO SLAS ONLY</div></div>
    <div className="alert-summary"><div className="alert-summary-icon"><Siren size={20} /></div><div><b>{alerts.length ? `${alerts.length} case${alerts.length === 1 ? '' : 's'} need a deadline review` : 'No deadlines currently at risk'}</b><span>In-app deadline alerts are shown to affected citizens and officers; officers should review the next action.</span></div></div>
    <section className="panel alert-list">{alerts.length ? alerts.map((alert) => <button className="alert-row" key={alert.grievance_id} onClick={() => setSelected(alert)}><span className={`alert-severity ${alert.type}`}><AlertTriangle size={16} /></span><span className="alert-main"><b>{alert.reference}</b><small>{alert.recommendation}</small></span><span className="alert-due"><small>DUE {fmtDate(alert.due_date)}</small><b className={alert.type}>{alert.days_remaining < 0 ? `${Math.abs(alert.days_remaining)} days overdue` : `${alert.days_remaining} days left`}</b></span><ArrowRight size={16} /></button>) : <EmptyState text="SLA checks run on open cases, using the category's configured demo duration." />}</section>
  </div>;
}

function IncidentsPage({ incidents, grievances, api, notify, refresh }) {
  const linkedSuggestions = grievances
    .filter((record) => record.duplicate_suggestion)
    .flatMap((record) => [
      { grievance_id: record.grievance_id, suggestion: record.duplicate_suggestion },
      {
        grievance_id: record.duplicate_suggestion.grievance_id,
        suggestion: {
          ...record.duplicate_suggestion,
          reference: record.reference
        }
      }
    ]);
  const candidateIds = new Set(linkedSuggestions.map((link) => link.grievance_id));
  const candidates = grievances
    .filter((record) => candidateIds.has(record.grievance_id) && !record.incident_id)
    .map((record) => ({
      ...record,
      duplicate_suggestion: record.duplicate_suggestion
        || linkedSuggestions.find((link) => link.grievance_id === record.grievance_id)?.suggestion
    }));
  const [selectedIds, setSelectedIds] = useState([]);
  const [busy, setBusy] = useState(false);
  async function createGroup() {
    setBusy(true);
    try {
      const data = await api('/incidents', { method: 'POST', body: JSON.stringify({ grievance_ids: selectedIds, review_confirmed: true, title: 'Officer-reviewed possible duplicate reports' }) });
      notify(`Incident group ${data.incident.incident_id} created. Individual cases remain separate.`);
      setSelectedIds([]);
      refresh();
    } catch (error) { notify(error.message); } finally { setBusy(false); }
  }
  return <div className="content"><div className="page-heading"><div><div className="eyebrow">RELATED PUBLIC ISSUES</div><h1>Incident <em>groups.</em></h1><p>Possible duplicates are suggestions only. An authorized human confirms groups; records are never merged.</p></div></div>
    <div className="incident-layout"><section className="panel candidate-panel"><div className="panel-head"><div><div className="section-eyebrow">HUMAN REVIEW REQUIRED</div><h2>Possible common issues <span className="count-pill">{candidates.length}</span></h2></div><span className="quiet-label">LOCATION + TEXT + TIME WINDOW</span></div>
      {candidates.map((record) => <label className="candidate-row" key={record.grievance_id}><input type="checkbox" checked={selectedIds.includes(record.grievance_id)} onChange={(event) => setSelectedIds((ids) => event.target.checked ? [...ids, record.grievance_id] : ids.filter((id) => id !== record.grievance_id))} /><span className="candidate-body"><b>{record.reference} <small>{Math.round(record.duplicate_suggestion.similarity * 100)}% match</small></b><span>{record.ai_summary}</span><i>{record.location_taluka} · candidate {record.duplicate_suggestion.reference} · within {record.duplicate_suggestion.window_days || 30} days</i></span></label>)}
      {!candidates.length && <EmptyState text="New reports with a similar concern and broad location will appear here for human review." />}
      {candidates.length > 0 && <div className="candidate-actions"><span>{selectedIds.length} selected · select at least two</span><button className="button button-dark button-small" disabled={selectedIds.length < 2 || busy} onClick={createGroup}>{busy ? 'Creating…' : 'Confirm incident group'} <ArrowRight size={15} /></button></div>}
    </section><section className="panel confirmed-panel"><div className="section-eyebrow">CONFIRMED BY A PERSON</div><h2>Incident register</h2>{incidents.map((incident) => <div className="confirmed-item" key={incident.incident_id}><span className="incident-symbol"><Users size={15} /></span><div><b>{incident.title}</b><small>{incident.incident_id} · {incident.grievance_ids.length} individual reports</small><span>{incident.grievance_ids.join(' · ')}</span></div></div>)}{!incidents.length && <EmptyState text="No incident groups confirmed yet." />}</section></div>
  </div>;
}

function AuditPage({ logs }) {
  return <div className="content"><div className="page-heading"><div><div className="eyebrow">OBSERVABILITY & ACCOUNTABILITY</div><h1>Audit <em>trail.</em></h1><p>Concise action summaries, policy outcomes, and timestamps. Private reasoning and citizen identifiers are not exposed.</p></div><span className="local-trace"><Activity size={15} /> PRIVACY-SAFE TRACES</span></div>
    <div className="trace-notice"><ShieldCheck size={18} /><div><b>Redacted decision traces</b><span>Trace links contain policy outcomes only; complaint text, citizen identity, private location and model reasoning are excluded.</span></div><span className="trace-status">RECORDING</span></div>
    <section className="panel audit-panel"><div className="panel-head"><div><div className="section-eyebrow">RECENT EVENTS</div><h2>Action history <span className="count-pill">{logs.length}</span></h2></div><span className="quiet-label">NEWEST FIRST</span></div>{logs.map((log) => <div className="audit-row" key={log.audit_id}><div className={`audit-actor ${log.actor_type === 'AI_SYSTEM' ? 'ai' : ''}`}>{log.actor_type === 'AI_SYSTEM' ? <Sparkles size={15} /> : <Users size={15} />}</div><div className="audit-copy"><b>{log.action.replaceAll('.', ' ')}</b><span>{log.summary}</span><small>{log.actor} · {log.policy_rule} · {log.affected_record_id}</small>{log.trace_id && <a className="trace-link" href={`${API}/traces/${log.trace_id}`} target="_blank" rel="noreferrer">Open privacy-safe trace</a>}</div><time>{timeAgo(log.timestamp)}</time></div>)}{!logs.length && <EmptyState text="Actions will be recorded here after a grievance or officer action." />}</section>
  </div>;
}

function AdminOperations({ records, departments, analytics, api, notify, refresh }) {
  const workload = Object.entries(analytics.department_workload || {}).sort((a, b) => b[1] - a[1]);
  const departmentNames = new Map(departments.map((department) => [department.department_id, department.department_name]));
  const openDisputes = (records.disputes || []).filter((item) => item.status === 'open').length;
  return <div className="content">
    <div className="page-heading"><div><div className="eyebrow">ADMINISTRATOR VIEW</div><h1>Operations <em>monitor.</em></h1><p>Department workload, mock actions, disputes and simulated notifications.</p></div><div className="demo-badge notice-badge"><span /> DEMO DATA ONLY</div></div>
    <div className="metrics-grid">
      <MetricCard label="Departments with cases" value={workload.length} icon={<Users size={18} />} trend="Live workload" tone="blue" />
      <MetricCard label="Mock work orders" value={(records.work_orders || []).length} icon={<FileText size={18} />} trend="No external contacts" tone="orange" />
      <MetricCard label="Open disputes" value={openDisputes} icon={<CircleHelp size={18} />} trend="Returned for human review" tone="violet" />
      <MetricCard label="Simulated notifications" value={(records.notifications || []).length} icon={<Bell size={18} />} trend="Demo channels only" tone="rose" />
    </div>
    <div className="overview-grid">
      <section className="panel list-panel">
        <div className="panel-head"><div><div className="section-eyebrow">CURRENT CASE LOAD</div><h2>Department workload</h2></div><span className="quiet-label">{workload.length} departments</span></div>
        <div className="table-scroll"><table><thead><tr><th>DEPARTMENT</th><th>SERVICE SCOPE</th><th>LIVE CASES</th></tr></thead><tbody>
          {workload.map(([name, count]) => <tr key={name}><td>{name}</td><td>{departments.find((department) => department.department_name === name)?.service_scope || 'Configured demo scope'}</td><td>{count}</td></tr>)}
          {!workload.length && <tr><td colSpan="3"><EmptyState text="Department workload appears after cases are submitted." /></td></tr>}
        </tbody></table></div>
      </section>
      <div className="right-stack">
        <section className="panel attention-panel">
          <div className="panel-head"><div><div className="section-eyebrow">LATEST ACTIVITY</div><h2>Assignments</h2></div><span className="attention-count">{records.assignments?.length || 0}</span></div>
          {(records.assignments || []).slice(0, 6).map((item) => <div className="attention-item" key={item.assignment_id}><span className="attention-icon"><FileText size={16} /></span><span><b>{departmentNames.get(item.department_id) || item.department_id}</b><small>{item.officer} · {item.assigned_by}</small></span><time>{fmtDate(item.created_at)}</time></div>)}
          {!records.assignments?.length && <EmptyState text="No assignments recorded yet." />}
        </section>
        <section className="panel attention-panel">
          <div className="panel-head"><div><div className="section-eyebrow">SAFE DEMONSTRATION</div><h2>Work orders & disputes</h2></div></div>
          {(records.work_orders || []).slice(0, 4).map((item) => <div className="attention-item" key={item.work_order_id}><span className="attention-icon"><FileText size={16} /></span><span><b>Mock work order · {item.status}</b><small>{departmentNames.get(item.department_id) || 'Pending review'} · external contact: no</small></span></div>)}
          {(records.disputes || []).slice(0, 4).map((item) => <div className="attention-item" key={item.dispute_id}><span className="attention-icon"><CircleHelp size={16} /></span><span><b>Dispute · {item.status}</b><small>{item.reason}</small></span><time>{fmtDate(item.created_at)}</time></div>)}
          {(records.notifications || []).slice(0, 4).map((item) => <div className="attention-item" key={item.notification_id}><span className="attention-icon"><Bell size={16} /></span><span><b>Simulated notification · {item.status}</b><small>{item.channel}</small></span><time>{fmtDate(item.created_at)}</time></div>)}
          {!records.work_orders?.length && !records.disputes?.length && !records.notifications?.length && <EmptyState text="Mock work orders, disputes and notifications will appear here." />}
        </section>
        <StaffAccounts users={records.users || []} api={api} notify={notify} refresh={refresh} />
      </div>
    </div>
  </div>;
}

function StaffAccounts({ users, api, notify, refresh }) {
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('officer');
  const [busy, setBusy] = useState(false);

  async function createAccount(event) {
    event.preventDefault();
    setBusy(true);
    try {
      await api('/admin/users', {
        method: 'POST',
        body: JSON.stringify({ display_name: displayName, email, password, role })
      });
      notify(`${role === 'admin' ? 'Administrator' : 'Officer'} account created.`);
      setDisplayName('');
      setEmail('');
      setPassword('');
      setRole('officer');
      await refresh();
    } catch (error) {
      notify(error.message);
    } finally {
      setBusy(false);
    }
  }

  return <section className="panel staff-accounts">
    <div className="panel-head"><div><div className="section-eyebrow">STAFF ACCESS</div><h2>Accounts <span className="count-pill">{users.length}</span></h2></div></div>
    <form onSubmit={createAccount}>
      <label className="form-label">Full name<input value={displayName} onChange={(event) => setDisplayName(event.target.value)} minLength="2" maxLength="80" required /></label>
      <label className="form-label">Work email<input type="email" autoComplete="off" value={email} onChange={(event) => setEmail(event.target.value)} maxLength="254" required /></label>
      <label className="form-label">Temporary password<input type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} minLength="12" maxLength="128" required /><small className="field-hint">At least 12 characters; share securely with the staff member.</small></label>
      <label className="form-label">Portal access<select value={role} onChange={(event) => setRole(event.target.value)}><option value="officer">Officer</option><option value="admin">Administrator</option></select></label>
      <button className="button button-dark full-width" disabled={busy}>{busy ? 'Creating…' : 'Create staff account'}</button>
    </form>
    <div className="staff-user-list">{users.map((user) => <div className="staff-user" key={user.user_id}><span className="avatar">{user.display_name.slice(0, 2).toUpperCase()}</span><span><b>{user.display_name}</b><small>{user.email}</small></span><i>{user.role}</i></div>)}</div>
  </section>;
}

function GrievanceDrawer({ grievance, departments, api, notify, refresh, onClose }) {
  const [nextStatus, setNextStatus] = useState(grievance.status);
  const [resolution, setResolution] = useState('');
  const [departmentId, setDepartmentId] = useState(grievance.assigned_department_id || '');
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState('summary');
  const [history, setHistory] = useState([]);
  useEffect(() => {
    api(`/grievances/${grievance.grievance_id}`).then((detail) => setHistory(detail.status_history || [])).catch((error) => notify(error.message));
  }, [api, grievance.grievance_id, notify]);
  async function saveStatus() {
    setBusy(true);
    try {
      await api(`/grievances/${grievance.grievance_id}/status`, { method: 'PATCH', body: JSON.stringify({ status: nextStatus, resolution_text: resolution, note: 'Officer-reviewed status update.' }) });
      notify('Status updated and recorded in the audit trail.');
      await refresh();
      onClose();
    } catch (error) { notify(error.message); } finally { setBusy(false); }
  }
  async function reassign() {
    setBusy(true);
    try {
      await api(`/grievances/${grievance.grievance_id}/assign`, { method: 'PATCH', body: JSON.stringify({ department_id: departmentId }) });
      notify('Assignment updated. No external department was contacted.');
      await refresh();
      onClose();
    } catch (error) { notify(error.message); } finally { setBusy(false); }
  }
  return <div className="drawer-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}><aside className="drawer">
    <div className="drawer-top"><div><div className="section-eyebrow">GRIEVANCE DETAIL</div><span className="drawer-ref">{grievance.reference}</span></div><button className="icon-btn" onClick={onClose} aria-label="Close detail"><X size={18} /></button></div>
    <div className="drawer-scroll"><div className="drawer-status"><div className="case-badges"><PriorityPill priority={grievance.priority} /><StatusPill status={grievance.status} /></div><span className="created-label">Opened {fmtDate(grievance.created_at)}</span></div>
      {(grievance.sensitive || grievance.identity_hiding) && <div className="sensitive-banner"><ShieldCheck size={17} /><span><b>Identity-protected case</b><small>{grievance.sensitive ? 'Sensitive category · mandatory human review · never auto-close' : 'Identity-hiding policy applies; high-confidence personal identifiers are redacted in staff views.'}</small></span></div>}
      <div className="drawer-tabs"><button className={tab === 'summary' ? 'selected' : ''} onClick={() => setTab('summary')}>Summary</button><button className={tab === 'history' ? 'selected' : ''} onClick={() => setTab('history')}>History <span>{history.length}</span></button></div>
      {tab === 'summary' ? <>
        <div className="detail-block"><div className="detail-label">CITIZEN'S CONCERN</div><p className="detail-complaint">{grievance.complaint_text}</p></div>
        <div className="detail-grid"><div><span>CATEGORY</span><b>{grievance.category}</b><small>{grievance.subcategory}</small></div><div><span>LOCATION</span><b>{grievance.location_taluka}</b><small>{grievance.location_locality || 'Broad location only'}</small></div><div><span>CONFIDENCE</span><b>{Math.round((grievance.ai_confidence || 0) * 100)}%</b><small>Recommendation, not verified fact</small></div><div><span>SUGGESTED URGENCY</span><b>{grievance.urgency || 'Not assessed'}</b><small>{grievance.urgency_reason || 'No urgency details available'}</small></div><div><span>SLA DUE</span><b>{fmtDate(grievance.sla_due_date)}</b><small>Configured demo SLA · {grievance.sla_days} days</small></div>{grievance.historical_delay?.sample_size > 0 && <div><span>HISTORICAL SLA OVERRUN</span><b>{Math.round(grievance.historical_delay.late_rate * 100)}% ({grievance.historical_delay.late_cases}/{grievance.historical_delay.sample_size})</b><small>Resolved synthetic records in this category that exceeded configured SLA; supporting context only.</small></div>}</div>
        <div className="recommendation-card"><div className="recommendation-heading"><span><Sparkles size={15} /> EXTRACTIVE SUMMARY</span><span className="recommend-label">RULE-BASED</span></div><p>{grievance.ai_summary}</p><div className="sentiment-row"><span>Sentiment · keyword signal</span><b>{grievance.sentiment || 'Neutral'}</b></div></div>
        <div className="policy-card"><div><ShieldCheck size={15} /><b>Policy gate</b></div>{(grievance.policy_reasons || []).map((reason) => <span key={reason}><i />{reason}</span>)}</div>
        {grievance.duplicate_suggestion && <div className="duplicate-card"><AlertTriangle size={16} /><span><b>Possible duplicate · {Math.round(grievance.duplicate_suggestion.similarity * 100)}% text similarity</b><small>Candidate: {grievance.duplicate_suggestion.reference}. Requires human confirmation; records remain separate.</small></span></div>}
        <div className="detail-block"><div className="detail-label">SIMILAR HISTORICAL CASES</div>{(grievance.similar_cases || []).slice(0, 3).map((record) => <div className="similar-case" key={record.grievance_id}><span className="similar-score">{Math.round(record.similarity * 100)}%</span><div><b>{record.grievance_id} <small>{record.status}</small></b><span>{record.complaint_text}</span>{record.resolution_text && <i>Resolution: {record.resolution_text}</i>}</div></div>)}</div>
      </> : <div className="history-list">{history.map((item) => <div className="history-item" key={item.status_history_id}><i /><div><b>{item.to_status.replaceAll('_', ' ')}</b><span>{item.note}</span><small>{item.actor} · {fmtDate(item.created_at)}</small></div></div>)}{!history.length && <EmptyState text="No recorded status changes yet." />}</div>}
      <div className="drawer-actions">
        <div className="detail-label">OFFICER ACTIONS</div><label className="form-label">Assign department<select value={departmentId} onChange={(event) => setDepartmentId(event.target.value)}><option value="">Select department…</option>{departments.map((department) => <option key={department.department_id} value={department.department_id}>{department.department_name}</option>)}</select></label><button className="button button-outline full-width" disabled={busy || !departmentId} onClick={reassign}>Save assignment</button>
        <label className="form-label">Update status<select value={nextStatus} onChange={(event) => setNextStatus(event.target.value)}><option value="under_review">Human review</option><option value="assigned">Assigned</option><option value="in_progress">In progress</option><option value="resolved">Resolved</option></select></label>{nextStatus === 'resolved' && <textarea className="form-textarea compact" placeholder="Officer resolution note (required)" value={resolution} onChange={(event) => setResolution(event.target.value)} />}
        <button className="button button-dark full-width" disabled={busy || nextStatus === 'closed'} onClick={saveStatus}>{busy ? 'Saving…' : 'Save status update'} <ArrowRight size={15} /></button>
        <p className="drawer-safety"><ShieldCheck size={14} /> Every action is logged. Sensitive grievances cannot be auto-closed.</p>
      </div>
    </div>
  </aside></div>;
}

function NewGrievanceModal({ initialLanguage, onLanguageChange, onClose, categories, api, notify, onCreated }) {
  const [step, setStep] = useState(1);
  const [complaint, setComplaint] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [language, setLanguage] = useState(initialLanguage);
  const [taluka, setTaluka] = useState('');
  const [locality, setLocality] = useState('');
  const [transcribing, setTranscribing] = useState(false);
  const [voiceTarget, setVoiceTarget] = useState('');
  const [busy, setBusy] = useState(false);
  const [heardText, setHeardText] = useState('');
  const [heardTarget, setHeardTarget] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [draftAccepted, setDraftAccepted] = useState(false);
  const [preview, setPreview] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const recognitionRef = useRef(null);
  const startingTextRef = useRef('');
  const selectedCategory = categories.find((category) => category.category_id === categoryId);
  const missingLocation = !taluka.trim();
  const copy = citizenLanguageCopy[language];
  const urgencyLabel = preview
    ? ({ high: copy.urgencyHigh, medium: copy.urgencyMedium, low: copy.urgencyLow })[preview.urgency.level]
    : '';
  const priorityLabel = preview
    ? ({ critical: copy.priorityCritical, high: copy.priorityHigh, medium: copy.priorityMedium, normal: copy.priorityNormal, low: copy.priorityLow })[String(preview.priority).toLowerCase()] || preview.priority
    : '';

  useEffect(() => () => {
    recognitionRef.current?.abort();
    window.speechSynthesis?.cancel();
  }, []);

  function speak(text) {
    if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) {
      notify(language === 'mr' ? 'या ब्राउझरमध्ये सूचना ऐकण्याची सुविधा उपलब्ध नाही. पडद्यावरील सूचना वापरा.' : language === 'hi' ? 'इस ब्राउज़र में बोलकर निर्देश सुनने की सुविधा नहीं है। स्क्रीन पर दिए निर्देश देखें।' : 'Spoken guidance is unavailable in this browser. Follow the on-screen instructions.');
      return;
    }
    const utterance = new window.SpeechSynthesisUtterance(text);
    utterance.lang = language === 'mr' ? 'mr-IN' : language === 'hi' ? 'hi-IN' : 'en-IN';
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  }

  function speakInstructions() {
    const instructions = language === 'mr'
      ? 'तुमची समस्या सांगा. बोलून झाल्यावर ऐकणे थांबवा. नंतर तुमचा तालुका किंवा परिसर सांगा. पाठवण्यापूर्वी तपशील तपासा.'
      : language === 'hi'
        ? 'अपनी समस्या बताइए। बोलना पूरा होने पर सुनना बंद करें। फिर अपना तालुका या क्षेत्र बताइए। भेजने से पहले विवरण जाँचें।'
        : 'Tell us what happened. Stop listening when you finish. Then say your taluka or area. Review the details before submitting.';
    speak(instructions);
  }

  function startVoice(target = 'complaint') {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      return;
    }

    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) {
      notify(language === 'mr' ? 'या ब्राउझरमध्ये आवाज ओळखता येत नाही. Chrome किंवा Edge वापरा किंवा तक्रार टाइप करा.' : language === 'hi' ? 'इस ब्राउज़र में आवाज़ पहचान उपलब्ध नहीं है। Chrome या Edge आज़माएँ या शिकायत टाइप करें।' : 'Voice input is unavailable in this browser. Try Chrome or Edge, or type your complaint instead.');
      return;
    }

    const recognition = new Recognition();
    recognition.lang = language === 'mr' ? 'mr-IN' : language === 'hi' ? 'hi-IN' : 'en-IN';
    recognition.continuous = target === 'complaint';
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    startingTextRef.current = (target === 'taluka' ? taluka : complaint).trim();
    recognitionRef.current = recognition;
    setVoiceTarget(target);
    setHeardText('');
    recognition.onstart = () => setTranscribing(true);
    recognition.onresult = (event) => {
      let finalTranscript = '';
      let partialTranscript = '';
      for (let index = 0; index < event.results.length; index += 1) {
        const result = event.results[index];
        const text = result[0]?.transcript || '';
        if (result.isFinal) finalTranscript += text;
        else partialTranscript += text;
      }
      const finalText = finalTranscript.trim();
      const combinedText = [startingTextRef.current, finalText].filter(Boolean).join(' ');
      if (target === 'taluka') setTaluka(combinedText);
      else setComplaint(combinedText);
      setHeardText(finalText);
      setHeardTarget(target);
      setInterimTranscript(partialTranscript.trim());
    };
    recognition.onerror = (event) => {
      if (event.error === 'no-speech') {
        notify(language === 'mr' ? 'आवाज ऐकू आला नाही. पुन्हा बोलून पाहा.' : language === 'hi' ? 'आवाज़ सुनाई नहीं दी। फिर से बोलकर देखें।' : 'No speech heard. Tap the microphone and try again.');
      } else if (event.error !== 'aborted') {
        const blocked = event.error === 'not-allowed' || event.error === 'service-not-allowed';
        const message = language === 'mr'
          ? blocked ? 'मायक्रोफोनची परवानगी द्या आणि पुन्हा प्रयत्न करा.' : 'आवाज ओळखता आला नाही. पुन्हा प्रयत्न करा किंवा टाइप करा.'
          : language === 'hi'
            ? blocked ? 'माइक्रोफ़ोन की अनुमति दें और फिर से कोशिश करें।' : 'आवाज़ पहचान नहीं पाए। फिर से कोशिश करें या टाइप करें।'
            : blocked ? 'Microphone access was blocked. Allow access in your browser and try again.' : `Voice recognition failed (${event.error}). Try again or type your response.`;
        notify(message);
      }
    };
    recognition.onend = () => {
      recognitionRef.current = null;
      setTranscribing(false);
      setVoiceTarget('');
      setInterimTranscript('');
    };
    try {
      recognition.start();
    } catch (error) {
      recognitionRef.current = null;
      setTranscribing(false);
      setVoiceTarget('');
      notify(language === 'mr' ? 'आवाज सुरू झाला नाही. मायक्रोफोनची परवानगी तपासा आणि पुन्हा प्रयत्न करा.' : language === 'hi' ? 'आवाज़ शुरू नहीं हुई। माइक्रोफ़ोन की अनुमति जाँचें और फिर से कोशिश करें।' : 'Could not start voice input. Check microphone access and try again.');
    }
  }

  async function reviewDraft() {
    setPreviewLoading(true);
    try {
      const result = await api('/grievances/preview', {
        method: 'POST',
        body: JSON.stringify({
          complaint_text: complaint,
          category_id: categoryId || undefined,
          language,
          location_taluka: taluka,
          location_locality: locality
        })
      });
      setPreview(result);
      setDraftAccepted(false);
      setStep(2);
    } catch (error) {
      notify(error.message);
    } finally {
      setPreviewLoading(false);
    }
  }

  async function submit() {
    if (!draftAccepted) { notify('Please confirm the draft details before submission.'); return; }
    if (!taluka.trim()) { setStep(1); notify('Please add the broad taluka before continuing.'); return; }
    setBusy(true);
    try {
      const result = await api('/grievances', {
        method: 'POST',
        body: JSON.stringify({ complaint_text: complaint, category_id: categoryId || undefined, language, location_taluka: taluka, location_locality: locality, confirmed: true })
      });
      onCreated(result);
    } catch (error) { notify(error.message); } finally { setBusy(false); }
  }

  return <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}><div className="modal new-modal">
    <div className="modal-head"><div><div className="section-eyebrow">CITIZEN INTAKE · {step} / 2</div><h2>{step === 1 ? copy.voiceTitle : copy.reviewTitle}</h2><p>{step === 1 ? copy.noTyping : copy.reviewHint}</p></div><button className="icon-btn" onClick={onClose} aria-label="Close form"><X size={18} /></button></div>
    {step === 1 ? <div className="modal-body">
      <div className="voice-welcome"><div><b>{copy.voiceTitle}</b><small>{copy.voiceHint}</small></div><button type="button" className="voice-guide-button" onClick={speakInstructions}><Volume2 size={16} /> {copy.hearSteps}</button></div>
      <label className="form-label">{copy.language}<select value={language} disabled={transcribing} onChange={(event) => { setLanguage(event.target.value); onLanguageChange(event.target.value); }}><option value="en">English (India)</option><option value="hi">हिंदी (भारत)</option><option value="mr">मराठी (भारत)</option></select></label>
      <div className="voice-step-label"><span>1</span><div><b>{copy.complaintStep}</b><small>{copy.complaintHint}</small></div></div>
      <label className="form-label"><span className="visually-hidden">{copy.complaintStep}</span><textarea lang={language} className="form-textarea voice-complaint" rows="4" disabled={transcribing} placeholder={language === 'mr' ? 'तुमची समस्या सांगा…' : language === 'hi' ? 'अपनी समस्या बताएं…' : 'Tell us what happened…'} value={complaint} onChange={(event) => setComplaint(event.target.value)} /></label>
      <button type="button" className={`voice-button voice-button-large ${transcribing && voiceTarget === 'complaint' ? 'recording' : ''}`} disabled={transcribing && voiceTarget !== 'complaint'} onClick={() => startVoice('complaint')} aria-pressed={transcribing && voiceTarget === 'complaint'}><Mic size={19} />{transcribing && voiceTarget === 'complaint' ? (language === 'mr' ? 'ऐकणे थांबवा' : language === 'hi' ? 'सुनना बंद करें' : 'Stop listening') : copy.speakComplaint}</button>
      {heardText && heardTarget === 'complaint' && <button type="button" className="listen-transcript" onClick={() => speak(complaint)}><Volume2 size={14} />{copy.listenComplaint}</button>}
      <small className="voice-privacy">{copy.privacyVoice}</small>
      {interimTranscript && <div lang={language} className="transcript-interim" aria-live="polite"><AudioLines size={13} />{interimTranscript}</div>}
      {heardText && heardTarget === 'complaint' && <div className="transcript-note"><BadgeCheck size={14} /> {copy.transcriptAdded}</div>}
      <div className="voice-step-label"><span>2</span><div><b>{copy.areaStep}</b><small>{copy.areaHint}</small></div></div>
      <div className="two-fields"><label className="form-label">{copy.areaLabel}<input value={taluka} disabled={transcribing} onChange={(event) => setTaluka(event.target.value)} placeholder="e.g. Nanded" />{missingLocation && <small className="field-hint">{language === 'mr' ? 'आवश्यक. तुम्ही टाइप न करता परिसर सांगू शकता.' : language === 'hi' ? 'ज़रूरी है। आप टाइप करने के बजाय क्षेत्र बोल सकते हैं।' : 'Required. You can say the area instead of typing.'}</small>}<button type="button" className={`voice-button voice-location-button ${transcribing && voiceTarget === 'taluka' ? 'recording' : ''}`} disabled={transcribing && voiceTarget !== 'taluka'} onClick={() => startVoice('taluka')} aria-pressed={transcribing && voiceTarget === 'taluka'}><Mic size={15} />{transcribing && voiceTarget === 'taluka' ? (language === 'mr' ? 'ऐकणे थांबवा' : language === 'hi' ? 'सुनना बंद करें' : 'Stop listening') : copy.speakArea}</button></label><label className="form-label">{copy.localLabel}<input value={locality} disabled={transcribing} onChange={(event) => setLocality(event.target.value)} placeholder={language === 'mr' ? 'पर्यायी' : language === 'hi' ? 'ज़रूरी नहीं' : 'Optional'} /></label></div>
      {heardText && heardTarget === 'taluka' && <button type="button" className="listen-transcript" onClick={() => speak(taluka)}><Volume2 size={14} />{copy.listenArea}</button>}
      <details className="optional-category"><summary>{copy.chooseCategory}</summary><label className="form-label">{copy.category}<select value={categoryId} disabled={transcribing} onChange={(event) => setCategoryId(event.target.value)}><option value="">{copy.categoryHint}</option>{categories.map((category) => <option key={category.category_id} value={category.category_id}>{category.category} — {category.subcategory}</option>)}</select></label>{selectedCategory?.sensitive && <div className="sensitive-banner inline"><ShieldCheck size={16} /><span><b>{copy.sensitiveTitle}</b><small>{copy.sensitiveHint}</small></span></div>}</details>
    </div> : <div className="modal-body">
      <div className="draft-confirm"><span className="draft-icon"><Sparkles size={17} /></span><div><b>{copy.reviewTitle}</b><small>{copy.reviewHint}</small></div><button type="button" className="listen-transcript" onClick={() => speak(`${complaint}. ${copy.areaLabel}: ${taluka}`)}><Volume2 size={14} /> {copy.hearDraft}</button></div>
      <div className="draft-field"><span>{copy.reviewConcern}</span><p>{complaint}</p></div>
      {preview?.summary && <div className="draft-field"><span>EXTRACTIVE SUMMARY · RULE-BASED</span><p>{preview.summary}</p></div>}
      <div className="draft-grid">
        <div><span>{copy.reviewLanguage}</span><b>{preview?.language === 'mr' ? 'मराठी' : preview?.language === 'hi' ? 'हिंदी' : 'English'}</b></div>
        <div><span>{copy.reviewLocation}</span><b>{taluka}{locality ? ` · ${locality}` : ''}</b></div>
        <div><span>{copy.reviewCategory}</span><b>{preview ? `${preview.category} · ${preview.subcategory}` : copy.reviewCategoryPending}</b></div>
        <div><span>{copy.reviewPriority}</span><b>{priorityLabel}</b></div>
        <div><span>{copy.reviewUrgency}</span><b>{urgencyLabel}</b></div>
        <div><span>{copy.reviewConfidence}</span><b>{preview ? `${Math.round(preview.confidence * 100)}%` : '—'}</b></div>
        {preview?.historical_delay?.sample_size > 0 && <div><span>{copy.reviewHistoryDelay}</span><b>{Math.round(preview.historical_delay.late_rate * 100)}% ({preview.historical_delay.late_cases}/{preview.historical_delay.sample_size})</b><small>{copy.reviewHistoryDelayHint}</small></div>}
        <div><span>{copy.reviewRoute}</span><b>{preview?.human_review_required ? copy.reviewRouteHuman : preview ? copy.reviewRouteAssignment : copy.reviewRoutePending}</b></div>
      </div>
      <div className="draft-policy"><ShieldCheck size={16} /><span>{copy.reviewPolicy} {copy.reviewUrgencyNote}</span></div>
      {preview?.duplicate_suggestion && <div className="duplicate-card"><AlertTriangle size={16} /><span><b>{copy.reviewDuplicate} · {Math.round(preview.duplicate_suggestion.similarity * 100)}%</b><small>{preview.duplicate_suggestion.reference} · within {preview.duplicate_suggestion.window_days} days. Human confirmation is required; reports stay separate.</small></span></div>}
      {preview?.trace_url && <a className="trace-link" href={preview.trace_url} target="_blank" rel="noreferrer">{copy.reviewTrace}</a>}
      <label className="confirm-check"><input type="checkbox" checked={draftAccepted} onChange={(event) => setDraftAccepted(event.target.checked)} /><span>{copy.confirmed}</span></label>
    </div>}
    <div className="modal-footer">{step === 1 ? <><span className="modal-safe"><ShieldCheck size={14} /> {copy.privacyFooter}</span><button className="button button-dark citizen-action-button" disabled={complaint.trim().length < 12 || !taluka.trim() || transcribing || previewLoading} onClick={reviewDraft}>{previewLoading ? copy.reviewLoading : copy.reviewDraft}</button></> : <><button className="button button-quiet citizen-action-button" onClick={() => { setDraftAccepted(false); setStep(1); }}>{copy.backEdit}</button><button className="button button-dark citizen-action-button" disabled={!draftAccepted || busy} onClick={submit}>{busy ? 'Submitting…' : copy.confirmSubmit}</button></>}</div>
  </div></div>;
}

function TrackModal({ result, api, notify, onClose, language }) {
  const copy = citizenLanguageCopy[language] || citizenLanguageCopy.en;
  const [reference, setReference] = useState(result?.grievance?.reference || '');
  const [accessToken, setAccessToken] = useState(result?.tracking_token || '');
  const [track, setTrack] = useState(result?.grievance ? {
    ...result.grievance,
    status_history: result.grievance.status_history || []
  } : null);
  const [disputeReason, setDisputeReason] = useState('');
  const [showDispute, setShowDispute] = useState(false);
  const [busy, setBusy] = useState(false);
  async function lookup(event) {
    event?.preventDefault();
    setBusy(true);
    try {
      const data = await api(`/grievances/${encodeURIComponent(reference)}/track?access_token=${encodeURIComponent(accessToken)}`);
      setTrack(data);
    } catch (error) { setTrack(null); notify(error.message); } finally { setBusy(false); }
  }
  async function confirmResolution() {
    setBusy(true);
    try {
      await api(`/grievances/${encodeURIComponent(track.grievance_id)}/confirm-resolution`, {
        method: 'POST',
        body: JSON.stringify({ access_token: accessToken })
      });
      notify(copy.resolutionConfirmed);
      await lookup();
    } catch (error) { notify(error.message); } finally { setBusy(false); }
  }
  async function dispute(event) {
    event.preventDefault();
    setBusy(true);
    try {
      await api(`/grievances/${encodeURIComponent(track.grievance_id)}/dispute`, { method: 'POST', body: JSON.stringify({ access_token: accessToken, reason: disputeReason }) });
      notify(copy.disputeRecorded);
      await lookup();
      setShowDispute(false);
    } catch (error) { notify(error.message); } finally { setBusy(false); }
  }
  return <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}><div className="modal track-modal" lang={language}>
    <div className="modal-head"><div><div className="section-eyebrow">{copy.trackingEyebrow}</div><h2>{track ? copy.trackingLoaded : copy.trackingEmpty}</h2><p>{copy.trackingInstruction}</p></div><button className="icon-btn" onClick={onClose} aria-label="Close tracking"><X size={18} /></button></div>
    <form className="track-lookup" onSubmit={lookup}><label className="form-label">{copy.referenceNumber}<input value={reference} onChange={(event) => setReference(event.target.value)} placeholder="JS-2026-ABC123" required /></label><label className="form-label">{copy.accessCode}<input inputMode={accessToken.length > 10 ? 'text' : 'numeric'} autoComplete="one-time-code" maxLength="48" pattern="(?:[0-9]{10}|[a-fA-F0-9]{48})" value={accessToken} onChange={(event) => setAccessToken(event.target.value.replace(/[^a-fA-F0-9]/g, '').slice(0, 48))} placeholder={copy.accessCode} required /></label><button className="button button-dark citizen-action-button" disabled={busy}>{busy ? copy.checkingAction : copy.trackCaseAction}</button></form>
    {result?.tracking_token && <div className="access-code"><ShieldCheck size={16} /><span><b>{copy.saveCode}</b><small>{copy.saveCodeHint}</small></span><code>{result.tracking_token}</code></div>}
    {result?.trace_url && <a className="trace-link" href={result.trace_url} target="_blank" rel="noreferrer">{copy.reviewTrace}</a>}
    {track && <div className="track-result"><div className="track-result-head"><span className="track-symbol"><FileText size={18} /></span><div><b>{track.reference}</b><small>{track.category} · {track.subcategory}</small></div><StatusPill status={track.status} language={language} /></div><div className="track-meta"><span><MapPin size={13} />{track.location_taluka}</span><span><Clock3 size={13} /> {copy.demoDue} {fmtDate(track.sla_due_date)}</span></div>{track.resolution_text && <div className="resolution-box"><b>{copy.officerUpdate}</b><span>{track.resolution_text}</span></div>}<div className="track-timeline">{(track.status_history || []).map((item) => <div key={item.status_history_id || item.created_at}><i /><span><b>{statusLabel(item.to_status, language)}</b><small>{item.note} · {fmtDate(item.created_at)}</small></span></div>)}</div>{track.status === 'resolved' && <button className="button button-dark full-width dispute-toggle" disabled={busy} onClick={confirmResolution}><BadgeCheck size={15} /> {copy.confirmResolution}</button>}{['resolved', 'closed'].includes(track.status) && <button className="button button-outline full-width dispute-toggle" onClick={() => setShowDispute((value) => !value)}><CircleHelp size={15} /> {showDispute ? copy.cancelDispute : copy.disputeResolution}</button>}{showDispute && <form className="dispute-form" onSubmit={dispute}><label className="form-label">{copy.disputeReason}<textarea className="form-textarea compact" value={disputeReason} onChange={(event) => setDisputeReason(event.target.value)} minLength="8" required /></label><button className="button button-dark full-width" disabled={busy}>{copy.disputeSubmit}</button></form>}</div>}
  </div></div>;
}

function CitizenHome({ language, setLanguage, setShowNew, setShowTrack, alerts }) {
  const copy = citizenLanguageCopy[language];
  return <div className="content citizen-content" lang={language}><div className="citizen-hero"><div><div className="eyebrow">{copy.privacy}</div><h1>{copy.headline}</h1><p>{copy.intro}</p><label className="citizen-language-picker"><Globe2 size={16} /><span>{copy.language}</span><select value={language} onChange={(event) => setLanguage(event.target.value)} aria-label={copy.language}><option value="en">English</option><option value="hi">हिंदी</option><option value="mr">मराठी</option></select></label></div><div className="citizen-hero-art"><div className="hero-art-circle" /><span><MessageSquareText size={24} /></span><i className="art-sparkle"><Sparkles size={14} /></i></div></div>
    {alerts.length > 0 && <div className="citizen-sla-alert" role="status"><Siren size={19} /><div><b>{copy.deadlineAlertTitle}</b>{alerts.slice(0, 3).map((alert) => <span key={alert.grievance_id}>{copy.deadlineAlert(alert.reference, fmtDate(alert.due_date), alert.type === 'overdue')}</span>)}</div><button type="button" className="button button-outline" onClick={() => setShowTrack(true)}>{copy.trackAction}</button></div>}
    <div className="citizen-actions"><button className="citizen-action-card primary-action" onClick={() => setShowNew(true)} aria-label={copy.report}><span className="action-icon"><Mic size={20} /></span><div><b>{copy.report}</b><small>{copy.reportHint}</small></div><span className="card-action-label">{copy.startAction}</span></button><button className="citizen-action-card" onClick={() => setShowTrack(true)}><span className="action-icon track-action-icon"><Search size={19} /></span><div><b>{copy.track}</b><small>{copy.trackHint}</small></div><span className="card-action-label">{copy.trackAction}</span></button></div>
    <div className="citizen-safety"><ShieldCheck size={18} /><div><b>{copy.privacy}</b><span>{copy.privacyHint}</span></div></div>
    <div className="citizen-data-note"><span>DEMO SERVICE</span> You are using a prototype. Sample records are synthetic; departments are not contacted.</div>
  </div>;
}

const assistantWelcome = {
  en: 'Hi! Ask me about complaint categories, departments, demo timelines, privacy, or how to submit and track a grievance.',
  hi: 'नमस्ते! शिकायत की श्रेणी, विभाग, demo समय-सीमा, गोपनीयता या शिकायत दर्ज करने और स्थिति देखने के बारे में पूछें।',
  mr: 'नमस्कार! तक्रारीची श्रेणी, विभाग, demo मुदत, गोपनीयता किंवा तक्रार नोंदवणे व स्थिती पाहणे याबद्दल विचारा.'
};

const speechLocales = { en: 'en-IN', hi: 'hi-IN', mr: 'mr-IN' };

function getTranslationLanguage(text, fallbackLanguage) {
  if (!/(translate|translation|convert|conversion|भाषांतर|अनुवाद)/i.test(text)) return null;
  if (/(marathi|मराठी)/i.test(text)) return 'mr';
  if (/(hindi|हिंदी|हिन्दी)/i.test(text)) return 'hi';
  if (/(english|इंग्रजी|अंग्रेज़ी|अंग्रेजी)/i.test(text)) return 'en';
  return fallbackLanguage;
}

function JanSetuAssistant({ id, language, setLanguage, api, onClose }) {
  const [messages, setMessages] = useState([]);
  const [question, setQuestion] = useState('');
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState('');
  const bottomRef = useRef(null);
  const recognitionRef = useRef(null);

  useEffect(() => {
    setMessages((current) => current.some((message) => message.role === 'user')
      ? current
      : [{ role: 'assistant', text: assistantWelcome[language], language }]);
  }, [language]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, busy]);

  useEffect(() => () => recognitionRef.current?.stop(), []);

  async function ask(event) {
    event.preventDefault();
    const text = question.trim();
    if (!text || busy) return;
    const targetLanguage = getTranslationLanguage(text, language);
    const sourceQuestion = targetLanguage
      ? [...messages].reverse().find((message) =>
        message.role === 'user' && !getTranslationLanguage(message.text, language)
      )?.text
      : undefined;
    if (targetLanguage && !sourceQuestion) {
      const prompts = {
        en: 'Ask a question first, then ask me to translate its answer.',
        hi: 'पहले कोई सवाल पूछें, फिर उसके जवाब का अनुवाद माँगें।',
        mr: 'आधी प्रश्न विचारा, मग त्याच्या उत्तराचे भाषांतर मागा.'
      };
      setQuestion('');
      setError('');
      setMessages((current) => [...current,
        { role: 'user', text, language },
        { role: 'assistant', text: prompts[targetLanguage], language: targetLanguage }
      ]);
      return;
    }
    setQuestion('');
    setError('');
    setMessages((current) => [...current, { role: 'user', text, language }]);
    setBusy(true);
    if (targetLanguage) setLanguage(targetLanguage);
    try {
      const response = await api('/assistant/chat', {
        method: 'POST',
        body: JSON.stringify({
          question: text,
          language: targetLanguage || language,
          ...(sourceQuestion ? { source_question: sourceQuestion } : {})
        })
      });
      setMessages((current) => [...current, {
        role: 'assistant',
        text: response.answer,
        language: response.language,
        sources: response.sources
      }]);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  function listen() {
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) {
      setError(language === 'mr'
        ? 'या browser मध्ये आवाज ओळख उपलब्ध नाही. कृपया टाइप करा.'
        : language === 'hi'
          ? 'इस browser में आवाज़ पहचान उपलब्ध नहीं है। कृपया टाइप करें।'
          : 'Voice recognition is not available in this browser. Please type your question.');
      return;
    }
    let recognition;
    try {
      recognition = new Recognition();
      recognition.lang = speechLocales[language];
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;
      recognition.onresult = (event) => setQuestion(event.results[0][0].transcript);
      recognition.onerror = () => {
        setError(language === 'mr'
          ? 'आवाज ऐकता आली नाही. पुन्हा प्रयत्न करा किंवा टाइप करा.'
          : language === 'hi'
            ? 'आवाज़ समझ नहीं आई। फिर कोशिश करें या टाइप करें।'
            : 'I could not hear that clearly. Try again or type your question.');
        setListening(false);
        recognitionRef.current = null;
      };
      recognition.onend = () => {
        setListening(false);
        recognitionRef.current = null;
      };
      recognitionRef.current = recognition;
      setError('');
      setListening(true);
      recognition.start();
    } catch (error) {
      setListening(false);
      recognitionRef.current = null;
      setError(language === 'mr'
        ? 'मायक्रोफोन सुरू झाला नाही. परवानगी तपासा किंवा प्रश्न टाइप करा.'
        : language === 'hi'
          ? 'माइक्रोफ़ोन शुरू नहीं हुआ। अनुमति जाँचें या सवाल टाइप करें।'
          : 'Could not start the microphone. Check its permission or type your question.');
    }
  }

  function toggleListening() {
    if (listening) {
      recognitionRef.current?.stop();
      return;
    }
    listen();
  }

  function speak(message) {
    if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) {
      setError(language === 'mr'
        ? 'या browser मध्ये आवाज ऐकवण्याची सुविधा उपलब्ध नाही.'
        : language === 'hi'
          ? 'इस browser में उत्तर सुनाने की सुविधा उपलब्ध नहीं है।'
          : 'Speech playback is not available in this browser.');
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new window.SpeechSynthesisUtterance(message.text);
    utterance.lang = speechLocales[message.language] || speechLocales[language];
    window.speechSynthesis.speak(utterance);
  }

  const labels = {
    en: { title: 'Ask JanSetu', subtitle: 'Answers are grounded in the supplied demo datasets.', placeholder: 'Type or ask a question…', send: 'Send question', listen: 'Ask by voice', stop: 'Stop listening', speak: 'Listen to answer', thinking: 'Checking the reference data…', privacy: 'Messages are not stored. Sensitive historical complaint text is never shown.', language: 'Chat language', close: 'Close assistant' },
    hi: { title: 'जनसेतु से पूछें', subtitle: 'उत्तर दिए गए demo dataset पर आधारित हैं।', placeholder: 'अपना सवाल लिखें या बोलें…', send: 'सवाल भेजें', listen: 'बोलकर पूछें', stop: 'सुनना बंद करें', speak: 'उत्तर सुनें', thinking: 'संदर्भ data जाँचा जा रहा है…', privacy: 'संदेश सहेजे नहीं जाते। संवेदनशील पुरानी शिकायतों का विवरण नहीं दिखाया जाता।', language: 'Chat भाषा', close: 'सहायक बंद करें' },
    mr: { title: 'जनसेतूला विचारा', subtitle: 'उत्तरे दिलेल्या demo dataset वर आधारित आहेत.', placeholder: 'प्रश्न लिहा किंवा विचारा…', send: 'प्रश्न पाठवा', listen: 'बोलून विचारा', stop: 'ऐकणे थांबवा', speak: 'उत्तर ऐका', thinking: 'संदर्भ data तपासत आहे…', privacy: 'संदेश साठवले जात नाहीत. संवेदनशील जुन्या तक्रारींचा मजकूर दाखवला जात नाही.', language: 'Chat ची भाषा', close: 'सहाय्यक बंद करा' }
  }[language];

  return <div className="assistant-widget">
  <section id={id} className="assistant-panel" role="dialog" aria-modal="false" aria-labelledby="assistant-title" lang={language}>
    <div className="assistant-header">
      <span className="assistant-icon"><Bot size={19} /></span>
      <div><h2 id="assistant-title">{labels.title}</h2><p>{labels.subtitle}</p></div>
      <label className="visually-hidden" htmlFor="assistant-language">{labels.language}</label>
      <select id="assistant-language" className="assistant-language-select" value={language} onChange={(event) => setLanguage(event.target.value)}>
        <option value="en">English</option><option value="hi">हिंदी</option><option value="mr">मराठी</option>
      </select>
      <button type="button" className="icon-btn assistant-close" onClick={onClose} aria-label={labels.close}><X size={17} /></button>
    </div>
    <div className="assistant-messages" aria-live="polite">
      {messages.map((message, index) => <article className={`assistant-message ${message.role}`} key={`${message.role}-${index}`}>
        {message.role === 'assistant' && <span className="assistant-avatar"><Bot size={15} /></span>}
        <div className="assistant-bubble"><p lang={message.language}>{message.text}</p>
          {message.sources?.length > 0 && <small>{message.sources.join(' · ')} · Synthetic demo data</small>}
          {message.role === 'assistant' && <button type="button" className="assistant-speak" onClick={() => speak(message)} aria-label={labels.speak}><Volume2 size={13} />{labels.speak}</button>}
        </div>
      </article>)}
      {busy && <div className="assistant-thinking" role="status">{labels.thinking}</div>}
      <div ref={bottomRef} />
    </div>
    {error && <p className="assistant-error" role="alert">{error}</p>}
    <form className="assistant-compose" onSubmit={ask}>
      <input value={question} onChange={(event) => setQuestion(event.target.value)} maxLength="500" placeholder={labels.placeholder} aria-label={labels.placeholder} />
      <button type="button" className={`assistant-mic ${listening ? 'listening' : ''}`} onClick={toggleListening} disabled={busy} aria-pressed={listening} aria-label={listening ? labels.stop : labels.listen}><Mic size={17} /></button>
      <button type="submit" className="assistant-send" disabled={busy || !question.trim()} aria-label={labels.send}><Send size={16} /></button>
    </form>
    <small className="assistant-privacy"><ShieldCheck size={13} />{labels.privacy} Voice input uses your browser's speech recognition.</small>
  </section>
  </div>;
}

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch(error) {
    console.error('JanSetu UI error:', error);
  }
  render() {
    if (this.state.hasError) {
      return <div className="empty-state" role="alert" style={{ minHeight: '100vh', flexDirection: 'column', gap: '12px' }}>
        <b>Something went wrong while displaying this screen.</b>
        <button type="button" className="button button-dark" onClick={() => window.location.reload()}>Reload app</button>
      </div>;
    }
    return this.props.children;
  }
}

function EmptyState({ text }) { return <div className="empty-state"><span><FileText size={17} /></span>{text}</div>; }

createRoot(document.getElementById('root')).render(<ErrorBoundary><App /></ErrorBoundary>);
