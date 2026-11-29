/* Khudha — defensive digital-investigation worksheet for CS foundation task 2. */
(function (host) {
  'use strict';
  const KIND = 'khudha-detective-v1';
  let root = null, taskId = null, source = null, reason = null, summary = null;
  let selection = new Set(), action = '', lastSerialized = '', locked = false;
  const allowed = new Set(['sender', 'domain', 'secret', 'urgency', 'style', 'timing']);

  function serialize() {
    return JSON.stringify({kind: KIND, evidence: [...selection].sort(), action, reason: reason?.value.trim() || ''});
  }
  function parse(text) {
    try {
      const data = JSON.parse(text);
      if (data?.kind !== KIND || !Array.isArray(data.evidence)) return null;
      return {evidence: data.evidence.filter(x => allowed.has(x)),
        action: ['click', 'official', 'reply'].includes(data.action) ? data.action : '',
        reason: typeof data.reason === 'string' ? data.reason : ''};
    } catch { return null; }
  }
  function renderControls() {
    if (!root) return;
    root.querySelectorAll('[data-detective-evidence]').forEach(input => {
      input.checked = selection.has(input.value);
      input.closest('label')?.classList.toggle('is-selected', input.checked);
    });
    root.querySelectorAll('input[name="detective-action"]').forEach(input => {
      input.checked = input.value === action;
      input.closest('label')?.classList.toggle('is-selected', input.checked);
    });
    if (summary) summary.textContent = selection.size
      ? `سجّلت ${selection.size} ${selection.size === 1 ? 'عنصرًا للفحص' : 'عناصر للفحص'}. راجع إن كانت جميعها أدلة فعلية.`
      : 'لم تُسجّل أدلة بعد.';
  }
  function sync() {
    if (locked || !source || taskId === null) return;
    const data = serialize();
    if (source.value === data) return;
    source.value = data;
    lastSerialized = data;
    // Keep the application's existing draft saving and stale-review hiding.
    source.dispatchEvent(new Event('input', {bubbles: true}));
  }
  function mount(id, savedText) {
    if (!root) return;
    if (taskId !== id || lastSerialized !== savedText) {
      taskId = id;
      const saved = parse(savedText);
      selection = new Set(saved?.evidence || []);
      action = saved?.action || '';
      reason.value = saved?.reason || '';
      lastSerialized = savedText;
    }
    renderControls();
  }
  function deactivate() { taskId = null; lastSerialized = ''; }
  function setLocked(value) {
    locked = !!value;
    root?.querySelectorAll('input,textarea').forEach(el => { el.disabled = locked; });
  }
  function validate() {
    if (taskId === null || !root || root.hidden) return '';
    if (selection.size === 0) {
      root.querySelector('[data-detective-evidence]')?.focus();
      return 'حدّد على الأقل عنصرًا واحدًا وجدته مهمًا في الرسالة.';
    }
    if (!action) {
      root.querySelector('input[name="detective-action"]')?.focus();
      return 'اختر كيف ستتعامل مع الرسالة قبل إرسال التقرير.';
    }
    if (reason.value.trim().length < 25) {
      reason.focus();
      return 'اكتب تفسيرًا قصيرًا لا يقل عن 25 حرفًا لسبب اختيارك.';
    }
    sync();
    return '';
  }
  function init() {
    root = document.getElementById('detective-lab');
    source = document.getElementById('submission');
    reason = document.getElementById('detective-reason');
    summary = document.getElementById('detective-evidence-summary');
    if (!root || !source || !reason || !summary) return;
    root.querySelectorAll('[data-detective-evidence]').forEach(el => el.addEventListener('change', () => {
      if (el.checked) selection.add(el.value); else selection.delete(el.value);
      renderControls(); sync();
    }));
    root.querySelectorAll('input[name="detective-action"]').forEach(el => el.addEventListener('change', () => {
      action = el.value; renderControls(); sync();
    }));
    reason.addEventListener('input', sync);
  }
  host.KhudhaDetective = {init, mount, deactivate, setLocked, validate, parse};
})(window);
