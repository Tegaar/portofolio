export function initializeSectionNavigation() {
  const header = document.querySelector<HTMLElement>('[data-site-header]');
  if (!header || header.dataset.navigationInitialized === 'true') return;
  header.dataset.navigationInitialized = 'true';
  const root = document.documentElement;
  const sections = Array.from(header.querySelectorAll<HTMLAnchorElement>('[data-nav-section]')).flatMap((link) => {
    const target = document.getElementById(link.dataset.navSection ?? '');
    return target ? [{ link, target }] : [];
  });
  let observer: IntersectionObserver | undefined;
  let measuredHeader = -1;
  let measuredViewport = -1;
  let activationEnd = 0;
  let frame: number | undefined;

  const setActive = (target: HTMLElement) => {
    sections.forEach(({ link, target: section }) => {
      if (section === target) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  };

  // Only initial layout, resize and history events measure section positions.
  // Normal scrolling is handled by a single observer, with no scroll listener.
  const synchronize = () => {
    let active = sections[0];
    for (const section of sections) {
      if (section.target.getBoundingClientRect().top <= activationEnd) active = section;
    }
    if (active) setActive(active.target);
  };

  const refresh = () => {
    const height = Math.ceil(header.getBoundingClientRect().height);
    const viewport = Math.max(1, window.innerHeight);
    if (height === measuredHeader && viewport === measuredViewport) {
      synchronize();
      return;
    }
    measuredHeader = height;
    measuredViewport = viewport;
    // A dedicated variable avoids resizing the approved Hero layout.
    root.style.setProperty('--sticky-header-height', `${height}px`);
    const start = Math.min(viewport - 1, height + Math.max(0, viewport - height) * 0.25);
    activationEnd = Math.min(viewport, start + 16);
    synchronize();
    observer?.disconnect();
    if (!sections.length || !('IntersectionObserver' in window)) return;

    const intersecting = new Set<HTMLElement>();
    const instance = new IntersectionObserver((entries) => {
      if (observer !== instance) return;
      entries.forEach((entry) => {
        const target = entry.target as HTMLElement;
        if (entry.isIntersecting) intersecting.add(target);
        else intersecting.delete(target);
      });
      // Prefer the later linked section in the narrow band. Retain the last
      // active item in gaps/at the footer instead of comparing noisy ratios.
      const active = sections.filter(({ target }) => intersecting.has(target)).at(-1);
      if (active) setActive(active.target);
    }, { rootMargin: `-${start}px 0px -${viewport - activationEnd}px 0px`, threshold: 0 });
    observer = instance;
    sections.forEach(({ target }) => instance.observe(target));
  };

  const scheduleRefresh = () => {
    if (frame !== undefined) return;
    frame = window.requestAnimationFrame(() => { frame = undefined; refresh(); });
  };

  refresh();
  if ('ResizeObserver' in window) new ResizeObserver(scheduleRefresh).observe(header);
  window.addEventListener('resize', scheduleRefresh);
  window.addEventListener('pageshow', scheduleRefresh);
  window.addEventListener('hashchange', scheduleRefresh);
  window.addEventListener('popstate', scheduleRefresh);
}
