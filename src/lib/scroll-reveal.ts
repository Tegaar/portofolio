interface ScrollRevealOptions {
  stateKey: 'aboutRevealed' | 'revealed';
  threshold: number;
}

export function initializeScrollReveal(scope: HTMLElement, selector: string, { stateKey, threshold }: ScrollRevealOptions) {
  if (scope.dataset.revealInitialized === 'true') return;
  scope.dataset.revealInitialized = 'true';
  const targets = Array.from(scope.querySelectorAll<HTMLElement>(selector));
  if (!targets.length || !('IntersectionObserver' in window)) return;
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (motion.matches) return;

  const pending = new Set<HTMLElement>();
  let observer: IntersectionObserver | undefined;
  const complete = (target: HTMLElement) => {
    target.dataset[stateKey] = 'complete';
    pending.delete(target);
    observer?.unobserve(target);
  };
  const finish = () => {
    observer?.disconnect();
    targets.forEach(complete);
  };

  try {
    // Never hide already-painted content. Late scripts, direct anchors and
    // restored scroll positions keep their visible content instead of flashing.
    // Read all geometry before changing styles; only offscreen targets are armed.
    const positions = targets.map((target) => ({ target, bounds: target.getBoundingClientRect() }));
    observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        const target = entry.target as HTMLElement;
        if (!pending.has(target) || !entry.isIntersecting || entry.intersectionRatio < threshold) continue;
        pending.delete(target);
        observer?.unobserve(target);
        target.dataset[stateKey] = 'true';
      }
      if (!pending.size) observer?.disconnect();
    }, { threshold, rootMargin: '0px 0px -40px 0px' });

    for (const { target, bounds } of positions) {
      const outside = bounds.top >= window.innerHeight || bounds.left >= window.innerWidth || bounds.right <= 0;
      if (bounds.bottom <= 0 || !outside) {
        complete(target);
        continue;
      }
      pending.add(target);
      // Install observation before enabling hidden styles. Failure releases all
      // targets below; without this script, CSS leaves everything visible.
      observer.observe(target);
      target.dataset[stateKey] = 'pending';
    }
    if (!pending.size) observer.disconnect();

    motion.addEventListener('change', () => { if (motion.matches) finish(); });
    window.addEventListener('pageshow', (event) => { if (event.persisted) finish(); });
    scope.addEventListener('focusin', (event) => {
      // Native keyboard navigation must never focus a transparent resource link.
      const target = targets.find((item) => item.contains(event.target as Node));
      if (target) complete(target);
    });
  } catch {
    finish();
  }
}
