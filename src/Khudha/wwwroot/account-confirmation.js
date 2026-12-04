(() => {
  let modal, pending, activePromise, previousFocus;
  function finish(confirmed) {
    if (!pending) return;
    const resolve = pending;
    pending = null;
    activePromise = null;
    if (modal.open) modal.close();
    previousFocus?.focus();
    resolve(confirmed);
  }
  function create() {
    modal = document.createElement('dialog');
    modal.className = 'logout-confirm';
    modal.setAttribute('aria-labelledby', 'logout-confirm-title');
    modal.setAttribute('aria-describedby', 'logout-confirm-description');
    const title = document.createElement('h2');
    title.id = 'logout-confirm-title';
    title.textContent = 'هل تريد تسجيل الخروج؟';
    const description = document.createElement('p');
    description.id = 'logout-confirm-description';
    description.textContent = 'يبقى حسابك وتقدمك محفوظين، ويمكنك تسجيل الدخول مجددًا.';
    const actions = document.createElement('div'); actions.className = 'logout-confirm-actions';
    const confirm = document.createElement('button');
    confirm.type = 'button'; confirm.className = 'logout-confirm-primary';
    confirm.textContent = 'تسجيل الخروج'; confirm.onclick = () => finish(true);
    const cancel = document.createElement('button');
    cancel.type = 'button'; cancel.className = 'logout-confirm-cancel';
    cancel.textContent = 'البقاء في الحساب'; cancel.autofocus = true;
    cancel.onclick = () => finish(false);
    actions.append(confirm, cancel); modal.append(title, description, actions);
    document.body.append(modal);
    modal.addEventListener('cancel', event => { event.preventDefault(); finish(false); });
    modal.addEventListener('close', () => { if (!modal.open) finish(false); });
    modal.addEventListener('click', event => {
      if (event.target !== modal) return;
      const bounds = modal.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right ||
          event.clientY < bounds.top || event.clientY > bounds.bottom) finish(false);
    });
  }
  window.KhudhaConfirmLogout = () => {
    if (activePromise) return activePromise;
    if (!modal) create();
    previousFocus = document.activeElement;
    activePromise = new Promise(resolve => { pending = resolve; });
    modal.showModal();
    modal.querySelector('.logout-confirm-cancel').focus();
    return activePromise;
  };
})();
