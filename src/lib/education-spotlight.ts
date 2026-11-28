export function initializeEducationSpotlight() {
  const section = document.querySelector<HTMLElement>('[data-education]');
  if (!section || section.dataset.educationSpotlightInitialized === 'true' || typeof window.matchMedia !== 'function') return;
  section.dataset.educationSpotlightInitialized = 'true';

  // Same small frame-coalesced approach as Hero, scoped to Education only.
  const pointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let enabled = false;
  let inside = false;
  let frame: number | undefined;
  let clientX = 0;
  let clientY = 0;

  const clear = () => {
    if (frame !== undefined) window.cancelAnimationFrame(frame);
    frame = undefined;
    inside = false;
    section.dataset.educationSpotlightActive = 'false';
  };

  const move = (event: PointerEvent) => {
    if (!enabled || event.pointerType !== 'mouse') {
      clear();
      return;
    }
    clientX = event.clientX;
    clientY = event.clientY;
    inside = true;
    if (frame !== undefined) return;
    frame = window.requestAnimationFrame(() => {
      frame = undefined;
      if (!enabled || !inside) return;
      const bounds = section.getBoundingClientRect();
      if (!bounds.width || !bounds.height) {
        clear();
        return;
      }
      const x = Math.max(0, Math.min(1, (clientX - bounds.left) / bounds.width));
      const y = Math.max(0, Math.min(1, (clientY - bounds.top) / bounds.height));
      section.style.setProperty('--education-spotlight-x', `${x * 100}%`);
      section.style.setProperty('--education-spotlight-y', `${y * 100}%`);
      section.dataset.educationSpotlightActive = 'true';
    });
  };

  const configure = () => {
    const eligible = pointer.matches && !motion.matches && !document.hidden;
    if (eligible === enabled) return;
    enabled = eligible;
    if (enabled) {
      section.addEventListener('pointerenter', move);
      section.addEventListener('pointermove', move);
      section.addEventListener('pointerleave', clear);
      section.addEventListener('pointercancel', clear);
    } else {
      section.removeEventListener('pointerenter', move);
      section.removeEventListener('pointermove', move);
      section.removeEventListener('pointerleave', clear);
      section.removeEventListener('pointercancel', clear);
      clear();
    }
  };

  pointer.addEventListener('change', configure);
  motion.addEventListener('change', configure);
  document.addEventListener('visibilitychange', configure);
  window.addEventListener('blur', clear);
  configure();
}
