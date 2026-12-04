window.KhudhaDesignProject = (() => {
  const brandFields = {
    mark: ['الرمز', ['مدارات متقاطعة', 'قوس ونقطة', 'وحدات هندسية']],
    lockup: ['تركيب العلامة', ['أفقي', 'رأسي']],
    scale: ['حجم الرمز نسبةً إلى الاسم', ['صغير', 'متوسط', 'كبير']],
    surface: ['لون الخلفية', ['عاجي', 'حبري', 'وردي فاتح']],
    ink: ['لون النص', ['أبيض', 'أسود', 'بنفسجي داكن']],
    accent: ['لون الإبراز', ['أخضر ليموني', 'برتقالي', 'بنفسجي']],
    type: ['الخط', ['هندسي عريض', 'هادئ خفيف', 'طباعي متباين']],
    pattern: ['النمط المساند', ['حلقات', 'نقاط', 'شرائط']],
    patternPlacement: ['موضع النمط', ['يمين', 'يسار', 'أسفل']],
    patternDensity: ['كثافة النمط', ['متباعدة', 'متقاربة']],
    poster: ['أبرز عنصر في الملصق', ['عنوان الحدث', 'موعد الحدث', 'مكان الحدث']],
    ticket: ['أبرز عنصر في البطاقة', ['عنوان الحدث', 'موعد الحدث', 'مكان الحدث']]
  };
  const colors = {
    'عاجي':'#f9f3e7', 'حبري':'#212033', 'وردي فاتح':'#f3deed',
    'أبيض':'#ffffff', 'أسود':'#1d1b23', 'بنفسجي داكن':'#422359',
    'أخضر ليموني':'#d3ec6c', 'برتقالي':'#fb9a55', 'بنفسجي':'#ab86ea'
  };
  const brandKeys = Object.keys(brandFields).slice(0, 8);
  const patternSettings = ['patternPlacement', 'patternDensity'];
  const uxFields = {
    successTitle: 'عنوان حالة النجاح', successBody: 'رسالة حالة النجاح', successAction: 'زر حالة النجاح',
    failTitle: 'عنوان حالة التعذّر', failBody: 'رسالة حالة التعذّر', failAction: 'زر حالة التعذّر',
    destination: ['وجهة زر التعذّر', ['قائمة الورش', 'قائمة الانتظار', 'تفاصيل الورشة']]
  };

  function add(parent, tag, text) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    parent.append(node);
    return node;
  }
  function button(parent, label, click) {
    const node = add(parent, 'button', label);
    node.type = 'button';
    node.onclick = click;
    return node;
  }
  function read(key) {
    try { return JSON.parse(localStorage.getItem(key)) || {}; } catch { return {}; }
  }
  function exportImage(canvas) {
    return canvas.toDataURL('image/jpeg', .86).split(',')[1];
  }

  function mount(host, task, slug, step, taskId, sessionId, onChange) {
    const identity = slug === 'identity';
    const key = 'khudha.design-project.' + taskId;
    const collection = sessionId ? 'khudha.madar.' + sessionId : null;
    const state = read(key);
    const required = identity
      ? (step === 1 ? brandKeys.slice(0, 3) : step === 2 ? brandKeys.slice(3) : [...brandKeys, 'poster', 'ticket'])
      : Object.keys(uxFields);
    const visible = identity && step > 1
      ? [...brandKeys, ...patternSettings, ...required.filter(key => !brandKeys.includes(key))]
      : required;
    const definitions = identity ? brandFields : uxFields;
    host.replaceChildren();
    host.className = 'card studio-lab';
    host.hidden = false;
    add(host, 'p', 'ماذا تتعلم؟ ' + task.goal);
    const controls = add(host, 'fieldset');
    controls.className = 'studio-controls design-project';
    const inputs = add(controls, 'div');
    inputs.className = 'design-project-inputs';
    const elements = {};
    for (const key of visible) {
      const definition = definitions[key];
      const label = add(inputs, 'label', Array.isArray(definition) ? definition[0] : definition);
      const input = add(label, Array.isArray(definition) ? 'select' : 'input');
      if (Array.isArray(definition)) {
        add(input, 'option', 'اختر…').value = '';
        for (const option of definition[1]) add(input, 'option', option).value = option;
      } else input.maxLength = key.endsWith('Body') ? 86 : 30;
      input.value = state[key] || '';
      input.oninput = () => {
        state[key] = input.value;
        state.tests = [];
        refresh();
      };
      elements[key] = input;
    }
    if (identity && step > 1 && collection) {
      const previous = read(collection);
      if (brandKeys.some(key => previous[key])) button(controls, 'استورد اختياراتك السابقة', () => {
        for (const key of [...brandKeys, ...patternSettings]) {
          if (!elements[key] || !previous[key]) continue;
          elements[key].value = state[key] = previous[key];
        }
        state.tests = [];
        refresh();
      });
    }
    const canvas = add(controls, 'canvas');
    canvas.width = 800;
    canvas.height = 540;
    canvas.setAttribute('role', 'img');
    const ctx = canvas.getContext('2d');
    const testArea = add(controls, 'div');
    testArea.className = 'design-project-tests';
    const output = add(controls, 'p');
    output.setAttribute('role', 'status');
    const reasonLabel = add(controls, 'label', 'ملاحظتك من الاختبار وتفسير قرارك');
    const reason = add(reasonLabel, 'textarea');
    reason.rows = 3;
    reason.maxLength = 650;
    reason.value = state.reason || '';
    reason.oninput = () => { state.reason = reason.value; persist(); };

    const expectedTests = identity ? [step === 1 ? 'تصغير العلامة' : step === 2 ? 'تدرج رمادي' : 'مقارنة التطبيقين']
      : ['نجاح الحجز', 'تعذّر الحجز'];
    let gray = false;
    let small = false;
    let compare = false;

    function isReady() { return required.every(key => state[key]?.trim()); }
    function problem() {
      if (!isReady()) return 'أكمل الحقول اللازمة في لوحة العمل.';
      if (!expectedTests.every(test => state.tests?.includes(test))) return 'اختبر النسخة الحالية قبل إرسالها.';
      if (!reason.value.trim()) return 'اكتب ما لاحظته في الاختبار وسبب قرارك.';
      return '';
    }
    function summary() {
      const fields = visible.filter(key => state[key]?.trim()).map(key => {
        const definition = definitions[key];
        return (Array.isArray(definition) ? definition[0] : definition) + ' · ' + state[key].trim();
      });
      return ['لوحة التصميم · ' + task.title, ...fields, 'الاختبارات · ' + (state.tests || []).join('، '),
        'الملاحظة والتبرير · ' + reason.value.trim().replace(/[\r\n]+/g, ' ')].join('\n');
    }
    function persist() {
      try {
        localStorage.setItem(key, JSON.stringify(state));
        if (identity && collection && isReady()) {
          const latest = read(collection);
          for (const key of [...brandKeys, ...patternSettings]) if (state[key]) latest[key] = state[key];
          localStorage.setItem(collection, JSON.stringify(latest));
        }
      } catch {
        output.textContent = 'تعذّر حفظ المسودة في هذا المتصفح. يمكنك إرسالها من الصفحة الحالية.';
      }
      onChange(problem() ? '' : summary());
    }
    function tested(label) {
      if (!isReady()) { output.textContent = 'أكمل تصميمك أولًا، ثم شغّل الاختبار.'; return false; }
      state.tests = [...new Set([...(state.tests || []), label])];
      output.textContent = 'تمت معاينة ' + label + ' للنسخة الحالية.';
      persist();
      return true;
    }

    function rect(x, y, w, h, color, radius = 0) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, radius);
      ctx.fill();
    }
    function text(value, x, y, size, color, font = '700 Alexandria, sans-serif', width = 270) {
      const [weight, ...family] = font.split(' ');
      ctx.font = weight + ' ' + size + 'px ' + family.join(' ');
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.direction = 'rtl';
      ctx.fillStyle = color;
      ctx.fillText(value, x, y, width);
    }
    function mark(x, y, size, color) {
      if (!state.mark) return;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(size, size);
      ctx.strokeStyle = ctx.fillStyle = color;
      ctx.lineWidth = .09;
      ctx.lineCap = 'round';
      if (state.mark === 'مدارات متقاطعة') {
        for (const angle of [-.65, .65]) {
          ctx.beginPath();
          ctx.ellipse(0, 0, .48, .21, angle, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else if (state.mark === 'قوس ونقطة') {
        ctx.beginPath();
        ctx.arc(0, 0, .35, Math.PI, 2 * Math.PI);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, .14, .09, 0, Math.PI * 2);
        ctx.fill();
      } else {
        for (const [left, top] of [[-.4, -.28], [.05, -.43], [-.12, .09]]) rect(left, top, .31, .31, color, .05);
      }
      ctx.restore();
    }
    function lockup(x, y, scale, ink, accent, font) {
      const size = ({'صغير':32, 'متوسط':53, 'كبير':76})[state.scale] || 48;
      const vertical = state.lockup === 'رأسي';
      mark(x + (vertical ? 0 : 67 * scale), y - (vertical ? 41 * scale : 0), size * scale, accent);
      text('مدار', x - (vertical ? 0 : 25 * scale), y + (vertical ? 24 * scale : 0), 46 * scale, ink, font);
    }
    function pattern(x, y, w, h, accent, ink) {
      if (!state.pattern) return;
      const pitch = state.patternDensity === 'متقاربة' ? 32 : 53;
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 16);
      ctx.clip();
      rect(x, y, w, h, accent);
      ctx.globalAlpha = .46;
      ctx.strokeStyle = ink;
      ctx.fillStyle = ink;
      ctx.lineWidth = 2.5;
      for (let row = 0; row <= Math.ceil(h / pitch); row++) {
        for (let col = 0; col <= Math.ceil(w / pitch); col++) {
          const px = x + col * pitch + (row % 2) * pitch / 2;
          const py = y + row * pitch;
          ctx.beginPath();
          if (state.pattern === 'شرائط') {
            ctx.moveTo(px - pitch * .26, py + pitch * .25);
            ctx.lineTo(px + pitch * .26, py - pitch * .25);
            ctx.stroke();
          } else {
            ctx.arc(px, py, pitch * (state.pattern === 'نقاط' ? .095 : .31), 0, 2 * Math.PI);
            if (state.pattern === 'نقاط') ctx.fill(); else ctx.stroke();
          }
        }
      }
      ctx.restore();
    }
    function paintBrand() {
      const surface = colors[state.surface] || '#ffffff';
      const ink = colors[state.ink] || '#201c27';
      const accent = colors[state.accent] || '#625b6c';
      const font = ({'هندسي عريض':'850 Alexandria, sans-serif','هادئ خفيف':'400 Alexandria, sans-serif','طباعي متباين':'700 Georgia, serif'})[state.type] || '700 Alexandria, sans-serif';
      if (step === 1) {
        text('العلامة بالحجم العادي', 400, 64, 20, '#30283c');
        rect(135, 102, 530, 200, '#ffffff', 20);
        lockup(400, 203, 1.7, ink, accent, font);
        text('العلامة عند التصغير', 400, 352, 19, '#30283c');
        rect(320, 380, 160, 95, '#ffffff', 18);
        lockup(400, 428, small ? .34 : .54, ink, accent, font);
      } else if (step === 2) {
        rect(48, 44, 704, 452, surface, 25);
        const bottom = state.patternPlacement === 'أسفل';
        const right = state.patternPlacement === 'يمين';
        const side = state.pattern && !bottom;
        const center = side ? (right ? 300 : 500) : 400;
        if (bottom) pattern(76, 401, 648, 68, accent, ink);
        else pattern(right ? 548 : 76, 72, 176, 396, accent, ink);
        lockup(center, 165, 1.2, ink, ink, font);
        text('مهرجان المشاريع الإبداعية', center, 242, 24, ink, font, 340);
        for (const [i, label] of ['الخلفية', 'النص', 'الإبراز'].entries()) {
          const x = center + (1 - i) * 92;
          rect(x - 34, 290, 68, 40, ink, 9);
          rect(x - 33, 291, 66, 38, [surface, ink, accent][i], 8);
          text(label, x, 353, 16, ink);
        }
      } else {
        const information = {'عنوان الحدث':'مهرجان مدار', 'موعد الحدث':'21 أكتوبر · 4 مساءً', 'مكان الحدث':'قاعة الابتكار · البوابة 2'};
        const applications = [
          {label:'ملصق المهرجان', x:64, y:85, w:300, h:395, lead:state.poster},
          {label:'بطاقة الدخول', x:393, y:168, w:345, h:240, lead:state.ticket}
        ];
        for (const {label,x,y,w,h,lead} of applications) {
          text(label,x+w/2,y-22,19,'#30283c');
          if (compare) rect(x-5,y-5,w+10,h+10,'#65418e',22);
          rect(x,y,w,h,surface,18);
          const bandWidth = state.patternPlacement === 'أسفل' ? w - 28 : Math.round(w * .63);
          const bandX = state.patternPlacement === 'يمين' ? x + w - bandWidth - 14 : x + 14;
          const bandHeight = h > 300 ? 77 : 28;
          pattern(bandX, y + h - bandHeight - 9, bandWidth, bandHeight, accent, ink);
          lockup(x+w/2,y+54,.64,ink,ink,font);
          const order = [lead,...Object.keys(information).filter(item => item !== lead)].filter(Boolean);
          order.forEach((item,i) => text(information[item],x+w/2,y+(h>300?151:105)+i*(h>300?38:31),i===0 && lead ? 32 : 19,ink,font,w-30));
        }
      }
    }
    function paintUx() {
      for (const [i,outcome] of ['success','fail'].entries()) {
        const x = 66+i*350;
        rect(x,47,318,445,'#fff',24);
        text('ورش الجامعة',x+159,90,20,'#51435e');
        text(state[outcome+'Title'] || 'عنوان الحالة',x+159,190,25,'#292133');
        text(state[outcome+'Body'] || 'رسالة الحالة',x+159,249,18,'#51435e');
        rect(x+24,309,270,54,'#6b48a1',12);
        text(state[outcome+'Action'] || 'نص الزر',x+159,336,18,'#fff');
        if (outcome === 'fail' && state.destination) text('الوجهة: '+state.destination,x+159,409,16,'#51435e');
      }
    }
    function paint() {
      ctx.filter = gray ? 'grayscale(1)' : 'none';
      rect(0,0,800,540,'#eae4f0');
      if (identity) paintBrand(); else paintUx();
      ctx.filter = 'none';
      const description = visible.filter(key => state[key]).map(key => {
        const definition = definitions[key];
        return (Array.isArray(definition) ? definition[0] : definition) + ': ' + state[key];
      });
      canvas.setAttribute('aria-label', 'معاينة ' + task.title + (description.length ? ' · ' + description.join('، ') : ' · بانتظار اختياراتك'));
    }
    function refresh() {
      gray = false;
      small = false;
      compare = false;
      output.textContent = '';
      paint();
      persist();
    }

    if (identity) {
      const label = expectedTests[0];
      button(testArea, 'اختبر: '+label, () => {
        if (!tested(label)) return;
        gray = step === 2;
        small = step === 1;
        compare = step === 3;
        paint();
      });
      if (step < 3) button(testArea, 'اعرض المعاينة الأصلية', () => {
        gray = false;
        small = false;
        paint();
      });
    } else {
      const scenario = add(testArea, 'label', 'سيناريو المحاكاة');
      const select = add(scenario, 'select');
      add(select, 'option', 'اختر حالة للاختبار').value = '';
      add(select, 'option', 'المقعد متاح').value = 'success';
      add(select, 'option', 'نفدت المقاعد').value = 'fail';
      const simulation = add(testArea,'section');
      simulation.className = 'design-project-simulation';
      simulation.hidden = true;
      button(testArea, 'احجز ورشة التصميم', () => {
        if (!select.value || !isReady()) {
          output.textContent = 'أكمل الشاشتين وحدّد سيناريو المحاكاة.';
          return;
        }
        const outcome = select.value;
        simulation.replaceChildren();
        simulation.hidden = false;
        add(simulation, 'h3', state[outcome+'Title']);
        add(simulation, 'p', state[outcome+'Body']);
        button(simulation, state[outcome+'Action'], () => {
          simulation.replaceChildren();
          add(simulation, 'p', outcome === 'fail' ? state.destination : 'حجوزاتي');
          tested(outcome === 'fail' ? expectedTests[1] : expectedTests[0]);
        }).focus();
      });
      inputs.addEventListener('input', () => { simulation.hidden = true; });
    }
    paint();
    document.fonts?.ready.then(() => { if (canvas.isConnected) paint(); });
    return {
      validateSilent: () => !problem(),
      validate: () => { const error = problem(); if (error) output.textContent = error; return !error; },
      image: () => {
        const testedView = [gray,small,compare];
        gray = small = compare = false;
        paint();
        const image = exportImage(canvas);
        [gray,small,compare] = testedView;
        paint();
        return image;
      },
      summary,
      setLocked: locked => { controls.disabled = locked; }
    };
  }
  return { mount };
})();
