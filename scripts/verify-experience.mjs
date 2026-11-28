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
const { experience } = evaluate(read('src/data/experience.ts'));
const { professionalDevelopment } = evaluate(read('src/data/professional-development.ts'));
const { navigationItems } = evaluate(read('src/data/site.ts'));
const html = read('dist/index.html');
// Retain the nested timelines, stopping before the following Projects section.
const section = html.slice(html.indexOf('<section class="experience"'), html.indexOf('<section class="selected-work"'));
const entryMarkup = (id) => section.match(new RegExp(`data-experience-entry="${id}"[^>]*>[\\s\\S]*?<\\/article>`))?.[0];
const affiliationMarkup = (id) => section.match(new RegExp(`data-experience-affiliation="${id}"[^>]*>[\\s\\S]*?<\\/div>`))?.[0];
const affiliationsFor = (entry) => entry.affiliations ?? [{ id: entry.id, organization: entry.organization, period: entry.period }];
const entries = experience.timelines.flatMap(({ entries }) => Array.from(entries));
const roles = entries.flatMap((entry) => entry.roles ? Array.from(entry.roles) : [entry]);
const activities = roles.flatMap((entry) => Array.from(affiliationsFor(entry), (affiliation) => ({ ...entry, ...affiliation })));
let checks = 0;
function check(name, run) { run(); checks++; console.log(`PASS ${name}`); }

