
'use strict';
const byId = id => document.getElementById(id);
const state = { catalog: [], snapshot: null, sessionId: null, taskId: null, busy: false,
  lastAttempt: null, majorOptions: [], majorActive: -1, stageActive: -1, orientationOpen: true, homeMajor: null,
  discovery: null, majorGuideRequest: null, recommendedMajor: null };

function createRequestId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  // randomUUID may be unavailable on HTTP; getRandomValues remains available in modern browsers.
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }
  // Last-resort compatibility fallback for very old browsers without Web Crypto.
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, char => {
    const random = Math.floor(Math.random() * 16);
    const value = char === 'x' ? random : (random & 0x03) | 0x08;
    return value.toString(16);
  });
}

const educationStages = [
  { value: 'graduate', label: 'طالب ثانوي أو خريج', description: 'تعرّف على التخصص وخُض بدايتك الأولى', mark: '01' },
  { value: 'university', label: 'طالب جامعي أو خريج', description: 'استكشف مسارات تخصصك وجرّب العمل فيها', mark: '02' }
];

const show = (id, visible) => { byId(id).hidden = !visible; };
const text = (id, value) => { byId(id).textContent = value ?? ''; };
function notice(message = '') { text('notice', message); show('notice', !!message); }
function busy(value, label = '') {
  state.busy = value;
  text('working-text', label);
  show('working', value);
  syncButtons();
}
function syncButtons() {
  for (const id of ['start-button', 'generate-button', 'ask-button', 'explore-ask-button', 'new-experience', 'back-to-overview', 'repair-session-button', 'finish-experience', 'demo-ask'])
    byId(id).disabled = state.busy;
  const task = state.snapshot?.currentTask;
  byId('review-button').disabled = state.busy || task?.status === 'Completed';
  byId('python-run').disabled = state.busy || task?.status === 'Completed' || byId('python-lab').hidden;
  byId('next-button').disabled = state.busy || task?.status !== 'Completed' || !!state.snapshot?.experienceComplete;
  byId('submission').readOnly = state.busy || task?.status === 'Completed';
  window.KhudhaRobotMaze?.setLocked(state.busy || task?.status === 'Completed');
  window.KhudhaDetective?.setLocked(state.busy || task?.status === 'Completed');
  byId('question').readOnly = state.busy;
  byId('explore-question').readOnly = state.busy;
  byId('stage').disabled = state.busy;
  byId('stage-trigger').disabled = state.busy;
  byId('major-input').disabled = state.busy || !byId('stage').value;
  byId('major-toggle').disabled = byId('major-input').disabled;
  byId('major-guide-toggle').disabled = state.busy || state.catalog.length !== 2;
  byId('major-guide-submit').disabled = state.busy || !!state.majorGuideRequest || !!state.recommendedMajor;
  byId('major-guide-use').disabled = state.busy;
  byId('start-button').disabled = state.busy || state.catalog.length !== 2;
  for (const id of ['home-major-cs', 'home-major-business'])
    byId(id).disabled = state.busy || state.catalog.length !== 2;
  byId('orientation-generate-button').disabled = state.busy || !state.snapshot?.exploration?.canGenerate || !state.snapshot?.learningPlan;
  if (state.snapshot?.routingIssue) {
    for (const id of ['generate-button', 'review-button', 'next-button', 'ask-button', 'explore-ask-button', 'orientation-generate-button'])
      byId(id).disabled = true;
  }
  for (const card of byId('track-options').children)
    card.disabled = state.busy || !state.snapshot?.exploration?.canChooseTrack;
  if (state.busy) closeStageOptions();
  if (byId('major-input').disabled) closeMajorOptions();
}
function clearFieldError(id) {
  const field = byId(id);
  const control = byId(id === 'stage' ? 'stage-trigger' : id);
  field.setCustomValidity('');
  control.removeAttribute('aria-invalid');
  text(`${id}-error`, '');
  show(`${id}-error`, false);
}
function fieldError(id, message) {
  const control = byId(id === 'stage' ? 'stage-trigger' : id);
  byId(id).setCustomValidity(message);
  text(`${id}-error`, message);
  show(`${id}-error`, true);
  control.setAttribute('aria-invalid', 'true');
  control.focus();
  closeStageOptions();
  closeMajorOptions();
  return false;
}
function validateField(id) {
  const messages = {
    stage: 'اختر مرحلتك الدراسية عشان نجهّز لك البداية المناسبة.',
    'major-input': 'حدد التخصص من القائمة، أو اكتب اسمه عشان نبدأ.',
    submission: 'اكتب إجابتك على المهمة أولًا، ثم أرسلها للمراجعة.',
    question: 'اكتب سؤالك أولًا، ووكيل خُضها يساعدك خطوة بخطوة.',
    'explore-question': 'اكتب سؤالك أولًا، ووكيل خُضها يساعدك خطوة بخطوة.'
  };
  const field = byId(id);
  const value = field.value.trim();
  if (!value) return fieldError(id, messages[id]);
  const limit = Number(field.getAttribute('maxlength'));
  if (limit > 0 && value.length > limit)
    return fieldError(id, `اختصر النص إلى ${limit.toLocaleString('en-US')} حرف أو أقل، ثم أعد المحاولة.`);
  clearFieldError(id);
  return true;
}
function syncStageChoice() {
  const selected = educationStages.find(option => option.value === byId('stage').value);
  text('stage-label', selected?.label || 'اختر مرحلتك');
  byId('stage-trigger').setAttribute('data-placeholder', String(!selected));
}
function positionChoiceMenu(containerId, menuId) {
  const rect = byId(containerId).getBoundingClientRect();
  const viewportTop = window.visualViewport?.offsetTop || 0;
  const viewportBottom = viewportTop + (window.visualViewport?.height || window.innerHeight);
  const below = viewportBottom - rect.bottom - 16;
  const above = rect.top - viewportTop - 90;
  const up = below < 190 && above > below;
  const menu = byId(menuId);
  menu.classList.toggle('opens-up', up);
  menu.style.maxHeight = `${Math.max(100, Math.min(280, up ? above : below))}px`;
}
function closeStageOptions() {
  show('stage-options', false);
  byId('stage-trigger').setAttribute('aria-expanded', 'false');
  byId('stage-trigger').removeAttribute('aria-activedescendant');
  state.stageActive = -1;
}
function activateStage(index) {
  state.stageActive = (index + educationStages.length) % educationStages.length;
  const options = byId('stage-options').querySelectorAll('[role="option"]');
  options.forEach((option, i) => option.setAttribute('data-active', String(i === state.stageActive)));
  const active = options[state.stageActive];
  byId('stage-trigger').setAttribute('aria-activedescendant', active.id);
  active.scrollIntoView({ block: 'nearest' });
}
function applyStageChange() {
  clearFieldError('stage');
  syncStageChoice();
  closeMajorGuide();
  const suggested = state.homeMajor;
  state.homeMajor = null;
  updateMajorField(suggested || '');
}
function chooseStage(value) {
  if (state.busy || !educationStages.some(option => option.value === value)) return;
  const changed = byId('stage').value !== value;
  byId('stage').value = value;
  if (changed) applyStageChange();
  else clearFieldError('stage');
  closeStageOptions();
  byId('stage-trigger').focus();
}
function openStageOptions() {
  if (byId('stage-trigger').disabled) return;
  closeMajorOptions();
  const nodes = educationStages.map((stage, i) => {
    const option = document.createElement('div');
    option.id = `stage-option-${stage.value}`;
    option.className = 'choice-option stage-option';
    option.setAttribute('role', 'option');
    option.setAttribute('aria-selected', String(stage.value === byId('stage').value));
    option.setAttribute('data-chosen', String(stage.value === byId('stage').value));
    const mark = document.createElement('span');
    mark.className = 'choice-mark'; mark.textContent = stage.mark; mark.setAttribute('aria-hidden', 'true');
    const copy = document.createElement('span'); copy.className = 'choice-copy';
    const label = document.createElement('strong'); label.textContent = stage.label;
    const description = document.createElement('span'); description.textContent = stage.description;
    copy.append(label, description); option.append(mark, copy);
    option.addEventListener('click', () => chooseStage(stage.value));
    return option;
  });
  byId('stage-options').replaceChildren(...nodes);
  show('stage-options', true);
  byId('stage-trigger').setAttribute('aria-expanded', 'true');
  positionChoiceMenu('stage-combobox', 'stage-options');
  const selected = educationStages.findIndex(option => option.value === byId('stage').value);
  activateStage(selected < 0 ? 0 : selected);
}

