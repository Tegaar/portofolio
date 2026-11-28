import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
function evaluate(source, globals = {}) {
  const exports = {};
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  vm.runInNewContext(code, { exports, ...globals });
  return exports;
}
const { selectedWork, otherProjects, getOtherWorkLink } = evaluate(read('src/data/projects.ts'));
const { financialCaseStudies, researchCaseStudy } = evaluate(read('src/data/case-studies.ts'));
const { navigationItems, sectionLinks } = evaluate(read('src/data/site.ts'));
const contact = evaluate(read('src/data/contact.ts'), { URL });
const { heroActions: configuredHeroActions } = evaluate(read('src/data/profile.ts'), { require: (path) => {
  if (path === './site') return evaluate(read('src/data/site.ts'));
  if (path === './contact') return contact;
  throw new Error(`Unexpected profile import: ${path}`);
} });
const works = [...selectedWork.projects, selectedWork.research];
const html = read('dist/index.html');
const section = html.slice(html.indexOf('<section class="selected-work"'), html.indexOf('<section class="professional-development"'));
const pages = works.map((work) => ({ work, html: read(`dist${work.route}/index.html`) }));
const collection = read('dist/projects/other/index.html');
const allPages = [html, ...pages.map(({ html }) => html), collection];
const escapeHtml = (text) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
let checks = 0;
function check(name, run) { run(); checks++; console.log(`PASS ${name}`); }

