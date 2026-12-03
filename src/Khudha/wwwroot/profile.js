(async () => {
  const $ = id => document.getElementById(id);
  const status = $('profile-status');
  const say = (text, error = false) => { status.textContent = text; status.dataset.error = String(error); status.setAttribute('role', error ? 'alert' : 'status'); };
  async function request(path, body) {
    const response = await fetch('/api/profile' + path, { method: body === undefined ? 'GET' : 'POST', cache: 'no-store', headers: body === undefined ? {} : { 'Content-Type': 'application/json', 'X-Khudha-Request': 'account' }, body: body === undefined ? undefined : JSON.stringify(body) });
    if (response.status === 401) { location.replace('/?account=login'); throw new Error('سجّل الدخول للمتابعة.'); }
    if (!response.ok) { const data = await response.json().catch(() => ({})); throw new Error(data.error || (response.status === 429 ? 'محاولات كثيرة. انتظر دقيقة وأعد المحاولة.' : 'تعذر حفظ التغييرات. أعد المحاولة.')); }
    return response.status === 204 ? null : response.json();
  }
  let avatar = '', profile, saving = false;
  let imageLoading = false, imageVersion = 0;
  function changed() { return Boolean(profile) && ($('profile-name').value.trim() !== profile.displayName || avatar !== (profile.avatar || '')); }
  function updateSave() {
    const dirty = changed();
    $('save-profile').disabled = saving || imageLoading || !dirty;
    $('personal-save-state').textContent = saving ? 'جارٍ الحفظ…' : (dirty ? 'تغييرات غير محفوظة' : '');
    $('profile-name').readOnly = saving;
    $('photo').disabled = saving;
    $('remove-photo').disabled = saving || imageLoading || !avatar;
    $('cancel-edit').disabled = saving;
  }
  function paint(target, photo, name) {
    target.replaceChildren();
    if (photo) { const image = new Image(); image.src = photo; image.alt = ''; target.append(image); }
    else target.textContent = (name || 'خ').slice(0,1);
  }
  function showIdentity() {
    paint($('profile-photo'), profile.avatar, profile.displayName || profile.email);
    $('profile-display-name').textContent = profile.displayName || 'حسابي';
    $('profile-display-email').textContent = profile.email;
    document.dispatchEvent(new CustomEvent('khudha:profile', {detail: {...profile}}));
  }
  function closeEditor() {
    ++imageVersion; imageLoading = false;
    avatar = profile.avatar || ''; $('profile-name').value = profile.displayName;
    drawAvatar(); updateSave();
    $('personal-editor').hidden = true; $('personal-view').hidden = false; $('edit-profile').focus();
  }
  $('edit-profile').onclick = () => {
    $('personal-view').hidden = true; $('personal-editor').hidden = false; say('');
    updateSave(); $('profile-name').focus();
  };
  $('cancel-edit').onclick = () => { closeEditor(); say(''); };
  function drawAvatar() {
    paint($('avatar-preview'), avatar, $('profile-name').value || profile?.email);
    updateSave();
  }
  const tabs = [...document.querySelectorAll('[data-tab]')];
  function select(tab) {
    tabs.forEach(button => { const active = button === tab; button.setAttribute('aria-selected', String(active)); button.tabIndex = active ? 0 : -1; $(button.dataset.tab).hidden = !active; });
    say('');
  }
  tabs.forEach((tab, i) => {
    tab.onclick = () => select(tab);
    tab.onkeydown = event => {
      let next;
      if (['ArrowDown','ArrowRight'].includes(event.key)) next = (i+1)%tabs.length;
      if (['ArrowUp','ArrowLeft'].includes(event.key)) next = (i+tabs.length-1)%tabs.length;
      if (event.key === 'Home') next = 0;
      if (event.key === 'End') next = tabs.length-1;
      if (next !== undefined) { event.preventDefault(); tabs[next].focus(); select(tabs[next]); }
    };
  });
  document.querySelectorAll('.eye-toggle').forEach(button => button.onclick = () => {
    const input = $(button.getAttribute('aria-controls')); const show = input.type === 'password';
    input.type = show ? 'text' : 'password'; button.setAttribute('aria-pressed', String(show)); button.setAttribute('aria-label', show ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور');
  });
  document.querySelector('.upload-button').onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('photo').click(); } };
  $('photo').onchange = async () => {
    const file = $('photo').files[0]; if (!file) return;
    if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 5*1024*1024) { say('اختر صورة JPG أو PNG أو WebP لا تتجاوز 5 MB.', true); $('photo').value = ''; return; }
    const version = ++imageVersion; imageLoading = true; updateSave();
    const url = URL.createObjectURL(file);
    try {
      const image = new Image(); image.src = url; await image.decode();
      const canvas = document.createElement('canvas'); canvas.width = canvas.height = 192;
      const context = canvas.getContext('2d'); context.fillStyle = '#fff'; context.fillRect(0,0,192,192);
      const size = Math.min(image.naturalWidth,image.naturalHeight);
      context.drawImage(image,(image.naturalWidth-size)/2,(image.naturalHeight-size)/2,size,size,0,0,192,192);
      if (version !== imageVersion) return;
      avatar = canvas.toDataURL('image/jpeg',0.78); drawAvatar(); say('');
    } catch { say('تعذر قراءة الصورة. اختر صورة أخرى.', true); }
    finally { URL.revokeObjectURL(url); if(version === imageVersion) { imageLoading = false; updateSave(); } $('photo').value = ''; }
  };
  $('remove-photo').onclick = () => { ++imageVersion; imageLoading = false; avatar = ''; drawAvatar(); say(''); };
  $('profile-name').oninput = () => { drawAvatar(); say(''); };
  $('personal-form').onsubmit = async event => {
    event.preventDefault();
    if (saving || imageLoading || !changed()) return;
    const submitted = { displayName: $('profile-name').value.trim(), avatar };
    saving = true; updateSave(); say('');
    try {
      await request('', submitted);
      Object.assign(profile, submitted);
      showIdentity(); closeEditor(); say('تم حفظ التغييرات.');
    } catch (error) { say(error.message, true); }
    finally { saving = false; updateSave(); }
  };
  $('password-form').onsubmit = async event => {
    event.preventDefault();
    if ($('new').value !== $('confirm').value) { say('كلمتا المرور الجديدتان غير متطابقتين.', true); $('confirm').focus(); return; }
    const button = event.submitter; button.disabled = true;
    try { await request('/password', { currentPassword: $('current').value, newPassword: $('new').value }); event.target.reset(); document.querySelectorAll('.eye-toggle[aria-pressed=true]').forEach(b=>b.click()); say('تم تحديث كلمة المرور. استخدم الجديدة عند تسجيل الدخول.'); }
    catch (error) { say(error.message, true); } finally { button.disabled = false; }
  };
  const radios = [...document.querySelectorAll('[name=theme]')];
  radios.forEach(radio => radio.onchange = async () => {
    if (!radio.checked) return;
    const before = profile.theme; const next = radio.value;
    radios.forEach(r => r.disabled = true); window.KhudhaTheme.apply(next);
    try { await request('/theme', { theme: next }); profile.theme = next; say('تم حفظ المظهر وتطبيقه على المنصة.'); }
    catch(error) { window.KhudhaTheme.apply(before); radios.forEach(r=>r.checked=r.value===before); say(error.message,true); }
    finally { radios.forEach(r=>r.disabled=false); }
  });
  document.addEventListener('khudha:theme', event => radios.forEach(r=>r.checked=r.value===event.detail));
  $('logout').onclick = async () => {
    if (!await window.KhudhaConfirmLogout()) return;
    $('logout').disabled = true;
    try { const response = await fetch('/api/account/logout',{method:'POST',headers:{'Content-Type':'application/json','X-Khudha-Request':'account'},body:'{}'}); if(!response.ok) throw new Error('تعذر تسجيل الخروج. أعد المحاولة.'); window.KhudhaTheme.apply('light'); location.replace('/'); }
    catch(error) { say(error.message,true); $('logout').disabled=false; }
  };
  try {
    profile = await request(''); avatar = profile.avatar || ''; $('profile-name').value = profile.displayName; $('profile-email').value = profile.email; drawAvatar(); showIdentity();
    window.KhudhaTheme.apply(profile.theme); $('profile-sections').hidden = false; say('');
  } catch(error) { say(error.message,true); }
})();
