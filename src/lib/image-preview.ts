// One delegated listener and one native modal for every eligible image on a page.
export function initializeImagePreview() {
  const dialog = document.querySelector<HTMLDialogElement>('[data-image-lightbox]');
  if (!dialog || dialog.dataset.previewInitialized === 'true' || typeof dialog.showModal !== 'function') return;
  const image = dialog.querySelector<HTMLImageElement>('[data-lightbox-image]');
  const closeButton = dialog.querySelector<HTMLButtonElement>('[data-lightbox-close]');
  const content = dialog.querySelector<HTMLElement>('[data-lightbox-content]');
  const status = dialog.querySelector<HTMLElement>('[data-lightbox-status]');
  if (!image || !closeButton || !content || !status) return;
  dialog.dataset.previewInitialized = 'true';

  let returnFocus: HTMLElement | null = null;
  let scrollPosition = { x: 0, y: 0 };
  let locked = false;
  const bodyProperties = ['position', 'top', 'left', 'width', 'overflow', 'padding-right'] as const;
  let previousStyles: { name: string; value: string; priority: string }[] = [];

  const notify = (open: boolean) => document.dispatchEvent(new CustomEvent('image-preview:change', { detail: { open } }));
  const unlock = () => {
    if (!locked) return;
    locked = false;
    previousStyles.forEach(({ name, value, priority }) => {
      if (value) document.body.style.setProperty(name, value, priority);
      else document.body.style.removeProperty(name);
    });
    const root = document.documentElement;
    const behavior = root.style.getPropertyValue('scroll-behavior');
    const priority = root.style.getPropertyPriority('scroll-behavior');
    root.style.setProperty('scroll-behavior', 'auto', 'important');
    window.scrollTo(scrollPosition.x, scrollPosition.y);
    if (returnFocus?.isConnected && !returnFocus.closest('[hidden], [inert], [aria-hidden="true"]')) {
      returnFocus.focus({ preventScroll: true });
    }
    if (behavior) root.style.setProperty('scroll-behavior', behavior, priority);
    else root.style.removeProperty('scroll-behavior');
    image.removeAttribute('src');
    image.alt = '';
    notify(false);
  };
  const close = () => {
    if (dialog.open) dialog.close();
    // Also recover when a browser closes the dialog during page navigation.
    unlock();
  };

  document.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const trigger = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[data-image-preview]') : null;
    if (!trigger || trigger.getAttribute('aria-disabled') === 'true' || dialog.open) return;
    let source: URL;
    try { source = new URL(trigger.dataset.previewSrc ?? trigger.href, window.location.href); } catch { return; }
    // Display only local, reviewed derivatives, never a private/original remote URL.
    if (source.origin !== window.location.origin || !['http:', 'https:'].includes(source.protocol)) return;

    const focusId = trigger.dataset.previewFocusId;
    const preferredFocus = focusId ? document.getElementById(focusId) : null;
    returnFocus = preferredFocus && !preferredFocus.closest('[hidden], [inert], [aria-hidden="true"]') ? preferredFocus : trigger;
    scrollPosition = { x: window.scrollX, y: window.scrollY };
    previousStyles = bodyProperties.map((name) => ({ name, value: document.body.style.getPropertyValue(name), priority: document.body.style.getPropertyPriority(name) }));
    const scrollbar = Math.max(0, window.innerWidth - document.documentElement.clientWidth);
    const padding = Number.parseFloat(window.getComputedStyle(document.body).paddingRight) || 0;
    locked = true;
    document.body.style.setProperty('position', 'fixed');
    document.body.style.setProperty('top', `${-scrollPosition.y}px`);
    document.body.style.setProperty('left', `${-scrollPosition.x}px`);
    document.body.style.setProperty('width', '100%');
    document.body.style.setProperty('overflow', 'hidden');
    if (scrollbar) document.body.style.setProperty('padding-right', `${padding + scrollbar}px`);
    dialog.dataset.previewKind = trigger.dataset.previewKind === 'document' ? 'document' : 'image';
    dialog.dataset.tallDocument = 'false';
    dialog.dataset.loading = 'true';
    dialog.dataset.failed = 'false';
    status.hidden = false;
    status.textContent = 'Loading image…';
    image.alt = trigger.dataset.previewAlt ?? trigger.querySelector('img')?.alt ?? 'Enlarged portfolio image';
    image.src = source.href;
    try {
      dialog.showModal();
    } catch {
      unlock();
      return; // Keep the ordinary image link as the fallback.
    }
    event.preventDefault();
    content.scrollTop = 0;
    closeButton.focus({ preventScroll: true });
    notify(true);
  });
  image.addEventListener('load', () => {
    if (!dialog.open) return;
    dialog.dataset.loading = 'false';
    dialog.dataset.tallDocument = String(dialog.dataset.previewKind === 'document' && image.naturalHeight > image.naturalWidth);
    status.hidden = true;
  });
  image.addEventListener('error', () => {
    if (!dialog.open) return;
    dialog.dataset.loading = 'false';
    dialog.dataset.failed = 'true';
    status.hidden = false;
    status.textContent = 'This image could not be loaded. Close the preview and try again.';
  });
  closeButton.addEventListener('click', close);
  dialog.addEventListener('cancel', (event) => { event.preventDefault(); close(); });
  dialog.addEventListener('close', unlock);
  // A drag from the image onto the backdrop must not accidentally dismiss it.
  let backdropPress = false;
  dialog.addEventListener('pointerdown', (event) => { backdropPress = event.target === dialog; });
  dialog.addEventListener('click', (event) => {
    if (backdropPress && event.target === dialog) close();
    backdropPress = false;
  });
  window.addEventListener('pagehide', close);
}