function updateMajorField(preferred = '') {
  const stage = byId('stage').value;
  show('major-guide', stage === 'graduate');
  syncStageChoice();
  text('major-label', stage === 'university' ? 'تخصصك الجامعي' : stage === 'graduate' ? 'التخصص الذي تريد استكشافه' : 'التخصص');
  byId('major-input').placeholder = stage === 'graduate' ? 'حدد التخصص' : stage === 'university' ? 'حدد تخصصك' : 'اختر مرحلتك أولاً';
  byId('major-input').value = preferred;
  clearFieldError('major-input');
  closeMajorOptions();
  syncButtons();
}
function normalizeMajor(value) {
  return value.normalize('NFKC').replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').toLocaleLowerCase().trim();
}
function matchingMajor(value) {
  const query = normalizeMajor(value);
  return state.catalog.find(major => [major.name, major.slug, ...(major.aliases || [])]
    .some(name => normalizeMajor(name) === query));
}
function closeMajorOptions() {
  show('major-options', false);
  byId('major-input').setAttribute('aria-expanded', 'false');
  byId('major-input').removeAttribute('aria-activedescendant');
  byId('major-toggle').setAttribute('aria-expanded', 'false');
  state.majorActive = -1;
}
function openMajorOptions(filterByInput = false) {
  const input = byId('major-input');
  if (input.disabled) return;
  closeStageOptions();
  const query = filterByInput ? normalizeMajor(input.value) : '';
  state.majorOptions = state.catalog.filter(major => [major.name, ...(major.aliases || [])]
    .some(name => normalizeMajor(name).includes(query)));
  state.majorActive = -1;
  input.removeAttribute('aria-activedescendant');
  const nodes = state.majorOptions.map((major, index) => {
    const option = document.createElement('div');
    option.id = `major-option-${index}`;
    option.className = 'major-option choice-option';
    option.setAttribute('role', 'option');
    const chosen = matchingMajor(input.value)?.slug === major.slug;
    option.setAttribute('aria-selected', String(chosen));
    option.setAttribute('data-chosen', String(chosen));
    option.textContent = major.name;
    option.addEventListener('click', () => chooseMajor(major.name));
    return option;
  });
  if (!nodes.length) {
    const note = document.createElement('div');
    note.className = 'major-empty';
    note.textContent = 'ما فيه تخصص مطابق. افتح القائمة لعرض التخصصات المتاحة.';
    nodes.push(note);
  }
  byId('major-options').replaceChildren(...nodes);
  show('major-options', true);
  input.setAttribute('aria-expanded', 'true');
  byId('major-toggle').setAttribute('aria-expanded', 'true');
  positionChoiceMenu('major-combobox', 'major-options');
}
function activateMajor(index) {
  if (!state.majorOptions.length) return;
  state.majorActive = (index + state.majorOptions.length) % state.majorOptions.length;
  const options = byId('major-options').querySelectorAll('[role="option"]');
  options.forEach((option, i) => {
    option.setAttribute('aria-selected', String(i === state.majorActive));
    option.setAttribute('data-active', String(i === state.majorActive));
  });
  const active = options[state.majorActive];
  byId('major-input').setAttribute('aria-activedescendant', active.id);
  active.scrollIntoView({ block: 'nearest' });
}
function chooseMajor(major) {
  state.homeMajor = null;
  byId('major-input').value = major;
  clearFieldError('major-input');
  byId('major-input').focus();
  closeMajorOptions();
}
async function api(path, body, signal) {
  let response;
  try {
    response = await fetch(path, {
      method: body === undefined ? 'GET' : 'POST', credentials: 'same-origin', signal,
      headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
      ...(body === undefined ? {} : { body: JSON.stringify(body) })
    });
  } catch {
    throw new Error('تعذر الاتصال بالموقع. تحقق من اتصالك بالإنترنت، ثم أعد المحاولة.');
  }
  let result;
  try { result = await response.json(); }
  catch { throw new Error('تعذر قراءة رد الموقع. تأكد من استمرار تشغيله ثم أعد المحاولة.'); }
  if (!response.ok) {
    const error = new Error(result.error || result.detail || 'تعذر إكمال الطلب. أعد المحاولة.');
    error.details = result.details;
    error.status = response.status;
    throw error;
  }
  return result;
}
// A learner never needs to manage the server-side session manually.
// Remember only their chosen study route in this tab, not their answers or keys.
const ROUTE_KEY = 'khudha.selected-route.v1';
function routeFromSnapshot(snapshot) {
  const session = snapshot?.session;
  if (!session) return null;
  const major = matchingMajor(session.majorSlug || session.major || '');
  if (!major || !['graduate', 'high-school', 'university'].includes(session.stage)) return null;
  return {
    stage: session.stage === 'university' ? 'university' : 'graduate',
    majorSlug: major.slug,
    trackSlug: session.stage === 'university' ? (session.trackSlug || null) : null
  };
}
function rememberStudyRoute(snapshot) {
  const route = routeFromSnapshot(snapshot);
  if (!route) return;
  try { sessionStorage.setItem(ROUTE_KEY, JSON.stringify(route)); } catch { /* Private browsing may disallow storage. */ }
}
function rememberedStudyRoute() {
  try {
    const route = JSON.parse(sessionStorage.getItem(ROUTE_KEY) || 'null');
    if (!route || !['graduate', 'university'].includes(route.stage)) return null;
    const major = matchingMajor(route.majorSlug || '');
    if (!major) return null;
    const trackSlug = route.stage === 'university' &&
      major.tracks?.some(track => track.slug === route.trackSlug) ? route.trackSlug : null;
    return { stage: route.stage, majorSlug: major.slug, trackSlug };
  } catch { return null; }
}
function studyRoute() {
  return routeFromSnapshot(state.snapshot) || rememberedStudyRoute();
}
async function recoverStudySession(route) {
  if (!route) throw new Error('يلزم اختيار المرحلة والتخصص لبدء المهمة.');
  // Only restore a route that belongs to the published catalog.
  const major = matchingMajor(route.majorSlug);
  if (!major || !['graduate', 'university'].includes(route.stage))
    throw new Error('تعذر تحديد التخصص. يُرجى اختياره من الصفحة الرئيسية.');
  let snapshot = await api('/api/session', { stage: route.stage, majorSlug: major.slug });
  if (!snapshot?.session) throw new Error('تعذر بدء تجربة جديدة. حاول تحديث الصفحة.');
  render(snapshot);
  if (route.stage === 'university' && route.trackSlug) {
    if (!major.tracks?.some(track => track.slug === route.trackSlug))
      throw new Error('المسار المحدد غير متاح.');
    snapshot = await api('/api/session/track', { trackSlug: route.trackSlug });
    render(snapshot);
  }
  return snapshot;
}
function view(name) {
  show('home-view', name === 'home'); show('experience-view', name === 'experience');
  byId('home-nav').classList.toggle('active', name === 'home');
  byId('experience-nav').classList.toggle('active', name === 'experience');
  byId('main-navigation').classList.remove('open');
  byId('nav-menu-toggle').setAttribute('aria-expanded', 'false');
  if (name === 'experience') {
    closeMajorGuide();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}
function openHomeSection(id) {
  view('home');
  byId(id).scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function exploreHomeMajor(slug) {
  if (state.busy) return;
  const major = matchingMajor(slug);
  if (!major) return;
  openHomeSection('start-section');
  if (!byId('stage').value) {
    // Remember the card only until the user chooses their education stage.
    state.homeMajor = major.name;
    byId('stage-trigger').focus();
  } else {
    updateMajorField(major.name);
    chooseMajor(major.name);
  }
}
// Render pipe-delimited datasets as actual tables, not collapsed text lines.
// This works for previously saved tasks too; it does not rewrite database content.
function asOrdersTable(value) {
  if (typeof value !== 'string' || !value.includes('\n') || !value.includes('|')) return null;
  const rows = value.trim().split(/\r?\n/).map(line => line.split('|').map(cell => cell.trim()));
  if (rows.length < 2 || !rows.every(row => row.length === 4 && /^\d+$/.test(row[0]) &&
      /^\d+$/.test(row[2]) && /^\d+$/.test(row[3]))) return null;
  const container = document.createElement('div');
  container.className = 'orders-table-scroll';
  container.setAttribute('role', 'region');
  container.setAttribute('aria-label', 'جدول بيانات الطلبات قبل التنظيف');
  container.tabIndex = 0;
  const table = document.createElement('table');
  table.className = 'orders-data-table';
  const caption = document.createElement('caption');
  caption.textContent = 'بيانات الطلبات قبل التنظيف';
  table.append(caption);
  const thead = document.createElement('thead');
  const headerRow = document.createElement('tr');
  for (const label of ['رقم الطلب', 'المنتج', 'الكمية', 'سعر الوحدة']) {
    const th = document.createElement('th'); th.scope = 'col'; th.textContent = label;
    headerRow.append(th);
  }
  thead.append(headerRow); table.append(thead);
  const tbody = document.createElement('tbody');
  for (const [order, product, amount, price] of rows) {
    const tr = document.createElement('tr');
    for (const [index, value] of [order, product, amount, price].entries()) {
      const td = document.createElement('td'); td.textContent = value;
      if (index !== 1) { td.dir = 'ltr'; td.className = 'numeric'; }
      tr.append(td);
    }
    tbody.append(tr);
  }
  table.append(tbody); container.append(table);
  return container;
}
function list(id, values) {
  byId(id).replaceChildren(...values.map(value => {
    const li = document.createElement('li');
    const table = id === 'instructions' ? asOrdersTable(value) : null;
    if (table) { li.classList.add('has-data-table'); li.append(table); }
    else li.textContent = value;
    return li;
  }));
}
function readDraft(taskId) {
  try { return localStorage.getItem('khudha.draft.' + taskId); } catch { return null; }
}
function saveDraft() {
  if (!state.taskId || state.busy || state.snapshot?.currentTask?.status === 'Completed') return false;
  try { localStorage.setItem('khudha.draft.' + state.taskId, byId('submission').value); return true; }
  catch { return false; /* The server still saves submitted attempts. */ }
}
function renderReferences(id, references) {
  byId(id).replaceChildren(...(references || []).map(reference => {
    const li = document.createElement('li'); const a = document.createElement('a');
    try {
      const url = new URL(reference.url);
      if (url.protocol !== 'https:') return li;
      a.href = url.href;
    } catch { return li; }
    a.textContent = reference.title; a.target = '_blank'; a.rel = 'noopener noreferrer';
    li.append(a); return li;
  }));
}
function renderMessages(id, messages, greeting) {
  const content = messages?.length ? messages : [{ role: 'assistant', content: greeting }];
  byId(id).replaceChildren(...content.map(message => {
    const bubble = document.createElement('div');
    bubble.className = 'message ' + (message.role === 'user' ? 'user' : 'assistant');
    const speaker = document.createElement('span'); speaker.className = 'speaker';
    speaker.textContent = message.role === 'user' ? 'أنت' : 'وكيل خُضها';
    const body = document.createElement('span'); body.textContent = message.content;
    bubble.append(speaker, body); return bubble;
  }));
  byId(id).scrollTop = byId(id).scrollHeight;
}
const discoveryExamples = {
  'computer-science': {
    title: 'خلّ المصباح يتخذ قرارًا',
    story: 'تخيّل أنك تصمّم مصباحًا ذكيًا: يشتغل عندما يكون المكان مظلمًا وتوجد حركة. جرّب تغيّر ما يعرفه المصباح.',
    first: { label: 'هل توجد حركة؟', on: 'توجد حركة', off: 'لا توجد حركة', initial: false },
    second: { label: 'كيف إضاءة المكان؟', on: 'المكان مظلم', off: 'المكان مضيء', initial: true },
    connection: 'هذا جانب من التفكير في علوم الحاسب: معلومات تدخل للنظام، وقاعدة واضحة لاتخاذ قرار، ثم نتيجة نقدر نلاحظها. جرّب تغيير معلومة واحدة، ولاحظ أثرها. التخصص يشمل أيضًا بناء التطبيقات وتنظيم البيانات وفحص الحلول.',
    question: 'في مثال المصباح الذكي، يعمل المصباح عندما يكون المكان مظلمًا وتوجد حركة. اشرح لي كيف يمثل هذا المثال المدخلات والقرار والمخرجات.'
  },
  'business-administration': {
    title: 'حوّل فكرة الرحلة إلى ترتيب واضح',
    story: 'نادي طلابي يجهّز رحلة. المكان معروف، لكن الفريق يحتاج يعرف متى يجتمع ومَن ينسّق. غيّر القرارين وشوف ما الذي اتضح للفريق.',
    first: { label: 'موعد التجمع', on: 'حددنا الموعد', off: 'لم نحدد الموعد', initial: false },
    second: { label: 'مسؤول التنسيق', on: 'حددنا المسؤول', off: 'لم نحدد المسؤول', initial: false },
    connection: 'هنا تجرّب جانبًا من إدارة الأعمال: تحويل فكرة إلى هدف وخطوات ومسؤوليات واضحة. تحديد الموعد والمسؤول يساعد الفريق على التنسيق، لكنه لا يضمن نجاح الرحلة وحده. ستتعرف أيضًا على فهم العميل والقيمة والموارد ومتابعة النتائج.',
    question: 'في مثال تنظيم رحلة طلابية، حددنا موعد التجمع ومسؤول التنسيق. اشرح لي كيف يرتبط هذا بالتخطيط والتنظيم في إدارة الأعمال.'
  }
};
function discoveryState(major) {
  const key = `${state.snapshot?.session?.id || ''}:${major.slug}`;
  if (state.discovery?.key !== key) {
    const example = discoveryExamples[major.slug];
    state.discovery = { key, first: !!example?.first.initial, second: !!example?.second.initial,
      topics: {}, lessons: {} };
  }
  return state.discovery;
}
function renderDiscoveryDemo(major) {
  const example = discoveryExamples[major.slug];
  show('discovery-demo', !!example);
  if (!example) return;
  const selected = discoveryState(major);
  text('discovery-demo-title', example.title);
  text('discovery-demo-story', example.story);
  for (const name of ['first', 'second']) {
    text(`demo-${name}-label`, example[name].label);
    text(`demo-${name}-state`, selected[name] ? example[name].on : example[name].off);
    byId(`demo-${name}`).setAttribute('aria-pressed', String(selected[name]));
  }
  const ready = selected.first && selected.second;
  byId('demo-result').classList.toggle('is-ready', ready);
  if (major.slug === 'computer-science') {
    text('demo-result-symbol', ready ? '☀' : '☾');
    text('demo-result-title', ready ? 'المصباح يشتغل' : 'المصباح مطفأ');
    text('demo-result-reason', ready ? 'الشرطان موجودان: المكان مظلم وتوجد حركة.'
      : !selected.second ? 'المكان مضيء، لذلك لا نحتاج تشغيل المصباح في هذا المثال.'
      : 'المكان مظلم، لكن لا توجد حركة. جرّب تغيّر خيار الحركة.');
  } else {
    text('demo-result-symbol', ready ? '✓' : '◇');
    text('demo-result-title', ready ? 'صار التنسيق أوضح' : 'باقي شيء يحتاج توضيح');
    text('demo-result-reason', ready ? 'عرف الفريق متى يجتمع ومَن يرجع له عند الحاجة.'
      : !selected.first && !selected.second ? 'الفريق لا يعرف موعد التجمع ولا الشخص المسؤول عن التنسيق.'
      : !selected.first ? 'المسؤول معروف، لكن الفريق ما زال يحتاج موعدًا واضحًا للتجمع.'
      : 'الموعد معروف، لكن مَن يتابع التنسيق ويجيب عن أسئلة الفريق؟');
  }
  text('demo-connection-text', example.connection);
}
function discoveryTopic(section, index, openTopics) {
  const article = document.createElement('details'); article.className = 'discovery-topic';
  article.open = Object.hasOwn(openTopics, index) ? openTopics[index] : index === 0;
  const summary = document.createElement('summary');
  const number = document.createElement('span'); number.className = 'topic-number';
  number.textContent = String(index + 1).padStart(2, '0'); number.setAttribute('aria-hidden', 'true');
  const heading = document.createElement('h3'); heading.textContent = section.title;
  const indicator = document.createElement('span'); indicator.className = 'topic-indicator';
  indicator.textContent = '+'; indicator.setAttribute('aria-hidden', 'true');
  summary.append(number, heading, indicator);
  const ul = document.createElement('ul');
  for (const item of section.items) {
    const li = document.createElement('li'); li.textContent = item; ul.append(li);
  }
  article.append(summary, ul);
  article.addEventListener('toggle', () => { openTopics[index] = article.open; });
  return article;
}
function renderLearningPlan(plan) {
  show('learning-plan-card', !!plan);
  if (!plan) return;
  text('learning-task-count', `${plan.taskCount} مهام متدرجة`);
  text('learning-plan-title', plan.lesson.title);
  text('learning-plan-goal', plan.lesson.goal);
  const lessons = state.discovery?.lessons || {};
  const openTopics = lessons[plan.experienceSlug] || (lessons[plan.experienceSlug] = {});
  byId('lesson-sections').replaceChildren(...plan.lesson.sections.map((section, index) =>
    discoveryTopic(section, index, openTopics)));
  const example = plan.lesson.example;
  text('lesson-example-title', example.title);
  text('lesson-example-scenario', example.scenario);
  list('lesson-example-steps', example.steps);
  text('lesson-example-code', example.code || '');
  show('lesson-example-code-wrap', !!example.code);
  text('lesson-example-takeaway', example.takeaway);
  byId('learning-task-outline').replaceChildren(...plan.tasks.map(task => {
    const li = document.createElement('li');
    const index = document.createElement('span'); index.className = 'learning-task-index';
    index.textContent = `الخطوة ${String(task.number)}`;
    const title = document.createElement('strong'); title.textContent = task.title;
    const deliverable = document.createElement('span'); deliverable.textContent = task.deliverable;
    li.append(index, title, deliverable); return li;
  }));
  list('learning-mechanism', plan.lesson.mechanism);
}
function renderOrientation(exploration, task) {
  const university = state.snapshot.session.stage === 'university';
  const major = exploration.major;
  const discovery = discoveryState(major);

  // University learners already know their major: show track selection only.
  // Secondary learners keep the introductory content and interactive demo.
  show('major-introduction', !university);
  if (university) show('discovery-demo', false);
  else renderDiscoveryDemo(major);

  renderLearningPlan(state.snapshot.learningPlan);
  show('learning-plan-prompt', university && !state.snapshot.learningPlan);
  text('orientation-eyebrow', 'ابدأ من الصفر، وخذ وقتك في الفهم');
  text('orientation-title', `تعرّف على ${major.name}`);
  text('major-summary', major.summary);
  text('experience-guidance', university
    ? 'تعرّف على المسارات المتاحة، ثم اختر مسارًا لتجربته عمليًا.'
    : 'تعرّف، اسأل، ثم خُض التجربة بنفسك.');
  text('explore-chat-title', university ? 'قارن بين المسارات' : 'اسأل قبل أن تبدأ');
  show('major-topics-heading', !university);
  byId('major-sections').replaceChildren(...(university ? [] : major.sections).map((section, index) =>
    discoveryTopic(section, index, discovery.topics)));
  show('tracks-section', university);
  text('tracks-help', exploration.selectedTrack
    ? 'اخترت هذا المسار. يمكنك مقارنة الخيار الآخر قبل البدء، أو متابعة الدرس وخطة المهام أدناه.'
    : exploration.canChooseTrack
      ? 'قارن بين المسارين، واسأل الوكيل عن طبيعة العمل والمهارات، ثم اختر ما تريد تجربته.'
      : 'هذا مسارك الحالي. يمكنك بدء تجربة جديدة إذا أردت استكشاف مسار آخر.');
  byId('track-options').replaceChildren(...(university ? major.tracks : []).map((track, index) => {
    const selected = exploration.selectedTrack?.slug === track.slug;
    const card = document.createElement('button');
    card.type = 'button'; card.className = 'track-card';
    card.setAttribute('aria-pressed', String(selected));
    card.setAttribute('aria-label', `اختيار مسار ${track.name}`);
    card.disabled = state.busy || !exploration.canChooseTrack;
    const top = document.createElement('span'); top.className = 'track-card-top';
    const number = document.createElement('span'); number.textContent = `0${index + 1}`;
    const status = document.createElement('span'); status.className = 'track-state';
    status.textContent = selected ? 'مسارك المحدد ✓' : exploration.canChooseTrack ? 'اختر هذا المسار' : 'مسار آخر';
    top.append(number, status);
    const name = document.createElement('strong'); name.className = 'track-name'; name.textContent = track.name;
    const description = document.createElement('span'); description.className = 'track-description'; description.textContent = track.description;
    const example = document.createElement('span'); example.className = 'track-example'; example.textContent = 'في تجربتك: ' + track.example;
    const skills = document.createElement('span'); skills.className = 'track-skills'; skills.textContent = track.skills.join(' · ');
    const fit = document.createElement('span'); fit.className = 'track-fit'; fit.textContent = track.fit;
    const illustrations = {
      'web-development': 'web-development', 'data-analysis': 'data-analysis',
      'marketing': 'marketing', 'operations': 'operations'
    };
    if (Object.hasOwn(illustrations, track.slug)) {
      const cover = document.createElement('span'); cover.className = 'track-art';
      const image = document.createElement('img');
      image.src = `/assets/khudha/${illustrations[track.slug]}.svg`;
      image.alt = ''; image.setAttribute('aria-hidden', 'true');
      cover.append(image); card.append(cover);
    }
    card.append(top, name, description, example, skills, fit);
    card.addEventListener('click', () => selectTrack(track.slug));
    return card;
  }));
  text('orientation-next-title', task ? 'تجربتك محفوظة وبانتظارك' : university
    ? exploration.selectedTrack ? `مسارك: ${exploration.selectedTrack.name}` : 'اختر مسارك بعد أن تتعرف عليه'
    : 'فهمت الفكرة؟ خُض أول تجربة');
  text('orientation-next-description', task ? 'ارجع إلى مهمتك الحالية وتابع من حيث توقفت.' : university
    ? exploration.selectedTrack ? 'جاهز؟ نبدأ بمهمة عملية تمهيدية في المسار الذي اخترته.' : 'يمكنك سؤال الوكيل عن الفروق قبل الاختيار.'
    : 'اسأل الوكيل عن أي نقطة جديدة عليك، ثم ابدأ مهمة مبسطة دون الحاجة إلى تثبيت برامج.');
  text('orientation-generate-button', task ? 'متابعة المهام ←' : university
    ? exploration.selectedTrack ? 'ابدأ المهمة الأولى ←' : 'اختر مسارًا للمتابعة'
    : 'فهمت الآلية، جهّز مهمتي الأولى ←');
  text('explore-chat-subtitle', university ? 'اسأل عن المسارات والفروق بينها' : 'نفهم التخصص معك، خطوة بخطوة');
  byId('explore-question').placeholder = university ? 'وش الفرق بين المسارين؟ وكيف أختار تجربتي؟' : 'اسأل عن التخصص أو عن مصطلح جديد عليك…';
  renderMessages('explore-messages', exploration.messages, university
    ? `أهلاً بك في استكشاف مسارات ${major.name}. اسأل عن طبيعة العمل أو الفروق بين الخيارين، ثم اختر المسار الذي تود تجربته بنفسك.`
    : `أهلاً بك في ${major.name}. لا تحتاج معرفة سابقة؛ اسأل عن أي نقطة في التعريف وسأشرحها لك بمثال بسيط قبل أن تبدأ مهمتك.`);
  renderReferences('exploration-references', exploration.references);
}
function render(snapshot) {
  state.snapshot = snapshot;
  rememberStudyRoute(snapshot);
  const session = snapshot.session;
  show('experience-nav', !!session); show('resume-banner', !!session);
  if (!session) { state.sessionId = null; state.taskId = null; view('home'); return; }
  if (state.sessionId !== session.id) {
    state.sessionId = session.id;
    state.orientationOpen = !snapshot.currentTask;
    byId('explore-question').value = '';
    clearFieldError('explore-question');
  }
  const task = snapshot.currentTask;
  const repair = !!snapshot.routingIssue;
  const exploring = !repair && !!snapshot.exploration && (state.orientationOpen || !task);
  show('routing-repair', repair);
  text('routing-repair-message', snapshot.routingIssue || '');
  show('orientation-workspace', exploring); show('task-experience', !exploring);
  if (repair) show('task-experience', false);
  show('back-to-overview', !!snapshot.exploration && !!task && !exploring);
  text('resume-description', `${session.major ? session.major + ' · ' : ''}${snapshot.exploration?.selectedTrack?.name || session.field?.name || 'استكشاف المسارات'} · ${snapshot.progress.completed} مهام مكتملة`);
  text('field-title', exploring
    ? session.stage === 'university' ? (session.field?.name || `مسارات ${session.major}`) : session.major
    : session.field?.name || session.major);
  text('student-label', `تجربتك العملية · ${session.stageLabel}`);
  text('experience-guidance', session.stage === 'university'
    ? 'اختر مسارًا من تخصصك، ثم خُض تجربة عملية فيه.'
    : 'تعرّف، اسأل، ثم خُض التجربة بنفسك.');
  text('profile-major', session.major ? `${session.stage === 'university' ? 'التخصص' : 'التخصص الذي تستكشفه'}: ${session.major}` : '');
  show('profile-major', !!session.major);
  text('field-overview', session.field?.overview || snapshot.exploration?.major.summary || '');
  text('completed-count', snapshot.progress.completed);
  text('progress-caption', `مكتملة من ${snapshot.progress.total || snapshot.learningPlan?.taskCount || 3}`);
  byId('experience-progress').max = snapshot.progress.total || snapshot.learningPlan?.taskCount || 3;
  byId('experience-progress').value = snapshot.progress.completed;
  byId('experience-progress').setAttribute('aria-valuetext', `${snapshot.progress.completed} مهام مكتملة من ${byId('experience-progress').max}`);
  byId('stage').value = session.stage === 'high-school' ? 'graduate' : session.stage;
  updateMajorField(session.major ?? '');
  if (repair) {
    text('field-title', session.major || 'تجربتك');
    text('resume-description', `${session.major || 'تجربة سابقة'} · تحتاج بدء التجربة الصحيحة`);
    show('back-to-overview', false);
    state.taskId = null; state.lastAttempt = null; syncButtons(); return;
  }
  if (snapshot.exploration) renderOrientation(snapshot.exploration, task);
  renderReferences('references', snapshot.references);
  const robotTask = !!task && session.field?.slug === 'cs-foundations' && task.number === 1 && task.content?.title === 'وجّه روبوت التوصيل';
  const detectiveTask = !!task && session.field?.slug === 'cs-foundations' && task.number === 2;
  const pythonTask = !!task && session.field?.slug === 'cs-foundations' && task.number === 3;
  show('robot-lab', robotTask);
  show('detective-lab', detectiveTask);
  show('python-lab', pythonTask);
  byId('submission-card').classList.toggle('is-detective', detectiveTask);
  byId('submission-card').classList.toggle('is-python', pythonTask);
  if (!robotTask) window.KhudhaRobotMaze?.deactivate();
  if (!detectiveTask) window.KhudhaDetective?.deactivate();
  if (!pythonTask) window.KhudhaPythonIntro?.deactivate();
  text('submission-help', pythonTask ? 'عدّل كود Python هنا، ثم اضغط «شغّل البرنامج» في البطاقة أعلاه لتشاهد النتيجة.'
    : detectiveTask ? 'املأ تقرير التحقيق الموجود أعلاه، ثم أرسل النتيجة للمراجعة.'
    : robotTask ? 'اكتب أوامر الخوارزمية بالعربية، سطرًا بسطر، ثم اضغط «تنفيذ الخوارزمية» أعلى المحرر.' : 'اكتب محاولتك هنا، واستخدم بيانات خيالية.');
  const code = snapshot.inputKind === 'code' || session.field?.slug === 'web-development';
  text('submission-kind', pythonTask ? 'محرر Python' : detectiveTask ? 'تقرير التحقيق' : robotTask ? 'محرر الخوارزمية' : code ? 'الكود كنص' : 'محاولتك كنص');
  byId('submission').dir = pythonTask || code ? 'ltr' : robotTask ? 'rtl' : 'auto';
  byId('submission').placeholder = pythonTask ? 'name = "اسمك هنا"\nprint("مرحبًا يا " + name)' : robotTask ? 'ابدأ\n[الاتجاه] [عدد الخانات]\n...\nانتهى' : code ? 'اكتب كود HTML هنا…' : 'اكتب محاولتك وخطوات تفكيرك هنا…';
  byId('submission').classList.toggle('text-submission', !code && !robotTask && !pythonTask);
  byId('submission').classList.toggle('robot-code-input', robotTask);
  byId('robot-editor').classList.toggle('is-robot', robotTask);
  byId('robot-editor').classList.toggle('is-python', pythonTask);
  if (robotTask || pythonTask) byId('submission').setAttribute('wrap', 'off');
  else byId('submission').removeAttribute('wrap');
  show('empty-task', !task); show('workspace', !!task);
  for (const id of ['step-intro', 'step-task', 'step-review', 'step-next'])
    byId(id).classList.remove('current', 'done');
  byId('step-intro').classList.add(task ? 'done' : 'current');
  if (!task) { state.taskId = null; syncButtons(); return; }

  const changed = state.taskId !== task.id;
  if (changed) { clearFieldError('submission'); clearFieldError('question'); }
  state.taskId = task.id;
  const content = task.content;
  text('task-number', `المهمة ${String(task.number)} من ${snapshot.progress.total || snapshot.learningPlan?.taskCount || 3}`);
  text('task-title', content.title);
  text('task-source', content.source === 'prepared' ? 'مهمة من خطة تجربتك' : content.source === 'template' ? 'مهمة وتلميح محضّران' : content.source === 'guided' ? 'مهمة محضّرة بتلميح الوكيل' : 'جهّزها الوكيل لك');
  show('fallback-note', content.source === 'template');
  list('instructions', content.instructions);
  list('criteria', content.criteria);
  text('deliverable', content.deliverable); text('starter-hint', content.hint);

  const attempt = snapshot.latestAttempt;
  state.lastAttempt = attempt ? { id: attempt.id, submission: attempt.submission, status: attempt.status } : null;
  const accepted = task.status === 'Completed' && attempt?.status === 'Reviewed' && attempt.review?.completed;
  if (accepted) {
    // The visible answer must be the exact submission associated with this review.
    byId('submission').value = attempt.submission;
    try { localStorage.setItem('khudha.draft.' + task.id, attempt.submission); } catch { }
    text('draft-status', 'هذه الإجابة المحفوظة التي تمت مراجعتها وقبولها.');
    if (changed) byId('question').value = '';
  } else if (changed) {
    // Older saved tasks may include a previous written answer as starterCode.
    // Keep real drafts/attempts, and only prefill code for the cumulative web tasks.
    byId('submission').value = readDraft(task.id) ?? attempt?.submission ?? (pythonTask ? window.KhudhaPythonIntro?.starterCode : code ? content.starterCode : '') ?? '';
    byId('question').value = '';
    text('draft-status', 'تُحفظ المسودة في هذا المتصفح.');
  }
  if (robotTask) window.KhudhaRobotMaze?.mount(task.id, byId('submission').value);
  if (detectiveTask) window.KhudhaDetective?.mount(task.id, byId('submission').value);
  if (pythonTask) window.KhudhaPythonIntro?.mount(task.id);
  // An earlier server review must never be presented as feedback on an edited draft.
  const attemptMatchesDraft = !!attempt && attempt.submission.trim() === byId('submission').value.trim();
  const pending = attemptMatchesDraft && ['Pending', 'Failed'].includes(attempt.status);
  show('saved-status', attemptMatchesDraft);
  text('saved-status', pending ? 'محاولتك محفوظة. يمكنك إعادة طلب المراجعة.' : 'تم حفظ محاولتك ومراجعتها.');
  text('review-button', pending ? 'إعادة المراجعة ←' : task.status === 'Completed' ? 'اكتملت المهمة ✓' : 'راجع محاولتي ←');

  const review = attemptMatchesDraft ? attempt.review : null;
  if (robotTask && review) window.KhudhaRobotMaze?.highlightFromReview(review);
  byId('review-card').classList.toggle('review-complete', !!review?.completed);
  show('review-card', !!review);
  show('next-card', task.status === 'Completed' && !snapshot.experienceComplete);
  show('course-complete-card', !!snapshot.experienceComplete);
  byId('step-task').classList.add(review ? 'done' : 'current');
  if (review) {
    text('review-status', review.completed ? 'حققت معايير المهمة ✓' : 'خطوة أخرى وتوصل');
    list('strengths', review.strengths); list('improvements', review.improvements);
    show('strengths-section', review.strengths.length > 0);
    show('improvements-section', review.improvements.length > 0);
    text('review-hint', review.hint);
    byId('step-review').classList.add(review.completed ? 'done' : 'current');
  }
  if (task.status === 'Completed') byId('step-next').classList.add('current');

  const history = (snapshot.history || []).map(item => {
    const li = document.createElement('li');
    const label = document.createElement('span'); const status = document.createElement('span');
    label.textContent = `${item.number}. ${item.title}`;
    status.textContent = item.status === 'Completed' ? 'مكتملة ✓' : 'قيد التجربة';
    status.classList.toggle('complete', item.status === 'Completed');
    li.append(label, status); return li;
  });
  byId('history').replaceChildren(...history);
  renderMessages('messages', snapshot.messages, 'أنا معك في هذه المهمة. اسأل عن خطوة غير واضحة، وسأساعدك بشرح أو تلميح لتخوض المحاولة بنفسك.');
  syncButtons();
}

byId('home-nav').addEventListener('click', () => view('home'));
for (const name of ['first', 'second']) byId(`demo-${name}`).addEventListener('click', () => {
  const major = state.snapshot?.exploration?.major;
  if (!major || !discoveryExamples[major.slug]) return;
  const selected = discoveryState(major);
  selected[name] = !selected[name];
  renderDiscoveryDemo(major);
});
byId('demo-ask').addEventListener('click', () => {
  const example = discoveryExamples[state.snapshot?.exploration?.major?.slug];
  if (state.busy || !example) return;
  if (!byId('explore-question').value.trim()) {
    byId('explore-question').value = example.question;
    clearFieldError('explore-question');
  }
  byId('explore-question').focus();
  byId('explore-question').scrollIntoView({ behavior: 'smooth', block: 'center' });
});
byId('brand-home').addEventListener('click', () => view('home'));
byId('footer-home').addEventListener('click', () => { view('home'); window.scrollTo({ top: 0, behavior: 'smooth' }); });
byId('nav-explore').addEventListener('click', () => openHomeSection('home-majors'));
byId('nav-how').addEventListener('click', () => openHomeSection('how'));
byId('footer-how').addEventListener('click', () => openHomeSection('how'));
for (const id of ['nav-start', 'footer-start'])
  byId(id).addEventListener('click', () => {
    openHomeSection('start-section');
    if (!state.busy) byId(byId('stage').value ? 'major-input' : 'stage-trigger').focus();
  });
byId('nav-menu-toggle').addEventListener('click', () => {
  const open = byId('nav-menu-toggle').getAttribute('aria-expanded') !== 'true';
  byId('nav-menu-toggle').setAttribute('aria-expanded', String(open));
  byId('main-navigation').classList.toggle('open', open);
});
for (const id of ['main-navigation', 'nav-menu-toggle'])
  byId(id).addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      byId('main-navigation').classList.remove('open');
      byId('nav-menu-toggle').setAttribute('aria-expanded', 'false');
      byId('nav-menu-toggle').focus();
    }
  });
