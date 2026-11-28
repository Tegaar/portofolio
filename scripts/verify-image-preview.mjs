import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { browserHarness, loadModule } from './helpers/browser-harness.mjs';

let checks = 0;
function check(name, run) { run(); checks++; console.log(`PASS ${name}`); }
function session({ unsupported = false, throws = false, documentMode = false } = {}) {
  const h = browserHarness();
  const trigger = new h.Element('a', { imagePreview: '', previewSrc: '/images/test.webp', previewAlt: 'Complete test image', previewKind: documentMode ? 'document' : 'image' });
  trigger.href = '/images/test.webp';
  const child = new h.Element('img'); trigger.append(child);
  const dialog = new h.Element('dialog', { imageLightbox: '' }); dialog.open = false;
  const image = new h.Element('img', { lightboxImage: '' });
  const close = new h.Element('button', { lightboxClose: '' });
  const content = new h.Element('div', { lightboxContent: '' }); content.scrollTop = 123;
  const status = new h.Element('p', { lightboxStatus: '' }); content.append(status, image); dialog.append(close, content);
  if (!unsupported) dialog.showModal = () => { if (throws) throw new Error('No modal support'); dialog.open = true; };
  dialog.close = () => { dialog.open = false; dialog.fire('close'); };
  h.document.body.append(trigger, dialog);
  const changes = [];
  h.document.addEventListener('image-preview:change', (event) => changes.push(event.detail.open));
  const { initializeImagePreview: init } = loadModule('src/lib/image-preview.ts', h.globals); init();
  return { ...h, trigger, child, dialog, image, close, content, status, changes, init, click: (options) => child.bubble('click', options) };
}
check('an ordinary thumbnail click opens one native dialog with the full local source and alt', () => {
  const s = session(); const event = s.click(); assert.equal(event.defaultPrevented, true); assert.equal(s.dialog.open, true);
  assert.equal(s.image.src, 'http://localhost:4321/images/test.webp'); assert.equal(s.image.alt, 'Complete test image'); assert.deepEqual(s.changes, [true]);
});
check('opening reserves scrolling, compensates the scrollbar and moves focus to Close', () => {
  const s = session(); s.document.body.style.setProperty('padding-right', '4px'); s.click();
  assert.equal(s.document.body.style.getPropertyValue('position'), 'fixed'); assert.equal(s.document.body.style.getPropertyValue('top'), '-864px');
  assert.equal(s.document.body.style.getPropertyValue('padding-right'), '19px'); assert.equal(s.document.activeElement, s.close); assert.equal(s.content.scrollTop, 0);
});
check('Close restores exact scroll position, existing inline style priorities and trigger focus', () => {
  const s = session(); s.document.body.style.setProperty('overflow', 'auto', 'important'); s.document.documentElement.style.setProperty('scroll-behavior', 'smooth');
  s.click(); s.window.scrollY = 0; s.close.bubble('click');
  assert.equal(s.dialog.open, false); assert.deepEqual(s.window.lastScroll, [0, 864]); assert.equal(s.document.activeElement, s.trigger);
  assert.equal(s.document.body.style.getPropertyValue('position'), ''); assert.equal(s.document.body.style.getPropertyValue('overflow'), 'auto'); assert.equal(s.document.body.style.getPropertyPriority('overflow'), 'important');
  assert.equal(s.document.documentElement.style.getPropertyValue('scroll-behavior'), 'smooth'); assert.equal(s.image.src, undefined); assert.deepEqual(s.changes, [true, false]);
});
check('Escape/native cancel closes through the same cleanup path', () => {
  const s = session(); s.click(); const event = s.dialog.fire('cancel'); assert.equal(event.defaultPrevented, true); assert.equal(s.dialog.open, false); assert.equal(s.document.activeElement, s.trigger);
});
check('backdrop press-and-click dismisses, while an image-to-backdrop drag does not', () => {
  const s = session(); s.click(); s.dialog.fire('pointerdown', { target: s.image }); s.dialog.fire('click'); assert.equal(s.dialog.open, true);
  s.dialog.fire('pointerdown'); s.dialog.fire('click'); assert.equal(s.dialog.open, false);
});
check('document previews retain their explicit uncropped scrolling mode', () => {
  const s = session({ documentMode: true }); s.click(); assert.equal(s.dialog.dataset.previewKind, 'document');
  s.image.naturalWidth = 900; s.image.naturalHeight = 1400; s.image.fire('load'); assert.equal(s.dialog.dataset.tallDocument, 'true');
  const css = readFileSync('src/components/ui/ImageLightbox.astro', 'utf8'); assert.match(css, /data-preview-kind='document'[\s\S]*max-height: none/); assert.match(css, /overflow: auto/); assert.match(css, /object-fit: contain/);
});
check('loading and failure states remain understandable and Close always works', () => {
  const s = session(); s.click(); assert.equal(s.status.hidden, false); s.image.fire('load'); assert.equal(s.status.hidden, true);
  s.image.fire('error'); assert.equal(s.dialog.dataset.failed, 'true'); assert.match(s.status.textContent, /could not be loaded/); s.close.bubble('click'); assert.equal(s.dialog.open, false);
});
check('new-tab/modifier clicks preserve ordinary image navigation', () => {
  for (const options of [{ ctrlKey: true }, { metaKey: true }, { shiftKey: true }, { altKey: true }, { button: 1 }]) {
    const s = session(); assert.equal(s.click(options).defaultPrevented, false); assert.equal(s.dialog.open, false);
  }
});
check('remote, data and script sources never enter the image modal', () => {
  for (const source of ['https://example.org/private.jpg', 'data:image/png;base64,test', 'javascript:alert(1)', 'file:///private.pdf']) {
    const s = session(); s.trigger.dataset.previewSrc = source; assert.equal(s.click().defaultPrevented, false); assert.equal(s.dialog.open, false);
  }
});
check('disabled thumbnail links and previously handled events are ignored', () => {
  const s = session(); s.trigger.setAttribute('aria-disabled', 'true'); assert.equal(s.click().defaultPrevented, false); assert.equal(s.dialog.open, false);
  s.trigger.setAttribute('aria-disabled', 'false'); s.click({ defaultPrevented: true }); assert.equal(s.dialog.open, false);
});
check('missing/failed dialog support leaves the ordinary image link usable and the body unlocked', () => {
  for (const options of [{ unsupported: true }, { throws: true }]) {
    const s = session(options); assert.equal(s.click().defaultPrevented, false); assert.equal(s.dialog.open, false); assert.equal(s.document.body.style.getPropertyValue('position'), '');
  }
});
check('portrait selections can restore focus to the visible portrait opener', () => {
  const s = session(); const opener = new s.Element('button'); opener.id = 'portrait-opener'; s.document.body.append(opener); s.trigger.dataset.previewFocusId = opener.id;
  s.click(); s.close.bubble('click'); assert.equal(s.document.activeElement, opener); assert.equal(opener.focusOptions.preventScroll, true);
});
check('a removed trigger does not receive focus or interrupt scroll restoration', () => {
  const s = session(); s.click(); s.trigger.remove(); s.close.bubble('click'); assert.deepEqual(s.window.lastScroll, [0, 864]); assert.notEqual(s.document.activeElement, s.trigger);
});
check('a hidden portrait opener falls back to the original image link for focus restoration', () => {
  const s = session(); const opener = new s.Element('button'); opener.id = 'hidden-opener'; opener.hidden = true; s.document.body.append(opener); s.trigger.dataset.previewFocusId = opener.id;
  s.click(); s.close.bubble('click'); assert.equal(s.document.activeElement, s.trigger);
});
check('reinitialization and repeated close events do not duplicate listeners or unlock notifications', () => {
  const s = session(); const bindings = s.document.bindingCount(); s.init(); assert.equal(s.document.bindingCount(), bindings);
  s.click(); s.close.bubble('click'); s.dialog.fire('close'); assert.deepEqual(s.changes, [true, false]);
});
check('page navigation closes an active preview and releases fixed body styles', () => {
  const s = session(); s.click(); s.window.fire('pagehide'); assert.equal(s.dialog.open, false); assert.equal(s.document.body.style.getPropertyValue('position'), '');
});
check('all five built pages contain one shared modal and no nested interactive image links', () => {
  for (const route of ['', 'projects/garudafood/', 'projects/estika-tata-tiara/', 'research/firm-value-esg/', 'projects/other/']) {
    const html = readFileSync(`dist/${route}index.html`, 'utf8'); assert.equal((html.match(/data-image-lightbox(?:\s|>)/g) ?? []).length, 1);
    for (const [, content] of html.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/g)) assert.doesNotMatch(content, /<(?:a|button)\b/);
    assert.ok((html.match(/data-image-preview(?:\s|>)/g) ?? []).length > 0);
  }
});
console.log(`${checks} image preview checks passed. Native focus trapping, rendered fit, touch dismissal and scroll position still need browser QA.`);
