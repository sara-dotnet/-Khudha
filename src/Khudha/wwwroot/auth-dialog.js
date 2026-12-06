(() => {
  const byId = id => document.getElementById(id);
  const dialog = byId('auth-dialog');
  const form = byId('auth-form');
  const password = form.elements.password;
  const name = form.elements.displayName;
  const confirmation = form.elements.confirmation;
  const error = byId('auth-error');
  const errorText = byId('auth-error-message');
  const errorLogin = byId('auth-error-login');
  const submit = byId('auth-submit');
  const open = byId('auth-open');
  const profile = byId('profile-link');
  const reveal = byId('auth-reveal');
  function setPasswordVisibility(visible) {
    password.type = visible ? 'text' : 'password';
    reveal.setAttribute('aria-pressed', String(visible));
    reveal.setAttribute('aria-label', visible ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور');
  }

  let register = false;
  let busy = false;

  function message(value, offerLogin = false) {
    error.hidden = !value;
    errorText.textContent = value;
    errorLogin.hidden = !offerLogin;
  }

  function setMode(create) {
    register = create;
    byId('auth-title').textContent = create ? 'إنشاء حساب' : 'تسجيل الدخول';
    byId('auth-intro').textContent = create ? 'احفظ تجاربك وارجع إليها من أي جهاز.' : 'ادخل إلى حسابك وكمّل من حيث وقفت.';
    byId('auth-switch-caption').textContent = create ? 'لديك حساب؟' : 'جديد على خُضها؟';
    byId('auth-switch').textContent = create ? 'تسجيل الدخول' : 'إنشاء حساب';
    submit.textContent = byId('auth-title').textContent;
    for (const field of ['auth-name-field', 'auth-confirm-field', 'auth-password-rule']) byId(field).hidden = !create;
    name.required = confirmation.required = create;
    password.minLength = 1;
    password.autocomplete = create ? 'new-password' : 'current-password';
    password.value = confirmation.value = '';
    setPasswordVisibility(false);
    message('');
  }

  function show(create, focusField = create ? name : form.elements.email) {
    setMode(create);
    if (!dialog.open) dialog.showModal();
    focusField.focus();
  }

  open.onclick = () => show(false);
  byId('auth-close').onclick = byId('auth-guest').onclick = () => { if (!busy) dialog.close(); };
  byId('auth-switch').onclick = () => { if (!busy) show(!register); };
  errorLogin.onclick = () => { if (!busy) show(false, password); };
  dialog.addEventListener('cancel', event => { if (busy) event.preventDefault(); });
  reveal.onclick = () => setPasswordVisibility(password.type === 'password');

  function renderAccount(account) {
    const signedIn = Boolean(account.email);
    open.hidden = signedIn;
    profile.hidden = !signedIn;
    profile.querySelector('.auth-avatar').textContent = (account.displayName || account.email || '').slice(0, 1).toUpperCase();
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (busy) return;
    if (register && password.value !== confirmation.value) {
      message('كلمتا المرور غير متطابقتين.');
      confirmation.focus();
      return;
    }
    busy = submit.disabled = true;
    message('');
    try {
      const response = await fetch('/api/account/' + (register ? 'register' : 'login'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Khudha-Request': 'account' },
        body: JSON.stringify({ email: form.elements.email.value, password: password.value, displayName: register ? name.value : null })
      });
      if (register && response.status === 409) {
        message('هذا البريد الإلكتروني مسجّل بالفعل.', true);
        return;
      }
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(body?.error || (response.status === 429 ? 'انتظر دقيقة ثم أعد المحاولة.' : 'تعذر إكمال الطلب. حاول مجددًا.'));
      }
      window.KhudhaGuestProgress?.clear();
      const result = new URLSearchParams(location.search).get('account') === 'save';
      location.replace(result ? '/progress/?result=1' : '/');
    } catch (failure) { message(failure.message); }
    finally { busy = submit.disabled = false; }
  });

  const entry = new URLSearchParams(location.search).get('account');
  if (entry) show(entry === 'save' || entry === 'register');
  fetch('/api/account', { cache: 'no-store' }).then(response => response.json()).then(account => {
    renderAccount(account);
    if (account.email && dialog.open && !busy) dialog.close();
  }).catch(() => {});
})();