byId('home-major-cs').addEventListener('click', () => exploreHomeMajor('computer-science'));
byId('home-major-business').addEventListener('click', () => exploreHomeMajor('business-administration'));
byId('experience-nav').addEventListener('click', () => view('experience'));
byId('resume-button').addEventListener('click', () => view('experience'));
byId('new-experience').addEventListener('click', () => { view('home'); byId('stage-trigger').focus(); });
byId('finish-experience').addEventListener('click', () => { view('home'); byId('stage-trigger').focus(); });
byId('repair-session-button').addEventListener('click', async () => {
  if (state.busy) return;
  const session = state.snapshot?.session;
  const major = matchingMajor(session?.majorSlug || session?.major || '');
  if (!major) { view('home'); byId('stage-trigger').focus(); return; }
  notice(); busy(true, 'نبدأ تجربة جديدة تطابق تخصصك…');
  try {
    render(await api('/api/session', { stage: session.stage === 'university' ? 'university' : 'graduate', majorSlug: major.slug }));
    view('experience');
  } catch (error) { notice(error.message); }
  finally { busy(false); }
});
byId('back-to-overview').addEventListener('click', () => {
  saveDraft(); state.orientationOpen = true; render(state.snapshot); view('experience');
});
function clearMajorRecommendation() {
  state.majorGuideRequest?.abort();
  state.majorGuideRequest = null;
  state.recommendedMajor = null;
  text('major-guide-status', '');
  show('major-guide-result', false);
  syncButtons();
}

