(() => {
  if (window.KhudhaMotion) return;
  const root = document.documentElement;
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  const home = document.getElementById('home-view');
  let vendorPromise, generation = 0;
  let context, ambient, background, backgroundTrigger, intro, heroInView = false;
  let heroInitialized = false, refreshFrame = 0;
  let sharedContext, revealObserver, contentObserver, scanFrame = 0;

  function sharedMotion() {
    const selector = '#experience-view .studio-intro, #track-options > *, #experience-view .overview, #experience-view .task-card, #submission-card, #review-card, #task-chat, #course-complete-card, .profile-sidebar, .settings-panel, body > main > .hero, #stats > *, #comparison, #experiences > *, #interests, #app > .grid > .card, dialog > form, .auth-shell, .logout-confirm';
    const known = new Set(), seen = new WeakSet();
    sharedContext = window.gsap.context(() => {});
    revealObserver = new IntersectionObserver(entries => {
      for (const entry of entries) {
        const node = entry.target;
        if (!entry.isIntersecting || seen.has(node) || node.closest('[hidden]')) continue;
        seen.add(node); revealObserver.unobserve(node);
        if (!sharedContext || preference.matches) continue;
        const focused = node.contains(document.activeElement);
        sharedContext.add(() => window.gsap.fromTo(node, { opacity: .3, y: focused ? 0 : 18 }, {
          opacity: 1, y: 0, duration: .65, ease: 'power3.out', clearProps: 'opacity,transform'
        }));
      }
    }, { threshold: .05 });
    function scan() {
      cancelAnimationFrame(scanFrame);
      scanFrame = requestAnimationFrame(() => {
        for (const node of known) if (!node.isConnected) { revealObserver.unobserve(node); known.delete(node); }
        document.querySelectorAll(selector).forEach(node => {
          if (known.has(node) || node.closest('[hidden]')) return;
          known.add(node); revealObserver.observe(node);
        });
      });
    }
    contentObserver = new MutationObserver(records => {
      for (const record of records) if (record.attributeName === 'hidden' && record.target.hidden) {
        for (const node of known) if (record.target.contains(node)) {
          revealObserver.unobserve(node); known.delete(node); seen.delete(node);
        }
      }
      scan();
    });
    contentObserver.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['hidden', 'open'] });
    scan();
  }

  function load(src) {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = src; script.async = false;
      script.onload = resolve; script.onerror = () => reject(new Error('motion_asset_unavailable'));
      document.head.append(script);
    });
  }
  function vendors() {
    return vendorPromise ||= (async () => {
      await load('/vendor/gsap/3.15.1/gsap.min.js');
      await load('/vendor/gsap/3.15.1/ScrollTrigger.min.js');
      window.gsap.registerPlugin(window.ScrollTrigger);
    })();
  }
  const homeVisible = () => home && !home.hidden;
  const blocked = () => document.hidden || Boolean(document.querySelector('dialog[open]'));

  function activity() {
    const pause = blocked();
    if (background) background.paused(pause || !homeVisible() || !heroInView);
  }
  function refresh() {
    cancelAnimationFrame(refreshFrame);
    refreshFrame = requestAnimationFrame(() => {
      if (!preference.matches) window.ScrollTrigger?.refresh();
    });
  }
  function cleanup() {
    cancelAnimationFrame(scanFrame);
    contentObserver?.disconnect(); contentObserver = null;
    revealObserver?.disconnect(); revealObserver = null;
    sharedContext?.revert(); sharedContext = null;
    cancelAnimationFrame(refreshFrame);
    backgroundTrigger?.kill(); backgroundTrigger = null;
    background?.kill(); background = null;
    context?.revert(); context = null;
    ambient?.remove(); ambient = null;
    intro = null; heroInView = false; heroInitialized = false;
    root.classList.remove('khudha-smooth');
  }

  function hero() {
    if (!homeVisible() || heroInitialized || preference.matches) return;
    const heading = document.getElementById('feature-heading');
    const image = home.querySelector('.feature-image');
    if (!heading || !image) return;
    heroInitialized = true;
    context = window.gsap.context(() => {
      // Animate each Arabic phrase intact so its word spacing survives the reveal.
      intro = window.gsap.fromTo(heading.querySelectorAll('.headline-line'), { opacity: 0, y: 28 }, {
        opacity: 1, y: 0, duration: .85, ease: 'power3.out', stagger: .11,
        clearProps: 'transform,opacity',
        scrollTrigger: { trigger: heading, start: 'top 94%', once: true }
      });
      window.gsap.fromTo(image.querySelector('img'), { opacity: .25, scale: 1.035 }, {
        opacity: 1, scale: 1, duration: 1.25, ease: 'power2.out', clearProps: 'opacity,transform'
      });
      window.gsap.fromTo(home.querySelector('.feature-actions'), { opacity: 0, y: 16 }, {
        opacity: 1, y: 0, delay: .4, duration: .75, clearProps: 'opacity,transform',
        scrollTrigger: { trigger: heading, start: 'top 94%', once: true }
      });
      const reveal = '#start-section, .how-head, .timeline .step, .major-section-title, .major-preview, .ai-copy, .ai-feature, .value-panel';
      window.ScrollTrigger.batch(home.querySelectorAll(reveal), {
        start: 'top 92%', once: true, interval: .1, batchMax: 4,
        onEnter: elements => {
          if (!context || preference.matches) return;
          context.add(() => {
            if (!homeVisible()) return;
            window.gsap.fromTo(elements, { opacity: .15, y: 26 }, {
              opacity: 1, y: 0, duration: .8, stagger: .12, ease: 'power3.out',
              clearProps: 'opacity,transform'
            });
          });
        }
      });
    }, home);
    ambient = document.createElement('div');
    ambient.className = 'khudha-motion-ambient'; ambient.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < 2; i++) {
      const glow = document.createElement('span'); glow.className = 'khudha-motion-glow'; ambient.append(glow);
    }
    image.prepend(ambient);
    background = window.gsap.timeline({ paused: true });
    background.fromTo(ambient.children[0], { xPercent: -8, yPercent: -6 },
      { xPercent: 12, yPercent: 8, duration: 14, ease: 'sine.inOut', repeat: -1, yoyo: true }, 0);
    background.fromTo(ambient.children[1], { xPercent: 10, yPercent: 6 },
      { xPercent: -10, yPercent: -8, duration: 18, ease: 'sine.inOut', repeat: -1, yoyo: true }, 0);
    backgroundTrigger = window.ScrollTrigger.create({
      trigger: image, start: 'top bottom', end: 'bottom top',
      onToggle: self => { heroInView = self.isActive; activity(); }
    });
    heroInView = backgroundTrigger.isActive;
    activity(); refresh();
  }

  async function configure() {
    const current = ++generation;
    cleanup(); root.dataset.khudhaMotion = preference.matches ? 'reduced' : 'loading';
    if (preference.matches) return;
    try {
      await vendors();
      if (document.fonts) await document.fonts.ready;
      if (generation !== current || preference.matches) return;
      root.dataset.khudhaMotion = 'active';
      hero(); sharedMotion(); activity(); refresh();
    } catch {
      if (generation !== current) return;
      cleanup(); root.dataset.khudhaMotion = 'unavailable';
      // Keep the original readable page and native scroll if an optional asset fails.
    }
  }

  function scrollTo(target, options = {}) {
    const immediate = preference.matches || options.behavior === 'instant' || options.behavior === 'auto';
    const behavior = immediate ? 'instant' : 'smooth';
    if (typeof target === 'number') window.scrollTo({ top: target, behavior });
    else target?.scrollIntoView({ behavior, block: options.block || 'start' });
  }
  window.KhudhaMotion = {
    scrollTo, refresh,
    get enabled() { return root.dataset.khudhaMotion === 'active'; },
    get reduced() { return preference.matches; }
  };
  preference.addEventListener('change', configure);
  document.addEventListener('visibilitychange', activity);
  new MutationObserver(activity).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['open'] });
  if (home) new MutationObserver(() => {
    if (root.dataset.khudhaMotion === 'active') { hero(); activity(); refresh(); }
  }).observe(home, { attributes: true, attributeFilter: ['hidden'] });
  window.addEventListener('pagehide', () => { generation++; cleanup(); });
  window.addEventListener('pageshow', event => { if (event.persisted) void configure(); });
  void configure();
})();
