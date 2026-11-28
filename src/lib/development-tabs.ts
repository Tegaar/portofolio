export function initializeDevelopmentTabs(scope: HTMLElement) {
  if (scope.dataset.tabsReady === 'true' || scope.dataset.tabsPreparing !== 'true') return;
  const controls = scope.querySelector<HTMLElement>('[data-development-controls]');
  const viewport = scope.querySelector<HTMLElement>('[data-development-viewport]');
  const buttons = Array.from(scope.querySelectorAll<HTMLButtonElement>('[data-development-tab]'));
  const panels = Array.from(scope.querySelectorAll<HTMLElement>('[data-development-panel]'));
  const panelById = new Map(panels.map((panel) => [panel.dataset.developmentPanel, panel]));
  const defaultId = scope.dataset.defaultTab;
  if (!controls || !viewport || buttons.length < 2 || panels.length !== buttons.length || !defaultId || !panelById.has(defaultId)
    || panelById.size !== panels.length
    || new Set(buttons.map((button) => button.dataset.developmentTab)).size !== buttons.length
    || buttons.some((button) => !panelById.has(button.dataset.developmentTab))) return;

  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let selectedId = defaultId;
  let displayedId = defaultId;
  let transitioning = false;
  let generation = 0;
  const animations = new Set<Animation>();

  const updateButtons = () => buttons.forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset.developmentTab === selectedId));
  });
  const settle = (id: string) => {
    generation++;
    animations.forEach((animation) => animation.cancel());
    animations.clear();
    selectedId = id;
    displayedId = id;
    transitioning = false;
    panels.forEach((panel) => { panel.hidden = panel.dataset.developmentPanel !== id; });
    viewport.style.removeProperty('height');
    viewport.style.removeProperty('overflow');
    updateButtons();
  };
  const select = async (id: string) => {
    const incoming = panelById.get(id);
    const outgoing = panelById.get(displayedId);
    if (!incoming || !outgoing || (id === selectedId && !transitioning)) return;
    // Rapid clicks and media/history/resize changes always settle to visible content.
    if (transitioning || motion.matches || typeof incoming.animate !== 'function' || typeof viewport.animate !== 'function') {
      settle(id);
      return;
    }
    const token = ++generation;
    const oldHeight = viewport.getBoundingClientRect().height;
    selectedId = id;
    transitioning = true;
    updateButtons();
    viewport.style.height = `${oldHeight}px`;
    viewport.style.overflow = 'hidden';
    try {
      const exit = outgoing.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-4px)' }],
        { duration: 110, easing: 'ease-out', fill: 'forwards' });
      animations.add(exit);
      await exit.finished;
      if (token !== generation) return;
      outgoing.hidden = true;
      incoming.hidden = false;
      displayedId = id;
      const newHeight = incoming.getBoundingClientRect().height;
      const height = viewport.animate([{ height: `${oldHeight}px` }, { height: `${newHeight}px` }],
        { duration: 220, easing: 'ease-out', fill: 'forwards' });
      const enter = incoming.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }],
        { duration: 220, easing: 'ease-out', fill: 'both' });
      animations.add(height);
      animations.add(enter);
      await Promise.all([height.finished, enter.finished]);
      if (token === generation) settle(id);
    } catch {
      if (token === generation) settle(id);
    }
  };

  buttons.forEach((button) => button.addEventListener('click', () => {
    const id = button.dataset.developmentTab;
    if (id) void select(id);
  }));
  motion.addEventListener('change', () => { if (motion.matches) settle(selectedId); });
  window.addEventListener('resize', () => { if (transitioning) settle(selectedId); });
  window.addEventListener('pageshow', (event) => { if (event.persisted) settle(selectedId); });
  settle(defaultId);
  controls.hidden = false;
  scope.dataset.tabsReady = 'true';
  delete scope.dataset.tabsPreparing;
}