function hideMajorGuideFollowUp() {
  const followUp = byId('major-guide-follow-up');
  followUp.hidden = true;
  followUp.disabled = true;
  for (const input of followUp.querySelectorAll('input')) input.checked = false;
}

function closeMajorGuide() {
  hideMajorGuideFollowUp();
  show('major-guide-form', false);
  byId('major-guide-toggle').setAttribute('aria-expanded', 'false');
  byId('major-guide-form').reset();
  clearMajorRecommendation();
}

byId('major-guide-toggle').addEventListener('click', () => {
  if (!byId('major-guide-form').hidden) {
    closeMajorGuide();
    return;
  }
  closeMajorOptions();
  show('major-guide-form', true);
  byId('major-guide-toggle').setAttribute('aria-expanded', 'true');
  byId('major-guide-form').querySelector('input').focus();
});

byId('major-guide-form').addEventListener('change', event => {
  if (!byId('major-guide-follow-up').contains(event.target)) hideMajorGuideFollowUp();
  clearMajorRecommendation();
});
byId('major-guide-form').addEventListener('submit', async event => {
  event.preventDefault();
  const form = event.currentTarget;
  if (state.busy || state.majorGuideRequest || state.recommendedMajor || form.hidden ||
      byId('stage').value !== 'graduate') return;
  const answers = Object.fromEntries(new FormData(form));
  const request = new AbortController();
  state.majorGuideRequest = request;
  text('major-guide-status', 'جارٍ إعداد الاقتراح…');
  syncButtons();
  try {
    const result = await api('/api/major-recommendation', answers, request.signal);
    if (state.majorGuideRequest !== request) return;
    if (result.needsFollowUp === true && !answers.firstTry && !answers.curiosity) {
      const followUp = byId('major-guide-follow-up');
      followUp.disabled = false;
      followUp.hidden = false;
      text('major-guide-status', 'أجب عن السؤالين الإضافيين لمساعدتنا في اقتراح نقطة بداية.');
      followUp.querySelector('input').focus();
      return;
    }
    const major = state.catalog.find(option => option.slug === result.majorSlug);
    if (!major || typeof result.reason !== 'string' || !result.reason.trim())
      throw new Error('تعذر عرض الاقتراح الآن. اختر التخصص مباشرة أو أعد المحاولة.');
    state.recommendedMajor = major;
    text('major-guide-name', `جرّب أولًا: ${major.name}`);
    text('major-guide-reason', result.reason);
    show('major-guide-result', true);
    text('major-guide-status', 'الاقتراح جاهز.');
  } catch (error) {
    if (state.majorGuideRequest === request) text('major-guide-status', error.message);
  } finally {
    if (state.majorGuideRequest === request) {
      state.majorGuideRequest = null;
      syncButtons();
    }
  }
});

