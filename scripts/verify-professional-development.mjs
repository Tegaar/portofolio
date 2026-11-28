import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
function evaluate(source, globals = {}) {
  const exports = {};
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  vm.runInNewContext(code, { exports, ...globals });
  return exports;
}
const { professionalDevelopment: content } = evaluate(read('src/data/professional-development.ts'));
const { navigationItems } = evaluate(read('src/data/site.ts'));
const html = read('dist/index.html');
const section = html.slice(html.indexOf('<section class="professional-development"'), html.indexOf('<section class="contact"'));
const ids = ['skills', 'courses', 'certifications', 'awards'];
const escapeHtml = (value) => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const card = (id) => section.match(new RegExp(`<article[^>]*data-development-card="${id}"[\\s\\S]*?<\\/article>`))?.[0];
let checks = 0;
async function check(name, run) { await run(); checks++; console.log(`PASS ${name}`); }
const flush = async () => { for (let i = 0; i < 8; i++) await Promise.resolve(); };

await check('one development section follows Selected Work with four native controls, Awards fourth and Skills default', () => {
  assert.ok(html.indexOf('id="projects"') < html.indexOf('id="skills"'));
  assert.equal((html.match(/data-development data-default-tab=/g) ?? []).length, 1);
  assert.ok(section.includes(escapeHtml(content.heading))); assert.ok(section.includes(content.description));
  assert.deepEqual(Array.from(content.tabs, ({ id }) => id), ids); assert.equal(content.defaultTab, 'skills');
  const buttons = [...section.matchAll(/<button\b[^>]*data-development-tab="([^"]+)"[^>]*>/g)];
  assert.deepEqual(buttons.map(([, id]) => id), ids);
  buttons.forEach(([markup, id]) => { assert.match(markup, /type="button"/); assert.ok(markup.includes(`aria-controls="development-panel-${id}"`)); });
  assert.match(section, /role="group"[^>]*data-development-controls hidden/);
});
await check('seventeen owner-supplied skill labels form one non-interactive group without categories or ratings', () => {
  assert.deepEqual(Array.from(content.skills), ['Financial Statement Analysis', 'Financial Ratio Analysis', 'Financial Reporting', 'Property Valuation & Asset Analysis', 'Microsoft Excel', 'PivotTables', 'XLOOKUP / VLOOKUP', 'IF Functions', 'Data Validation', 'Financial Dashboards', 'Data Management', 'Microsoft Word', 'Microsoft PowerPoint', 'Google Workspace', 'EViews', 'SPSS', 'Stata']);
  const tags = section.match(/<ul class="skill-tags"[\s\S]*?<\/ul>/)?.[0]; assert.ok(tags);
  assert.equal((tags.match(/<li\b/g) ?? []).length, 17);
  content.skills.forEach((skill) => assert.ok(tags.includes(escapeHtml(skill))));
  assert.doesNotMatch(tags, /<(?:button|a|input|progress|meter|svg|h[1-6])\b|\d+%|aria-pressed|rating/i);
});
await check('five document-supported courses use verified providers/years without inventing public file links', () => {
  assert.deepEqual(Array.from(content.courses, ({ title }) => title), ['Microsoft Excel Intermediate', 'Corporate Finance', 'Excel for Accounting', 'Cost of Capital', 'Analysis of Financial Statement']);
  assert.deepEqual(Array.from(content.courses, ({ provider }) => provider), ['MySkill', 'MySkill', 'YEC', 'MySkill', 'MySkill']);
  for (const course of content.courses) {
    assert.equal(course.kind, 'course'); assert.equal(course.year, 2026); assert.equal(course.url, undefined);
    const markup = card(course.id); assert.ok(markup.includes(escapeHtml(course.title))); assert.doesNotMatch(markup, /\.pdf|certificate-number/i);
    assert.equal((markup.match(/data-image-preview(?:\s|>)/g) ?? []).length, 1);
    assert.ok(markup.includes(`${course.provider} · 2026`));
  }
});
await check('MAPPI and AFSI are owner-supplied 2025 basic training records without license or credential claims', () => {
  assert.equal(content.certifications.length, 2);
  assert.deepEqual(Array.from(content.certifications, ({ issuer, year, recordType }) => [issuer, year, recordType]), [['MAPPI', 2025, 'training'], ['AFSI', 2025, 'training']]);
  for (const item of content.certifications) {
    const markup = card(item.id); assert.ok(markup.includes(escapeHtml(item.title))); assert.ok(markup.includes(item.description));
    assert.match(markup, /Training · 2025/); assert.equal(item.url, undefined);
    assert.doesNotMatch(item.description, /licensed|professional appraiser|certified appraiser|advanced/i);
    assert.doesNotMatch(markup, /credential-id|certificate-number|Verify credential/);
    assert.equal((markup.match(/data-image-preview(?:\s|>)/g) ?? []).length, 1);
  }
});
await check('ten authentic document previews preserve dimensions and responsive loading without demo labels', () => {
  assert.equal((section.match(/data-development-card=/g) ?? []).length, 10);
  assert.equal((section.match(/>Illustrative cover<\/span>/g) ?? []).length, 0);
  for (const item of [...content.courses, ...content.certifications, ...content.awards]) {
    assert.equal(item.image.status, 'authentic'); assert.match(item.image.src, /^\/images\/(?:courses|certifications|awards)\/[a-z0-9-]+\.webp$/);
    const buffer = readFileSync(new URL(`../public${item.image.src}`, import.meta.url));
    assert.equal(buffer.toString('ascii', 0, 4), 'RIFF'); assert.equal(buffer.toString('ascii', 8, 12), 'WEBP');
    assert.ok([1343, 1440].includes(item.image.width)); assert.ok(item.image.height > 0);
    assert.ok(card(item.id).includes(`src="${item.image.src}"`)); assert.ok(card(item.id).includes(escapeHtml(item.image.alt)));
    assert.ok(card(item.id).includes(`srcset="${item.image.srcSet}"`));
    assert.ok(card(item.id).includes(`width="${item.image.width}" height="${item.image.height}"`));
    assert.match(card(item.id), /loading="lazy" decoding="async"/);
  }
  const guide = read('docs/image-assets.md'); assert.match(guide, /src\/data\/professional-development\.ts/); assert.match(guide, /1200 × 750px/);
});
await check('native control and panel labels have unique targets and static panels stay readable without enhancement', () => {
  const sectionIds = [...section.matchAll(/\bid="([^"]+)"/g)].map(([, id]) => id); assert.equal(new Set(sectionIds).size, sectionIds.length);
  for (const [, target] of section.matchAll(/aria-(?:labelledby|controls)="([^"]+)"/g)) assert.ok(sectionIds.includes(target));
  assert.equal((section.match(/data-development-panel=/g) ?? []).length, 4);
  for (const id of ids) assert.match(section, new RegExp(`<section[^>]*id="development-panel-${id}"[^>]*data-development-panel="${id}"[^>]*>`));
  const panelTags = [...section.matchAll(/<section[^>]*data-development-panel=[^>]*>/g)].map(([markup]) => markup);
  panelTags.forEach((markup) => assert.doesNotMatch(markup, / hidden(?:\s|>)/));
  assert.doesNotMatch(section, /astro-island|<(?:iframe|canvas|progress|meter)\b/);
});
await check('the small pre-paint bootstrap restores all static content on failure and preserves successful enhancement', () => {
  const source = section.match(/<script>([\s\S]*?)<\/script>/)?.[1]; assert.ok(source);
  for (const ready of [false, true]) {
    let timeout;
    const root = { dataset: {} };
    vm.runInNewContext(source, { document: { currentScript: { closest: () => root } }, setTimeout: (callback, delay) => { assert.equal(delay, 4000); timeout = callback; } });
    assert.equal(root.dataset.tabsPreparing, 'true');
    if (ready) { root.dataset.tabsReady = 'true'; delete root.dataset.tabsPreparing; }
    timeout();
    assert.equal(root.dataset.tabsPreparing, undefined); assert.equal(root.dataset.tabsFallback, ready ? undefined : 'true');
  }
});
await check('Skills navigation is centralized and all seven homepage targets remain implemented', () => {
  assert.deepEqual(Array.from(navigationItems, ({ sectionId }) => sectionId), ['home', 'about', 'education', 'experience', 'projects', 'skills', 'contact']);
  const skills = navigationItems.find(({ sectionId }) => sectionId === 'skills'); assert.equal(skills.href, '/#skills'); assert.equal(skills.label, 'Skills');
  navigationItems.forEach(({ sectionId, href }) => { assert.ok(html.includes(`id="${sectionId}"`)); assert.ok(html.includes(`href="${href}"`)); });
});

