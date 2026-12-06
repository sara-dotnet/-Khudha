
'use strict';
const byId = id => document.getElementById(id);
const nativeHomeChoiceMedia = window.matchMedia('(pointer: coarse)');
const state = { catalog: [], snapshot: null, sessionId: null, taskId: null, busy: false,
  lastAttempt: null, majorOptions: [], majorActive: -1, stageActive: -1, orientationOpen: true, homeMajor: null };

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
const text = (id, value) => { byId(id).textContent = displayCopy(value); };
function notice(message = '') { text('notice', message); show('notice', !!message); }
function busy(value, label = '') {
  state.busy = value;
  text('working-text', label);
  show('working', value);
  syncButtons();
}
function syncButtons() {
  for (const id of ['start-button', 'generate-button', 'ask-button', 'repair-session-button', 'finish-experience'])
    byId(id).disabled = state.busy;
  const task = state.snapshot?.currentTask;
  byId('review-button').disabled = state.busy || task?.status === 'Completed';
  state.studio?.setLocked(state.busy || task?.status === 'Completed');
  byId('python-run').disabled = state.busy || task?.status === 'Completed' || byId('python-lab').hidden;
  byId('next-button').disabled = state.busy || task?.status !== 'Completed' || !!state.snapshot?.experienceComplete;
  byId('submission').readOnly = state.busy || task?.status === 'Completed';
  window.KhudhaRobotMaze?.setLocked(state.busy || task?.status === 'Completed');
  window.KhudhaDetective?.setLocked(state.busy || task?.status === 'Completed');
  byId('question').readOnly = state.busy;
  byId('stage').disabled = state.busy;
  byId('stage-trigger').disabled = state.busy;
  byId('stage-select').disabled = state.busy;
  byId('major-input').disabled = state.busy || !byId('stage').value;
  byId('major-toggle').disabled = byId('major-input').disabled;
  byId('major-select').disabled = byId('major-input').disabled || !state.catalog.length;
  byId('start-button').disabled = state.busy || !state.catalog.length;
  for (const id of ['home-major-cs', 'home-major-business','home-major-graphic','home-major-arch'])
    byId(id).disabled = state.busy || !state.catalog.length;
  byId('orientation-generate-button').disabled = state.busy || !state.snapshot?.exploration?.canGenerate || !state.snapshot?.learningPlan;
  byId('orientation-ask-button').disabled = state.busy || !state.snapshot?.exploration;
  if (state.snapshot?.routingIssue) {
    for (const id of ['generate-button', 'review-button', 'next-button', 'ask-button', 'orientation-generate-button'])
      byId(id).disabled = true;
  }
  for (const card of byId('track-options').children)
    card.disabled = state.busy || !state.snapshot?.exploration?.canChooseTrack;
  if (state.busy) closeStageOptions();
  if (byId('major-input').disabled) closeMajorOptions();
}
function fieldControl(id) {
  if (id === 'stage') return byId(nativeHomeChoiceMedia.matches ? 'stage-select' : 'stage-trigger');
  if (id === 'major-input' && nativeHomeChoiceMedia.matches) return byId('major-select');
  return byId(id);
}
function clearFieldError(id) {
  byId(id).setCustomValidity('');
  fieldControl(id).removeAttribute('aria-invalid');
  text(`${id}-error`, '');
  show(`${id}-error`, false);
}
function fieldError(id, message) {
  const control = fieldControl(id);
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
    'major-input': nativeHomeChoiceMedia.matches
      ? 'اختر تخصصًا من القائمة للمتابعة.'
      : 'حدد التخصص من القائمة، أو اكتب اسمه عشان نبدأ.',
    submission: 'اكتب إجابتك على المهمة أولًا، ثم أرسلها للمراجعة.',
    question: 'اكتب سؤالًا عن الخطوة التي تحتاج مساعدة فيها.'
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
  text('stage-label', selected?.value === 'university' ? 'جامعي أو خريج جامعة'
    : selected ? 'ثانوي أو خريج ثانوي' : 'اختر مرحلتك');
  byId('stage-trigger').setAttribute('data-placeholder', String(!selected));
  byId('stage-select').value = selected?.value ?? '';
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
  if (!nativeHomeChoiceMedia.matches) byId('stage-trigger').focus();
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

function updateHomeChoiceControls() {
  const native = nativeHomeChoiceMedia.matches;
  closeStageOptions();
  closeMajorOptions();
  show('stage-combobox', !native);
  show('stage-select', native);
  byId('stage-heading').htmlFor = fieldControl('stage').id;
  show('major-combobox', !native);
  show('major-select', native);
  byId('major-label').htmlFor = native ? 'major-select' : 'major-input';
  for (const id of ['stage', 'major-input']) clearFieldError(id);
  byId(native ? 'stage-trigger' : 'stage-select').removeAttribute('aria-invalid');
  byId(native ? 'major-input' : 'major-select').removeAttribute('aria-invalid');
  syncStageChoice();
  syncNativeMajor();
}
function syncNativeMajor() {
  byId('major-select').value = matchingMajor(byId('major-input').value)?.slug ?? '';
}
function updateMajorField(preferred = '') {
  const stage = byId('stage').value;
  syncStageChoice();
  text('major-label', stage === 'university' ? 'تخصصك الجامعي' : 'التخصص');
  byId('major-input').placeholder = stage === 'graduate' ? 'حدد التخصص' : stage === 'university' ? 'حدد تخصصك' : 'اختر مرحلتك أولاً';
  byId('major-input').value = preferred;
  byId('major-select').options[0].textContent = stage ? 'اختر التخصص' : 'اختر مرحلتك أولاً';
  syncNativeMajor();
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
    const option = document.createElement('button');
    option.type = 'button';
    option.id = `major-option-${index}`;
    option.className = 'major-option choice-option';
    option.setAttribute('role', 'option');
    const chosen = matchingMajor(input.value)?.slug === major.slug;
    option.setAttribute('aria-selected', String(chosen));
    option.setAttribute('data-chosen', String(chosen));
    option.textContent = major.name;
    option.addEventListener('click', () => {
      chooseMajor(major.name);
      byId('major-toggle').focus({ preventScroll: true });
    });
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
  syncNativeMajor();
  clearFieldError('major-input');
  closeMajorOptions();
}
async function api(path, body) {
  let response;
  try {
    response = await fetch(path, {
      method: body === undefined ? 'GET' : 'POST', credentials: 'same-origin',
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
    throw error;
  }
  return result;
}
function scrollPage(target, options = {}) {
  if (window.KhudhaMotion) { window.KhudhaMotion.scrollTo(target, options); return; }
  const behavior = 'instant';
  if (typeof target === 'number') window.scrollTo({ top: target, behavior });
  else target.scrollIntoView({ block: options.block || 'start', behavior });
}
function view(name) {
  show('home-view', name === 'home');
  show('experience-view', name === 'experience' && Boolean(state.snapshot?.session));
  show('experience-empty', name === 'experience' && !state.snapshot?.session);
  byId('home-nav').classList.toggle('active', name === 'home');
  byId('experience-nav').classList.toggle('active', name === 'experience');
  byId('main-navigation').classList.remove('open');
  byId('nav-menu-toggle').setAttribute('aria-expanded', 'false');
  if (name === 'experience') scrollPage(0);
}
function openHomeSection(id) {
  view('home');
  scrollPage(byId(id));
}
function exploreHomeMajor(slug) {
  if (state.busy) return;
  const major = matchingMajor(slug);
  if (!major) return;
  openHomeSection('start-section');
  if (!byId('stage').value) {
    // Remember the card only until the user chooses their education stage.
    state.homeMajor = major.name;
    fieldControl('stage').focus();
  } else {
    updateMajorField(major.name);
    chooseMajor(major.name);
  }
}
function displayCopy(value) {
  const commands = {'غيّري':'غيّر','اضغطي':'اضغط','شغّلي':'شغّل','اكتبي':'اكتب','أضيفي':'أضف','حددي':'حدد','استخدمي':'استخدم','راجعي':'راجع'};
  return String(value ?? '').replace(/[٠-٩]/g, digit => String(digit.charCodeAt(0)-1632))
    .replace(/غيّري|اضغطي|شغّلي|اكتبي|أضيفي|حددي|استخدمي|راجعي/g, word => commands[word])
    .replace(/(?:وكيل|مساعد) خُ?ضها/g, 'رفيقك للتعلّم');
}
function list(id, values) {
  byId(id).replaceChildren(...values.map(value => {
    const li = document.createElement('li'); li.textContent = displayCopy(value); return li;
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
    speaker.textContent = message.role === 'user' ? 'أنت' : 'رفيقك للتعلّم';
    const body = document.createElement('span'); body.textContent = message.role === 'user' ? message.content : displayCopy(message.content);
    bubble.append(speaker, body); return bubble;
  }));
  byId(id).scrollTop = byId(id).scrollHeight;
}
function renderOrientation(exploration, task) {
  const university = state.snapshot.session.stage === 'university';
  const major = exploration.major;
  const start = byId('orientation-generate-button');
  const intro = byId('major-introduction');
  const next = document.querySelector('.orientation-next');
  show('major-introduction', !university);
  next.hidden = !university;
  document.querySelector('#orientation-workspace details.references').hidden = !university;
  if (university) next.append(start);
  else window.KhudhaStudio.introduction(intro, major.slug, state.snapshot.session.id, start);
  show('tracks-section', university);
  text('tracks-help', exploration.canChooseTrack ? 'اختر مسارًا لتجربة مهامه.' : 'مسار تجربتك الحالية.');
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
    const illustrations = {
      'web-development': 'web-development', 'data-analysis': 'data-analysis',
      'marketing': 'marketing', 'operations': 'operations', identity:'identity','ui-ux':'ui-ux',interiors:'interiors',urban:'urban'
    };
    if (Object.hasOwn(illustrations, track.slug)) {
      const cover = document.createElement('span'); cover.className = 'track-art';
      const image = document.createElement('img');
      image.src = `/assets/tracks/${illustrations[track.slug]}-3d.webp`;
      image.loading = 'lazy'; image.decoding = 'async';
      image.alt = ''; image.setAttribute('aria-hidden', 'true');
      cover.append(image); card.append(cover);
    }
    card.append(top, name);
    window.KhudhaStudio.trackInfo(card, track.slug);
    card.addEventListener('click', () => selectTrack(track.slug));
    return card;
  }));
  text('orientation-next-title', exploration.selectedTrack?.name || 'اختر المسار الذي تريد تجربته');
  text('orientation-next-description', '');
  if (university) start.textContent = task ? 'متابعة المهام' : 'جرّب المسار الآن';
  renderReferences('exploration-references', exploration.references);
  renderMessages('orientation-messages', exploration.messages,
    'مرحبًا، يمكنك أن تسأل عن التخصص أو المسار أو معنى المهمة قبل أن تبدأ.');
}
const guestProgress = window.KhudhaGuestProgress;
const isGuest = fetch('/api/account', { cache: 'no-store' })
  .then(response => response.ok ? response.json() : null)
  .then(account => account ? !account.email : false)
  .catch(() => false);