byId('major-guide-use').addEventListener('click', () => {
  const major = state.recommendedMajor;
  if (!major || state.busy || byId('stage').value !== 'graduate') return;
  closeMajorGuide();
  chooseMajor(major.name);
  byId('start-button').focus();
});

byId('stage').addEventListener('change', applyStageChange);
byId('stage-trigger').addEventListener('click', () => {
  if (byId('stage-options').hidden) openStageOptions();
  else closeStageOptions();
});
byId('stage-trigger').addEventListener('keydown', event => {
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault();
    if (byId('stage-options').hidden) {
      openStageOptions();
      if (event.key === 'ArrowUp' && !byId('stage').value) activateStage(educationStages.length - 1);
    } else activateStage(state.stageActive + (event.key === 'ArrowDown' ? 1 : -1));
  } else if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    if (byId('stage-options').hidden) openStageOptions();
    else if (state.stageActive >= 0) chooseStage(educationStages[state.stageActive].value);
  } else if (event.key === 'Home' || event.key === 'End') {
    event.preventDefault();
    if (byId('stage-options').hidden) openStageOptions();
    activateStage(event.key === 'Home' ? 0 : educationStages.length - 1);
  } else if (event.key === 'Escape' || event.key === 'Tab') {
    if (event.key === 'Escape' && !byId('stage-options').hidden) event.preventDefault();
    closeStageOptions();
  }
});
byId('stage-options').addEventListener('pointerdown', event => event.preventDefault());
byId('stage-combobox').addEventListener('focusout', event => {
  if (!byId('stage-combobox').contains(event.relatedTarget)) closeStageOptions();
});
function repositionChoiceMenus() {
  if (!byId('stage-options').hidden) positionChoiceMenu('stage-combobox', 'stage-options');
  if (!byId('major-options').hidden) positionChoiceMenu('major-combobox', 'major-options');
}
window.addEventListener('resize', repositionChoiceMenus);
window.visualViewport?.addEventListener('resize', repositionChoiceMenus);
byId('major-input').addEventListener('focus', () => openMajorOptions());
byId('major-input').addEventListener('click', () => openMajorOptions());
byId('major-input').addEventListener('input', () => {
  clearFieldError('major-input');
  openMajorOptions(true);
});
byId('major-input').addEventListener('keydown', event => {
  if (event.isComposing) return;
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault();
    if (byId('major-options').hidden) openMajorOptions();
    const index = state.majorActive === -1
      ? (event.key === 'ArrowDown' ? 0 : state.majorOptions.length - 1)
      : state.majorActive + (event.key === 'ArrowDown' ? 1 : -1);
    activateMajor(index);
  } else if (event.key === 'Enter' && !byId('major-options').hidden) {
    event.preventDefault();
    if (state.majorActive >= 0) chooseMajor(state.majorOptions[state.majorActive].name);
    else closeMajorOptions();
  } else if (event.key === 'Escape') {
    if (!byId('major-options').hidden) event.preventDefault();
    closeMajorOptions();
  } else if (event.key === 'Tab') closeMajorOptions();
});
byId('major-toggle').addEventListener('click', () => {
  if (!byId('major-options').hidden) closeMajorOptions();
  else { byId('major-input').focus(); openMajorOptions(); }
});
byId('major-options').addEventListener('pointerdown', event => event.preventDefault());
byId('major-combobox').addEventListener('focusout', event => {
  if (!byId('major-combobox').contains(event.relatedTarget)) closeMajorOptions();
});
document.addEventListener('pointerdown', event => {
  if (!byId('stage-combobox').contains(event.target)) closeStageOptions();
  if (!byId('major-combobox').contains(event.target)) closeMajorOptions();
});
for (const id of ['question', 'explore-question'])
  byId(id).addEventListener('input', () => clearFieldError(id));
