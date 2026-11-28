import { initializeScrollReveal } from './scroll-reveal';

export function initializeAboutReveal() {
  const section = document.querySelector<HTMLElement>('[data-about]');
  if (!section) return;
  // Stable, independent wrappers keep the mobile text sequence in view.
  initializeScrollReveal(section, '[data-about-group]', { stateKey: 'aboutRevealed', threshold: 0.2 });
}