check('Experience follows Education and contains two independent timelines in the approved order', () => {
  assert.ok(section.length > 100);
  assert.ok(html.indexOf('id="education"') < html.indexOf('id="experience"'));
  assert.deepEqual(Array.from(experience.timelines, ({ id }) => id), ['professional', 'leadership']);
  assert.ok(section.indexOf('data-timeline="professional"') < section.indexOf('data-timeline="leadership"'));
  assert.equal((section.match(/<ol\b/g) ?? []).length, 2);
  assert.equal((section.match(/<article\b/g) ?? []).length, 6);
  assert.equal((section.match(/class="timeline-node"/g) ?? []).length, 6);
  assert.equal((section.match(/<h2\b/g) ?? []).length, 1);
  assert.equal((section.match(/<h3\b/g) ?? []).length, 2);
  assert.equal((section.match(/<h4\b/g) ?? []).length, 6);
});
check('Leadership has four ordered entries, one vertical track and one compact supporting-role group', () => {
  assert.deepEqual(Array.from(experience.timelines[1].entries, ({ id }) => id), [
    'kse-involvement', 'kse-recruitment', 'financial-literacy', 'other-organizational-roles',
  ]);
  const group = experience.timelines[1].entries[3];
  assert.equal(group.title, 'Other Organizational Roles'); assert.equal(group.titleKind, 'group');
  assert.deepEqual(Array.from(group.roles, ({ id }) => id), ['mubes-logistics', 'kramik-logistics', 'novo-gathering']);
  const markup = entryMarkup(group.id);
  assert.equal((markup.match(/class="timeline-node"/g) ?? []).length, 1);
  assert.equal((section.match(/<ul\b/g) ?? []).length, 0);
  assert.match(markup, /General Assembly Logistics, Logistics Coordinator, and Gathering Committee\./);
  assert.doesNotMatch(markup, /<time\b|timeline-period|KSE|KRAMIK|Novoclub|<ul\b|data-experience-role=/);
  group.roles.forEach(({ id, title, titleLabel }) => {
    assert.ok(markup.includes(titleLabel ?? title));
    assert.ok(!section.includes(`data-experience-entry="${id}"`));
  });
  const timeline = read('src/components/ui/ExperienceTimeline.astro');
  assert.equal((timeline.match(/\.timeline-list::before\s*\{/g) ?? []).length, 1);
  assert.match(timeline, /\.timeline-list::before\s*\{[^}]*width: 1px; background: var\(--border-default\)/);
  assert.doesNotMatch(timeline, /@container|grid-template-columns|\.timeline-entry::before|:hover|box-shadow|filter:/);
  const layout = read('src/components/sections/Experience.astro');
  assert.match(layout, /@media \(min-width: 60rem\)[\s\S]*grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/);
  assert.doesNotMatch(layout, /0\.85fr|1\.15fr/);
});
check('professional roles, unit and month ranges match the owner-approved brief', () => {
  const [valuation, administration] = experience.timelines[0].entries;
  assert.equal(valuation.title, 'Property & Asset Valuation (Appraisal)');
  assert.equal(valuation.arrangement, 'Freelance / Assignment-Based');
  assert.equal(valuation.organization, 'KJPP Martono & Rekan · KJPP MIA & Rekan · KJPP Johny Fareel · KJPP Damianus Ambur & Rekan');
  assert.equal(valuation.period.start, '2023-09'); assert.equal(valuation.period.end, '2026-08');
  assert.equal(administration.title, 'Administrative Assistant');
  assert.equal(administration.unit, 'PIAUD / University Academic Administration');
  assert.equal(administration.period.start, '2024-12'); assert.equal(administration.period.end, '2025-07');
  assert.match(entryMarkup(valuation.id), /September 2023[\s\S]*August 2026/);
  assert.match(entryMarkup(administration.id), /December 2024[\s\S]*July 2025/);
});
check('verified contribution records remain internal without rendering assignments, achievements or unit descriptions', () => {
  const escapeHtml = (value) => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  for (const entry of entries) {
    const markup = entryMarkup(entry.id);
    assert.ok(markup);
    assert.doesNotMatch(markup, /timeline-contributions|timeline-unit/);
    if (!entry.roles) assert.doesNotMatch(markup, /<ul\b/);
    const paragraphClasses = [...markup.matchAll(/<p\b[^>]*class="([^"]+)"/g)].map((match) => match[1]);
    const expected = entry.roles
      ? ['timeline-supporting-roles']
      : [...(entry.arrangement ? ['timeline-arrangement'] : []), ...Array.from(affiliationsFor(entry)).flatMap(({ period }) => period ? ['timeline-organization', 'timeline-period'] : ['timeline-organization'])];
    assert.deepEqual(paragraphClasses, expected);
  }
  for (const role of roles) {
    for (const contribution of role.contributions ?? []) assert.equal(section.includes(escapeHtml(contribution)), false);
    if (role.unit) assert.equal(section.includes(escapeHtml(role.unit)), false);
  }
  const valuation = entryMarkup('property-valuation');
  assert.doesNotMatch(section, /more than 70|more than 120|TFI Camp|financial literacy|Supported|Assisted|Coordinated/);
  assert.doesNotMatch(valuation, /licensed|certified|signing appraiser|full-time/i);
  assert.doesNotMatch(entryMarkup('academic-administration'), /accounting|tax|treasury|FP&A|financial planning/i);
});
check('KSE staff role and year-only term match the existing recognition without invented months or seniority', () => {
  const kse = experience.timelines[1].entries[0];
  assert.equal(kse.titleKind, 'role'); assert.equal(kse.period.years, '2024/2025');
  assert.equal(kse.period.start, undefined); assert.equal(kse.period.end, undefined);
  assert.equal(kse.title, 'Research & Technology Department Staff');
  assert.equal(kse.organization, 'Karya Salemba Empat (KSE) — UIN Jakarta');
  const recognition = professionalDevelopment.awards.find(({ id }) => id === 'kse-ristek-recognition');
  assert.ok(recognition.description.includes(kse.title)); assert.ok(recognition.description.includes(kse.period.years));
  assert.equal(recognition.year, 2025);
  const markup = entryMarkup(kse.id);
  assert.ok(markup.includes('Research &amp; Technology Department Staff'));
  assert.match(markup, /class="timeline-period"[^>]*>\s*2024\/2025\s*<\/p>/);
  assert.match(kse.contributions.join(' '), /TFI Camp/); assert.match(kse.contributions.join(' '), /financial literacy/);
  assert.doesNotMatch(markup, /<time\b|Date unavailable|\b(?:President|Chair|Director|Head of)\b/);
});
check('KRAMIK role, confirmed dates and contribution records remain internal to the compact role summary', () => {
  const kramik = roles.find(({ id }) => id === 'kramik-logistics');
  assert.equal(kramik.title, 'Logistics Coordinator');
  assert.equal(kramik.period.start, '2024-05'); assert.equal(kramik.period.end, '2024-10');
  assert.equal(kramik.contributions.length, 2);
  assert.match(entryMarkup('other-organizational-roles'), /Logistics Coordinator/);
  assert.doesNotMatch(entryMarkup('other-organizational-roles'), /May 2024|October 2024|<time\b/);
});
check('six timeline nodes retain eight roles and nine activities with four visible Professional time elements', () => {
  assert.equal(new Set(entries.map(({ id }) => id)).size, 6);
  assert.equal(new Set(roles.map(({ id }) => id)).size, 8);
  assert.equal(new Set(activities.map(({ id }) => id)).size, 9);
  const validatePeriod = (period) => {
    if (!period) return;
    if ('years' in period) {
      assert.match(period.years, /^\d{4}\/\d{4}$/);
      const [start, end] = period.years.split('/').map(Number); assert.equal(end, start + 1);
      assert.equal(period.start, undefined); assert.equal(period.end, undefined);
    } else {
      assert.match(period.start, /^\d{4}-\d{2}$/); assert.match(period.end, /^\d{4}-\d{2}$/);
      assert.ok(period.start <= period.end);
    }
  };
  roles.forEach(({ contributions, period }) => {
    if (contributions) assert.ok(contributions.length >= 2 && contributions.length <= 3);
    validatePeriod(period);
  });
  activities.forEach(({ period }) => validatePeriod(period));
  assert.equal((section.match(/<time datetime="\d{4}-\d{2}"/g) ?? []).length, 4);
});
check('five additional owner-supplied activities retain accurate organizations and omit unverified dates', () => {
  const entries = experience.timelines[1].entries;
  assert.equal(experience.timelines[0].entries.length, 2); assert.equal(entries.length, 4);
  const expected = [
    ['mubes-logistics', 'General Assembly Logistics Support', 'Karya Salemba Empat (KSE) — UIN Jakarta'],
    ['kse-recruitment', 'Recruitment Administrator & Coordinator', 'Karya Salemba Empat (KSE) — UIN Jakarta'],
    ['financial-literacy-aladin', 'Financial Literacy Coordinator', 'Bank Aladin × KSE × UIN Jakarta'],
    ['financial-literacy-bnp-paribas', 'Financial Literacy Coordinator', 'Bank BNP Paribas × KSE × SDN Cinangka 02'],
    ['novo-gathering', 'Gathering Committee Member', 'Novoclub'],
  ];
  expected.forEach(([id, title, organization]) => {
    const entry = activities.find((activity) => activity.id === id);
    assert.ok(entry);
    assert.equal(entry.id, id); assert.equal(entry.title, title); assert.equal(entry.organization, organization);
    assert.equal(entry.period, null); assert.equal(entry.contributions, undefined);
    const markup = affiliationMarkup(id) ?? entryMarkup('other-organizational-roles');
    assert.ok(markup); assert.doesNotMatch(markup, /Dates to be confirmed|timeline-period|<time\b|\b20\d{2}\b/);
  });
  assert.doesNotMatch(section, /Dates to be confirmed/);
});
check('Financial Literacy has one role/node and two separately dated organization blocks without duplicate entries', () => {
  const financial = experience.timelines[1].entries.find(({ id }) => id === 'financial-literacy');
  assert.ok(financial); assert.equal(financial.title, 'Financial Literacy Coordinator');
  assert.equal(financial.organization, undefined); assert.equal(financial.period, undefined);
  assert.deepEqual(Array.from(financial.affiliations, ({ id }) => id), ['financial-literacy-aladin', 'financial-literacy-bnp-paribas']);
  const markup = entryMarkup(financial.id);
  assert.equal((section.match(/Financial Literacy Coordinator/g) ?? []).length, 1);
  assert.equal((markup.match(/class="timeline-node"/g) ?? []).length, 1);
  assert.equal((markup.match(/class="timeline-affiliation"/g) ?? []).length, 2);
  assert.doesNotMatch(markup, /Dates to be confirmed|timeline-period/);
  financial.affiliations.forEach(({ id, organization, period }) => {
    const block = affiliationMarkup(id); assert.ok(block.includes(organization));
    assert.equal(period, null); assert.doesNotMatch(block, /<time\b|Dates to be confirmed/);
    assert.ok(!section.includes(`data-experience-entry="${id}"`));
  });
});
check('Experience contains no media, resource buttons, documentation links, hydration or hidden default content', () => {
  assert.doesNotMatch(section, /<(?:img|picture|video|iframe|canvas|svg|a|button|form)\b|View Documentation|gallery|placeholder|astro-island|data-revealed=| hidden(?:\s|>)/i);
  assert.doesNotMatch(read('src/components/ui/ExperienceTimeline.astro'), /src=|href=|client:|pointermove|spotlight/);
});
check('section, columns and articles have valid unique accessible heading targets', () => {
  const ids = [...section.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
  assert.equal(new Set(ids).size, ids.length);
  [...section.matchAll(/aria-labelledby="([^"]+)"/g)].forEach((match) => assert.ok(ids.includes(match[1])));
});
check('all seven shared Navbar links point to implemented section IDs only', () => {
  assert.deepEqual(Array.from(navigationItems, ({ sectionId }) => sectionId), ['home', 'about', 'education', 'experience', 'projects', 'skills', 'contact']);
  navigationItems.forEach(({ href, sectionId }) => {
    assert.equal(href, `/#${sectionId}`); assert.ok(html.includes(`id="${sectionId}"`));
    assert.ok(html.includes(`href="${href}"`));
  });
});

check('the actual shared tracker activates Experience and restores Education/Home with seven real navigation IDs', () => {
  let scroll = 0, observer;
  const events = new Map(), frames = new Map(), properties = new Map();
  const targets = navigationItems.map(({ sectionId }, index) => ({ id: sectionId, getBoundingClientRect: () => ({ top: index * 1000 - scroll }) }));
  const links = navigationItems.map(({ sectionId }) => ({ dataset: { navSection: sectionId }, attributes: {},
    setAttribute(name, value) { this.attributes[name] = value; }, removeAttribute(name) { delete this.attributes[name]; },
  }));
  const header = { dataset: {}, querySelectorAll: () => links, getBoundingClientRect: () => ({ height: 113 }) };
  class Observer { constructor(callback) { this.callback = callback; observer = this; } observe() {} disconnect() {} }
  const window = { innerHeight: 768, IntersectionObserver: Observer,
    addEventListener: (name, callback) => events.set(name, callback),
    requestAnimationFrame: (callback) => { frames.set(1, callback); return 1; },
  };
  const document = { querySelector: () => header, getElementById: (id) => targets.find((target) => target.id === id),
    documentElement: { style: { setProperty: (name, value) => properties.set(name, value) } },
  };
  evaluate(read('src/lib/section-navigation.ts'), { window, document, IntersectionObserver: Observer }).initializeSectionNavigation();
  const active = () => links.filter(({ attributes }) => attributes['aria-current'] === 'location').map(({ dataset }) => dataset.navSection).join(',');
  assert.equal(active(), 'home'); assert.equal(properties.get('--sticky-header-height'), '113px');
  for (const id of ['experience', 'education', 'about', 'home']) {
    observer.callback(targets.map((target) => ({ target, isIntersecting: target.id === id })));
    assert.equal(active(), id);
  }
  scroll = 2875; events.get('popstate')(); const restore = frames.get(1); frames.clear(); restore();
  assert.equal(active(), 'experience'); assert.equal(events.has('scroll'), false);
});

function revealSession({ reduced = false, visible = false, unsupported = false, fails = false } = {}) {
  const groupCount = 1 + experience.timelines.length + experience.timelines.reduce((sum, timeline) => sum + timeline.entries.length, 0);
  const groups = Array.from({ length: groupCount }, (_, i) => ({
    dataset: {}, contains: () => false,
    getBoundingClientRect: () => ({ top: visible && i < 3 ? 100 + i * 100 : 1300 + i * 300, bottom: visible && i < 3 ? 300 + i * 100 : 1700 + i * 300, left: 0, right: 400 }),
  }));
  const events = new Map(), scopeEvents = new Map();
  const motion = { matches: reduced, addEventListener: (_, callback) => { motion.change = callback; } };
  const root = { dataset: {}, querySelectorAll: (selector) => { assert.equal(selector, '[data-experience-group]'); return groups; }, addEventListener: (name, callback) => scopeEvents.set(name, callback) };
  let observer, instances = 0;
  class Observer {
    constructor(callback, options) { if (fails) throw Error('Observer unavailable'); this.callback = callback; this.options = options; instances++; observer = this; }
    observe() {} unobserve() {} disconnect() {}
  }
  const window = { innerHeight: 768, innerWidth: 1440, matchMedia: () => motion, addEventListener: (name, callback) => events.set(name, callback) };
  if (!unsupported) window.IntersectionObserver = Observer;
  const document = { querySelector: (selector) => { assert.equal(selector, '[data-experience]'); return root; } };
  const globals = { window, document, IntersectionObserver: Observer };
  const shared = evaluate(read('src/lib/scroll-reveal.ts'), globals);
  const script = read('src/components/sections/Experience.astro').match(/<script>([\s\S]*?)<\/script>/)[1];
  const initialize = () => evaluate(script, { ...globals, require: (path) => { assert.equal(path, '../../lib/scroll-reveal'); return shared; } });
  initialize();
  const enter = (index) => observer.callback([{ target: groups[index], isIntersecting: true, intersectionRatio: 0.3 }]);
  return { groups, root, motion, events, enter, initialize, instances: () => instances, observer };
}
check('actual Experience script prepares all nine stable heading/role groups once', () => {
  const s = revealSession(); assert.equal(s.instances(), 1); assert.equal(s.observer.options.threshold, 0.15);
  assert.equal(s.groups.length, 9);
  assert.ok(s.groups.every(({ dataset }) => dataset.revealed === 'pending'));
  s.enter(1); assert.equal(s.groups[1].dataset.revealed, 'true'); assert.equal(s.groups[2].dataset.revealed, 'pending');
  s.enter(2); s.enter(3); const previous = JSON.stringify(s.groups.map(({ dataset }) => dataset));
  s.enter(1); s.enter(2); s.initialize(); assert.equal(JSON.stringify(s.groups.map(({ dataset }) => dataset)), previous);
  assert.equal(s.instances(), 1);
});
check('long timelines observe each short column heading directly and cap per-entry delay', () => {
  const source = read('src/components/ui/ExperienceTimeline.astro');
  assert.match(source, /<header class="timeline-heading" data-experience-group>/);
  assert.doesNotMatch(source, /<section\b[^>]*data-experience-group/);
  assert.match(source, /Math\.min\(index, 1\) \* 160/);
});
check('already-visible headings and entries are completed without a visible-to-hidden reset', () => {
  const s = revealSession({ visible: true });
  assert.ok(s.groups.slice(0, 3).every(({ dataset }) => dataset.revealed === 'complete'));
  assert.ok(s.groups.slice(3).every(({ dataset }) => dataset.revealed === 'pending'));
});
for (const option of [{ reduced: true }, { unsupported: true }, { fails: true }]) {
  check(`Experience fallback ${JSON.stringify(option)} leaves no pending hidden groups`, () => {
    const s = revealSession(option); assert.ok(s.groups.every(({ dataset }) => dataset.revealed !== 'pending'));
  });
}
check('dynamic reduced motion completes all Experience groups without replay', () => {
  const s = revealSession(); s.enter(0); s.motion.matches = true; s.motion.change();
  assert.ok(s.groups.every(({ dataset }) => dataset.revealed === 'complete'));
  s.enter(4); assert.equal(s.groups[4].dataset.revealed, 'complete');
});
check('a restored page completes the full timeline without a second entrance', () => {
  const s = revealSession(); s.events.get('pageshow')({ persisted: true });
  assert.ok(s.groups.every(({ dataset }) => dataset.revealed === 'complete'));
});
console.log(`${checks} Experience content/integration/reveal checks passed. Desktop/mobile appearance, native scrolling and animation paints still require browser QA.`);
