import assert from 'node:assert/strict';
import { browserHarness, loadModule } from './helpers/browser-harness.mjs';

let checks = 0;
function check(name, run) { run(); checks++; console.log(`PASS ${name}`); }
const { selectPortraits } = loadModule('src/lib/portrait-selection.ts');
const asset = (name) => ({ image: { src: `/test-${name}.webp`, width: 640, height: 800, format: 'webp' }, alt: `Test description ${name}` });
check('empty candidates retain an honest placeholder', () => assert.equal(selectPortraits([]).length, 0));
check('one valid portrait remains a single photo', () => assert.equal(selectPortraits([asset('a')]).length, 1));
check('all four photos preserve the supplied sequence', () => assert.deepEqual(Array.from(selectPortraits(['a','b','c','d'].map(asset)), (item) => item.image.src), ['a','b','c','d'].map((id) => `/test-${id}.webp`)));
check('excess photos are capped at four', () => assert.equal(selectPortraits(['a','b','c','d','e'].map(asset)).length, 4));
check('duplicate sources do not become duplicate cards', () => assert.equal(selectPortraits([asset('a'), asset('a')]).length, 1));
for (const [name, invalid] of [
  ['missing image', { alt: 'Description' }],
  ['missing source', { ...asset('a'), image: { width: 640, height: 800 } }],
  ['zero dimensions', { ...asset('a'), image: { ...asset('a').image, width: 0 } }],
  ['nonfinite dimensions', { ...asset('a'), image: { ...asset('a').image, height: NaN } }],
  ['missing description', { ...asset('a'), alt: ' ' }],
]) check(`${name} is excluded`, () => assert.equal(selectPortraits([invalid]).length, 0));