async function updateGuestProgress(snapshot, allowNew = true) {
  if (!await isGuest) return;
  const id = snapshot?.session?.id;
  if (id && (allowNew || guestProgress.has(id))) guestProgress.remember(snapshot);
}

function render(snapshot, allowNewGuestRecord = true) {
  void updateGuestProgress(snapshot, allowNewGuestRecord);
  state.snapshot = snapshot;
  const session = snapshot.session;
  show('resume-banner', !!session);
  if (!session) { state.sessionId = null; state.taskId = null; view('home'); return; }
  if (state.sessionId !== session.id) {
    state.sessionId = session.id;
    state.orientationOpen = !snapshot.currentTask;
  }
  const task = snapshot.currentTask;
  show('task-chat', !!task && !state.orientationOpen);
  const repair = !!snapshot.routingIssue;
  const exploring = !repair && !!snapshot.exploration && (state.orientationOpen || !task);
  show('routing-repair', repair);
  text('routing-repair-message', snapshot.routingIssue || '');
  show('orientation-workspace', exploring); show('task-experience', !exploring);
  if (repair) show('task-experience', false);
  text('resume-description', `${session.major ? session.major + ' · ' : ''}${snapshot.exploration?.selectedTrack?.name || session.field?.name || 'استكشاف المسارات'} · ${snapshot.progress.completed} مهام مكتملة`);
  text('field-title', exploring
    ? session.stage === 'university' ? (session.field?.name || `مسارات ${session.major}`) : session.major
    : session.field?.name || session.major);
  text('experience-guidance', session.stage === 'university'
    ? 'اختر مسارًا من تخصصك، ثم خُض تجربة عملية فيه.'
    : 'تعرّف على التخصص ثم جرّب مهامه.');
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
    state.taskId = null; state.lastAttempt = null; syncButtons(); return;
  }
  if (snapshot.exploration) renderOrientation(snapshot.exploration, task);
  renderReferences('references', snapshot.references);
  const studioTask = window.KhudhaStudio.taskFor(session.field?.slug, task?.number, task?.content.title);
  const interactive = !!studioTask && studioTask.title === task?.content.title;
  byId('workspace').classList.toggle('studio-active', interactive);
  if (!interactive) state.studio = null;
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
  const code = snapshot.inputKind === 'code' || (session.field?.slug === 'web-development' && /HTML/.test(task?.content?.instructions?.join(' ') || ''));
  text('submission-kind', pythonTask ? 'محرر Python' : detectiveTask ? 'تقرير التحقيق' : robotTask ? 'محرر الخوارزمية' : code ? 'الكود كنص' : 'محاولتك كنص');
  byId('submission').dir = pythonTask || code ? 'ltr' : robotTask ? 'rtl' : 'auto';
  byId('submission').placeholder = pythonTask ? 'name = "اسمك هنا"' : robotTask ? 'ابدأ\n[الاتجاه] [عدد الخانات]\n...\nانتهى' : code ? 'اكتب كود HTML هنا…' : 'اكتب محاولتك وخطوات تفكيرك هنا…';
  byId('submission').classList.toggle('text-submission', !code && !robotTask && !pythonTask);
  byId('submission').classList.toggle('robot-code-input', robotTask);
  byId('robot-editor').classList.toggle('is-robot', robotTask);
  byId('robot-editor').classList.toggle('is-python', pythonTask);
  if (robotTask || pythonTask) byId('submission').setAttribute('wrap', 'off');
  else byId('submission').removeAttribute('wrap');
  if (!task) { show('visual-lab', false); delete byId('visual-lab').dataset.taskId; }
  show('empty-task', !task); show('workspace', !!task);
  for (const id of ['step-intro', 'step-task', 'step-review', 'step-next'])
    byId(id).classList.remove('current', 'done');
  byId('step-intro').classList.add(task ? 'done' : 'current');
  if (!task) { state.taskId = null; syncButtons(); return; }

  const changed = state.taskId !== task.id;
  if (changed) { clearFieldError('submission'); clearFieldError('question'); byId('starter-hint').closest('details').open=false; }
  state.taskId = task.id;
  if (byId('visual-lab').dataset.taskId !== String(task.id)) {
    if (!interactive) {
      const lab = byId('visual-lab');
      lab.className='card';
      lab.innerHTML='<div class="lab-input"></div><div class="lab-preview"></div><p role="status"></p>';
    }
    if (!interactive) window.renderVisualLab(session.field?.slug, task.number, session.id, task.content.title);
    byId('visual-lab').dataset.taskId = task.id;
  }
  const content = task.content;
  text('task-number', `المهمة ${task.number.toLocaleString('en-US')} من ${snapshot.progress.total || snapshot.learningPlan?.taskCount || 3}`);
  text('task-title', content.title);
  text('task-source', content.source === 'prepared' ? 'مهمة من خطة تجربتك' : content.source === 'template' ? 'مهمة وتلميح محضّران' : content.source === 'guided' ? 'مهمة محضّرة بتلميح من رفيقك للتعلّم' : 'جهّزها لك رفيقك للتعلّم');
  show('fallback-note', content.source === 'template');
  const currentArchitecture = session.field?.slug==='arch' && task.status!=='Completed' && ['arch-site','arch-zones'].includes(studioTask?.fields?.[0]?.type);
  list('instructions', currentArchitecture ? [studioTask.brief,...(studioTask.client||[])] : session.field?.slug==='cs-foundations' ? ['ماذا تتعلم؟ '+window.KhudhaContent.csGoals[task.number-1],...content.instructions] : content.instructions);
  list('criteria', currentArchitecture ? studioTask.criteria : content.criteria);
  text('deliverable', content.deliverable); text('starter-hint', currentArchitecture ? studioTask.hint : content.hint);

  const attempt = snapshot.latestAttempt?.taskId === task.id ? snapshot.latestAttempt : null;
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
  const acceptedId = accepted ? attempt.id : null;
  if (interactive && (changed || !state.studio || state.studioAcceptedId !== acceptedId)) {
    state.studioAcceptedId = acceptedId;
    state.studio = window.KhudhaStudio.mount(byId('visual-lab'), session.field.slug, task.number, task.id, value => {
      byId('submission').value = value;
      byId('submission').dispatchEvent(new Event('input'));
    }, accepted, attempt?.imageUrl, attempt?.submission, task.content.title, session.id);
  }
  if (interactive) {
    text('task-source', (session.field?.slug==='web-development' ? (window.KhudhaSoftwareConcepts?.titles.includes(task.content.title) ? ['فهم المتطلبات','تتبع السلوك','خطة اختبار'][task.number-1] : ['تنفيذ برمجي','تصحيح خلل','اختبار آلي'][task.number-1]) : ['سهلة','متوسطة','صعبة'][task.number-1])+' · '+studioTask.minutes+' دقيقة');
    if (!accepted && state.studio.validateSilent()) byId('submission').value = state.studio.summary();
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
    text('review-status', review.completed
      ? 'حققت معايير المهمة ✓'
      : 'لم تجتز المهمة بعد. عدّل إجابتك وفق الملاحظات ثم أعد المراجعة.');
    const strengths = review.strengths.filter(item => !/^استوفيت المعيار/.test(item.trim()));
    const details = review.criteriaResults || [];
    byId('criterion-results').replaceChildren(...details.map(result => {
      const row = document.createElement('li');
      row.className = 'criterion-result';
      const status = document.createElement('span');
      status.className = 'small-badge';
      status.textContent = ({
        met: 'متحقق', missing: 'ناقص', 'needs-improvement': 'يحتاج تعديلًا', pending: 'بانتظار مراجعة التبرير'
      })[result.status] || 'قيد المراجعة';
      const title = document.createElement('strong');
      title.textContent = result.criterion;
      row.append(status, title);
      for (const excerpt of result.evidence || []) {
        const evidence = document.createElement('blockquote');
        evidence.textContent = excerpt;
        row.append(evidence);
      }
      const feedback = document.createElement('p');
      feedback.textContent = result.feedback;
      row.append(feedback);
      return row;
    }));
    show('criterion-results', details.length > 0);
    list('strengths', strengths); list('improvements', review.improvements);
    show('strengths-section', details.length === 0 && strengths.length > 0);
    show('improvements-section', details.length === 0 && review.improvements.length > 0);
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

function navbarRoute() {
  const target = location.hash.slice(1) || 'home';
  if (target === 'home') { view('home'); scrollPage(0, { behavior: 'instant' }); }
  else if (target.startsWith('explore-') && matchingMajor(target.slice(8))) exploreHomeMajor(target.slice(8));
  else if (target === 'my-experience') view('experience');
  else if (['home-majors', 'how', 'start-section'].includes(target)) openHomeSection(target);
}
function navigateTo(hash) {
  if (location.hash !== hash) history.pushState(null, '', hash);
  navbarRoute();
}
window.addEventListener('hashchange', navbarRoute);
document.addEventListener('click', event => {
  if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  const link = event.target.closest('a[href]');
  if (!link || link.target || link.hasAttribute('download')) return;
  const url = new URL(link.href, location.href);
  if (url.origin !== location.origin || url.pathname !== location.pathname || url.search !== location.search ||
      !['#home', '#my-experience', '#home-majors', '#how', '#start-section'].includes(url.hash)) return;
  event.preventDefault();
  navigateTo(url.hash);
});
byId('brand-home').addEventListener('click', () => navigateTo('#home'));
byId('footer-home').addEventListener('click', () => navigateTo('#home'));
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
for(const slug of ['graphic','arch']) byId('home-major-'+slug).addEventListener('click',()=>exploreHomeMajor(slug));
byId('home-major-cs').addEventListener('click', () => exploreHomeMajor('computer-science'));
byId('home-major-business').addEventListener('click', () => exploreHomeMajor('business-administration'));
byId('resume-button').addEventListener('click', () => navigateTo('#my-experience'));
byId('finish-experience').addEventListener('click', () => {
  navigateTo('#start-section');
  fieldControl('stage').focus({ preventScroll: true });
});
byId('repair-session-button').addEventListener('click', async () => {
  if (state.busy) return;
  const session = state.snapshot?.session;
  const major = matchingMajor(session?.majorSlug || session?.major || '');
  if (!major) { view('home'); fieldControl('stage').focus(); return; }
  notice(); busy(true, 'نبدأ تجربة جديدة تطابق تخصصك…');
  try {
    render(await api('/api/session', { stage: session.stage === 'university' ? 'university' : 'graduate', majorSlug: major.slug }));
    view('experience');
  } catch (error) { notice(error.message); }
  finally { busy(false); }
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
byId('stage-select').append(...educationStages.map(stage => new Option(stage.label, stage.value)));
byId('stage-select').addEventListener('change', event => chooseStage(event.target.value));
updateHomeChoiceControls();
if (nativeHomeChoiceMedia.addEventListener) nativeHomeChoiceMedia.addEventListener('change', updateHomeChoiceControls);
else nativeHomeChoiceMedia.addListener(updateHomeChoiceControls);
byId('major-select').addEventListener('change', event => {
  const major = state.catalog.find(item => item.slug === event.target.value);
  chooseMajor(major?.name ?? '');
});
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
  else {
    byId('major-input').blur();
    openMajorOptions();
  }
});
byId('major-options').addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  event.preventDefault();
  closeMajorOptions();
  byId('major-toggle').focus({ preventScroll: true });
});
byId('major-combobox').addEventListener('focusout', event => {
  // A touch may blur the search field before the option's click is dispatched.
  if (event.relatedTarget && !byId('major-combobox').contains(event.relatedTarget)) closeMajorOptions();
});
document.addEventListener('pointerdown', event => {
  if (!byId('stage-combobox').contains(event.target)) closeStageOptions();
  if (!byId('major-combobox').contains(event.target)) closeMajorOptions();
});
byId('question').addEventListener('input', () => clearFieldError('question'));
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
    render(snapshot);
    navigateTo('#my-experience');
  } catch (error) { notice(error.message); }
  finally { busy(false); }
});

