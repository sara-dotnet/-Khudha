/* Real Python execution powered by Pyodide inside a browser Worker.
   A new run replaces its output, and editing invalidates the previous result. */
(function(host) {
  'use strict';
  const STARTER = 'name = "اسمك هنا"\nprint("مرحبًا يا " + name)';
  const WORKER_URL = '/python-worker.js?v=python-real-v5';
  let taskId = null;
  let editor, output, runButton;
  let worker = null;
  let workerReady = false;
  let isRunning = false;
  let runId = 0;
  let timeout = null;
  let acceptedRun = null;

  function announce(message, tone = 'neutral') {
    if (!output) return;
    output.textContent = message;
    output.dataset.tone = tone;
  }
  function resetTimer() {
    if (timeout !== null) clearTimeout(timeout);
    timeout = null;
  }
  function terminateWorker() {
    resetTimer();
    if (worker) worker.terminate();
    worker = null;
    workerReady = false;
    isRunning = false;
    runId += 1;
    if (runButton) runButton.disabled = false;
  }
  function finishRun(id, message, tone, success, source) {
    if (id !== runId || taskId === null) return;
    resetTimer();
    isRunning = false;
    if (runButton) runButton.disabled = false;
    acceptedRun = success ? source : null;
    announce(message, tone);
  }
  function explainPythonError(message) {
    const raw = String(message || 'حدث خطأ غير معروف.').trim();
    const lines = raw.split('\n');
    const clue = lines.filter(line => /\b(?:SyntaxError|NameError|TypeError|IndentationError|ValueError|ZeroDivisionError|ImportError|ModuleNotFoundError):/.test(line));
    const concise = clue.length ? clue[clue.length - 1] : lines.slice(-2).join('\n');
    const tip = /NameError:\s*name ['"]Print['"]/.test(raw)
      ? '\nتذكير: اكتبي print بحروف صغيرة؛ لغة Python تفرّق بين الحروف الكبيرة والصغيرة.' : '';
    return `خطأ في Python:\n${concise}${tip}`;
  }
  function run() {
    if (taskId === null || !editor || isRunning) return;
    const source = editor.value;
    if (!source.trim()) {
      acceptedRun = null;
      announce('المحرر فارغ. اكتبي برنامجًا ثم اضغطي تشغيل.', 'error');
      return;
    }
    // A practical cap prevents the educational playground from being abused.
    if (source.length > 10000) {
      acceptedRun = null;
      announce('اختصري البرنامج إلى 10000 حرف أو أقل.', 'error');
      return;
    }
    if (typeof Worker === 'undefined') {
      announce('المتصفح لا يدعم تشغيل Python داخل نافذة مستقلة. جرّبي متصفحًا حديثًا.', 'error');
      return;
    }
    acceptedRun = null;
    if (!worker) {
      try {
        worker = new Worker(WORKER_URL, { type: 'module' });
      } catch {
        announce('تعذّر فتح مشغّل Python في هذا المتصفح.', 'error');
        return;
      }
    }
    const id = ++runId;
    isRunning = true;
    runButton.disabled = true;
    announce(workerReady ? 'يجري تنفيذ كود Python…' : 'يجري تحميل Python لأول مرة، يحتاج الاتصال بالإنترنت…', 'neutral');
    worker.onmessage = event => {
      const data = event.data || {};
      if (data.id !== id || taskId === null || !isRunning) return;
      if (data.type === 'ready') {
        workerReady = true;
        resetTimer();
        timeout = setTimeout(() => {
          terminateWorker();
          announce('توقف التنفيذ لأنه استغرق وقتًا طويلًا. صحّحي الكود ثم جرّبي مجددًا.', 'error');
        }, 12000);
      } else if (data.type === 'result') {
        if (data.error) {
          finishRun(id, (data.output ? data.output + '\n\n' : '') +
            explainPythonError(data.error), 'error', false, source);
        } else if (data.stderr) {
          finishRun(id, (data.output ? data.output + '\n\n' : '') + data.stderr,
            'neutral', !!data.output.trim(), source);
        } else {
          finishRun(id, data.output ? data.output + '\n\n✓ تم تنفيذ البرنامج بنجاح.' :
            '✓ نُفّذ الكود بنجاح، لكنه لم يطبع شيئًا. جرّبي print لعرض نتيجة.',
            'success', !!data.output.trim(), source);
        }
      } else if (data.type === 'unavailable') {
        terminateWorker();
        announce('تعذّر تحميل محرك Python. تأكدي من الإنترنت ثم جرّبي مرة ثانية.\n' +
          (data.message || ''), 'error');
      }
    };
    worker.onerror = () => {
      if (id !== runId) return;
      terminateWorker();
      announce('تعذّر تشغيل محرك Python. افحصي اتصال الإنترنت أو أعيدي المحاولة.', 'error');
    };
    resetTimer();
    timeout = setTimeout(() => {
      terminateWorker();
      announce('استغرق تحميل Python وقتًا طويلًا. افحصي الإنترنت ثم جرّبي مرة ثانية.', 'error');
    }, workerReady ? 12000 : 75000);
    worker.postMessage({ type: 'run', id, source });
  }
  function onEdit() {
    if (taskId === null) return;
    acceptedRun = null;
    if (isRunning) terminateWorker();
    announce('الكود تغيّر. اضغطي «شغّل البرنامج» لرؤية النتيجة الجديدة.', 'neutral');
  }
  function mount(id) {
    if (taskId === id) return;
    terminateWorker();
    taskId = id;
    acceptedRun = null;
    announce('نافذة المخرجات جاهزة. عدّلي الكود ثم اضغطي تشغيل.', 'neutral');
  }
  function deactivate() {
    if (taskId !== null) terminateWorker();
    taskId = null;
    acceptedRun = null;
  }
  function init() {
    editor = document.getElementById('submission');
    output = document.getElementById('python-output');
    runButton = document.getElementById('python-run');
    if (runButton) runButton.addEventListener('click', run);
    // Stop reviews of code that was edited after the last successful execution.
    const form = document.getElementById('attempt-form');
    if (form) form.addEventListener('submit', event => {
      if (taskId === null || acceptedRun === editor.value) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      announce('شغّلي الكود الحالي بنجاح أولًا، ثم اضغطي «راجع محاولتي».', 'error');
      runButton?.focus();
    }, true);
  }
  host.KhudhaPythonIntro = { init, mount, deactivate, onEdit, run, starterCode: STARTER };
})(window);
