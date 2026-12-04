(() => {
  const narrow = matchMedia('(max-width: 700px)');
  const header = document.querySelector('body > header, .site-header');
  if (!header) return;
  const bar = document.createElement('div');
  bar.className = 'phone-bar';
  bar.innerHTML = '<button type="button" aria-label="فتح القائمة" aria-haspopup="dialog" aria-controls="phone-menu"><svg viewBox="0 0 24 24"><path d="M3 6h18M3 12h18M3 18h18"/></svg></button><span>خُضها</span><a href="/#home" aria-label="الرئيسية"><svg viewBox="0 0 24 24"><path d="m3 10 9-7 9 7v10h-6v-7H9v7H3z"/></svg></a>';
  const drawer = document.createElement('dialog');
  drawer.id = 'phone-menu';
  drawer.setAttribute('aria-label', 'قائمة التنقل');
  drawer.innerHTML = '<button class="phone-close" aria-label="إغلاق القائمة">×</button><a class="phone-account"><span class="phone-avatar"></span><strong></strong></a><nav aria-label="التنقل الرئيسي"></nav><nav aria-label="استكشاف خُضها"><a href="/#start-section">استكشف التخصصات</a><a href="/#how">كيف تعمل المنصة</a></nav>';
  const nav = drawer.querySelector('nav');
  const account = drawer.querySelector('.phone-account');
  function open() {
    const profile = header.querySelector('a[href*="profile.html"]:not([hidden])');
    const avatar = profile?.querySelector('.auth-avatar');
    const portrait = drawer.querySelector('.phone-avatar');
    portrait.replaceChildren(...(avatar ? Array.from(avatar.childNodes, n => n.cloneNode(true)) : ['◯']));
    account.href = profile?.href || '/?account=login';
    account.querySelector('strong').textContent = profile ? 'حسابي' : 'تسجيل الدخول';
    nav.replaceChildren();
    const links = header.querySelectorAll('nav a');
    for (const link of links) {
      const item = document.createElement('a');
      item.href = link.href;
      item.textContent = link.textContent;
      if (link.matches('[aria-current="page"],.active')) item.setAttribute('aria-current','page');
      item.onclick = event => { event.preventDefault(); drawer.close(); link.click(); };
      nav.append(item);
    }
    const logout = header.querySelector('.nav-actions button:not([id])');
    if (logout) {
      const button = document.createElement('button');
      button.textContent = logout.textContent;
      button.onclick = () => { drawer.close(); logout.click(); };
      nav.append(button);
    }
    drawer.showModal();
  }
  account.onclick = event => {
    drawer.close();
    const login = document.getElementById('auth-open');
    if (login && !login.hidden && !account.href.includes('profile.html')) {
      event.preventDefault(); login.click();
    }
  };
  for (const shortcut of drawer.querySelectorAll('nav + nav a')) {
    shortcut.addEventListener('click', () => drawer.close());
  }
  drawer.querySelector('button').onclick = () => drawer.close();
  drawer.onclick = e => {
    const r = drawer.getBoundingClientRect();
    if (e.target === drawer && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) drawer.close();
  };
  bar.querySelector('button').onclick = open;
  bar.querySelector('a').onclick = event => {
    const home = document.getElementById('home-nav');
    if (home) { event.preventDefault(); home.click(); }
  };
  function sync() {
    if (narrow.matches) {
      header.before(bar);
      document.body.append(drawer);
      header.classList.add('phone-replaced');
    } else {
      if (drawer.open) drawer.close();
      header.classList.remove('phone-replaced');
      bar.remove(); drawer.remove();
    }
  }
  narrow.addEventListener('change', sync);
  sync();
})();
