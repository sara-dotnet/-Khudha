(async () => {
  const progress = document.getElementById('platform-session');
  if (!progress) return;

  async function accountRequest(path, body) {
    const options = { cache: 'no-store' };
    if (body !== undefined) {
      options.method = 'POST';
      options.headers = { 'Content-Type': 'application/json', 'X-Khudha-Request': 'account' };
      options.body = JSON.stringify(body);
    }
    const response = await fetch('/api/account' + path, options);
    if (!response.ok) {
      const error = await response.json().catch(() => null);
      throw new Error(error?.error || (response.status === 429
        ? 'محاولات كثيرة. انتظر دقيقة ثم حاول مجددًا.'
        : 'تعذر إكمال الطلب. حاول مجددًا.'));
    }
    return response.status === 204 ? null : response.json();
  }

  const saved = document.createElement('section');
  saved.className = 'stack';
  saved.setAttribute('aria-live', 'polite');
  progress.before(saved);
  function add(parent, tag, label) {
    const child = document.createElement(tag);
    child.textContent = label;
    parent.append(child);
    return child;
  }
  try {
    const { email, displayName } = await accountRequest('');
    const isResult = new URLSearchParams(location.search).get('result') === '1';
    if (!email && !isResult) {
      add(saved, 'a', 'سجّل الدخول لحفظ تقدمك عبر الأجهزة').href = '/?account=login';
      return;
    }
    for (const section of [progress, document.getElementById('stats'),
      document.getElementById('comparison'), document.getElementById('experiences')?.closest('.grid'),
      document.getElementById('stage')?.closest('label')]) {
      if (section) section.style.display = 'none';
    }
    document.querySelectorAll('.top nav a[href^="#"]').forEach(link => { link.hidden = true; });
    const hero = document.querySelector('main .hero');
    hero.querySelector('h1').textContent = isResult ? 'نتيجة تجربتي' : 'صفحتي';
    hero.querySelector('p').textContent = isResult ? 'راجع المهام التي أكملتها في هذه التجربة.' : 'تجاربك وتقدمك المحفوظ على حسابك.';
    if (isResult) {
      const response = await fetch('/api/session', { cache: 'no-store' });
      if (!response.ok) throw new Error('تعذر تحميل نتيجة التجربة.');
      const snapshot = await response.json();
      const card = add(saved, 'article', '');
      card.className = 'card';
      if (!snapshot.session || !snapshot.experienceComplete) {
        add(card, 'p', 'أكمل مهام التجربة حتى تظهر نتيجتها هنا.');
        add(card, 'a', 'العودة إلى خُضها').href = '/';
        return;
      }
      add(card, 'h2', snapshot.learningPlan?.experienceName || snapshot.session.major || 'تجربتك');
      add(card, 'p', snapshot.progress.completed + ' من ' + snapshot.progress.total + ' مهام مكتملة');
      const list = add(card, 'ul', '');
      for (const task of [...snapshot.history].reverse()) add(list, 'li', task.title + ' · مكتملة');
      const link = add(card, 'a', email ? 'صفحتي' : 'احفظ نتيجتي بإنشاء حساب');
      link.className = 'main-action';
      link.href = email ? '/progress/' : '/?account=save';
      return;
    }
    const profile = add(saved, 'article', '');
    profile.className = 'card';
    add(profile, 'h2', displayName || 'حسابي');
    add(profile, 'p', email).dir = 'ltr';
    const logout = add(profile, 'button', 'تسجيل الخروج');
    logout.type = 'button';
    logout.className = 'quiet';
    logout.onclick = async () => {
      if (!await window.KhudhaConfirmLogout()) return;
      logout.disabled = true;
      try {
        await accountRequest('/logout', {});
        location.assign('/');
      } catch (error) {
        add(profile, 'p', error.message);
        logout.disabled = false;
      }
    };
    const summary = add(saved, 'p', 'جارٍ تحميل تجاربك المحفوظة…');
    const sessions = await accountRequest('/progress');
    summary.textContent = sessions.length
      ? sessions.reduce((sum, session) => sum + session.completed, 0) + ' مهام مكتملة في ' + sessions.length + ' تجربة'
      : 'ستظهر تجاربك هنا بعد أن تبدأ أول تجربة.';
    if (!sessions.length) add(saved, 'a', 'ابدأ تجربة').href = '/';
    for (const session of sessions) {
      const card = add(saved, 'article', '');
      card.className = 'card';
      add(card, 'h2', session.name);
      add(card, 'p', session.completed + ' من ' + session.total + ' مهام مكتملة');
      const bar = add(card, 'progress', '');
      bar.max = session.total;
      bar.value = session.completed;
      bar.setAttribute('aria-label', 'المهام المكتملة');
      const list = add(card, 'ul', '');
      for (const task of session.tasks)
        add(list, 'li', task.title + ' · ' + (task.status === 'Completed' ? 'مكتملة' : 'قيد التنفيذ'));
      const resume = add(card, 'button', 'افتح التجربة');
      resume.type = 'button';
      resume.className = 'main-action';
      resume.onclick = async () => {
        resume.disabled = true;
        try {
          await accountRequest('/sessions/' + session.id, {});
          location.assign('/');
        } catch (error) { summary.textContent = error.message; resume.disabled = false; }
      };
    }
  } catch (error) { add(saved, 'p', error.message); }
})();
