/* Khudha CS foundations task 3: beginner Python-like preview, no eval/exec. */
(function(host) {
  'use strict';
  const STARTER = 'name = "اسمك هنا"\nprint("مرحبًا يا " + name)';
  let taskId = null;
  let editor, output, runButton;

  function parse(source) {
    if (source.length > 1000) return {error: 'اختصر الكود إلى 1000 حرف أو أقل.'};
    const lines = source.replace(/\r/g, '').split('\n');
    if (lines.length > 12) return {error: 'اكتب 12 سطرًا أو أقل في هذا التدريب.'};
    let name = null, prefix = null, printed = false;
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line || line.startsWith('#')) continue;
      const assignment = line.match(/^name\s*=\s*(["'])([^"'\\\r\n]{1,40})\1$/u);
      if (assignment) {
        if (name !== null) return {error: `السطر ${i + 1}: اكتفِ بتعريف الاسم مرة واحدة.`};
        name = assignment[2].trim();
        if (!name) return {error: `السطر ${i + 1}: اكتبي اسمًا بين علامتي الاقتباس.`};
        continue;
      }
      const print = line.match(/^print\(\s*(["'])([^"'\\\r\n]*)\1\s*\+\s*name\s*\)$/u);
      if (print) {
        if (name === null) return {error: `السطر ${i + 1}: عرّفي name أولًا.`};
        if (printed) return {error: `السطر ${i + 1}: يكفي أمر print واحد.`};
        prefix = print[2]; printed = true;
        continue;
      }
      return {error: `السطر ${i + 1}: استخدمي name = "سارة" و print("مرحبًا يا " + name) كما في المثال.`};
    }
    if (name === null) return {error: 'أضيفي سطر تعريف name أولًا.'};
    if (!printed) return {error: 'أضيفي أمر print لعرض الاسم.'};
    const placeholder = ['اسمك هنا', 'اكتب اسمك هنا', 'اسمك', 'your name', 'student'].includes(name.toLowerCase());
    if (placeholder) return {error: 'غيري «اسمك هنا» إلى اسم تختارينه أو اسم مستعار، ثم شغّلي الكود.'};
    const message = prefix + name;
    if (!/(مرحب|أهل|اهل|سلام|hello)/iu.test(message))
      return {error: 'اكتبي كلمة ترحيب داخل print مثل «مرحبًا يا ».'};
    return {message};
  }
  function announce(message, tone) {
    if (!output) return;
    output.textContent = message;
    output.dataset.tone = tone;
  }
  function run() {
    if (taskId === null || !editor) return;
    const result = parse(editor.value);
    if (result.error) announce('خطأ في البرنامج:\n' + result.error, 'error');
    else announce(result.message + '\n\nتم عرض النتيجة بنجاح! يمكنك الآن مراجعة محاولتك.', 'success');
    return result;
  }
  function onEdit() {
    if (taskId !== null) announce('الكود تغيّر. اضغطي «شغّل البرنامج» لعرض الناتج الجديد.', 'neutral');
  }
  function mount(id) {
    if (taskId !== id) {
      taskId = id;
      announce('نافذة المخرجات جاهزة. غيّري الاسم في الكود ثم اضغطي تشغيل.', 'neutral');
    }
  }
  function deactivate() {
    taskId = null;
  }
  function init() {
    editor = document.getElementById('submission');
    output = document.getElementById('python-output');
    runButton = document.getElementById('python-run');
    if (runButton) runButton.addEventListener('click', run);
  }
  host.KhudhaPythonIntro = {init, mount, deactivate, onEdit, run, parse, starterCode: STARTER};
})(window);