function session({ count = 4, pending = [], broken = [], enter = true, previewOpen = false, ...options } = {}) {
  const h = browserHarness(options);
  const root = new h.Element('figure', { editorialPortrait: '', unavailableDescription: 'Supplied portraits failed to load', unavailableLabel: 'Portrait unavailable' });
  const images = Array.from({ length: count }, (_, index) => Object.assign(new h.Element('img'), {
    complete: !pending.includes(index), naturalWidth: pending.includes(index) || broken.includes(index) ? 0 : 480, loading: 'lazy',
  }));
  const layers = images.map((image) => { const layer = new h.Element('a', { portraitLayer: '' }); layer.append(image); return layer; });
  const opener = new h.Element('button', { portraitOpen: '' }); opener.id = 'about-portrait-open';
  const dismiss = new h.Element('button', { portraitDismiss: '' });
  const placeholder = new h.Element('div', { portraitPlaceholder: '' }); placeholder.hidden = count > 0;
  const label = new h.Element('span', { portraitPlaceholderLabel: '' }); placeholder.append(label);
  root.append(...layers, opener, dismiss, placeholder); h.document.body.append(root);
  if (previewOpen) { const dialog = new h.Element('dialog', { imageLightbox: '' }); dialog.open = true; h.document.body.append(dialog); }
  const { initializePortraits: init } = loadModule('src/lib/portrait-interactions.ts', h.globals); init();
  if (enter) h.intersect(0.6);
  return { ...h, root, images, layers, opener, dismiss, placeholder, label, init,
    current: () => layers.findIndex((item) => item.dataset.portraitState === 'current'),
    fail(index) { images[index].complete = true; images[index].naturalWidth = 0; images[index].fire('error'); },
    loaded(index) { images[index].complete = true; images[index].naturalWidth = 480; images[index].fire('load'); },
  };
}
check('no photos keep the placeholder without handlers or timers', () => {
  const s = session({ count: 0 }); assert.equal(s.placeholder.hidden, false); assert.equal(s.root.bindingCount(), 0); assert.equal(s.clock.count(), 0);
});
check('one photo has no inactive selector or autoplay timer', () => {
  const s = session({ count: 1 }); assert.equal(s.current(), 0); assert.equal(s.opener.hidden, true); assert.equal(s.dismiss.hidden, true); assert.equal(s.clock.count(), 0);
});
check('primary is visible by default; alternatives are hidden from keyboard and screen readers', () => {
  const s = session(); assert.equal(s.current(), 0); assert.equal(s.opener.hidden, false);
  s.layers.slice(1).forEach((layer) => { assert.equal(layer.attributes['aria-hidden'], 'true'); assert.equal(layer.tabIndex, -1); });
});
check('one three-second timer advances 01 → 02 → 03 → 04 → 01', () => {
  const s = session();
  for (const expected of [1, 2, 3, 0]) {
    assert.equal(s.clock.count(), 1); s.clock.tick(2999); assert.notEqual(s.current(), expected);
    s.clock.tick(1); assert.equal(s.current(), expected); assert.equal(s.clock.count(), 1);
  }
});
check('the opaque previous photo remains under the crossfade until completion', () => {
  const s = session(); s.clock.tick(3000); assert.equal(s.layers[0].dataset.portraitState, 'previous');
  s.layers[1].fire('transitionend', { propertyName: 'opacity' }); assert.equal(s.layers[0].dataset.portraitState, 'hidden');
});
check('the next thumbnail is prepared and an unloaded photo never replaces the current one', () => {
  const s = session({ pending: [1] }); assert.ok(s.images.every((image) => image.loading === 'eager'));
  s.clock.tick(3000); assert.equal(s.current(), 0); assert.equal(s.clock.count(), 0);
  s.loaded(1); assert.equal(s.current(), 1); assert.deepEqual(s.clock.remaining(), [3000]);
});
check('desktop hover opens all four cards and pauses rotation', () => {
  const s = session(); s.root.fire('pointerenter', { pointerType: 'mouse' });
  assert.equal(s.root.dataset.fanOpen, 'true'); assert.equal(s.clock.count(), 0);
  s.layers.forEach((layer) => { assert.equal(layer.tabIndex, 0); assert.equal(layer.attributes['aria-hidden'], 'false'); });
  s.clock.tick(9000); assert.equal(s.current(), 0);
});
check('leaving the fan starts a fresh full three-second interval', () => {
  const s = session(); s.clock.tick(2900); s.root.fire('pointerenter', { pointerType: 'mouse' }); s.root.fire('pointerleave');
  assert.equal(s.root.dataset.fanOpen, 'false'); assert.deepEqual(s.clock.remaining(), [3000]);
  s.clock.tick(2999); assert.equal(s.current(), 0); s.clock.tick(1); assert.equal(s.current(), 1);
});
check('touch does not trigger hover; tapping the portrait reveals keyboard-accessible choices', () => {
  const s = session({ fine: false }); s.root.fire('pointerenter', { pointerType: 'touch' }); assert.equal(s.root.dataset.fanOpen, 'false');
  s.opener.bubble('click'); assert.equal(s.root.dataset.fanOpen, 'true'); assert.equal(s.document.activeElement, s.layers[0]); assert.equal(s.clock.count(), 0);
});
check('card selection retains the chosen image and leaves its link for the shared lightbox', () => {
  const s = session(); s.opener.bubble('click');
  const event = s.layers[2].bubble('click'); assert.equal(event.defaultPrevented, false); assert.equal(s.current(), 2); assert.equal(s.root.dataset.fanOpen, 'false');
});
check('every selected photo pauses in the shared preview and resumes after a fresh interval', () => {
  const s = session(); s.layers[3].bubble('click');
  s.document.fire('image-preview:change', { detail: { open: true } }); s.clock.tick(9000); assert.equal(s.current(), 3); assert.equal(s.clock.count(), 0);
  s.document.fire('image-preview:change', { detail: { open: false } }); assert.deepEqual(s.clock.remaining(), [3000]); s.clock.tick(3000); assert.equal(s.current(), 0);
});
check('late portrait initialization respects an already-open shared lightbox', () => {
  const s = session({ previewOpen: true }); assert.equal(s.clock.count(), 0);
  s.document.fire('image-preview:change', { detail: { open: false } }); assert.deepEqual(s.clock.remaining(), [3000]);
});
check('Escape closes the selector, returns focus to its opener and keeps the chosen photo', () => {
  const s = session(); s.layers[2].bubble('click'); s.opener.bubble('click'); s.root.fire('keydown', { key: 'Escape' });
  assert.equal(s.root.dataset.fanOpen, 'false'); assert.equal(s.document.activeElement, s.opener); assert.equal(s.current(), 2);
});
check('outside presses dismiss the selector without losing keyboard focus in a hidden layer', () => {
  const s = session(); s.opener.bubble('click'); s.document.fire('pointerdown', { target: s.document.body });
  assert.equal(s.root.dataset.fanOpen, 'false'); assert.equal(s.document.activeElement, s.opener);
});
check('keyboard focus in an open fan survives pointer leave and pauses autoplay', () => {
  const s = session(); s.opener.bubble('click'); s.root.fire('pointerleave');
  assert.equal(s.root.dataset.fanOpen, 'true'); assert.equal(s.clock.count(), 0);
  s.document.body.focus(); assert.equal(s.root.dataset.fanOpen, 'false'); assert.deepEqual(s.clock.remaining(), [3000]);
});
check('hidden tabs pause rotation and visible tabs resume with a fresh interval', () => {
  const s = session(); s.document.hidden = true; s.document.fire('visibilitychange'); s.clock.tick(9000); assert.equal(s.current(), 0);
  s.document.hidden = false; s.document.fire('visibilitychange'); assert.deepEqual(s.clock.remaining(), [3000]);
});
check('offscreen portraits schedule nothing until sufficiently visible', () => {
  const s = session({ enter: false }); assert.equal(s.clock.count(), 0); s.intersect(0.1); assert.equal(s.clock.count(), 0);
  s.intersect(0.6); assert.deepEqual(s.clock.remaining(), [3000]); s.intersect(0); assert.equal(s.clock.count(), 0);
});
check('reduced motion is stable while manual selection remains available', () => {
  const s = session({ reduced: true }); s.clock.tick(12000); assert.equal(s.current(), 0); assert.equal(s.clock.count(), 0);
  s.opener.bubble('click'); s.layers[1].bubble('click'); assert.equal(s.current(), 1); assert.equal(s.clock.count(), 0);
});
check('enabling reduced motion cancels a pending timer and settles on the primary', () => {
  const s = session(); s.clock.tick(3000); s.motion.matches = true; s.motion.fire('change');
  assert.equal(s.current(), 0); assert.equal(s.clock.count(), 0);
});
check('a failed primary uses the first loaded alternative without exposing a broken image', () => {
  const s = session(); s.fail(0); assert.equal(s.current(), 1); assert.equal(s.layers[0].dataset.failed, 'true'); assert.equal(s.placeholder.hidden, true);
});
check('a failed primary shows an honest placeholder while the alternative loads', () => {
  const s = session({ count: 2, pending: [1] }); s.fail(0); assert.equal(s.placeholder.hidden, false);
  s.loaded(1); assert.equal(s.current(), 1); assert.equal(s.placeholder.hidden, true);
});
check('failed alternatives are skipped while the surviving sequence keeps one timer', () => {
  const s = session(); s.fail(1); s.clock.tick(3000); assert.equal(s.current(), 2); assert.equal(s.clock.count(), 1);
});
check('complete/cached failures remove controls and expose the unavailable description', () => {
  for (const cached of [false, true]) {
    const s = session({ broken: cached ? [0,1,2,3] : [] }); if (!cached) s.images.forEach((_, index) => s.fail(index));
    assert.equal(s.placeholder.hidden, false); assert.equal(s.label.textContent, 'Portrait unavailable'); assert.equal(s.clock.count(), 0); assert.equal(s.opener.hidden, true);
  }
});
check('duplicate initialization adds no extra timers, listeners or observers', () => {
  const s = session(); const count = s.root.bindingCount(); s.init(); assert.equal(s.root.bindingCount(), count); assert.equal(s.observers.length, 1); assert.equal(s.clock.count(), 1);
});
check('page exit cleans up timers, listeners and observers', () => {
  const s = session(); s.window.fire('pagehide', { persisted: false }); assert.equal(s.clock.count(), 0); assert.equal(s.observers[0].disconnected, true); assert.equal(s.root.bindingCount(), 0);
});
check('back-forward cache suspension resumes without a duplicate timer', () => {
  const s = session(); s.window.fire('pagehide', { persisted: true }); assert.equal(s.clock.count(), 0);
  s.window.fire('pageshow', { persisted: true }); assert.deepEqual(s.clock.remaining(), [3000]);
});
check('without IntersectionObserver the basic rotation remains usable', () => {
  const s = session({ observer: false }); assert.deepEqual(s.clock.remaining(), [3000]);
});
console.log(`${checks} portrait checks passed. Fan geometry, photo quality, crossfade paints and mobile overflow still require browser QA.`);
