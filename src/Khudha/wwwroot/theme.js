(() => {
  const key = 'khudha.theme';
  function apply(value) {
    value = value === 'dark' ? 'dark' : 'light';
    document.documentElement.dataset.theme = value;
    try { localStorage.setItem(key, value); } catch {}
    document.dispatchEvent(new CustomEvent('khudha:theme', { detail: value }));
  }
  let initial = 'light';
  try { initial = localStorage.getItem(key) || 'light'; } catch {}
  apply(initial);
  window.KhudhaTheme = { apply, get: () => document.documentElement.dataset.theme };
  window.addEventListener('storage', e => { if (e.key === key) apply(e.newValue); });
  const ready = fetch('/api/profile', { cache: 'no-store' }).then(async response => {
    if (response.status === 401) { apply('light'); return null; }
    if (!response.ok) return null;
    const profile = await response.json();
    apply(profile.theme);
    return profile;
  }).catch(() => null);
  window.KhudhaProfileReady = ready;
  // Map legacy neutral surfaces as well as shared tokens. Creative outputs keep their own palette.
  document.addEventListener('DOMContentLoaded', () => {
    const sheet = document.createElement('style'); sheet.id = 'khudha-dark-surfaces';
    const skip = /graphic-audit|graphic-logo|graphic-proof|liveposter|poster-stage|floor|furniture|maze|robot|artboard|book-cover|canvas|theme-preview|light-preview|dark-preview|wall|art-image|art-shape|art-text/;
    function mapColor(value, property) {
      return value.replace(/#[0-9a-f]{3,8}\b|rgba?\([^)]*\)|\bwhite\b|\bblack\b/gi, token => {
        const sample = document.createElement('span'); sample.style.color = token;
        // Convert named/hex colors without changing transparent backgrounds or brand colors.
        let r,g,b,a=1;
        if (token.toLowerCase()==='white') r=g=b=255;
        else if (token.toLowerCase()==='black') r=g=b=0;
        else if(token[0]==='#') {
          let hex=token.slice(1); if(hex.length===3||hex.length===4) hex=[...hex].map(c=>c+c).join('');
          if(hex.length!==6&&hex.length!==8) return token;
          [r,g,b]=[0,2,4].map(i=>parseInt(hex.slice(i,i+2),16)); if(hex.length===8)a=parseInt(hex.slice(6),16)/255;
        } else { const parts=token.match(/[\d.]+/g)?.map(Number); if(!parts||parts.length<3)return token; [r,g,b]=parts; a=parts[3]??1; }
        if(a<0.7)return token;
        const max=Math.max(r,g,b),min=Math.min(r,g,b),light=(max+min)/2;
        if(property.startsWith('background')&&light>190)return max-min>18?'var(--soft)':'var(--paper)';
        if(property==='color'&&max-min<70&&light<185)return light<100?'var(--ink)':'var(--muted)';
        if(property.startsWith('border')&&light>160)return 'var(--line)';
        return token;
      });
    }
    function walk(rules) {
      let output='';
      for(const rule of rules) {
        if(rule.type===1 && !skip.test(rule.selectorText) && !rule.selectorText.includes('data-theme')) {
          const changes=[];
          for(const prop of rule.style) {
            if(!/^(color|background(?:-color|-image)?|border(?:-(?:top|bottom|left|right|inline|block))?(?:-color)?)$/.test(prop))continue;
            const original=rule.style.getPropertyValue(prop), mapped=mapColor(original,prop);
            if(original!==mapped) changes.push(prop+':'+mapped+' !important');
          }
          if(changes.length) {
            const selector=rule.selectorText.split(',').map(s=>/^\s*(html|:root)/.test(s)?s.replace(/^(\s*)(html|:root)/,'$1html[data-theme="dark"]'):'html[data-theme="dark"] '+s.trim()).join(',');
            output+=selector+'{'+changes.join(';')+'}';
          }
        } else if(rule.cssRules && rule.conditionText) output+='@'+(rule.type===4?'media':'supports')+' '+rule.conditionText+'{'+walk(rule.cssRules)+'}';
      }
      return output;
    }
    let css='';
    for(const style of document.styleSheets) {
      if(style.href?.includes('theme.css')||style.href?.includes('profile.css'))continue;
      try { css+=walk(style.cssRules); } catch {}
    }
    sheet.textContent=css; document.head.append(sheet);
  });
  let currentProfile = null;
  function updateAccountLinks() {
    if (!currentProfile) return;
    for (const link of document.querySelectorAll('#profile-link, #progress-auth-link')) {
      link.href = '/profile.html'; link.hidden = false;
      link.classList.add('account-avatar-link'); link.setAttribute('aria-label', 'الملف الشخصي');
      link.title = 'الملف الشخصي';
      const photo = currentProfile.avatar || '';
      const initial = (currentProfile.displayName || currentProfile.email || 'خ').slice(0,1);
      const child = link.firstElementChild;
      const valid = link.childNodes.length === 1 && child?.classList.contains('auth-avatar') &&
        (photo ? child.querySelector('img')?.getAttribute('src') === photo : child.textContent === initial && !child.querySelector('img'));
      if (valid) continue;
      const avatar = document.createElement('span'); avatar.className = 'auth-avatar'; avatar.setAttribute('aria-hidden','true');
      if (photo) { const img = new Image(); img.src = photo; img.alt = ''; avatar.append(img); }
      else avatar.textContent = initial;
      link.replaceChildren(avatar);
    }
  }
  document.addEventListener('khudha:profile', event => { currentProfile = event.detail; updateAccountLinks(); });
  document.addEventListener('DOMContentLoaded', async () => {
    const profile = await ready;
    currentProfile ||= profile;
    if (!currentProfile) return;
    updateAccountLinks();
    for (const header of document.querySelectorAll('header,.top'))
      new MutationObserver(updateAccountLinks).observe(header, { childList: true, subtree: true });
  });
})();