byId('submission').addEventListener('input', () => {
  clearFieldError('submission');
  if (!byId('robot-lab').hidden) window.KhudhaRobotMaze?.onEdit();
  if (!byId('python-lab').hidden) window.KhudhaPythonIntro?.onEdit();
  const saved = saveDraft();
  // The currently displayed feedback belongs to a saved submission, not live edits.
  const reviewed = state.snapshot?.latestAttempt;
  const editedSinceReview = !!reviewed && reviewed.submission.trim() !== byId('submission').value.trim();
  if (editedSinceReview) {
    show('review-card', false);
    show('saved-status', false);
    byId('step-review').classList.remove('current', 'done');
    byId('step-task').classList.add('current');
  }
  if (!byId('submission').readOnly)
    text('draft-status', !saved ? 'تعذر الحفظ المحلي؛ انسخ مسودتك احتياطياً قبل مغادرة الصفحة.'
      : editedSinceReview ? 'هذه مسودة معدّلة؛ الملاحظات القديمة تخص محاولة سابقة. اضغط «راجع محاولتي» لتقييم النص الحالي.'
      : 'مسودتك محفوظة في هذا المتصفح.');
});

byId('start-form').addEventListener('submit', async event => {
  event.preventDefault(); if (state.busy) return;
  if (!validateField('stage')) return;
  if (!educationStages.some(option => option.value === byId('stage').value)) {
    fieldError('stage', 'اختر إحدى المرحلتين من القائمة عشان نكمل.'); return;
  }
  if (!validateField('major-input')) return;
  const major = matchingMajor(byId('major-input').value);
  if (!major) {
    fieldError('major-input', 'اختر تخصصًا من الاقتراحات المتاحة للمتابعة.');
    return;
  }
  if (state.snapshot?.session && !window.confirm('بدء تجربة جديدة سيغيّر التجربة التي تتابعها في هذا المتصفح. هل تريد المتابعة؟')) return;
  notice(); busy(true, 'نجهّز مساحة تجربتك…');
  try {
    const snapshot = await api('/api/session', { stage: byId('stage').value, majorSlug: major.slug });
    render(snapshot); view('experience');
  } catch (error) { notice(error.message); }
  finally { busy(false); }
});