function tabsSession({ reduced = false, unsupported = false, throws = false, prepared = true, invalid = false } = {}) {
  const animations = [], events = new Map();
  const motion = { matches: reduced, addEventListener: (_, callback) => { motion.change = callback; } };
  class Animation {
    constructor(target, frames, options) { this.target = target; this.frames = frames; this.options = options; this.cancelled = false;
      this.finished = new Promise((resolve, reject) => { this.resolve = resolve; this.reject = reject; }); animations.push(this); }
    finish() { this.resolve(); }
    cancel() { this.cancelled = true; this.reject(new Error('cancelled')); }
  }
  const animate = function(frames, options) { if (throws) throw Error('Animation failed'); return new Animation(this, frames, options); };
  const panels = ids.map((id, index) => ({ dataset: { developmentPanel: id }, hidden: false, getBoundingClientRect: () => ({ height: 180 + index * 140 }), ...(unsupported ? {} : { animate }) }));
  const buttons = ids.map((id) => ({ dataset: { developmentTab: id }, attrs: {}, handlers: [],
    setAttribute(name, value) { this.attrs[name] = value; }, addEventListener(name, callback) { this.handlers.push([name, callback]); } }));
  const controls = { hidden: true };
  const viewport = { style: { removeProperty(name) { delete this[name]; } }, getBoundingClientRect: () => ({ height: 180 }), ...(unsupported ? {} : { animate }) };
  const root = { dataset: { defaultTab: 'skills', ...(prepared ? { tabsPreparing: 'true' } : { tabsFallback: 'true' }) },
    querySelector: (selector) => selector === '[data-development-controls]' ? controls : viewport,
    querySelectorAll: (selector) => selector === '[data-development-tab]' ? (invalid ? buttons.slice(0, 2) : buttons) : panels };
  const window = { matchMedia: () => motion, addEventListener: (name, callback) => events.set(name, callback) };
  const { initializeDevelopmentTabs } = evaluate(read('src/lib/development-tabs.ts'), { window });
  initializeDevelopmentTabs(root);
  const visible = () => panels.filter(({ hidden }) => !hidden).map(({ dataset }) => dataset.developmentPanel);
  const pressed = () => buttons.filter(({ attrs }) => attrs['aria-pressed'] === 'true').map(({ dataset }) => dataset.developmentTab);
  const click = (id) => buttons[ids.indexOf(id)].handlers.find(([name]) => name === 'click')?.[1]();
  return { root, panels, buttons, controls, viewport, motion, animations, events, visible, pressed, click, init: () => initializeDevelopmentTabs(root) };
}
await check('controller defaults to Skills, exposes four buttons and registers no keyboard shortcuts', () => {
  const s = tabsSession(); assert.deepEqual(s.visible(), ['skills']); assert.deepEqual(s.pressed(), ['skills']);
  assert.equal(s.controls.hidden, false); assert.equal(s.root.dataset.tabsReady, 'true'); assert.equal(s.root.dataset.tabsPreparing, undefined);
  s.buttons.forEach(({ handlers }) => assert.deepEqual(handlers.map(([name]) => name), ['click']));
  assert.equal(s.events.has('keydown'), false);
});
await check('without animation support all native controls switch immediately and only one panel is visible', () => {
  const s = tabsSession({ unsupported: true });
  for (const id of ['courses', 'certifications', 'awards', 'skills']) { s.click(id); assert.deepEqual(s.visible(), [id]); assert.deepEqual(s.pressed(), [id]); }
  assert.equal(s.animations.length, 0);
});
await check('normal switching fades out/in over 330ms and interpolates content height before restoring natural layout', async () => {
  const s = tabsSession(); s.click('courses');
  assert.deepEqual(s.pressed(), ['courses']); assert.deepEqual(s.visible(), ['skills']);
  assert.equal(s.animations[0].options.duration, 110); assert.equal(s.viewport.style.height, '180px');
  s.animations[0].finish(); await flush();
  assert.deepEqual(s.visible(), ['courses']); assert.equal(s.animations.length, 3);
  assert.deepEqual(Array.from(s.animations[1].frames, ({ height }) => height), ['180px', '320px']);
  assert.equal(s.animations[1].options.duration, 220); assert.equal(s.animations[2].options.duration, 220);
  s.animations[1].finish(); s.animations[2].finish(); await flush();
  assert.deepEqual(s.visible(), ['courses']); assert.equal(s.viewport.style.height, undefined); assert.equal(s.viewport.style.overflow, undefined);
});
await check('rapid changes cancel stale animation work and settle on the newest panel without a hidden end state', async () => {
  const s = tabsSession(); s.click('courses'); s.click('certifications'); await flush();
  assert.deepEqual(s.visible(), ['certifications']); assert.deepEqual(s.pressed(), ['certifications']);
  assert.equal(s.animations[0].cancelled, true); assert.equal(s.viewport.style.height, undefined);
  s.animations[0].finish(); await flush(); assert.deepEqual(s.visible(), ['certifications']);
});
await check('reselecting the active tab and repeated initialization do not restart animations or duplicate handlers', () => {
  const s = tabsSession({ unsupported: true }); s.click('courses'); s.init(); s.click('courses');
  assert.deepEqual(s.visible(), ['courses']); assert.equal(s.animations.length, 0); s.buttons.forEach(({ handlers }) => assert.equal(handlers.length, 1));
});
await check('initial reduced motion switches directly without animation', () => {
  const s = tabsSession({ reduced: true }); s.click('certifications'); assert.deepEqual(s.visible(), ['certifications']); assert.equal(s.animations.length, 0);
});
await check('a reduced-motion change releases every pending animation into visible selected content', async () => {
  const s = tabsSession(); s.click('courses'); s.motion.matches = true; s.motion.change(); await flush();
  assert.deepEqual(s.visible(), ['courses']); assert.equal(s.viewport.style.overflow, undefined); assert.equal(s.animations[0].cancelled, true);
});
await check('resize and restored-page events preserve selection and remove temporary height locks', async () => {
  for (const event of ['resize', 'pageshow']) {
    const s = tabsSession(); s.click('certifications'); s.events.get(event)({ persisted: true }); await flush();
    assert.deepEqual(s.visible(), ['certifications']); assert.equal(s.viewport.style.height, undefined); assert.deepEqual(s.pressed(), ['certifications']);
  }
});
await check('animation failures reveal the requested panel rather than leaving blank content', async () => {
  const s = tabsSession({ throws: true }); s.click('courses'); await flush();
  assert.deepEqual(s.visible(), ['courses']); assert.equal(s.viewport.style.height, undefined);
});
await check('late or invalid enhancement leaves every static panel readable and controls hidden', () => {
  for (const options of [{ prepared: false }, { invalid: true }]) {
    const s = tabsSession(options); assert.deepEqual(s.visible(), ids); assert.equal(s.controls.hidden, true); assert.equal(s.root.dataset.tabsReady, undefined);
  }
});