check('Projects follows Experience with two financial cards then Research and Other Projects in order', () => {
  assert.ok(html.indexOf('id="experience"') < html.indexOf('id="projects"'));
  assert.match(section, /<h2[^>]*>Selected Financial Work<\/h2>/);
  assert.equal((section.match(/data-project-card=/g) ?? []).length, 2);
  assert.equal((section.match(/data-research-card=/g) ?? []).length, 1);
  assert.ok(section.lastIndexOf('data-project-card=') < section.indexOf('data-research-card='));
  assert.equal((section.match(/data-other-projects-card/g) ?? []).length, 1);
  assert.ok(section.indexOf('data-research-card=') < section.indexOf('data-other-projects-card'));
  assert.equal((section.match(/<article\b/g) ?? []).length, 4);
  assert.equal((section.match(/data-work-reveal(?:\s|>)/g) ?? []).length, 5);
});
check('owner-approved periods, companies, scopes and distinct descriptions contain no invented numerical findings', () => {
  const [garudafood, estika] = selectedWork.projects;
  assert.equal(garudafood.company, 'PT Garudafood Putra Putri Jaya Tbk'); assert.equal(garudafood.period, '2018–2025');
  assert.equal(estika.company, 'PT Estika Tata Tiara Tbk'); assert.equal(estika.period, '2016–2025');
  assert.equal(garudafood.projectType, 'Historical Financial Performance Analysis');
  assert.equal(estika.projectType, 'Historical Financial Performance and Pre-/Post-IPO Comparison');
  assert.notEqual(garudafood.description, estika.description);
  assert.match(garudafood.scope.join(' '), /Cash Conversion Cycle.*incomplete/); assert.doesNotMatch(garudafood.scope.join(' '), /DuPont/);
  assert.match(estika.scope.join(' '), /pre-IPO and post-IPO/); assert.match(estika.scope.join(' '), /Excel-based/);
  assert.equal(selectedWork.research.period, '2021–2024');
  assert.equal(selectedWork.research.coverage, 'Indonesian listed companies');
  assert.equal(selectedWork.research.topic, 'The Effect of Debt-to-Equity Ratio, Capital Expenditure, Profitability, and ESG Score on Firm Value');
  for (const work of works) {
    assert.ok(section.includes(escapeHtml(work.kind === 'research' ? work.title : work.company)));
    assert.ok(section.includes(escapeHtml(work.description)));
    assert.doesNotMatch(JSON.stringify(work), /\b\d+(?:[.,]\d+)?\s*%|\b(?:Rp|IDR|USD)\s*\d|statistically significant|outperformed|revenue increased/i);
  }
  selectedWork.projects.forEach(({ tags }) => assert.equal(tags.length, 3));
});
check('main and collection WebPs retain authentic status and intrinsic dimensions', () => {
  selectedWork.projects.forEach(({ preview }) => assert.equal(preview.status, 'authentic-screenshot'));
  assert.equal((section.match(/data-preview-status="authentic-screenshot"/g) ?? []).length, 2);
  assert.equal((section.match(/<img\b/g) ?? []).length, 2);
  for (const work of [...selectedWork.projects, ...otherProjects.items]) {
    const { preview } = work;
    if (work.kind === 'financial-project') {
      assert.match(preview.src, /^\/images\/projects\/[a-z0-9-]+\.webp$/);
      const buffer = readFileSync(new URL(`../public${preview.src}`, import.meta.url));
      assert.equal(buffer.toString('ascii', 0, 4), 'RIFF'); assert.equal(buffer.toString('ascii', 8, 12), 'WEBP');
      assert.equal(preview.width, 300); assert.equal(preview.height, 300);
    } else {
      assert.match(preview.src, /^\/images\/other-projects\/[a-z0-9-]+\.webp$/);
      const buffer = readFileSync(new URL(`../public${preview.src}`, import.meta.url));
      assert.equal(buffer.toString('ascii', 0, 4), 'RIFF'); assert.equal(buffer.toString('ascii', 8, 12), 'WEBP');
      assert.ok(preview.width >= 300); assert.ok(preview.height > 0);
    }
    const markup = work.kind === 'financial-project' ? section : collection;
    assert.ok(markup.includes(`src="${preview.src}"`)); assert.ok(markup.includes(escapeHtml(preview.alt)));
    assert.match(markup, /loading="lazy"/); assert.match(markup, /decoding="async"/);
  }
  assert.doesNotMatch(read('src/components/ui/ProjectPreview.astro'), /<Image\b|cover-title|cover-focus|preview\.title/);
  const guide = read('docs/image-assets.md');
  assert.match(guide, /1600 × 1000px/); assert.match(guide, /1200 × 750px/);
  assert.match(guide, /garudafood-cover\.webp/); assert.match(guide, /estika-cover\.webp/);
  assert.match(guide, /preview\.src/); assert.match(guide, /authentic-screenshot/); assert.match(guide, /permission/);
  assert.equal(existsSync(new URL('../public/images/README.md', import.meta.url)), false);
  assert.equal(existsSync(new URL('../dist/images/README.md', import.meta.url)), false);
});
check('both main cards use one H3 with separate analysis and company spans without altering detail titles', () => {
  for (const work of selectedWork.projects) {
    const heading = section.match(new RegExp(`<h3 id="project-${work.slug}-title"[^>]*>([\\s\\S]*?)<\\/h3>`))?.[1];
    assert.ok(heading); assert.equal((heading.match(/<span\b/g) ?? []).length, 2);
    assert.match(heading, />Financial Statement Analysis<\/span>/);
    assert.ok(heading.includes(escapeHtml(work.company)));
    assert.equal(work.analysisTitle, 'Financial Statement Analysis');
    assert.equal(work.title, `Financial Statement Analysis — ${work.company}`);
  }
});
check('the secondary row contains only Research and a minimal functional Other Projects navigation card', () => {
  const row = section.slice(section.indexOf('class="secondary-grid"'));
  assert.equal((row.match(/<article\b/g) ?? []).length, 2);
  assert.match(row, /data-research-card=/); assert.match(row, /data-other-projects-card/);
  const card = row.slice(row.indexOf('<article class="other-projects-card"'), row.indexOf('</article>', row.indexOf('<article class="other-projects-card"')));
  assert.match(card, /href="\/projects\/other"/); assert.match(card, />Other Projects<\/h3>/); assert.match(card, />Explore Projects /);
  assert.doesNotMatch(card, /<p\b|disabled|aria-disabled/);
  const layout = read('src/components/sections/SelectedWork.astro');
  assert.match(layout, /@media \(min-width: 64rem\)[\s\S]*minmax\(0, 7fr\) minmax\(0, 3fr\)/);
  assert.match(read('src/components/ui/ResearchCard.astro'), /height: 100%/);
  assert.match(read('src/components/ui/OtherProjectsCard.astro'), /height: 100%/);
});
check('Other Projects provides six authentic records and no longer indexes placeholder-only content', () => {
  assert.equal(otherProjects.items.length, 6);
  assert.match(collection, /<h1[^>]*>Other Projects<\/h1>/);
  assert.ok(collection.includes(otherProjects.description));
  assert.doesNotMatch(collection, /name="robots" content="noindex, follow"/);
  assert.doesNotMatch(collection, /Development preview — layout placeholders|These slots show the collection layout|not ready for publication|collection-notice/);
  assert.match(collection, /<\/header>\s*<div class="collection-grid"/);
  assert.match(collection, /href="\/#projects"/);
  assert.equal((collection.match(/data-collection-entry=/g) ?? []).length, 6);
  assert.equal((collection.match(/data-other-work-reveal(?:\s|>)/g) ?? []).length, 7);
  assert.deepEqual(Array.from(otherProjects.items, ({ title }) => title), ['Bitcoin as a Medium of Exchange: Islamic Perspectives', 'Karblox × BANOVA', 'Financial Technology Podcast', 'SmartSphere', 'Tembello — Entrepreneurship Project', 'Personal Website Projects']);
  for (const entry of otherProjects.items) {
    assert.equal(entry.status, 'verified'); assert.notEqual(entry.kind, 'placeholder');
    assert.ok(collection.includes(escapeHtml(entry.title))); assert.ok(collection.includes(escapeHtml(entry.description)));
    assert.equal(entry.verification.checkedAt, '2026-11-27');
  }
  const grid = collection.slice(collection.indexOf('class="collection-grid"'), collection.indexOf('</main>'));
  assert.doesNotMatch(grid, /SINTA|Content Pending|LAYOUT PLACEHOLDER|canva\.com|drive\.google\.com|tegaar\.github\.io/);
  assert.match(grid, /Read Publication/); assert.match(grid, /Watch Full Video/);
  for (const markup of allPages.slice(0, -1)) assert.doesNotMatch(markup, /name="robots" content="noindex/);
});
check('optional verified project/publication links are supported without inventing publication metadata', () => {
  // Non-public resolver fixtures reuse an implemented internal route; no paper/DOI is invented.
  const base = { id: 'internal-resolver-fixture', title: 'Internal resolver fixture', preview: otherProjects.items[0].preview };
  const knownLink = { href: selectedWork.research.route, label: 'Open verified reference' };
  assert.equal(getOtherWorkLink({ ...base, kind: 'project', status: 'verified' }), undefined);
  assert.equal(getOtherWorkLink({ ...base, kind: 'publication', status: 'verified', publication: {} }), undefined);
  assert.equal(getOtherWorkLink({ ...base, kind: 'project', status: 'verified', link: knownLink }), knownLink);
  assert.equal(getOtherWorkLink({ ...base, kind: 'placeholder', status: 'placeholder', link: knownLink }), undefined);
  assert.equal(otherProjects.items.filter((entry) => entry.kind === 'publication').length, 1);
  const publication = otherProjects.items[0];
  assert.equal(publication.publication.officialUrl, 'https://journal.lppmunindra.ac.id/index.php/sosio_ekons/article/view/21707');
  assert.equal(publication.publication.doiUrl, 'https://doi.org/10.30998/sosioekons.v16i1.21707');
  assert.equal(publication.publication.accreditation, undefined);
  assert.equal(getOtherWorkLink(otherProjects.items[1]), undefined);
  const source = read('src/data/projects.ts');
  for (const field of ['journalName?', 'publisher?', 'publishedAt?', 'accreditation?', 'doiUrl?', 'officialUrl?']) assert.ok(source.includes(field));
});
check('all three card links lead to built, distinct case studies with genuine previews and no dummy file actions', () => {
  assert.deepEqual(works.map(({ route }) => route), ['/projects/garudafood', '/projects/estika-tata-tiara', '/research/firm-value-esg']);
  assert.equal(new Set(works.map(({ slug }) => slug)).size, 3);
  for (const { work, html: detail } of pages) {
    assert.ok(section.includes(`href="${work.route}"`));
    assert.equal((detail.match(/<h1\b/g) ?? []).length, 1);
    assert.ok(detail.includes(escapeHtml(work.title))); assert.ok(detail.includes(escapeHtml(work.description)));
    if (work.kind === 'financial-project') {
      work.scope.forEach((item) => assert.ok(detail.includes(escapeHtml(item))));
      assert.doesNotMatch(detail, /<aside\b[^>]*class="overview-notice"|>Project overview<|This overview outlines the project scope/);
      assert.match(detail, /<h2 id="project-preview-title"[^>]*>Project Preview<\/h2>/);
      assert.ok(detail.includes(`src="${work.detailPreview.src}"`));
      assert.ok(detail.includes(escapeHtml(work.detailPreview.alt)));
      assert.match(work.detailPreview.src, /-cover\.webp$/);
      assert.equal(work.detailPreview, work.preview);
      assert.equal(work.fileUrl, null);
      const actions = [...detail.matchAll(/<(?:button|a)\b[^>]*data-project-file-action[^>]*>[\s\S]*?<\/(?:button|a)>/g)];
      assert.equal(actions.length, 0);
      assert.doesNotMatch(detail, /Open Full Project/);
      assert.doesNotMatch(detail, /File coming soon|project-file-status|project-file-action[^}]*:disabled/);
      assert.match(detail, />Analysis scope<\/h2>/);
      assert.ok(detail.indexOf('project-preview-title') < detail.indexOf('id="scope-title"'));
    } else {
      assert.match(detail, /Undergraduate Thesis/);
      assert.ok(detail.includes(`src="${work.preview.src}"`));
      assert.ok(detail.includes(escapeHtml(work.preview.alt)));
      assert.ok(!section.includes(work.preview.src), 'Compact homepage Research card remains unchanged');
      assert.ok(detail.includes(escapeHtml(researchCaseStudy.overview)));
      assert.match(detail, /data-regression-variable="capex"/);
      assert.equal((detail.match(/data-finding-status="verified"/g) ?? []).length, 3);
      assert.doesNotMatch(detail, /project-preview-title|data-project-file-action|Detailed findings have not been published yet/);
    }
    assert.match(detail, /href="\/#projects"/);
    assert.doesNotMatch(detail, /data-ihsg-chart|data-indicator=|astro-island|data-findings|data-results/);
  }
});
check('each financial page has three independent verified findings after scope/methodology and before its conclusion', () => {
  const first = financialCaseStudies.garudafood, second = financialCaseStudies['estika-tata-tiara'];
  assert.notEqual(first.keyFindings, second.keyFindings);
  first.keyFindings.forEach((finding, index) => assert.notEqual(finding, second.keyFindings[index]));
  for (const { work, html: detail } of pages.filter(({ work }) => work.kind === 'financial-project')) {
    const findings = financialCaseStudies[work.slug].keyFindings;
    assert.equal(findings.length, 3);
    assert.ok(detail.indexOf('id="scope-title"') < detail.indexOf('id="methodology-title"'));
    assert.ok(detail.indexOf('id="methodology-title"') < detail.indexOf('id="key-findings-title"'));
    assert.ok(detail.indexOf('id="key-findings-title"') < detail.indexOf('id="conclusion-title"'));
    assert.match(detail, /id="key-findings-title"[^>]*>Key Findings<\/h2>/);
    assert.equal((detail.match(/data-finding-status="verified"/g) ?? []).length, 3);
    assert.equal((detail.match(/data-finding-reveal(?:\s|>)/g) ?? []).length, 4);
    for (const finding of findings) {
      assert.ok(finding.title.length > 15); assert.equal(finding.status, 'verified');
      assert.ok(detail.includes(escapeHtml(finding.title))); assert.ok(detail.includes(escapeHtml(finding.description)));
    }
    assert.doesNotMatch(detail, /Awaiting verified analysis|data-finding-status="placeholder"/);
    assert.doesNotMatch(detail, />Development placeholder<\/p>/);
    assert.deepEqual([...detail.matchAll(/class="finding-number"[^>]*>(\d{2})<\/span>/g)].map((match) => match[1]), ['01', '02', '03']);
    const scope = detail.match(/<section class="overview-scope"[\s\S]*?<\/section>/)?.[0];
    assert.ok(scope); assert.match(scope, /<ul\b/); assert.doesNotMatch(scope, /<ol\b|finding-number|data-finding/);
    assert.doesNotMatch(detail, /data-revealed=/);
  }
});
check('home and detail documents have valid unique accessible heading/link targets and no default hidden cards', () => {
  for (const markup of allPages) {
    const ids = [...markup.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]);
    assert.equal(new Set(ids).size, ids.length);
    for (const [, targets] of markup.matchAll(/aria-labelledby="([^"]+)"/g)) {
      targets.split(/\s+/).forEach((target) => assert.ok(ids.includes(target), target));
    }
    assert.match(markup, /<main id="main-content"/); assert.match(markup, /Skip to content/);
  }
  assert.doesNotMatch(section, /data-revealed=| hidden(?:\s|>)|astro-island/);
  assert.equal((section.match(/>View Project /g) ?? []).length, 2);
  assert.equal((section.match(/>View Research /g) ?? []).length, 1);
});
check('the identical early theme bootstrap restores stored light/dark mode across all five pages', () => {
  let expected;
  for (const markup of allPages) {
    const bootstrap = [...markup.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].find((match) => match[1].includes('localStorage.getItem'));
    assert.ok(bootstrap); expected ??= bootstrap[1]; assert.equal(bootstrap[1], expected);
    assert.ok(bootstrap.index < markup.indexOf('rel="stylesheet"'));
    assert.match(markup, /<html lang="en" data-theme="dark"/);
    for (const saved of ['light', 'dark', null]) {
      const root = { dataset: {} };
      vm.runInNewContext(bootstrap[1], { document: { documentElement: root }, localStorage: { getItem: () => saved } });
      assert.equal(root.dataset.theme, saved ?? 'dark');
    }
  }
});
check('all seven Navbar targets stay internal while Hero preserves its separate portfolio and shared CV destinations', () => {
  assert.equal(sectionLinks.projects, '/#projects');
  assert.deepEqual(Array.from(navigationItems, ({ sectionId }) => sectionId), ['home', 'about', 'education', 'experience', 'projects', 'skills', 'contact']);
  for (const { sectionId, href } of navigationItems) {
    assert.ok(html.includes(`id="${sectionId}"`)); assert.equal(href, `/#${sectionId}`);
    for (const markup of allPages) assert.ok(markup.includes(`href="${href}"`));
  }
  const heroActions = [...html.matchAll(/<a\b[^>]*class="hero-action\b[^>]*>[\s\S]*?<\/a>/g)].map(([markup]) => markup);
  assert.equal(heroActions.length, 2);
  heroActions.forEach((markup, index) => assert.ok(markup.includes(`href="${escapeHtml(configuredHeroActions[index].href)}"`)));
  assert.match(heroActions[0], /View Full Portfolio/); assert.match(heroActions[1], /View CV/);
  assert.equal(new URL(configuredHeroActions[0].href).hostname, 'drive.google.com');
  assert.equal(configuredHeroActions[1].href, contact.contactLinks.cv.href);
  for (const { html: detail } of pages) assert.doesNotMatch(detail, /aria-current="location"/);
  assert.doesNotMatch(collection, /aria-current="location"/);
});
check('the actual shared tracker activates Projects, restores history and safely skips homepage targets on detail pages', () => {
  for (const detail of [false, true]) {
    let scroll = 0, observer;
    const targets = navigationItems.map(({ sectionId }, index) => ({ id: sectionId, getBoundingClientRect: () => ({ top: index * 1000 - scroll }) }));
    const links = navigationItems.map(({ sectionId }) => ({ dataset: { navSection: sectionId }, attributes: {},
      setAttribute(name, value) { this.attributes[name] = value; }, removeAttribute(name) { delete this.attributes[name]; } }));
    const events = new Map(), frames = new Map(), properties = new Map();
    const header = { dataset: {}, querySelectorAll: () => links, getBoundingClientRect: () => ({ height: 165 }) };
    class Observer { constructor(callback) { this.callback = callback; this.targets = []; observer = this; } observe(target) { this.targets.push(target); } disconnect() {} }
    const window = { innerHeight: 768, IntersectionObserver: Observer, addEventListener: (name, callback) => events.set(name, callback),
      requestAnimationFrame: (callback) => { frames.set(1, callback); return 1; } };
    const document = { querySelector: () => header, getElementById: (id) => detail ? null : targets.find((target) => target.id === id),
      documentElement: { style: { setProperty: (name, value) => properties.set(name, value) } } };
    evaluate(read('src/lib/section-navigation.ts'), { window, document, IntersectionObserver: Observer }).initializeSectionNavigation();
    const active = () => links.filter(({ attributes }) => attributes['aria-current'] === 'location').map(({ dataset }) => dataset.navSection).join(',');
    assert.equal(properties.get('--sticky-header-height'), '165px'); assert.equal(events.has('scroll'), false);
    if (detail) { assert.equal(observer, undefined); assert.equal(active(), ''); continue; }
    assert.equal(observer.targets.length, 7);
    for (const id of ['contact', 'skills', 'projects', 'experience', 'education', 'about', 'home']) {
      observer.callback(targets.map((target) => ({ target, isIntersecting: target.id === id }))); assert.equal(active(), id);
    }
    scroll = 3875; events.get('popstate')(); frames.get(1)(); assert.equal(active(), 'projects');
  }
});

function revealSession({ reduced = false, visible = false, unsupported = false, fails = false, collectionPage = false, findingsPage = false } = {}) {
  const groupCount = findingsPage ? 4 : collectionPage ? 7 : 5;
  const selector = findingsPage ? '[data-finding-reveal]' : collectionPage ? '[data-other-work-reveal]' : '[data-work-reveal]';
  const scopeSelector = findingsPage ? '[data-key-findings]' : collectionPage ? '[data-other-projects]' : '[data-selected-work]';
  const sourcePath = findingsPage ? 'src/components/ui/KeyFindings.astro' : collectionPage ? 'src/pages/projects/other.astro' : 'src/components/sections/SelectedWork.astro';
  const groups = Array.from({ length: groupCount }, (_, index) => ({ dataset: {}, child: {}, contains(node) { return node === this.child; },
    getBoundingClientRect: () => ({ top: visible ? 100 : 1300 + index * 300, bottom: visible ? 400 : 1700 + index * 300, left: 0, right: 400 }) }));
  const events = new Map(), scopeEvents = new Map();
  const motion = { matches: reduced, addEventListener: (_, callback) => { motion.change = callback; } };
  const root = { dataset: {}, querySelectorAll: (value) => { assert.equal(value, selector); return groups; }, addEventListener: (name, callback) => scopeEvents.set(name, callback) };
  let observer, instances = 0;
  class Observer {
    constructor(callback, options) { if (fails) throw Error('Observer unavailable'); this.callback = callback; this.options = options; observer = this; instances++; }
    observe() {} unobserve() {} disconnect() {}
  }
  const window = { innerHeight: 768, innerWidth: 1440, matchMedia: () => motion, addEventListener: (name, callback) => events.set(name, callback) };
  if (!unsupported) window.IntersectionObserver = Observer;
  const document = { querySelector: (value) => { assert.equal(value, scopeSelector); return root; },
    querySelectorAll: (value) => { assert.equal(value, scopeSelector); return [root]; } };
  const globals = { window, document, IntersectionObserver: Observer };
  const shared = evaluate(read('src/lib/scroll-reveal.ts'), globals);
  const source = read(sourcePath).match(/<script>([\s\S]*?)<\/script>/)[1];
  const initialize = () => evaluate(source, { ...globals, require: () => shared });
  initialize();
  const enter = (index) => observer.callback([{ target: groups[index], isIntersecting: true, intersectionRatio: 0.3 }]);
  return { groups, motion, events, scopeEvents, enter, initialize, instances: () => instances, observer };
}
check('homepage and collection scripts reveal five/seven independent stable groups once without replay or late-init flicker', () => {
  for (const collectionPage of [false, true]) {
  const s = revealSession({ collectionPage }); assert.equal(s.instances(), 1); assert.equal(s.observer.options.threshold, 0.15);
  assert.equal(s.groups.length, collectionPage ? 7 : 5);
  assert.ok(s.groups.every(({ dataset }) => dataset.revealed === 'pending'));
  s.enter(1); assert.equal(s.groups[1].dataset.revealed, 'true'); assert.equal(s.groups[2].dataset.revealed, 'pending');
  s.enter(1); s.initialize(); assert.equal(s.groups[1].dataset.revealed, 'true'); assert.equal(s.instances(), 1);
  assert.ok(revealSession({ visible: true, collectionPage }).groups.every(({ dataset }) => dataset.revealed === 'complete'));
  }
});
check('reduced motion, absent/failing observers, keyboard focus and restored pages never leave project links transparent', () => {
  for (const collectionPage of [false, true]) {
  for (const options of [{ reduced: true }, { unsupported: true }, { fails: true }]) {
    assert.ok(revealSession({ ...options, collectionPage }).groups.every(({ dataset }) => dataset.revealed !== 'pending'));
  }
  const focused = revealSession({ collectionPage }); focused.scopeEvents.get('focusin')({ target: focused.groups[2].child });
  assert.equal(focused.groups[2].dataset.revealed, 'complete'); focused.enter(2); assert.equal(focused.groups[2].dataset.revealed, 'complete');
  const reduced = revealSession({ collectionPage }); reduced.motion.matches = true; reduced.motion.change();
  assert.ok(reduced.groups.every(({ dataset }) => dataset.revealed === 'complete'));
  const restored = revealSession({ collectionPage }); restored.events.get('pageshow')({ persisted: true });
  assert.ok(restored.groups.every(({ dataset }) => dataset.revealed === 'complete'));
  }
});
check('effects stay CSS-only, finite and motion-gated without pointer controllers, charts or new hydration', () => {
  const sources = ['SelectedWork.astro', '../ui/FinancialProjectCard.astro', '../ui/ResearchCard.astro', '../ui/ProjectPreview.astro', '../ui/OtherProjectsCard.astro', '../ui/CollectionProjectCard.astro', '../ui/KeyFindings.astro', '../../pages/projects/other.astro']
    .map((path) => read(`src/components/sections/${path}`)).join('\n');
  assert.doesNotMatch(sources, /client:|pointermove|mousemove|requestAnimationFrame|infinite|canvas|iframe|spotlight|rotate[XY]\(/);
  assert.match(sources, /prefers-reduced-motion: no-preference/);
  assert.match(sources, /--project-preview-scale: 1\.025/);
  assert.match(sources, /object-fit: contain/);
  assert.match(sources, /grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/);
});
check('actual Key Findings script reveals four stable groups once with late-init, focus, reduced-motion and restoration fallbacks', () => {
  const s = revealSession({ findingsPage: true });
  assert.equal(s.groups.length, 4); assert.ok(s.groups.every(({ dataset }) => dataset.revealed === 'pending'));
  s.enter(1); s.enter(1); s.initialize(); assert.equal(s.instances(), 1);
  assert.equal(s.groups[1].dataset.revealed, 'true'); assert.equal(s.groups[2].dataset.revealed, 'pending');
  s.scopeEvents.get('focusin')({ target: s.groups[2].child }); assert.equal(s.groups[2].dataset.revealed, 'complete');
  for (const options of [{ visible: true }, { reduced: true }, { unsupported: true }, { fails: true }]) {
    assert.ok(revealSession({ ...options, findingsPage: true }).groups.every(({ dataset }) => dataset.revealed !== 'pending'));
  }
  s.motion.matches = true; s.motion.change(); assert.ok(s.groups.every(({ dataset }) => dataset.revealed === 'complete'));
  const restored = revealSession({ findingsPage: true }); restored.events.get('pageshow')({ persisted: true });
  assert.ok(restored.groups.every(({ dataset }) => dataset.revealed === 'complete'));
});
console.log(`${checks} Selected Work content/route/theme/navigation/reveal checks passed. Browser layout, hover, scrolling and performance require visual QA.`);