async function generate() {
  if (state.busy || state.snapshot?.routingIssue || state.snapshot?.experienceComplete) return;
  const originalRoute = studyRoute();
  notice(); saveDraft(); busy(true, 'نجهّز المهمة من خطة تجربتك…');
  try {
    if (!state.snapshot?.session) await recoverStudySession(originalRoute);
    const prepare = () => api('/api/tasks', { lessonSlug: state.snapshot?.learningPlan?.experienceSlug });
    let snapshot;
    try {
      snapshot = await prepare();
    } catch (error) {
      if (error.status !== 401 || !originalRoute) throw error;
      // A hosting restart may invalidate the protected cookie while the learner
      // is still reading. Start a new anonymous session invisibly and retry once.
      await recoverStudySession(originalRoute);
      try { snapshot = await prepare(); }
      catch (retryError) {
        if (retryError.status === 401)
          throw new Error('تعذر حفظ جلسة التعلم في المتصفح. تأكد من السماح بملفات تعريف الارتباط لهذا الموقع ثم حدّث الصفحة.');
        throw retryError;
      }
    }
    state.orientationOpen = false;
    render(snapshot); view('experience');
  }
  catch (error) { notice(error.message); }
  finally { busy(false); }
}
byId('generate-button').addEventListener('click', generate);
byId('next-button').addEventListener('click', generate);
byId('orientation-generate-button').addEventListener('click', () => {
  if (state.busy) return;
  if (state.snapshot?.currentTask) {
    state.orientationOpen = false; render(state.snapshot); view('experience');
  } else generate();
});