async function generate() {
  if (state.busy || state.snapshot?.routingIssue || state.snapshot?.experienceComplete) return;
  notice(); saveDraft(); busy(true, 'نجهّز المهمة من خطة تجربتك…');
  try {
    const snapshot = await api('/api/tasks', { lessonSlug: state.snapshot?.learningPlan?.experienceSlug });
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

byId('orientation-question-form').addEventListener('submit', async event => {
  event.preventDefault();
  if (state.busy) return;
  const input = byId('orientation-question');
  const question = input.value.trim();
  if (!question) { notice('اكتب سؤالك أولاً.'); input.focus(); return; }
  notice(); busy(true, 'يرد رفيقك للتعلّم على سؤالك…');
  try {
    const snapshot = await api('/api/session/chat', { question });
    input.value = '';
    render(snapshot);
  } catch (error) { notice(error.message); }
  finally { busy(false); }
});

async function selectTrack(trackSlug) {
  if (state.busy || !state.snapshot?.exploration?.canChooseTrack) return;
  notice(); busy(true, 'نحفظ المسار الذي اخترته…');
  try {
    render(await api('/api/session/track', { trackSlug }));
    scrollPage(byId('orientation-generate-button'));
  }
  catch (error) { notice(error.message); }
  finally { busy(false); }
}


window.KhudhaRobotMaze?.init();
window.KhudhaDetective?.init();
window.KhudhaPythonIntro?.init();

const completionDialog = byId('experience-completion');
function showExperienceCompletion(snapshot) {
  const field = snapshot.learningPlan?.experienceName || snapshot.session?.field?.name || snapshot.session?.major;
  text('completion-field', field || '');
  if (!completionDialog.open) completionDialog.showModal();
}
byId('completion-home').addEventListener('click', event => {
  event.preventDefault();
  completionDialog.close();
  navigateTo('#home');
});

byId('attempt-form').addEventListener('submit',  async event => {
  event.preventDefault();
  if (state.busy || !state.taskId || state.snapshot?.currentTask?.status !== 'Active') return;
  if (!byId('detective-lab').hidden) {
    const feedback = window.KhudhaDetective?.validate();
    if (feedback) { notice(feedback); return; }
  }
  if (state.studio) {
    if (!state.studio.validate()) return;
    byId('submission').value = state.studio.summary();
  }
  if (!validateField('submission')) return;
  const submission = byId('submission').value.trim();
  const existing = state.lastAttempt;
  const requestId = existing && existing.submission === submission && ['Pending', 'Failed'].includes(existing.status)
    ? existing.id : createRequestId();
  state.lastAttempt = { id: requestId, submission, status: 'Pending' };
  saveDraft(); notice(); busy(true, 'نحفظ محاولتك ونراجعها وفق المعايير…');
  try {
    render(await api(`/api/tasks/${state.taskId}/attempts`, { requestId, submission, image:state.studio?.image() }));
    await updateGuestProgress(state.snapshot);
    if (state.snapshot?.experienceComplete) {
      showExperienceCompletion(state.snapshot);
      return;
    }
    scrollPage(byId('review-card'), { block: 'nearest' });
  } catch (error) {
    if (error.details?.attemptId) state.lastAttempt.id = error.details.attemptId;
    notice(error.message);
    try {
      const snapshot = await api('/api/session');
      render(snapshot);
      if (snapshot.experienceComplete) showExperienceCompletion(snapshot);
    } catch { /* Keep the local draft if the server is unavailable. */ }
  } finally { busy(false); }
});

byId('question-form').addEventListener('submit', async event => {
  event.preventDefault(); if (state.busy || !state.taskId) return;
  if (!validateField('question')) return;
  const question = byId('question').value.trim();
  notice(); busy(true, 'يجهّز رفيقك للتعلّم تلميحًا لك…');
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
    if (!Array.isArray(state.catalog) || !state.catalog.length) throw new Error('الخادم لم يُرجع قائمة التخصصات. تحقق من مخرجات تشغيل المشروع.');
    byId('major-select').append(...state.catalog.map(major => new Option(major.name, major.slug)));
    updateMajorField();
    render(await api('/api/session'), false);
  } catch (error) {
    notice(error.message);
    return;
  } finally { busy(false); }
  navbarRoute();
}
boot();

const majorCards = [...document.querySelectorAll('.major-preview')];
let pinnedMajor = null;
let hoveredMajor = null;

function paintMajorGallery() {
  const active = hoveredMajor || pinnedMajor;
  for (const card of majorCards) {
    const toggle = card.querySelector('.major-preview-toggle');
    const panel = document.getElementById(toggle.getAttribute('aria-controls'));
    const expanded = card === active;
    panel.hidden = !expanded;
    card.classList.toggle('is-expanded', expanded);
    toggle.setAttribute('aria-expanded', String(expanded));
  }
}

for (const card of majorCards) {
  card.addEventListener('pointerenter', event => {
    if (event.pointerType === 'mouse' && matchMedia('(hover: hover)').matches) {
      hoveredMajor = card;
      paintMajorGallery();
    }
  });
  card.addEventListener('pointerleave', () => {
    if (hoveredMajor === card) hoveredMajor = null;
    paintMajorGallery();
  });
  card.addEventListener('click', event => {
    if (event.target.closest('.path-bottom')) return;
    pinnedMajor = pinnedMajor === card ? null : card;
    hoveredMajor = null;
    paintMajorGallery();
  });
  card.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      pinnedMajor = hoveredMajor = null;
      paintMajorGallery();
    }
  });
}

// Prefill only; the learner explicitly starts an experience through the existing form.
window.KhudhaChooseDiscovery = slug => {
  const major = matchingMajor(slug);
  if (!major || state.busy) return false;
  chooseStage('graduate');
  updateMajorField(major.name);
  chooseMajor(major.name);
  openHomeSection('start-section');
  byId('start-button').focus({ preventScroll: true });
  return true;
};