function revealSession({ reduced = false, visible = false, unsupported = false, fails = false, ready = true } = {}) {
  const groups = Array.from({ length: 3 }, (_, index) => ({ dataset: {}, child: {}, contains(node) { return node === this.child; },
    getBoundingClientRect: () => ({ top: visible ? 100 : 1400 + index * 300, bottom: visible ? 400 : 1800 + index * 300, left: 0, right: 400 }) }));
  const events = new Map(), scopeEvents = new Map();
  const motion = { matches: reduced, addEventListener: (_, callback) => { motion.change = callback; } };
  const root = { dataset: {}, querySelectorAll: (selector) => { assert.equal(selector, '[data-development-reveal]'); return groups; }, addEventListener: (name, callback) => scopeEvents.set(name, callback) };
  let observer, instances = 0;
  class Observer {
    constructor(callback) { if (fails) throw Error('Observer unavailable'); this.callback = callback; observer = this; instances++; }
    observe() {} unobserve() {} disconnect() {}
  }
  const window = { innerHeight: 768, innerWidth: 1440, matchMedia: () => motion, addEventListener: (name, callback) => events.set(name, callback) };
  if (!unsupported) window.IntersectionObserver = Observer;
  const document = { querySelectorAll: (selector) => { assert.equal(selector, '[data-development]'); return [root]; } };
  const globals = { window, document, IntersectionObserver: Observer };
  const shared = evaluate(read('src/lib/scroll-reveal.ts'), globals);
  const source = read('src/components/sections/ProfessionalDevelopment.astro').match(/<script>([\s\S]*?)<\/script>/)[1];
  const initialize = () => evaluate(source, { ...globals, require: (path) => path.endsWith('/development-tabs')
    ? { initializeDevelopmentTabs: () => { if (ready) root.dataset.tabsReady = 'true'; } } : shared });
  initialize();
  return { groups, motion, events, scopeEvents, initialize, instances: () => instances,
    enter: (index) => observer.callback([{ target: groups[index], isIntersecting: true, intersectionRatio: 0.3 }]) };
}
await check('actual section script reveals heading, tabs and content once without hiding already-visible groups', () => {
  const s = revealSession(); assert.equal(s.instances(), 1); assert.ok(s.groups.every(({ dataset }) => dataset.revealed === 'pending'));
  s.enter(1); s.enter(1); s.initialize(); assert.equal(s.instances(), 1); assert.equal(s.groups[1].dataset.revealed, 'true');
  assert.equal(s.groups[2].dataset.revealed, 'pending');
  assert.ok(revealSession({ visible: true }).groups.every(({ dataset }) => dataset.revealed === 'complete'));
});
await check('static fallback and absent/failing observers or reduced motion never leave hidden development content', () => {
  for (const options of [{ ready: false }, { reduced: true }, { unsupported: true }, { fails: true }]) {
    assert.ok(revealSession(options).groups.every(({ dataset }) => dataset.revealed !== 'pending'));
  }
  const s = revealSession(); s.scopeEvents.get('focusin')({ target: s.groups[2].child }); assert.equal(s.groups[2].dataset.revealed, 'complete');
  s.motion.matches = true; s.motion.change(); assert.ok(s.groups.every(({ dataset }) => dataset.revealed === 'complete'));
  const restored = revealSession(); restored.events.get('pageshow')({ persisted: true }); assert.ok(restored.groups.every(({ dataset }) => dataset.revealed === 'complete'));
});
console.log(`${checks} Professional Development content/tab/reveal checks passed. Native input, rendered geometry, hover, no-JS appearance and real animation paints require browser QA.`);