async function selectTrack(trackSlug) {
  if (state.busy || !state.snapshot?.exploration?.canChooseTrack) return;
  notice(); busy(true, 'نحفظ المسار الذي اخترته…');
  try {
    render(await api('/api/session/track', { trackSlug }));
    byId('learning-plan-card').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  catch (error) { notice(error.message); }
  finally { busy(false); }
}

byId('explore-question-form').addEventListener('submit', async event => {
  event.preventDefault();
  if (state.busy || !state.snapshot?.exploration) return;
  if (!validateField('explore-question')) return;
  const question = byId('explore-question').value.trim();
  notice(); busy(true, state.snapshot.session.stage === 'university' ? 'الوكيل يوضح لك المسارات…' : 'الوكيل يوضح لك التخصص…');
  try {
    render(await api('/api/session/chat', { question }));
    byId('explore-question').value = '';
  } catch (error) {
    notice(error.message);
    try { render(await api('/api/session')); } catch { }
  } finally { busy(false); }
});

window.KhudhaRobotMaze?.init();
window.KhudhaDetective?.init();
window.KhudhaPythonIntro?.init();

byId('attempt-form').addEventListener('submit', async event => {
  event.preventDefault();
  if (state.busy || !state.taskId || state.snapshot?.currentTask?.status !== 'Active') return;
  if (!byId('detective-lab').hidden) {
    const feedback = window.KhudhaDetective?.validate();
    if (feedback) { notice(feedback); return; }
  }
  if (!validateField('submission')) return;
  const submission = byId('submission').value.trim();
  const existing = state.lastAttempt;
  const requestId = existing && existing.submission === submission && ['Pending', 'Failed'].includes(existing.status)
    ? existing.id : createRequestId();
  state.lastAttempt = { id: requestId, submission, status: 'Pending' };
  saveDraft(); notice(); busy(true, 'نحفظ محاولتك، والوكيل يراجعها وفق المعايير…');
  try {
    render(await api(`/api/tasks/${state.taskId}/attempts`, { requestId, submission }));
    byId('review-card').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  } catch (error) {
    if (error.details?.attemptId) state.lastAttempt.id = error.details.attemptId;
    notice(error.message);
    try { render(await api('/api/session')); } catch { /* Keep the local draft if the server is unavailable. */ }
  } finally { busy(false); }
});

byId('question-form').addEventListener('submit', async event => {
  event.preventDefault(); if (state.busy || !state.taskId) return;
  if (!validateField('question')) return;
  const question = byId('question').value.trim();
  notice(); busy(true, 'الوكيل يفكّر معك في الخطوة التالية…');
  try {
    render(await api(`/api/tasks/${state.taskId}/hint`, { question, draft: byId('submission').value }));
    byId('question').value = '';
  } catch (error) {
    notice(error.message);
    try { render(await api('/api/session')); } catch { }
  } finally { busy(false); }
});

async function boot() {
  busy(true, 'نجهّز تجربتك…'); notice();
  try {
    state.catalog = await api('/api/catalog');
    updateMajorField();
    if (state.catalog.length !== 2) throw new Error('تعذر تجهيز التخصصين. تأكد من اتصال قاعدة البيانات ثم أعد التحميل.');
    let snapshot = await api('/api/session');
    // If the host restarted or the anonymous cookie expired, keep the selected
    // journey available without asking the learner to choose the major twice.
    if (!snapshot.session && rememberedStudyRoute()) {
      snapshot = await recoverStudySession(rememberedStudyRoute());
    } else render(snapshot);
    if (snapshot.session) view('experience');
  } catch (error) { notice(error.message); }
  finally { busy(false); }
}
boot();
