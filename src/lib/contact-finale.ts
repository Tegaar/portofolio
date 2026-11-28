/** Bounded, decorative effects only; content and links never depend on this. */
export function initializeContactFinale(section: HTMLElement) {
  if (section.dataset.contactInitialized === 'true') return;
  section.dataset.contactInitialized = 'true';
  section.dataset.ambient = 'paused';
  if (typeof window.matchMedia !== 'function' || !('IntersectionObserver' in window)) return;

  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const pointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  const arrival = section.querySelector<HTMLElement>('[data-contact-arrival]');
  const svg = section.querySelector<SVGSVGElement>('svg.market-pulse');
  const marketLine = section.querySelector<SVGPathElement>('[data-market-line]');
  const marketArea = section.querySelector<SVGPathElement>('[data-market-area]');
  const lineLayers = [marketLine, section.querySelector<SVGPathElement>('[data-market-traveller]'), section.querySelector<SVGPathElement>('[data-market-highlight]')].filter((path): path is SVGPathElement => path !== null);
  const restingLine = marketLine?.getAttribute('d') ?? '';
  const restingArea = marketArea?.getAttribute('d') ?? '';
  const areaClosure = restingLine && restingArea.startsWith(restingLine) ? restingArea.slice(restingLine.length) : '';
  let drawnLine = restingLine;
  const marketFocus = section.querySelector<SVGGElement>('[data-market-focus]');
  const nearAurora = section.querySelector<HTMLElement>('.aurora-near');
  const farAurora = section.querySelector<HTMLElement>('.aurora-far');
  const spotlight = section.querySelector<HTMLElement>('.contact-spotlight');
  const rainLayer = section.querySelector<HTMLElement>('[data-ratio-rain]');
  const rainControls = rainLayer ? Array.from(section.querySelectorAll<HTMLElement>('.contact-actions, .contact-secondary')) : [];
  const rainContent = rainLayer ? section.querySelector<HTMLElement>('.contact-content') : null;
  // Decorative abbreviations only: no ratio values, claims or market data.
  const ratioTerms = ['DER', 'PER', 'PBV', 'ROA', 'ROE', 'NPM', 'GPM', 'CR', 'QR'] as const;
  const rainParticles = new Map<HTMLElement, () => void>();
  let rainCandidate: { x: number; y: number } | undefined;
  let rainHasPointer = false;
  let rainPointerX = 0, rainPointerY = 0, lastRainAt = -Infinity, rainSequence = 0;
  let samples: { x: number; y: number; offset: number; velocity: number }[] | undefined;
  const bars = Array.from(section.querySelectorAll<HTMLElement>('.market-bar')).map((element) => ({
    element, height: Number(element.dataset.marketHeight), response: 0,
    bounds: undefined as { left: number; right: number; top: number; bottom: number } | undefined,
  }));
  let visible = false;
  let enabled = false;
  let inside = false;
  let arrived = false;
  let suspended = false;
  let frame: number | undefined;
  let lastTime: number | undefined;
  let burstTimer: number | undefined;
  let clientX = 0;
  let clientY = 0;
  let auroraX = 0;
  let auroraY = 0;
  let fieldClientX = 0;
  let fieldClientY = 0;
  let fieldReady = false;
  let spotlightOpacity = 0;
  let focusOpacity = 0;
  type RainBox = { left: number; right: number; top: number; bottom: number };
  let geometry: { matrix: DOMMatrix; inverse: DOMMatrix; bounds: DOMRect; restPoints: { x: number; y: number }[]; points: { x: number; y: number }[]; rainAvoid: RainBox[]; rainText?: RainBox } | undefined;
  let visibilityObserver: IntersectionObserver | undefined;
  let arrivalObserver: IntersectionObserver | undefined;

  const clearRain = () => {
    [...rainParticles.values()].forEach((remove) => remove());
    rainCandidate = undefined; rainHasPointer = false; lastRainAt = -Infinity;
  };
  const rainBox = (rect: DOMRect): RainBox => ({ left: rect.left, top: rect.top, right: rect.left + rect.width, bottom: rect.top + rect.height });
  const overlaps = (a: RainBox, b: RainBox, padding = 0) => a.left < b.right + padding && a.right > b.left - padding && a.top < b.bottom + padding && a.bottom > b.top - padding;
  const spawnRain = (time: number) => {
    // Consume only fresh movement. Never wait for a throttle timer/idle frame.
    const candidate = rainCandidate; rainCandidate = undefined;
    if (!candidate || !rainLayer || !geometry || !enabled || !inside || time - lastRainAt < 180 || rainParticles.size >= 7) return;
    const { bounds } = geometry;
    if (candidate.x < bounds.left || candidate.x > bounds.left + bounds.width || candidate.y < bounds.top || candidate.y > bounds.top + bounds.height) return;
    const variant = rainSequence % 6;
    const drift = [-10, 8, -6, 12, -8, 6][variant];
    const fall = [52, 68, 80, 60, 72, 56][variant];
    const turn = [-5, 4, -3, 6, -4, 3][variant];
    const lifetime = [1400, 1500, 1600, 1450, 1550, 1650][variant];
    const x = Math.max(0, Math.min(bounds.width - 40, candidate.x - bounds.left + 12));
    const y = Math.max(0, Math.min(bounds.height - 20, candidate.y - bounds.top + 8));
    const trail: RainBox = { left: bounds.left + x + Math.min(0, drift) - 4, right: bounds.left + x + Math.max(0, drift) + 40, top: bounds.top + y - 4, bottom: bounds.top + y + fall + 20 };
    // Reserve controls plus their focus/reveal clearance, including the fall.
    if (geometry.rainAvoid.some((rect) => overlaps(trail, rect, 16))) return;
    const particle = document.createElement('span');
    particle.className = 'ratio-particle'; particle.textContent = ratioTerms[rainSequence % ratioTerms.length];
    particle.style.left = `${x}px`; particle.style.top = `${y}px`;
    particle.style.setProperty('--ratio-drift', `${drift}px`);
    particle.style.setProperty('--ratio-fall', `${fall}px`);
    particle.style.setProperty('--ratio-turn', `${turn}deg`);
    particle.style.setProperty('--ratio-life', `${lifetime}ms`);
    particle.style.setProperty('--ratio-opacity', geometry.rainText && overlaps(trail, geometry.rainText) ? '0.16' : '0.32');
    let timer: number | undefined;
    const remove = () => {
      if (timer !== undefined) window.clearTimeout(timer);
      particle.removeEventListener('animationend', remove);
      particle.removeEventListener('animationcancel', remove);
      rainParticles.delete(particle); particle.remove();
    };
    particle.addEventListener('animationend', remove, { once: true });
    particle.addEventListener('animationcancel', remove, { once: true });
    rainParticles.set(particle, remove); rainLayer.append(particle);
    // Bounded fallback if CSS animation events are suppressed or unavailable.
    timer = window.setTimeout(remove, lifetime + 120);
    lastRainAt = time; rainSequence++;
  };
  const writeLine = (path: string) => {
    if (path === drawnLine) return;
    lineLayers.forEach((layer) => layer.setAttribute('d', path));
    if (marketArea && areaClosure) marketArea.setAttribute('d', path + areaClosure);
    drawnLine = path;
  };
  const influence = (distance: number) => {
    const ratio = distance / 180;
    return ratio < 1 ? Math.exp(-3 * ratio * ratio) * (1 - ratio * ratio) ** 2 : 0;
  };
  const nearestPoint = (x: number, y: number, points = geometry?.points ?? []) => {
    let bestX = 0, bestY = 0, bestSquared = Infinity;
    for (let index = 1; index < points.length; index++) {
      const from = points[index - 1], to = points[index];
      const dx = to.x - from.x, dy = to.y - from.y;
      const lengthSquared = dx * dx + dy * dy;
      const t = lengthSquared ? Math.max(0, Math.min(1, ((x - from.x) * dx + (y - from.y) * dy) / lengthSquared)) : 0;
      const px = from.x + t * dx, py = from.y + t * dy;
      const squared = (x - px) ** 2 + (y - py) ** 2;
      if (squared < bestSquared) { bestX = px; bestY = py; bestSquared = squared; }
    }
    return { x: bestX, y: bestY, distance: Math.sqrt(bestSquared) };
  };
  const clearPointer = () => {
    if (frame !== undefined) window.cancelAnimationFrame(frame);
    frame = undefined;
    lastTime = undefined;
    inside = false;
    rainCandidate = undefined; rainHasPointer = false;
    geometry = undefined;
    auroraX = auroraY = 0;
    fieldClientX = fieldClientY = spotlightOpacity = focusOpacity = 0;
    fieldReady = false;
    samples?.forEach((point) => { point.offset = point.velocity = 0; });
    writeLine(restingLine);
    bars.forEach((bar) => {
      bar.response = 0; bar.bounds = undefined;
      bar.element.style.removeProperty('--bar-response');
    });
    marketFocus?.removeAttribute('transform');
    marketFocus?.style.removeProperty('opacity');
    for (const layer of [nearAurora, farAurora]) {
      layer?.style.removeProperty('--aurora-x');
      layer?.style.removeProperty('--aurora-y');
    }
    for (const property of ['--spotlight-x', '--spotlight-y', '--spotlight-opacity']) spotlight?.style.removeProperty(property);
  };
  const interruptPointer = () => { clearPointer(); clearRain(); };
  const finishBurst = () => {
    if (burstTimer !== undefined) window.clearTimeout(burstTimer);
    burstTimer = undefined;
    arrived = true;
    arrivalObserver?.disconnect();
    section.dataset.burst = 'complete';
  };
  const arrive = () => {
    if (arrived) return;
    if (motion.matches || document.hidden) { finishBurst(); return; }
    arrived = true;
    arrivalObserver?.disconnect();
    section.dataset.burst = 'true';
    burstTimer = window.setTimeout(finishBurst, 1100);
  };
  const schedule = () => {
    if (enabled && frame === undefined) frame = window.requestAnimationFrame(animate);
  };
  const animate = (time: number) => {
    frame = undefined;
    if (!enabled) return;
    if (!geometry && (inside || fieldReady)) {
      try {
        // Cache actual viewBox cropping, scale and scroll offset. No layout
        // measurements or native path sampling during ordinary settling frames.
        const matrix = svg?.getScreenCTM();
        const bounds = section.getBoundingClientRect();
        if (!matrix || !bounds.width || !bounds.height) { clearPointer(); return; }
        const inverse = matrix.inverse();
        if (![inverse.a, inverse.b, inverse.c, inverse.d, inverse.e, inverse.f].every(Number.isFinite)) { clearPointer(); return; }
        geometry = {
          matrix, inverse, bounds, restPoints: [], points: [],
          rainAvoid: rainControls.map((element) => rainBox(element.getBoundingClientRect())),
          rainText: rainContent ? rainBox(rainContent.getBoundingClientRect()) : undefined,
        };
        // Read all visible bar geometry together, once per invalidation. Their
        // original heights/bottom baseline never depend on animated transforms.
        bars.forEach((bar) => {
          const rect = bar.element.getBoundingClientRect();
          bar.bounds = rect.width > 0 && bar.height > 0 ? {
            left: rect.left, right: rect.left + rect.width,
            top: bounds.top + bounds.height - bar.height, bottom: bounds.top + bounds.height,
          } : undefined;
        });
      } catch { clearPointer(); return; }
    }
    if (inside && samples === undefined) {
      samples = [];
      try {
        const rawPoints = marketLine?.dataset.marketPoints;
        if (rawPoints) {
          const vertices: unknown = JSON.parse(rawPoints);
          if (!Array.isArray(vertices) || vertices.length < 2 || vertices.length > 48 ||
            !vertices.every((point) => point && Number.isFinite(point.x) && Number.isFinite(point.y))) throw new Error('Invalid market vertices');
          const lengths = vertices.slice(1).map((point, index) => Math.hypot(point.x - vertices[index].x, point.y - vertices[index].y));
          const step = lengths.reduce((sum, length) => sum + length, 0) / 48;
          if (!step) throw new Error('Empty market geometry');
          samples.push({ x: vertices[0].x, y: vertices[0].y, offset: 0, velocity: 0 });
          vertices.slice(1).forEach((point, index) => {
            const from = vertices[index], count = Math.max(1, Math.ceil(lengths[index] / step));
            for (let part = 1; part <= count; part++) {
              samples!.push({ x: from.x + (point.x - from.x) * part / count, y: from.y + (point.y - from.y) * part / count, offset: 0, velocity: 0 });
            }
          });
        } else {
          // Graceful fallback for earlier markup without explicit corner data.
          const length = marketLine?.getTotalLength() ?? 0;
          if (Number.isFinite(length) && length > 0) {
            for (let index = 0; index <= 64; index++) {
              const point = marketLine!.getPointAtLength(length * index / 64);
              if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) throw new Error('Invalid market path');
              samples.push({ x: point.x, y: point.y, offset: 0, velocity: 0 });
            }
          }
        }
      } catch { samples = []; } // Cursor light/aurora still work without path APIs.
    }
    if (geometry && !geometry.restPoints.length && samples?.length) {
      const { a, b, c, d, e, f } = geometry.matrix;
      geometry.restPoints = samples.map((point) => ({ x: a * point.x + c * point.y + e, y: b * point.x + d * point.y + f }));
      geometry.points = geometry.restPoints.map((point) => ({ ...point }));
    }
    const dt = lastTime === undefined ? 1 / 60 : Math.min(0.032, Math.max(0.001, (time - lastTime) / 1000));
    lastTime = time;
    const inverse = geometry?.inverse;
    spawnRain(time);
    let settling = false;
    if (inside && !fieldReady) {
      // Enter at the cursor while transparent, rather than sweeping in from an
      // old position. The same eased field drives localized market illumination.
      fieldClientX = clientX; fieldClientY = clientY;
      fieldReady = true;
    }
    if (inside) {
      const follow = 1 - Math.exp(-18 * dt);
      fieldClientX += (clientX - fieldClientX) * follow;
      fieldClientY += (clientY - fieldClientY) * follow;
      if (Math.hypot(clientX - fieldClientX, clientY - fieldClientY) < 0.05) { fieldClientX = clientX; fieldClientY = clientY; }
      else settling = true;
    }
    const opacityTarget = inside ? 1 : 0;
    spotlightOpacity += (opacityTarget - spotlightOpacity) * (1 - Math.exp(-10 * dt));
    if (Math.abs(opacityTarget - spotlightOpacity) < 0.001) spotlightOpacity = opacityTarget;
    else settling = true;
    const bounds = geometry?.bounds;
    if (fieldReady && bounds) {
      spotlight?.style.setProperty('--spotlight-x', `${fieldClientX - bounds.left}px`);
      spotlight?.style.setProperty('--spotlight-y', `${fieldClientY - bounds.top}px`);
    }
    spotlight?.style.setProperty('--spotlight-opacity', String(spotlightOpacity));
    const restingFocus = inside ? nearestPoint(fieldClientX, fieldClientY, geometry?.restPoints ?? []) : undefined;
    const separation = restingFocus ? restingFocus.y - fieldClientY : 0;
    // One bend direction per field avoids opposing spikes where an inclined
    // segment crosses the cursor. Influence still varies at every fixed point.
    const bendDirection = Math.abs(separation) > 0.5 ? Math.sign(separation)
      : (restingFocus && bounds && restingFocus.y < bounds.top + bounds.height / 2 ? -1 : 1);
    let lineChanged = false;
    samples?.forEach((point, index) => {
      const rest = geometry?.restPoints[index];
      let target = 0;
      if (inside && rest && bounds && index > 0 && index < samples!.length - 1) {
        const strength = influence(Math.hypot(rest.x - fieldClientX, rest.y - fieldClientY));
        const edge = Math.max(0, Math.min(1, (rest.x - bounds.left) / 40, (bounds.left + bounds.width - rest.x) / 40));
        target = bendDirection * 22 * strength * edge;
      }
      const previous = point.offset;
      // Closed-form critical damping: target always comes from the resting
      // geometry, never from a previously displaced point (no shape drift).
      const offset = point.offset - target;
      const impulse = (point.velocity + 14 * offset) * dt;
      const decay = Math.exp(-14 * dt);
      point.offset = target + (offset + impulse) * decay;
      point.velocity = (point.velocity - 14 * impulse) * decay;
      if (Math.abs(point.offset) > 24) { point.offset = Math.sign(point.offset) * 24; point.velocity = 0; }
      if (Math.abs(point.offset - target) < 0.02 && Math.abs(point.velocity) < 0.25) {
        point.offset = target; point.velocity = 0;
      } else settling = true;
      if (Math.abs(point.offset - previous) > 0.000001) lineChanged = true;
      if (geometry && rest) { geometry.points[index].x = rest.x; geometry.points[index].y = rest.y + point.offset; }
    });
    if (lineChanged && inverse && samples?.length) {
      if (samples.every((point) => point.offset === 0)) writeLine(restingLine);
      else {
        const round = (value: number) => Math.round(value * 1000) / 1000;
        writeLine(samples.map((point, index) => `${index ? 'L' : 'M'}${round(point.x + inverse.c * point.offset)} ${round(point.y + inverse.d * point.offset)}`).join(' '));
      }
    }
    bars.forEach((bar) => {
      const rect = bar.bounds;
      const dx = rect ? Math.max(rect.left - fieldClientX, 0, fieldClientX - rect.right) : Infinity;
      const dy = rect ? Math.max(rect.top - fieldClientY, 0, fieldClientY - rect.bottom) : Infinity;
      const target = inside && rect ? influence(Math.hypot(dx, dy)) : 0;
      const previous = bar.response;
      bar.response += (target - bar.response) * (1 - Math.exp(-10 * dt));
      if (Math.abs(target - bar.response) < 0.001) bar.response = target;
      else settling = true;
      if (bar.response !== previous) {
        if (bar.response === 0) bar.element.style.removeProperty('--bar-response');
        else bar.element.style.setProperty('--bar-response', String(bar.response));
      }
    });
    // Project in screen space: the full-width chart can scale X/Y differently.
    const nearest = inside && inverse ? nearestPoint(fieldClientX, fieldClientY) : undefined;
    const focusTarget = nearest ? Math.max(0, 1 - nearest.distance / 140) ** 1.5 : 0;
    focusOpacity += (focusTarget - focusOpacity) * (1 - Math.exp(-12 * dt));
    if (Math.abs(focusTarget - focusOpacity) < 0.001) focusOpacity = focusTarget;
    else settling = true;
    if (nearest && inverse && Number.isFinite(nearest.distance)) {
      const x = inverse.a * nearest.x + inverse.c * nearest.y + inverse.e;
      const y = inverse.b * nearest.x + inverse.d * nearest.y + inverse.f;
      // Cancel the SVG's linear transform so the feathered 90px mask remains
      // circular on screen under independent chart-axis scaling.
      marketFocus?.setAttribute('transform', `matrix(${inverse.a} ${inverse.b} ${inverse.c} ${inverse.d} ${x} ${y})`);
    }
    marketFocus?.style.setProperty('opacity', String(focusOpacity));
    const targetX = inside && bounds ? Math.max(-1, Math.min(1, (clientX - bounds.left) / bounds.width * 2 - 1)) * 14 : 0;
    const targetY = inside && bounds ? Math.max(-1, Math.min(1, (clientY - bounds.top) / bounds.height * 2 - 1)) * 14 : 0;
    const ease = 1 - Math.exp(-3.5 * dt);
    auroraX += (targetX - auroraX) * ease;
    auroraY += (targetY - auroraY) * ease;
    if (Math.hypot(targetX - auroraX, targetY - auroraY) < 0.025) { auroraX = targetX; auroraY = targetY; }
    else settling = true;
    nearAurora?.style.setProperty('--aurora-x', `${auroraX}px`);
    nearAurora?.style.setProperty('--aurora-y', `${auroraY}px`);
    farAurora?.style.setProperty('--aurora-x', `${-auroraX * 0.55}px`);
    farAurora?.style.setProperty('--aurora-y', `${-auroraY * 0.55}px`);
    if (settling) schedule();
    else {
      lastTime = undefined;
      if (!inside) clearPointer();
    }
  };
  const move = (event: PointerEvent) => {
    if (!enabled || event.pointerType !== 'mouse') { interruptPointer(); return; }
    clientX = event.clientX; clientY = event.clientY;
    const blocked = Boolean((event.target as Element | null)?.closest?.('a, button, input, select, textarea, [role="button"], [contenteditable="true"]'));
    if (blocked) rainCandidate = undefined;
    else if (rainHasPointer && (clientX !== rainPointerX || clientY !== rainPointerY)) rainCandidate = { x: clientX, y: clientY };
    rainPointerX = clientX; rainPointerY = clientY; rainHasPointer = true;
    inside = true;
    schedule();
  };
  const leave = () => { inside = false; rainCandidate = undefined; rainHasPointer = false; schedule(); };
  const invalidateGeometry = () => {
    geometry = undefined;
    if (inside) schedule();
  };
  const configure = () => {
    const ambient = visible && !document.hidden && !motion.matches && !suspended;
    section.dataset.ambient = ambient ? 'running' : 'paused';
    const eligible = ambient && pointer.matches;
    if (!eligible) clearRain();
    if (eligible === enabled) return;
    enabled = eligible;
    if (enabled) {
      section.addEventListener('pointerenter', move, { passive: true });
      section.addEventListener('pointermove', move, { passive: true });
      section.addEventListener('pointerleave', leave);
      section.addEventListener('pointercancel', interruptPointer);
      window.addEventListener('scroll', invalidateGeometry, { passive: true });
      window.addEventListener('resize', invalidateGeometry);
    } else {
      section.removeEventListener('pointerenter', move);
      section.removeEventListener('pointermove', move);
      section.removeEventListener('pointerleave', leave);
      section.removeEventListener('pointercancel', interruptPointer);
      window.removeEventListener('scroll', invalidateGeometry);
      window.removeEventListener('resize', invalidateGeometry);
      clearPointer();
    }
  };

  try {
    visibilityObserver = new IntersectionObserver((entries) => {
      visible = entries.some((entry) => entry.isIntersecting);
      configure();
    }, { threshold: 0 });
    visibilityObserver.observe(section);

    if (!arrival || motion.matches || document.hidden) finishBurst();
    else {
      // As with shared reveal, late scripts/direct anchors never reset painted
      // content into an entrance effect; the bloom accompanies a new arrival.
      const bounds = arrival.getBoundingClientRect();
      if (bounds.top < window.innerHeight && bounds.bottom > 0) finishBurst();
      else {
        arrivalObserver = new IntersectionObserver((entries) => {
          if (entries.some((entry) => entry.isIntersecting && entry.intersectionRatio >= 0.18)) arrive();
        }, { threshold: 0.18, rootMargin: '0px 0px -40px 0px' });
        arrivalObserver.observe(arrival);
      }
    }
    motion.addEventListener('change', () => {
      if (motion.matches) finishBurst();
      configure();
    });
    pointer.addEventListener('change', configure);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && arrived) finishBurst();
      configure();
    });
    window.addEventListener('blur', interruptPointer);
    window.addEventListener('pagehide', () => { suspended = true; configure(); finishBurst(); });
    window.addEventListener('pageshow', (event) => {
      if (event.persisted) { finishBurst(); interruptPointer(); }
      suspended = false;
      configure();
    });
    configure();
  } catch {
    visibilityObserver?.disconnect();
    arrivalObserver?.disconnect();
    visible = false;
    configure();
    finishBurst();
    clearPointer();
  }
}
