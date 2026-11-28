export function initializePortraits() {
  document.querySelectorAll<HTMLElement>('[data-editorial-portrait]').forEach((root) => {
    if (root.dataset.portraitInitialized === 'true') return;
    const records = Array.from(root.querySelectorAll<HTMLAnchorElement>('[data-portrait-layer]')).flatMap((layer) => {
      const image = layer.querySelector<HTMLImageElement>('img');
      return image ? [{ layer, image, failed: image.complete && image.naturalWidth === 0 }] : [];
    });
    if (!records.length) return;
    root.dataset.portraitInitialized = 'true';
    const opener = root.querySelector<HTMLButtonElement>('[data-portrait-open]');
    const dismiss = root.querySelector<HTMLButtonElement>('[data-portrait-dismiss]');
    const placeholder = root.querySelector<HTMLElement>('[data-portrait-placeholder]');
    const placeholderLabel = root.querySelector<HTMLElement>('[data-portrait-placeholder-label]');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const fine = window.matchMedia('(hover: hover) and (pointer: fine)');
    const listeners = new AbortController();
    const options = { signal: listeners.signal };
    let current = 0;
    let previous = -1;
    let requested: number | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let visible = !('IntersectionObserver' in window);
    let hovered = false;
    let focused = false;
    let fanOpen = false;
    let previewOpen = Boolean(document.querySelector<HTMLDialogElement>('[data-image-lightbox]')?.open);
    let suspended = false;

    const ready = (index: number) => !!records[index] && !records[index].failed && records[index].image.complete && records[index].image.naturalWidth > 0;
    const available = () => records.filter((record) => !record.failed).length;
    const eligible = () => visible && !document.hidden && !reduced.matches && !hovered && !fanOpen && !previewOpen && !suspended && available() > 1;
    const clearTimer = () => {
      if (timer !== undefined) clearTimeout(timer);
      timer = undefined;
      requested = null;
    };
    const render = () => {
      const count = available();
      if (count < 2) fanOpen = false;
      root.dataset.fanOpen = String(fanOpen);
      records.forEach(({ layer, failed }, index) => {
        layer.dataset.failed = String(failed);
        layer.dataset.portraitState = index === current ? 'current' : index === previous ? 'previous' : 'hidden';
        layer.setAttribute('aria-hidden', String(failed || (!fanOpen && index !== current)));
        layer.setAttribute('aria-disabled', String(failed));
        layer.tabIndex = !failed && (fanOpen || count === 1) ? 0 : -1;
      });
      if (opener) {
        opener.hidden = count < 2 || fanOpen;
        opener.setAttribute('aria-expanded', String(fanOpen));
        opener.setAttribute('aria-label', `View all ${count} portraits`);
      }
      if (dismiss) dismiss.hidden = !fanOpen;
      if (placeholder) {
        placeholder.hidden = count > 0 && (!records[current]?.failed || records.some((_, index) => ready(index)));
        if (!placeholder.hidden) {
          placeholder.setAttribute('aria-label', root.dataset.unavailableDescription ?? 'Portrait unavailable');
          if (placeholderLabel) placeholderLabel.textContent = root.dataset.unavailableLabel ?? 'Portrait unavailable';
        }
      }
    };
    const select = (index: number) => {
      if (!ready(index)) return;
      previous = reduced.matches || fanOpen ? -1 : current;
      current = index;
      render();
    };
    const prepare = () => {
      // Four small, local thumbnails; full-size originals load only in the modal.
      records.forEach(({ image, failed }) => { if (!failed) image.loading = 'eager'; });
    };
    const schedule = () => {
      clearTimer();
      if (!eligible() || !ready(current)) return;
      timer = setTimeout(() => {
        timer = undefined;
        if (!eligible()) return;
        let next = (current + 1) % records.length;
        while (next !== current && records[next].failed) next = (next + 1) % records.length;
        if (ready(next)) { select(next); schedule(); }
        else { requested = next; records[next].image.loading = 'eager'; }
      }, 3000);
    };
    const setFan = (open: boolean, moveFocus = false) => {
      clearTimer();
      fanOpen = open && available() > 1;
      previous = -1;
      if (open) prepare();
      render();
      if (moveFocus) {
        const target = fanOpen ? records[current]?.layer : opener;
        target?.focus({ preventScroll: true });
      }
      schedule();
    };

    records.forEach((record, index) => {
      record.image.addEventListener('load', () => {
        record.failed = record.image.naturalWidth === 0;
        if (records[current].failed) current = records.findIndex((_, i) => ready(i));
        if (current < 0) current = index;
        if (requested === index && eligible() && ready(index)) select(index);
        render();
        schedule();
      }, options);
      record.image.addEventListener('error', () => {
        record.failed = true;
        if (current === index) {
          const fallback = records.findIndex((_, i) => ready(i));
          if (fallback >= 0) current = fallback;
        }
        previous = -1;
        render();
        schedule();
      }, options);
      record.layer.addEventListener('transitionend', (event) => {
        if (event.target === record.layer && event.propertyName === 'opacity' && current === index) {
          previous = -1;
          render();
        }
      }, options);
      record.layer.addEventListener('click', (event) => {
        if (record.failed || !ready(index)) { event.preventDefault(); return; }
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        select(index);
        // The delegated shared lightbox handles the same ordinary image link.
        setFan(false);
      }, options);
    });
    opener?.addEventListener('click', () => setFan(true, true), options);
    dismiss?.addEventListener('click', () => setFan(false, true), options);
    root.addEventListener('pointerenter', (event) => {
      if (!fine.matches || event.pointerType === 'touch') return;
      hovered = true;
      setFan(true);
    }, options);
    root.addEventListener('pointerleave', () => {
      hovered = false;
      if (!focused) setFan(false);
      else schedule();
    }, options);
    root.addEventListener('focusin', () => { focused = true; schedule(); }, options);
    root.addEventListener('focusout', (event) => {
      if (event.relatedTarget instanceof Node && root.contains(event.relatedTarget)) return;
      focused = false;
      if (!hovered) setFan(false);
      else schedule();
    }, options);
    document.addEventListener('pointerdown', (event) => {
      if (fanOpen && event.target instanceof Node && !root.contains(event.target)) setFan(false, focused);
    }, options);
    root.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && fanOpen) { event.preventDefault(); setFan(false, true); }
    }, options);
    document.addEventListener('visibilitychange', schedule, options);
    document.addEventListener('image-preview:change', (event) => {
      previewOpen = Boolean((event as CustomEvent<{ open: boolean }>).detail?.open);
      schedule();
    }, options);
    reduced.addEventListener('change', () => {
      previous = -1;
      if (reduced.matches && ready(0)) current = 0;
      render();
      schedule();
    }, options);
    fine.addEventListener('change', () => { hovered = false; setFan(false); }, options);
    const observer = 'IntersectionObserver' in window ? new IntersectionObserver((entries) => {
      visible = entries.some((entry) => entry.isIntersecting && entry.intersectionRatio >= 0.15);
      if (visible) prepare();
      schedule();
    }, { threshold: [0, 0.15] }) : null;
    observer?.observe(root);
    window.addEventListener('pagehide', (event) => {
      suspended = true;
      clearTimer();
      if (!event.persisted) { observer?.disconnect(); listeners.abort(); }
    }, options);
    window.addEventListener('pageshow', () => { suspended = false; schedule(); }, options);
    const firstReady = records.findIndex((_, index) => ready(index));
    if (records[current].failed && firstReady >= 0) current = firstReady;
    render();
    if (visible) prepare();
    schedule();
  });
}
