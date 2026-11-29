/* Khudha — first CS foundations task. Only a small, fixed instruction language is interpreted. */
(function (host) {
  'use strict';
  const rows = [
    '###......',
    '#...#####',
    '##.....##',
    '#.###.###',
    '#.....#.#',
    '##.######',
    'S..######'
  ];
  const width = 9;
  const height = rows.length;
  const goal = { x: 8, y: 0 };
  // Each instruction moves in an absolute map direction, not relative to robot heading.
  const vectors = { 'فوق': [0, -1], 'تحت': [0, 1], 'يمين': [1, 0], 'يسار': [-1, 0] };
  let activeTaskId = null;
  let runButton, board, output, sourceBox, editor, lineNumbers;
  let locked = false;
  let running = false;
  let renderToken = 0;

  function englishDigits(value) {
    return value.replace(/[٠-٩۰-۹]/g, digit => {
      const n = digit.charCodeAt(0);
      return String(n >= 0x06f0 ? n - 0x06f0 : n - 0x0660);
    });
  }
  function parse(source) {
    // Keep physical line numbers in sync with the numbered editor, including blank lines.
    const lines = englishDigits(source).replace(/\r/g, '').split('\n');
    if (lines.length > 50) return { error: 'الخوارزمية طويلة جدًا. استخدم 50 سطرًا أو أقل.' };
    const commands = [];
    for (const [i, rawLine] of lines.entries()) {
      const line = rawLine.trim();
      if (!line || line === 'ابدأ' || line === 'انتهى') continue;
      const move = line.match(/^(?:تحرك\s+)?(فوق|تحت|يمين|يسار)\s+(\d{1,2})$/u);
      if (move && Number(move[2]) >= 1 && Number(move[2]) <= 9) {
        commands.push({ direction: move[1], count: Number(move[2]), line: i + 1 });
        continue;
      }
      return { error: `السطر ${i + 1} غير مفهوم. اكتبي مثلًا: فوق 2 أو يمين 3 (وممكن تحرك فوق 2). أمر واحد في كل سطر، والعدد من 1 إلى 9.` };
    }
    if (!commands.length) return { error: 'اكتب تعليمات حركة أولًا، ثم شغّل الخوارزمية.' };
    return { commands };
  }
  function simulate(source) {
    const result = parse(source);
    if (result.error) return { ok: false, reached: false, error: result.error, frames: [{ x: 0, y: 6 }] };
    let x = 0, y = 6, moved = 0;
    const frames = [{ x, y }];
    for (const command of result.commands) {
      const [dx, dy] = vectors[command.direction];
      for (let step = 1; step <= command.count; step++) {
        if (moved >= 60) return { ok: false, reached: false, error: 'وصلت إلى الحد الأقصى للحركة (60 خانة). اختصر الخوارزمية.', frames };
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= width || ny >= height || rows[ny][nx] === '#') {
          const destination = nx < 0 || ny < 0 || nx >= width || ny >= height
            ? 'خارج حدود الخريطة' : `الصف ${ny + 1}، العمود ${nx + 1}`;
          return { ok: false, reached: false, line: command.line,
            blocked: { x: nx, y: ny },
            error: `السطر ${command.line}، الحركة ${step}: الروبوت الآن عند الصف ${y + 1}، العمود ${x + 1}، وحاول التحرك إلى ${destination}. راجعي الأمر في المحرر والخانة المميزة على الخريطة.`, frames };
        }
        x = nx; y = ny; moved++;
        frames.push({ x, y });
      }
    }
    if (x === goal.x && y === goal.y) {
      return { ok: true, reached: true, error: '', frames,
        message: `نجحت الخوارزمية! وصل الروبوت إلى محطة التسليم بعد ${moved} خطوة حركة. أرسل الأوامر للمراجعة.` };
    }
    return { ok: false, reached: false, error: `نفّذ الروبوت ${moved} حركة ولم يصل إلى محطة التسليم. آخر موضع: الصف ${y + 1}، العمود ${x + 1}. راجعي آخر التعليمات.`, frames };
  }
  function announce(message, type = 'neutral') {
    if (!output) return;
    output.textContent = message;
    output.dataset.tone = type;
  }
  function updateLineNumbers() {
    if (!lineNumbers || !sourceBox) return;
    const total = Math.min(51, sourceBox.value.split('\n').length);
    const selected = lineNumbers.querySelector('.is-error');
    const highlighted = selected ? Number(selected.dataset.line) : null;
    const fragment = document.createDocumentFragment();
    for (let number = 1; number <= total; number++) {
      const mark = document.createElement('span');
      mark.textContent = String(number);
      mark.dataset.line = String(number);
      if (number === highlighted) mark.classList.add('is-error');
      fragment.append(mark);
    }
    lineNumbers.replaceChildren(fragment);
    lineNumbers.scrollTop = sourceBox.scrollTop;
  }
  function highlightLine(number) {
    if (!lineNumbers) return;
    for (const node of lineNumbers.children)
      node.classList.toggle('is-error', Number(node.dataset.line) === number);
  }
  function highlightFromReview(review) {
    if (!review || !Array.isArray(review.improvements)) return;
    const message = review.improvements.join(' ');
    const match = englishDigits(message).match(/السطر\s+(\d+)/);
    highlightLine(match ? Number(match[1]) : null);
  }
  function draw(frame, visited = [], blocked = null) {
    if (!board) return;
    const visitedCells = new Set(visited.map(p => `${p.x},${p.y}`));
    const cells = [];
    const corner = document.createElement('div');
    corner.className = 'robot-axis robot-axis-corner';
    corner.setAttribute('aria-hidden', 'true');
    cells.push(corner);
    for (let column = 1; column <= width; column++) {
      const label = document.createElement('span');
      label.className = 'robot-axis robot-axis-col';
      if (column === frame.x + 1) label.classList.add('is-current');
      label.textContent = String(column);
      label.setAttribute('aria-hidden', 'true');
      cells.push(label);
    }
    for (let y = 0; y < height; y++) {
      const rowLabel = document.createElement('span');
      rowLabel.className = 'robot-axis robot-axis-row';
      if (y === frame.y) rowLabel.classList.add('is-current');
      rowLabel.textContent = String(y + 1);
      rowLabel.setAttribute('aria-hidden', 'true');
      cells.push(rowLabel);
      for (let x = 0; x < width; x++) {
        const node = document.createElement('div');
        node.className = 'robot-cell';
        node.title = `الصف ${y + 1}، العمود ${x + 1}`;
        const wall = rows[y][x] === '#';
        const start = x === 0 && y === 6;
        const end = x === goal.x && y === goal.y;
        if (wall) node.classList.add('is-wall');
        if (start) node.classList.add('is-start');
        if (end) node.classList.add('is-target');
        if (visitedCells.has(`${x},${y}`) && !wall) node.classList.add('is-visited');
        if (blocked && x === blocked.x && y === blocked.y) node.classList.add('is-blocked');
        if (x === frame.x && y === frame.y) {
          node.classList.add('has-robot');
          const robot = document.createElement('span');
          robot.className = 'robot-marker';
          robot.textContent = '●';
          robot.setAttribute('aria-hidden', 'true');
          node.append(robot);
        } else if (end) {
          const mark = document.createElement('span');
          mark.className = 'robot-end-symbol'; mark.textContent = '✓';
          node.append(mark);
        } else if (start) {
          const mark = document.createElement('span');
          mark.className = 'robot-start-symbol'; mark.textContent = 'ب';
          node.append(mark);
        }
        cells.push(node);
      }
    }
    board.replaceChildren(...cells);
  }
  function onEdit() {
    if (!activeTaskId) return;
    renderToken++;
    running = false;
    draw({ x: 0, y: 6 });
    updateLineNumbers();
    highlightLine(null);
    announce('المسودة تغيرت. نفّذ الخوارزمية لمشاهدة النتيجة قبل إرسالها للمراجعة.');
    if (runButton) runButton.disabled = locked;
  }
  function mount(taskId, source) {
    if (!runButton) return;
    if (activeTaskId !== taskId) {
      activeTaskId = taskId;
      onEdit();
    } else if (!source.trim() && !running) {
      draw({ x: 0, y: 6 });
    }
    updateLineNumbers();
  }
  function deactivate() {
    if (activeTaskId !== null) {
      renderToken++;
      running = false;
      activeTaskId = null;
    }
  }
  function setLocked(value) {
    locked = !!value;
    if (runButton) runButton.disabled = locked || running;
  }
  async function run() {
    if (running || locked || !sourceBox || !activeTaskId) return;
    const simulation = simulate(sourceBox.value);
    updateLineNumbers();
    highlightLine(null);
    if (simulation.frames.length === 1 && simulation.error) {
      draw(simulation.frames[0]);
      const match = englishDigits(simulation.error).match(/السطر\s+(\d+)/);
      highlightLine(match ? Number(match[1]) : null);
      announce(simulation.error, 'error');
      return;
    }
    running = true;
    const token = ++renderToken;
    setLocked(locked);
    announce('جارٍ تنفيذ التعليمات بالترتيب…');
    const history = [];
    for (const frame of simulation.frames) {
      if (token !== renderToken) return;
      history.push(frame);
      draw(frame, history);
      await new Promise(resolve => setTimeout(resolve, 155));
    }
    if (token !== renderToken) return;
    running = false;
    setLocked(locked);
    if (!simulation.ok) {
      highlightLine(simulation.line || null);
      if (simulation.blocked) draw(simulation.frames.at(-1), simulation.frames, simulation.blocked);
    }
    announce(simulation.ok ? simulation.message : simulation.error, simulation.ok ? 'success' : 'error');
  }
  function init() {
    runButton = document.getElementById('robot-run');
    board = document.getElementById('robot-grid');
    output = document.getElementById('robot-output');
    sourceBox = document.getElementById('submission');
    editor = document.getElementById('robot-editor');
    lineNumbers = document.getElementById('robot-line-numbers');
    if (!runButton || !board || !output || !sourceBox || !editor || !lineNumbers) return;
    runButton.addEventListener('click', run);
    sourceBox.addEventListener('scroll', () => { lineNumbers.scrollTop = sourceBox.scrollTop; });
    updateLineNumbers();
    draw({ x: 0, y: 6 });
  }
  const api = { init, mount, deactivate, setLocked, onEdit, highlightFromReview, simulate, parse, rows };
  host.KhudhaRobotMaze = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
