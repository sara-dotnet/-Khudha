(async () => {
  const projects = window.KhudhaProjects;
  const $ = id => document.getElementById(id);
  let storage, storageKey;
  try {
    const response = await fetch('/api/account', { cache: 'no-store' });
    if (!response.ok) throw Error('account');
    const account = await response.json();
    storage = account.email ? localStorage : sessionStorage;
    storageKey = account.email
      ? 'khudha.project-roles.account.' + account.email.trim().toLowerCase()
      : 'khudha.project-roles.guest';
  } catch {
    $('project-storage').textContent = 'يمكنك تجربة الأدوار الآن. تعذّر التحقق من الحساب لحفظ اختياراتك.';
  }
  window.addEventListener('pageshow', event => { if (event.persisted) location.reload(); });
  const interestLabels = {
    yes: 'شدّني هذا النوع من العمل',
    maybe: 'أحتاج إلى تجربة أخرى',
    no: 'أفضّل نوعًا آخر من العمل'
  };

  function element(tag, content, className) {
    const node = document.createElement(tag);
    if (content !== undefined) node.textContent = content;
    if (className) node.className = className;
    return node;
  }

  function readAttempts() {
    let saved;
    try { saved = JSON.parse(storage?.getItem(storageKey)); } catch {}
    return Object.fromEntries(Object.entries(projects).map(([project, config]) => [
      project, Object.fromEntries(Object.entries(config.roles).map(([role, definition]) => {
        const previous = saved?.[project]?.[role];
        const choices = {};
        for (const { key, options } of definition.fields) {
          const value = previous?.choices?.[key];
          if (Object.hasOwn(options, value)) choices[key] = value;
        }
        const tested = previous?.tested === true && definition.fields.every(field => choices[field.key]);
        const interest = tested && Object.hasOwn(interestLabels, previous?.interest) ? previous.interest : '';
        return [role, { choices, tested, interest }];
      }))
    ]));
  }

  const attempts = readAttempts();
  let projectId, roleId;
  let comparing = false;

  function persist() {
    try { storage?.setItem(storageKey, JSON.stringify(attempts)); }
    catch { $('project-storage').textContent = 'تعذّر حفظ الاختيارات في المتصفح.'; }
  }

  function showHeading(heading) {
    heading.focus({ preventScroll: true });
    if (window.KhudhaMotion) window.KhudhaMotion.scrollTo(heading, { block: 'nearest' });
    else heading.scrollIntoView({ block: 'nearest' });
  }

  function selectProject(id) {
    projectId = id;
    const project = projects[id];
    roleId = Object.keys(project.roles)[0];
    comparing = false;
    $('project-name').textContent = project.name;
    $('project-brief').textContent = project.brief;
    $('project-work').hidden = false;
    $('project-picker').querySelectorAll('button').forEach(button => {
      button.setAttribute('aria-pressed', String(button.value === id));
    });
    $('project-roles').replaceChildren(...Object.entries(project.roles).map(([key, role]) => {
      const button = element('button', undefined, 'project-role');
      button.type = 'button';
      button.value = key;
      button.append(element('strong', role.name), element('span', role.focus));
      button.addEventListener('click', () => {
        roleId = key;
        showRole();
        showHeading($('role-title'));
      });
      return button;
    }));
    showRole();
    showHeading($('project-name'));
  }

  function showRole() {
    const role = projects[projectId].roles[roleId];
    const attempt = attempts[projectId][roleId];
    $('role-title').textContent = role.task;
    $('role-brief').textContent = role.brief;
    $('role-hint').open = false;
    $('role-hint').querySelector('p').textContent = role.hint;
    $('project-roles').querySelectorAll('button').forEach(button => {
      button.setAttribute('aria-pressed', String(button.value === roleId));
    });
    $('role-fields').replaceChildren(...role.fields.map(field => {
      const label = element('label', field.label);
      const select = element('select');
      select.name = field.key;
      select.required = true;
      select.append(new Option('اختر', '', true, true));
      for (const [value, display] of Object.entries(field.options)) select.append(new Option(display, value));
      select.value = attempt.choices[field.key] || '';
      label.append(select);
      return label;
    }));
    renderPreview();
    renderResult();
  }

  function renderPreview() {
    const preview = $('role-preview');
    preview.hidden = roleId !== 'architecture' && roleId !== 'graphic';
    preview.replaceChildren();
    const { choices } = attempts[projectId][roleId];
    if (roleId === 'architecture') {
      const plan = element('div', undefined, 'project-map');
      const entrance = element('div', 'ساحة الدخول', 'project-map-entrance');
      const junction = element('div', 'نقطة التفرّع', 'project-map-junction');
      const hall = element('div', undefined, 'project-map-halls');
      hall.append(element('div', 'قاعة التصميم'), element('div', 'قاعة البرمجة'));
      for (const [key, label] of [['desk','الاستقبال'], ['waiting','الانتظار']]) {
        const area = { plaza: entrance, junction, hall }[choices[key]];
        if (area) area.append(element('span', label, 'project-map-marker'));
      }
      plan.append(entrance, junction, hall);
      preview.append(plan);
    }
    if (roleId === 'graphic') {
      preview.hidden = !choices.headline;
      const sign = element('div', undefined, 'project-sign');
      const directions = element('div', undefined, 'project-directions');
      directions.append(element('span', 'ورشة التصميم →'), element('span', '← ورشة البرمجة'));
      if (choices.headline && choices.headline !== 'workshops') {
        sign.append(element('strong', choices.headline === 'welcome' ? 'أهلًا بزوارنا' : 'معرض التخصصات'));
      } else {
        directions.classList.add('prominent');
      }
      sign.append(directions);
      preview.append(sign);
    }
  }

  function renderResult() {
    const role = projects[projectId].roles[roleId];
    const attempt = attempts[projectId][roleId];
    $('role-result').hidden = !attempt.tested;
    $('role-interest').value = attempt.interest;
    if (attempt.tested) {
      $('result-detail').replaceChildren(...role.review(attempt.choices).map(resultBlock));
    } else {
      $('result-detail').replaceChildren();
    }
    refreshComparison();
  }

  function resultBlock(result) {
    const block = element('div', undefined, 'project-result-block');
    block.append(element('strong', result.title));
    if (result.text) block.append(element('p', result.text));
    if (result.rows) {
      const table = element('table');
      table.setAttribute('aria-label', result.title);
      const row = table.createTHead().insertRow();
      for (const label of result.columns) {
        const cell = element('th', label);
        cell.scope = 'col';
        row.append(cell);
      }
      const body = table.createTBody();
      for (const values of result.rows) {
        const row = body.insertRow();
        for (const value of values) row.insertCell().textContent = value;
      }
      const scroll = element('div', undefined, 'project-table-scroll');
      scroll.tabIndex = 0;
      scroll.setAttribute('role', 'region');
      scroll.setAttribute('aria-label', result.title);
      scroll.append(table);
      block.append(scroll);
    }
    return block;
  }

  function refreshComparison() {
    const roles = projects[projectId].roles;
    const done = Object.values(attempts[projectId]).filter(attempt => attempt.tested).length;
    const total = Object.keys(roles).length;
    $('project-progress').textContent = 'الأدوار المُجرَّبة ' + done + ' من ' + total;
    $('role-compare').disabled = done < total;
    const visible = comparing && done === total;
    $('role-compare').setAttribute('aria-expanded', String(visible));
    $('project-comparison').hidden = !visible;
    if (!visible) return;
    $('compare-columns').replaceChildren(...Object.entries(roles).map(([id, role]) => {
      const attempt = attempts[projectId][id];
      const summary = element('article', undefined, 'project-comparison-column');
      const choices = element('dl', undefined, 'comparison-choices');
      for (const field of role.fields) {
        choices.append(element('dt', field.label), element('dd', field.options[attempt.choices[field.key]]));
      }
      summary.append(element('h3', role.name), element('p', role.focus), choices);
      for (const result of role.review(attempt.choices)) {
        if (result.text) summary.append(resultBlock(result));
      }
      summary.append(element('strong', 'اهتمامك بهذا الدور'), element('p', interestLabels[attempt.interest] || 'يمكنك تسجيل رأيك في نتيجة الدور.'));
      return summary;
    }));
  }

  $('role-form').addEventListener('change', event => {
    if (!(event.target instanceof HTMLSelectElement)) return;
    const { name, value } = event.target;
    const field = projects[projectId].roles[roleId].fields.find(item => item.key === name);
    if (!field || (value && !Object.hasOwn(field.options, value))) return;
    const attempt = attempts[projectId][roleId];
    if (value) attempt.choices[name] = value;
    else delete attempt.choices[name];
    attempt.tested = false;
    attempt.interest = '';
    comparing = false;
    persist();
    renderPreview();
    renderResult();
  });

  $('role-form').addEventListener('submit', event => {
    event.preventDefault();
    attempts[projectId][roleId].tested = true;
    persist();
    renderResult();
    showHeading($('role-result-title'));
  });

  $('role-interest').addEventListener('change', event => {
    attempts[projectId][roleId].interest = event.target.value;
    persist();
    refreshComparison();
  });

  $('role-compare').addEventListener('click', () => {
    comparing = !comparing;
    refreshComparison();
    if (comparing) showHeading($('compare-title'));
  });

  $('project-picker').replaceChildren(...Object.entries(projects).map(([id, project]) => {
    const button = element('button', undefined, 'project-choice');
    button.type = 'button';
    button.value = id;
    button.setAttribute('aria-pressed', 'false');
    const image = new Image();
    image.src = project.image;
    image.alt = '';
    const copy = element('span', undefined, 'project-choice-copy');
    const roleNames = Object.values(project.roles).map(role => role.name).join(' · ');
    copy.append(element('strong', project.name), element('span', project.summary), element('small', roleNames));
    button.append(image, copy);
    button.addEventListener('click', () => selectProject(id));
    return button;
  }));
})();
