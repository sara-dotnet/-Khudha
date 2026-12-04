(() => {
  const $ = id => document.getElementById(id);
  if (!$('home-discovery')) return;
  const savedUrl = '/api/account/discovery';
  try { sessionStorage.removeItem('khudha.discovery.v1'); } catch {}
  const starters = [
    { question: 'لو كان لديك وقت لتجربة نشاط جديد، فما الأقرب إليك؟', options: ['حل لغز أو تجربة أداة تقنية', 'تنظيم نشاط مع مجموعة', 'رسم فكرة أو إعداد ملصق', 'تخيل مكان وتحسين استخدامه'] },
    { question: 'في مشروع جماعي، أي جزء ترغب في تجربته؟', options: ['البحث عن سبب المشكلة واختبار الحلول', 'ترتيب الخطوات وتوزيع الموارد', 'عرض الفكرة بصريًا وبوضوح', 'رسم تصور للمكان وحركة الناس فيه'] },
    { question: 'اذكر شيئًا استمتعت بتعلمه أو فعله مؤخرًا. ما الذي أعجبك فيه؟', options: [] },
    { question: 'عندما تستخدم مكانًا أو تطبيقًا أو خدمة، ما الذي يلفت انتباهك عادةً؟', options: ['كيف يعمل، وكيف يمكن إصلاح أخطائه', 'كيف تُنظم الخدمة وتُلبّى احتياجات الناس', 'وضوح الصور والألوان وطريقة عرض المعلومات', 'الإضاءة والمساحات وسهولة الحركة'] },
    { question: 'ما النشاط الذي ترغب في تجربته، حتى إن لم تكن لديك خبرة فيه؟', options: ['بناء برنامج صغير واختباره', 'حل مشكلة لمتجر أو تنظيم مشروع', 'توصيل رسالة من خلال تصميم بصري', 'تخطيط مبنى أو مساحة يستخدمها الناس'] }
  ];
  const names = { 'computer-science': 'علوم الحاسب', 'business-administration': 'إدارة الأعمال', graphic: 'التصميم الجرافيكي', arch: 'العمارة' };
  const fresh = () => ({ excluded: [], answers: [], extra: [], overrides: {}, index: 0, result: null, draftText: '', draftChoice: '' });
  let state = fresh(), busy = false, editing = false;
  let accountId = null, loaded = false, saving = false, pendingSave = null;
  const start = $('discovery-start');
  const saveNotice = document.createElement('p');
  saveNotice.setAttribute('role', 'status');
  const retrySave = document.createElement('button');
  retrySave.type = 'button';
  retrySave.className = 'discovery-link';
  retrySave.textContent = 'إعادة الحفظ';
  retrySave.addEventListener('click', persist);
  saveNotice.append('تعذّر حفظ آخر تغييرات الاستكشاف في حسابك. ', retrySave);
  saveNotice.hidden = true;
  $('discovery-status').before(saveNotice);

  function restore(saved) {
    if (!saved || !Array.isArray(saved.answers) || saved.answers.length > 20 ||
      !Array.isArray(saved.extra) || saved.extra.length > 15 ||
      !saved.answers.every(a => a && typeof a.question === 'string' && a.question.length <= 240 && typeof a.answer === 'string' && a.answer.length <= 800) ||
      !saved.extra.every(q => typeof q === 'string' && q.length <= 240) ||
      !Number.isInteger(saved.index) || saved.index < 0 || saved.index > saved.answers.length) return;

    state = { ...fresh(), ...saved };
    if (state.result?.decision !== 'start' || state.result?.suggestions?.length !== 1) state.result = null;
    state.excluded = Array.isArray(state.excluded)
      ? [...new Set(state.excluded.filter(slug => Object.hasOwn(names, slug)))].slice(0, Object.keys(names).length - 1)
      : [];
  }

  async function load() {
    start.disabled = true;
    try {
      const response = await fetch(savedUrl, { cache: 'no-store' });
      if (!response.ok) throw new Error();
      const saved = await response.json();
      accountId = saved.accountId;
      if (accountId) restore(saved.state);
      loaded = true;
      render();
      return true;
    } catch {
      start.textContent = 'تعذّر تحميل الاستكشاف، أعد المحاولة';
      return false;
    } finally {
      start.disabled = false;
    }
  }
  function restart(excluded = []) {
    state = { ...fresh(), excluded };
    editing = false;
    status(excluded.length ? 'بدأت جولة جديدة لاستكشاف تخصص مختلف.' : '');
    persist(); render(); focusQuestion();
  }
  const questions = () => [...starters.map((q, i) => typeof state.overrides?.[i] === 'string' && state.overrides[i].length <= 240 ? { question: state.overrides[i], options: [] } : q), ...state.extra.map(question => ({ question, options: [] }))];
  function persist() {
    if (!accountId) return;
    pendingSave = JSON.stringify({ accountId, state });
    if (!saving) void save();
  }

  async function save() {
    saving = true;
    try {
      while (pendingSave !== null) {
        const body = pendingSave;
        pendingSave = null;
        const response = await fetch(savedUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Khudha-Request': 'account' },
          body,
          keepalive: new Blob([body]).size <= 60_000
        });
        if (!response.ok) throw new Error();
      }
      saveNotice.hidden = true;
    } catch {
      saveNotice.hidden = false;
    } finally {
      saving = false;
    }
  }
  function element(tag, text, cls) { const node = document.createElement(tag); if (text) node.textContent = text; if (cls) node.className = cls; return node; }
  function status(text = '') { $('discovery-status').textContent = text; }
  function focusStep(node) {
    if (!node) return;
    node.focus({ preventScroll: true });
    if (window.KhudhaMotion) window.KhudhaMotion.scrollTo(node, { block: 'nearest' });
    else node.scrollIntoView({ block: 'nearest' });
  }
  function focusQuestion() { focusStep($('discovery-question')); }
  function draft() {
    return { choice: $('discovery-options').querySelector(':checked')?.value || '', text: $('discovery-answer').value.trim() };
  }
  function commit(optional = false) {
    if ($('discovery-question-area').hidden) return true;
    const { choice, text } = draft();
    if (!choice && !text) { if (!optional) status('اختر إجابة أو اكتب بكلماتك، ويمكنك اختيار «لم أحدد بعد».'); return optional; }
    const question = questions()[state.index]?.question;
    if (!question || state.index >= 20) return true;
    const answer = [choice, text].filter(Boolean).join(' — ').slice(0, 800);
    if (state.answers[state.index]?.answer !== answer) {
      state.answers = state.answers.slice(0, state.index);
      state.extra = state.extra.slice(0, Math.max(0, state.index - starters.length + 1));
      state.result = null;
      state.overrides = Object.fromEntries(Object.entries(state.overrides || {}).filter(([i]) => Number(i) <= state.index));
    }
    state.answers[state.index] = { question, answer, choice, text };
    state.index++; state.draftText = ''; state.draftChoice = ''; persist(); return true;
  }
  function renderResults() {
    const host = $('discovery-results'); host.replaceChildren(); host.hidden = editing;
    const result = state.result;
    if (!result || result.decision !== 'start' || !Array.isArray(result.suggestions) || result.suggestions.length !== 1) return;
    for (const suggestion of result.suggestions) {
      if (!Object.hasOwn(names, suggestion.slug)) continue;
      const card = element('article', '', 'discovery-result');
      card.append(element('span', 'بدايتك المقترحة', 'small'), element('h3', names[suggestion.slug]), element('strong', 'لماذا نبدأ بهذا التخصص؟'), element('p', suggestion.reason), element('strong', 'خطوتك الأولى'), element('p', suggestion.next));
      card.querySelector('h3').tabIndex = -1;
      const button = element('button', 'ابدأ استكشاف هذا التخصص', 'button secondary'); button.type = 'button';
      button.onclick = () => { if (!window.KhudhaChooseDiscovery?.(suggestion.slug)) status('تعذّر اختيار التخصص الآن. انتظر اكتمال تحميل الصفحة ثم أعد المحاولة.'); };
      const excluded = [...new Set([...state.excluded, suggestion.slug])];
      const allTried = excluded.length === Object.keys(names).length;
      const again = element('button', allTried ? 'إعادة الاستكشاف' : 'اقتراح تخصص آخر', 'button primary');
      again.type = 'button';
      again.onclick = () => restart(allTried ? [] : excluded);
      const actions = element('div', '', 'discovery-actions');
      actions.append(again, button); card.append(actions); host.append(card);
    }
  }
  function render() {
    const list = questions(), q = list[state.index];
    const showQuestion = !!q && state.index < 20 && (!state.result || editing);
    $('discovery-count').textContent = 'الأسئلة ' + state.answers.length + ' من 20';
    start.textContent = state.result?.decision === 'start' ? 'عرض اقتراحي' : state.answers.length ? 'متابعة استكشاف البداية' : 'ساعدني على اختيار البداية ←';
    $('discovery-question-area').hidden = !showQuestion;
    const finished = state.result?.decision === 'start' && !editing;
    $('discovery-start').hidden = !$('discovery-workspace').hidden;
    $('discovery-reset').hidden = finished;
    $('discovery-recommend').hidden = finished || state.answers.length < 3;
    $('discovery-more').hidden = finished || showQuestion || state.answers.length < 3 || state.answers.length >= 20;
    $('discovery-edit').hidden = state.answers.length === 0 || editing;
    $('discovery-back').disabled = state.index === 0;
    $('discovery-next').textContent = state.index >= 4 ? 'حفظ الإجابة' : 'التالي';
    if (showQuestion) {
      $('discovery-question').textContent = q.question;
      const current = state.answers[state.index];
      const chosen = state.draftChoice || current?.choice || '';
      $('discovery-options').replaceChildren(...[...q.options, 'لم أحدد بعد'].map(text => {
        const label = element('label', '', 'discovery-option'), radio = document.createElement('input');
        radio.type = 'radio'; radio.name = 'discovery-choice'; radio.value = text; radio.checked = text === chosen;
        label.append(radio, element('span', text)); return label;
      }));
      $('discovery-answer').value = state.draftText || current?.text || '';
    }
    renderResults();
  }
  function setBusy(value) {
    busy = value; $('discovery-workspace').setAttribute('aria-busy', String(value));
    $('discovery-workspace').querySelectorAll('button,input,textarea').forEach(node => { node.disabled = value; });
    if (!value) render();
  }
  async function analyze(mode) {
    if (busy) return;
    if (!commit(true)) return;
    if (state.answers.length < 3) { status('أجب عن 3 أسئلة على الأقل لعرض اقتراحات تستند إلى إجاباتك.'); return; }
    if (mode === 'question' && state.answers.length >= 20) return;
    render(); setBusy(true); status('جارٍ تحليل إجاباتك…');
    const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 100000);
    try {
      const response = await fetch('/api/discovery', { method: 'POST', credentials: 'same-origin', signal: controller.signal,
        headers: { 'Content-Type': 'application/json', 'X-Khudha-Request': 'discovery' },
        body: JSON.stringify({ mode, excludedSlugs: state.excluded, answers: state.answers.map(({ question, answer }) => ({ question, answer })) }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(response.status === 429 ? 'طلبات متقاربة. انتظر دقيقة ثم أعد المحاولة؛ إجاباتك محفوظة.' : data.error || 'تعذّر تحليل إجاباتك الآن. أعد المحاولة بعد قليل.');
      if (!['start', 'clarify', 'undecided'].includes(data.decision) || !Array.isArray(data.suggestions) || data.suggestions.length > 1 || data.suggestions.some(s => !s || !Object.hasOwn(names, s.slug) || state.excluded.includes(s.slug)) || typeof data.question !== 'string' || (data.decision === 'start' && data.suggestions.length !== 1)) throw new Error('لم يصل اقتراح صالح. أعد المحاولة.');
      state.result = data; editing = false;
      if (data.question && state.answers.length < 20) {
        // Start the adaptive follow-up immediately, after all saved answers.
        state.extra = state.extra.slice(0, Math.max(0, state.answers.length - starters.length));
        if (state.answers.length < starters.length) {
          // Replace the next unanswered starter with the AI follow-up; preserve it across reload.
          state.overrides[state.answers.length] = data.question;
          status('ظهرت اهتمامات متعددة؛ هذا الموقف يساعدنا على ترجيح البداية الأقرب إليك.');
          state.result = null; state.index = state.answers.length;
        } else {
          state.extra.push(data.question); state.index = state.answers.length; state.result = null;
          status(mode === 'question' ? '' : 'ظهرت اهتمامات متعددة؛ هذا الموقف يساعدنا على ترجيح البداية الأقرب إليك.');
        }
      } else status(data.suggestions.length ? 'هذه البداية التي نرجّحها من إجاباتك. جرّبها لتعرف مدى اهتمامك بها.' : 'لم تتضح ميولك بعد، وهذا طبيعي. يمكنك تجربة التخصصات المتاحة دون الالتزام بأحدها.');
      persist();
    } catch (error) { status(error.name === 'AbortError' ? 'استغرق التحليل وقتًا أطول من المتوقع. إجاباتك محفوظة؛ أعد المحاولة.' : error instanceof TypeError ? 'تعذّر الاتصال بالموقع. تحقق من اتصالك ثم أعد المحاولة؛ إجاباتك محفوظة.' : error.message); }
    finally {
      clearTimeout(timer); setBusy(false);
      if (!$('discovery-question-area').hidden) focusQuestion();
      else focusStep($('discovery-results').querySelector('h3'));
    }
  }
  start.onclick = async () => {
    if (!loaded && !await load()) return;
    $('discovery-workspace').hidden = false;
    start.setAttribute('aria-expanded', 'true');
    render();
    if (!$('discovery-question-area').hidden) focusQuestion();
  };
  $('discovery-form').onsubmit = event => {
    event.preventDefault(); if (busy) return;
    const adaptive = state.index >= starters.length || !!state.overrides?.[state.index];
    if (!commit()) return;
    status(); editing = editing && state.index < questions().length; render();
    if (adaptive) { analyze('recommend'); return; }
    if (!$('discovery-question-area').hidden) focusQuestion();
    else status('يمكنك الآن معرفة البداية المقترحة أو متابعة الأسئلة.');
  };
  $('discovery-back').onclick = () => { state.index = Math.max(0, state.index - 1); state.draftText = ''; state.draftChoice = ''; editing = true; render(); persist(); focusQuestion(); };
  $('discovery-edit').onclick = () => { editing = true; state.index = 0; state.draftText = ''; state.draftChoice = ''; render(); focusQuestion(); };
  $('discovery-reset').onclick = () => { if (!busy) restart(); };
  $('discovery-recommend').onclick = () => analyze('recommend');
  $('discovery-more').onclick = () => {
    if (state.answers.length < questions().length) { state.index = state.answers.length; state.result = null; editing = false; render(); focusQuestion(); }
    else analyze('question');
  };
  $('discovery-form').addEventListener('input', () => { const value = draft(); state.draftText = value.text; state.draftChoice = value.choice; persist(); });
  window.addEventListener('pagehide', event => {
    if (event.persisted) $('home-discovery').hidden = true;
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) location.reload();
  });
  void load();
})();
