import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
function evaluate(source, globals = {}) {
  const exports = {};
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  vm.runInNewContext(code, { exports, URL, ...globals });
  return exports;
}
const { contactDetails, contactCopy, contactLinks, resolveContactLinks } = evaluate(read('src/data/contact.ts'));
const { navigationItems } = evaluate(read('src/data/site.ts'));
const html = read('dist/index.html');
const section = html.slice(html.indexOf('<section class="contact"'), html.indexOf('</main>'));
let checks = 0;
function check(name, run) { run(); checks++; console.log(`PASS ${name}`); }
const blank = () => ({ email: null, whatsapp: null, linkedin: null, github: null, cv: null });

check('all five configured contacts resolve to real destinations with valid schemes and profile paths', () => {
  assert.deepEqual(Object.keys(contactLinks), ['email', 'whatsapp', 'linkedin', 'github', 'cv']);
  assert.match(contactDetails.email, /^[^\s@]+@[^\s@]+\.[^\s@]+$/);
  assert.match(contactDetails.whatsapp, /^\+[1-9]\d{7,14}$/);
  assert.equal(contactLinks.email.href, `mailto:${encodeURIComponent(contactDetails.email).replace(/%40/g, '@')}`);
  assert.equal(contactLinks.email.external, false);
  assert.equal(contactLinks.whatsapp.href, `https://wa.me/${contactDetails.whatsapp.slice(1)}`);
  for (const field of ['whatsapp', 'linkedin', 'github', 'cv']) {
    const link = contactLinks[field];
    const url = new URL(link.href);
    assert.equal(url.protocol, 'https:'); assert.equal(url.username, ''); assert.equal(url.password, '');
    assert.notEqual(url.pathname, '/'); assert.equal(link.external, true);
  }
  const linkedin = new URL(contactLinks.linkedin.href), github = new URL(contactLinks.github.href);
  assert.ok(['linkedin.com', 'www.linkedin.com'].includes(linkedin.hostname)); assert.match(linkedin.pathname, /^\/in\/[^/]+\/?$/);
  assert.ok(['github.com', 'www.github.com'].includes(github.hostname)); assert.match(github.pathname, /^\/[^/]+\/?$/);
  for (const field of ['linkedin', 'github', 'cv']) assert.equal(contactLinks[field].href, new URL(contactDetails[field]).href);
  for (const link of Object.values(contactLinks)) assert.equal(link.isPlaceholder, false);
  assert.equal(contactCopy.heading, "Let's Connect.");
  assert.equal(contactCopy.description, 'Open to conversations and opportunities in finance, analysis, and valuation.');
});
check('missing contact inputs still resolve to explicit safe placeholders', () => {
  for (const link of Object.values(resolveContactLinks(blank()))) {
    assert.equal(link.href, '/'); assert.equal(link.external, false); assert.equal(link.isPlaceholder, true);
  }
});
check('approved email and international WhatsApp inputs produce safe real scheme destinations', () => {
  // Test fixtures only; these are never portfolio contact data.
  const links = resolveContactLinks({ ...blank(), email: ' finance+hello@example.org ', whatsapp: '+6281234567890' });
  assert.equal(links.email.href, 'mailto:finance%2Bhello@example.org');
  assert.equal(links.email.external, false); assert.equal(links.email.isPlaceholder, false);
  assert.equal(links.whatsapp.href, 'https://wa.me/6281234567890');
  assert.equal(links.whatsapp.external, true); assert.equal(links.whatsapp.isPlaceholder, false);
  const encoded = resolveContactLinks({ ...blank(), email: 'finance?subject=hello@example.org' });
  assert.equal(encoded.email.href.includes('?'), false);
});
check('malformed addresses and non-international phone numbers cannot create fake contact links', () => {
  for (const email of ['no-address', 'hello@example', 'a@example.org\r\nBcc:other@example.org', 'a b@example.org']) {
    assert.equal(resolveContactLinks({ ...blank(), email }).email.isPlaceholder, true);
  }
  for (const whatsapp of ['081234567890', '+62 81234567890', '+0123456789', '+123', '+1234567890123456']) {
    assert.equal(resolveContactLinks({ ...blank(), whatsapp }).whatsapp.href, '/');
  }
});
check('platform URLs require HTTPS and their expected host, without embedded credentials', () => {
  const valid = resolveContactLinks({ ...blank(), linkedin: 'https://www.linkedin.com/in/example-test/', github: 'https://github.com/example-test' });
  assert.equal(valid.linkedin.href, 'https://www.linkedin.com/in/example-test/');
  assert.equal(valid.github.href, 'https://github.com/example-test');
  for (const field of ['linkedin', 'github']) {
    for (const value of ['javascript:alert(1)', 'http://github.com/example-test', 'https://github.com.evil.test/person', 'https://user:secret@github.com/person', 'https://linkedin.com.evil.test/in/person']) {
      assert.equal(resolveContactLinks({ ...blank(), [field]: value })[field].isPlaceholder, true);
    }
  }
});
check('CV supports an approved local document or HTTPS file link and rejects unsafe URL forms', () => {
  assert.equal(resolveContactLinks({ ...blank(), cv: '/files/approved-cv.pdf' }).cv.href, '/files/approved-cv.pdf');
  assert.equal(resolveContactLinks({ ...blank(), cv: '/files/approved-cv.pdf' }).cv.external, false);
  assert.equal(resolveContactLinks({ ...blank(), cv: 'https://drive.google.com/file/d/test-document/view' }).cv.external, true);
  for (const cv of ['/', '//evil.test/cv.pdf', '/\\evil.test/cv.pdf', 'javascript:alert(1)', 'http://example.org/cv.pdf', 'https://user:secret@example.org/cv.pdf']) {
    assert.equal(resolveContactLinks({ ...blank(), cv }).cv.isPlaceholder, true);
  }
});

check('Contact follows Skills with exactly two primary actions and three secondary links', () => {
  assert.ok(html.indexOf('id="skills"') < html.indexOf('id="contact"'));
  assert.equal((html.match(/<section class="contact"/g) ?? []).length, 1);
  const primary = section.match(/<div class="contact-actions"[\s\S]*?<\/div>/)?.[0];
  const secondary = section.match(/<ul class="contact-secondary"[\s\S]*?<\/ul>/)?.[0];
  assert.ok(primary); assert.ok(secondary);
  assert.deepEqual([...primary.matchAll(/data-contact-action="([^"]+)"/g)].map(([, id]) => id), ['email', 'whatsapp']);
  assert.deepEqual([...secondary.matchAll(/data-contact-action="([^"]+)"/g)].map(([, id]) => id), ['linkedin', 'github', 'cv']);
  for (const [id, link] of Object.entries(contactLinks)) {
    const anchor = section.match(new RegExp(`<a[^>]*data-contact-action="${id}"[^>]*>[\\s\\S]*?<\\/a>`))?.[0];
    assert.ok(anchor?.includes(`href="${link.href.replaceAll('&', '&amp;')}"`)); assert.ok(anchor?.includes(contactCopy.labels[id]));
    assert.doesNotMatch(anchor, /\bdownload(?:=|\s|>)/);
    if (link.external) {
      assert.match(anchor, /target="_blank"/); assert.match(anchor, /rel="noopener noreferrer"/);
    } else assert.doesNotMatch(anchor, /\btarget=/);
  }
  assert.doesNotMatch(section, /<form\b|<input\b|Coming soon|<canvas\b|astro-island/);
});
check('Market Pulse replaces the old network with fixed, non-interactive abstract finance artwork', () => {
  assert.match(section, /class="contact-atmosphere" aria-hidden="true"/);
  const svg = section.match(/<svg[^>]*class="market-pulse"[\s\S]*?<\/svg>/)?.[0]; assert.ok(svg);
  assert.match(svg, /focusable="false"/); assert.match(svg, /data-artwork="abstract"/);
  assert.match(svg, /preserveAspectRatio="none"/);
  const path = (attribute) => svg.match(new RegExp('<path[^>]*' + attribute + '[^>]*>'))?.[0];
  const main = path('data-market-line'), highlight = path('data-market-highlight'); assert.ok(main); assert.ok(highlight);
  const d = (tag) => tag.match(/\bd="([^"]+)"/)?.[1];
  const metadata = main.match(/\bdata-market-points="([^"]+)"/)?.[1]; assert.ok(metadata);
  const vertices = JSON.parse(metadata.replace(/&quot;|&#34;/g, '"'));
  assert.ok(vertices.length >= 2 && vertices.length <= 48);
  assert.equal(vertices.map(({ x, y }, index) => `${index ? 'L' : 'M'}${x} ${y}`).join(' '), d(main));
  const traveller = svg.match(/<path[^>]*class="market-line market-traveller"[^>]*>/)?.[0]; assert.ok(traveller);
  assert.equal(d(main), d(highlight)); assert.equal(d(main), d(traveller)); assert.match(traveller, /pathLength="100"/);
  assert.match(svg, /class="market-line market-secondary"/); assert.match(svg, /class="market-area"/);
  const bars = section.match(/<div class="market-volume"[^>]*>[\s\S]*?<\/div>/)?.[0]; assert.ok(bars);
  const heights = [...bars.matchAll(/--bar-height:\s*([\d.]+)px/g)].map(([, height]) => Number(height));
  assert.ok(heights.length >= 30 && heights.length <= 45); assert.ok(new Set(heights).size > 4);
  assert.ok(heights.every((height) => height >= 35 && height <= 110));
  // Fixed advances/pullbacks extend from one viewBox edge to the other.
  assert.doesNotMatch(d(main), /[QqTtCcSs]/);
  assert.match(d(main), /^M0\s/);
  const knots = [...d(main).matchAll(/L(-?[\d.]+)\s+(-?[\d.]+)/g)].map(([, x, y]) => ({ x: Number(x), y: Number(y) }));
  const changes = knots.slice(1).map((point, index) => point.y - knots[index].y);
  assert.ok(changes.some((value) => value < 0) && changes.some((value) => value > 0));
  assert.equal(knots.at(-1).x, 1200);
  assert.ok(knots.every(({ x, y }) => x >= 0 && x <= 1200 && y >= 0 && y <= 640));
  assert.doesNotMatch(svg, /class="market-volume"/);
  assert.match(section, /class="contact-grid"/);
  const decoration = section.slice(section.indexOf('class="contact-atmosphere"'), section.indexOf('class="container contact-container"'));
  assert.equal((decoration.match(/class="contact-spotlight"/g) ?? []).length, 1);
  assert.doesNotMatch(decoration, /<(?:a|button|canvas|iframe|text)\b|tabindex=|data-constellation|constellation-/);
  const controller = read('src/lib/contact-finale.ts');
  assert.doesNotMatch(controller, /data-constellation|svg\.constellation|maximumDisplacement|const spring|drawLines/);
});
check('travel pulse and volume breathing are CSS-only, motion-gated and paused until Contact is eligible', () => {
  const source = read('src/components/sections/Contact.astro');
  const motionBlock = source.slice(source.indexOf('@media (prefers-reduced-motion: no-preference)'), source.indexOf('@keyframes'));
  assert.match(motionBlock, /\.market-traveller\s*\{[^}]*animation:\s*market-signal 8\.5s[^}]*paused/);
  assert.match(motionBlock, /\.market-bar\s*\{[^}]*animation:[^}]*paused/);
  assert.match(motionBlock, /data-ambient='running'[^}]*market-traveller[\s\S]*?animation-play-state:\s*running/);
  assert.match(source, /@keyframes market-signal\s*\{[\s\S]*?stroke-dashoffset:\s*7[\s\S]*?stroke-dashoffset:\s*-100/);
  assert.match(source, /\.market-main\s*\{[^}]*opacity:\s*0\.\d/);
  assert.doesNotMatch(section, /data-ambient="running"/);
  const restingPath = section.match(/<path[^>]*data-market-line[^>]*>/)?.[0]; assert.ok(restingPath);
  assert.doesNotMatch(restingPath, /\shidden(?:[\s=>])/);
});
check('full-bleed histogram shares the Contact bottom boundary outside the centered content', () => {
  assert.ok(section.indexOf('class="market-volume"') < section.indexOf('class="container contact-container"'));
  const source = read('src/components/sections/Contact.astro');
  const volume = source.match(/\.market-volume\s*\{([^}]+)\}/)?.[1]; assert.ok(volume);
  assert.match(volume, /position:\s*absolute/); assert.match(volume, /inset-inline:\s*0/);
  assert.match(volume, /bottom:\s*0/); assert.match(volume, /align-items:\s*end/);
  assert.match(volume, /repeat\(36,\s*minmax\(0,\s*1fr\)\)/);
  assert.doesNotMatch(volume, /padding|margin/);
  const bar = source.match(/\.market-bar\s*\{([^}]+)\}/)?.[1]; assert.ok(bar);
  assert.match(bar, /transform-origin:\s*center bottom/);
  assert.match(source, /repeat\(18,\s*minmax\(0,\s*1fr\)\)/);
  assert.match(source, /repeat\(12,\s*minmax\(0,\s*1fr\)\)/);
});
check('one compact Footer on every route has exactly three elements and a valid home destination', () => {
  assert.match(read('src/components/layout/Footer.astro'), /new Date\(\)\.getFullYear\(\)/);
  const paths = ['index.html', 'projects/garudafood/index.html', 'projects/estika-tata-tiara/index.html', 'research/firm-value-esg/index.html', 'projects/other/index.html'];
  for (const [index, path] of paths.entries()) {
    const page = read(`dist/${path}`);
    assert.equal((page.match(/<footer class="site-footer"/g) ?? []).length, 1);
    const footer = page.match(/<footer class="site-footer"[\s\S]*?<\/footer>/)?.[0]; assert.ok(footer);
    assert.match(footer, /Finance · Analysis · Valuation/); assert.match(footer, /Tegar Ardiyansyah/);
    assert.ok(footer.includes(String(new Date().getFullYear())));
    const row = footer.match(/<div[^>]*class="container footer-content"[^>]*>([\s\S]*?)<\/div>/)?.[1]; assert.ok(row);
    assert.deepEqual([...row.matchAll(/<(p|a)\b[^>]*>/g)].map(([, tag]) => tag), ['p', 'p', 'a']);
    assert.equal((footer.match(/<a\b/g) ?? []).length, 1);
    assert.doesNotMatch(footer, /<nav\b|<ul\b|footer-brand|footer-identity|footer-bottom|>TEGAR</);
    const back = footer.match(/<a[^>]*class="back-to-top"[^>]*>/)?.[0]; assert.ok(back);
    assert.ok(back.includes(`href="${index === 0 ? '#home' : '/#home'}"`));
    assert.ok(html.includes('id="home"'));
  }
});
check('Contact is the seventh shared navigation target and Hero uses the same centralized CV destination', () => {
  assert.deepEqual(Array.from(navigationItems, ({ sectionId }) => sectionId), ['home', 'about', 'education', 'experience', 'projects', 'skills', 'contact']);
  assert.equal(navigationItems.at(-1).href, '/#contact');
  assert.match(html, /<a[^>]*href="\/#contact"[^>]*data-nav-section="contact"/);
  const profileSource = read('src/data/profile.ts');
  const profile = (contacts) => evaluate(profileSource, { require: (path) => {
    if (path === './site') return evaluate(read('src/data/site.ts'));
    if (path === './contact') return contacts;
    throw new Error(`Unexpected profile import: ${path}`);
  } });
  const cv = profile({ contactCopy, contactLinks }).heroActions.find(({ id }) => id === 'cv');
  const hero = [...html.matchAll(/<a[^>]*class="hero-action"[^>]*>[\s\S]*?<\/a>/g)].map(([markup]) => markup).find((markup) => markup.includes('View CV'));
  assert.equal(cv.href, contactLinks.cv.href); assert.equal(cv.label, 'View CV');
  assert.ok(hero?.includes(`href="${cv.href.replaceAll('&', '&amp;')}"`));
  // A future edit to Contact's CV reaches Hero without changing profile.ts.
  const changedLinks = resolveContactLinks({ ...contactDetails, cv: 'https://example.org/approved-cv.pdf' });
  assert.equal(profile({ contactCopy, contactLinks: changedLinks }).heroActions.find(({ id }) => id === 'cv').href, changedLinks.cv.href);
  assert.match(profileSource, /href: contactLinks\.cv\.href/);
});

function eventTarget() {
  const listeners = new Map();
  return {
    listeners,
    addEventListener(name, callback) { if (!listeners.has(name)) listeners.set(name, new Set()); listeners.get(name).add(callback); },
    removeEventListener(name, callback) { listeners.get(name)?.delete(callback); },
    emit(name, event = {}) { for (const callback of [...(listeners.get(name) ?? [])]) callback(event); },
  };
}
function finale({ visible = false, reduced = false, fine = true, hidden = false, noIO = false, noMedia = false, failsAt = 0, missingArrival = false, missingSvg = false, missingPath = false, ctmFails = false, pathFails = false, invalidPoint = false, metadata = false, rain = false, controlBoxes = [], textBox, matrix: initialMatrix = [1, 0, 0, 1, 0, 0], bounds: initialBounds = { top: 0, left: 0, width: 1200, height: 640 } } = {}) {
  const observers = [], frames = new Map(), timers = new Map();
  let nextFrame = 0, nextTimer = 0, boundsReads = 0, matrixReads = 0, lengthReads = 0, pointReads = 0, barReads = 0, pathWrites = 0, time = 0;
  let matrixValues = initialMatrix, contactBounds = initialBounds;
  const motion = { ...eventTarget(), matches: reduced }, pointer = { ...eventTarget(), matches: fine };
  const styled = (dataset = {}) => {
    const properties = new Map(), attributes = new Map();
    return { properties, attributes, dataset,
      getAttribute: (key) => attributes.get(key) ?? null,
      setAttribute: (key, value) => { if (key === 'd') pathWrites++; attributes.set(key, value); }, removeAttribute: (key) => attributes.delete(key),
      style: { setProperty: (key, value) => properties.set(key, value), removeProperty: (key) => properties.delete(key) } };
  };
  const nearAurora = styled(), farAurora = styled(), spotlight = styled(), focus = styled(), main = styled(), highlight = styled(), traveller = styled(), area = styled();
  const particles = [], children = [];
  let controlReads = 0;
  const rainLayer = rain ? { append(node) { children.push(node); } } : null;
  const rainControls = controlBoxes.map((bounds) => ({ getBoundingClientRect() { controlReads++; return bounds; } }));
  const rainContent = textBox ? { getBoundingClientRect() { controlReads++; return textBox; } } : null;
  const originalPath = 'M0 300 L600 300 L1080 -60';
  const areaTail = ' L1200 640 H0 Z';
  for (const layer of [main, highlight, traveller]) layer.attributes.set('d', originalPath);
  traveller.attributes.set('pathLength', '100');
  area.attributes.set('d', originalPath + areaTail);
  if (metadata) main.dataset.marketPoints = JSON.stringify([{ x: 0, y: 300 }, { x: 600, y: 300 }, { x: 1080, y: -60 }]);
  const bars = [100, 300, 1000].map((left, index) => {
    const bar = styled({ marketHeight: String([60, 80, 50][index]) });
    bar.getBoundingClientRect = () => { barReads++; return { left, width: 20 }; };
    return bar;
  });
  main.getTotalLength = () => { lengthReads++; if (pathFails) throw Error('Path API unavailable'); return 1200; };
  main.getPointAtLength = (length) => {
    pointReads++;
    if (invalidPoint) return { x: NaN, y: NaN };
    return length <= 600 ? { x: length, y: 300 } : { x: 600 + (length - 600) * 0.8, y: 300 - (length - 600) * 0.6 };
  };
  const svg = {
    getBoundingClientRect: () => { throw Error('Spotlight uses Contact bounds rather than the inset chart plane'); },
    getScreenCTM() {
      matrixReads++;
      if (ctmFails) throw Error('SVG transform unavailable');
      const [a, b, c, d, e, f] = matrixValues;
      return { a, b, c, d, e, f, inverse() {
        const determinant = a * d - b * c;
        return { a: d / determinant, b: -b / determinant, c: -c / determinant, d: a / determinant,
          e: (c * f - d * e) / determinant, f: (b * e - a * f) / determinant };
      } };
    },
  };
  const arrival = { getBoundingClientRect: () => ({ top: visible ? 200 : 1500, bottom: visible ? 500 : 1800 }) };
  const root = { ...eventTarget(), dataset: {},
    querySelector: (selector) => ({ '[data-contact-arrival]': missingArrival ? null : arrival, 'svg.market-pulse': missingSvg ? null : svg, '[data-market-line]': missingPath ? null : main, '[data-market-traveller]': traveller, '[data-market-highlight]': highlight, '[data-market-area]': area, '[data-market-focus]': focus, '.aurora-near': nearAurora, '.aurora-far': farAurora, '.contact-spotlight': spotlight, '[data-ratio-rain]': rainLayer, '.contact-content': rainContent })[selector],
    querySelectorAll: (selector) => {
      if (selector === '.contact-actions, .contact-secondary') return rainControls;
      assert.equal(selector, '.market-bar'); return bars;
    },
    getBoundingClientRect: () => { boundsReads++; return contactBounds; },
  };
  class Observer {
    constructor(callback, options) {
      if (failsAt === observers.length + 1) throw Error('Observation failed');
      this.callback = callback; this.options = options; this.targets = []; this.disconnected = false; observers.push(this);
    }
    observe(target) { this.targets.push(target); }
    disconnect() { this.disconnected = true; }
  }
  const document = { ...eventTarget(), hidden,
    createElement(tag) {
      assert.equal(tag, 'span');
      const node = { ...styled(), ...eventTarget(),
        remove() { const index = children.indexOf(this); if (index >= 0) children.splice(index, 1); },
      };
      particles.push(node); return node;
    },
  };
  const window = { ...eventTarget(), innerHeight: 800,
    requestAnimationFrame(callback) { const id = ++nextFrame; frames.set(id, callback); return id; },
    cancelAnimationFrame: (id) => frames.delete(id),
    setTimeout(callback, delay) { const id = ++nextTimer; timers.set(id, { callback, delay }); return id; },
    clearTimeout: (id) => timers.delete(id),
  };
  if (!noMedia) window.matchMedia = (query) => query.includes('reduced-motion') ? motion : pointer;
  if (!noIO) window.IntersectionObserver = Observer;
  const { initializeContactFinale } = evaluate(read('src/lib/contact-finale.ts'), { window, document, IntersectionObserver: Observer });
  initializeContactFinale(root);
  const visibility = () => observers.find(({ options }) => options.threshold === 0);
  const entrance = () => observers.find(({ options }) => options.threshold === 0.18);
  const step = (milliseconds = 1000 / 60) => {
    time += milliseconds;
    const work = [...frames.values()]; frames.clear(); work.forEach((callback) => callback(time));
  };
  return { root, main, highlight, traveller, area, bars, areaTail, focus, nearAurora, farAurora, spotlight, window, document, motion, pointer, observers, frames, timers, originalPath, particles, children,
    init: () => initializeContactFinale(root), boundsReads: () => boundsReads, matrixReads: () => matrixReads,
    lengthReads: () => lengthReads, pointReads: () => pointReads,
    barReads: () => barReads, pathWrites: () => pathWrites,
    controlReads: () => controlReads,
    setGeometry(matrix, bounds) { matrixValues = matrix; if (bounds) contactBounds = bounds; },
    show(value = true) { visibility()?.callback([{ target: root, isIntersecting: value }]); },
    arrive(ratio = 0.18) { entrance()?.callback([{ target: arrival, isIntersecting: ratio > 0, intersectionRatio: ratio }]); },
    move(pointerType = 'mouse', clientX = 300, clientY = 320, target) { root.emit('pointermove', { pointerType, clientX, clientY, target }); },
    flush: step,
    settle(maximum = 600) {
      let count = 0;
      while (frames.size && count < maximum) { assert.equal(frames.size, 1); step(); count++; }
      assert.equal(frames.size, 0, 'settling must stop scheduling frames');
      return count;
    },
    finishTimers() { const work = [...timers.values()]; timers.clear(); work.forEach(({ callback }) => callback()); },
  };
}
const noPointerStyles = (state) => {
  for (const item of [state.focus, state.nearAurora, state.farAurora, state.spotlight]) assert.equal(item.properties.size, 0);
  assert.equal(state.focus.attributes.has('transform'), false);
  assert.equal(state.main.attributes.get('d'), state.originalPath); assert.equal(state.highlight.attributes.get('d'), state.originalPath);
  assert.equal(state.traveller.attributes.get('d'), state.originalPath); assert.equal(state.area.attributes.get('d'), state.originalPath + state.areaTail);
  for (const bar of state.bars) assert.equal(bar.properties.has('--bar-response'), false);
};
const numbers = (value) => [...value.matchAll(/[-+]?(?:\d*\.)?\d+(?:e[-+]?\d+)?/gi)].map(([number]) => Number(number));
const close = (actual, expected, tolerance = 0.00001) => assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} differs from ${expected}`);
const focusOpacity = (state) => Number(state.focus.properties.get('opacity') ?? 0);
const focusPosition = (state) => numbers(state.focus.attributes.get('transform')).slice(4);
const pathPoints = (path) => [...path.matchAll(/[ML]\s*(-?[\d.]+)\s+(-?[\d.]+)/g)].map(([, x, y]) => ({ x: Number(x), y: Number(y) }));
const assertFocusOnLine = (state, matrix = [1, 0, 0, 1, 0, 0]) => {
  const [a, b, c, d, e, f] = matrix;
  const project = ({ x, y }) => ({ x: a * x + c * y + e, y: b * x + d * y + f });
  const [x, y] = focusPosition(state), focus = project({ x, y });
  const points = pathPoints(state.main.attributes.get('d')).map(project);
  let distance = Infinity;
  for (let index = 1; index < points.length; index++) {
    const from = points[index - 1], to = points[index], dx = to.x - from.x, dy = to.y - from.y;
    const t = Math.max(0, Math.min(1, ((focus.x - from.x) * dx + (focus.y - from.y) * dy) / (dx * dx + dy * dy)));
    distance = Math.min(distance, Math.hypot(focus.x - from.x - dx * t, focus.y - from.y - dy * t));
  }
  assert.ok(distance < 0.01, `highlight must follow the updated line (${distance}px error)`);
};

check('new offscreen arrival blooms once at meaningful visibility, then settles without replay', () => {
  const state = finale(); assert.equal(state.root.dataset.ambient, 'paused');
  state.show(); assert.equal(state.root.dataset.ambient, 'running');
  state.arrive(0.1); assert.equal(state.root.dataset.burst, undefined);
  state.arrive(); assert.equal(state.root.dataset.burst, 'true'); assert.equal(state.timers.size, 1);
  assert.equal([...state.timers.values()][0].delay, 1100);
  state.arrive(); assert.equal(state.timers.size, 1);
  state.finishTimers(); assert.equal(state.root.dataset.burst, 'complete');
  state.show(false); state.show(true); state.arrive();
  state.move(); state.settle(); state.move('mouse', 1000, 300); state.settle();
  assert.equal(state.root.dataset.burst, 'complete'); assert.equal(state.timers.size, 0);
});
check('late/direct-anchor initialization skips the burst without resetting already-painted content', () => {
  const state = finale({ visible: true }); assert.equal(state.root.dataset.burst, 'complete');
  assert.equal(state.observers.length, 1); assert.equal(state.timers.size, 0);
  state.show(); assert.equal(state.root.dataset.burst, 'complete');
});
check('one coordinated pointer loop follows smoothly, samples the fixed path once and stops while idle', () => {
  const state = finale({ matrix: [1, 0, 0, 1, 100, 50], bounds: { top: 50, left: 100, width: 1200, height: 640 } });
  state.move(); assert.equal(state.frames.size, 0); assert.equal(state.lengthReads(), 0);
  state.show(); state.move('mouse', 400, 370); state.move('mouse', 400, 370); assert.equal(state.frames.size, 1); state.flush();
  close(Number.parseFloat(state.spotlight.properties.get('--spotlight-x')), 300);
  close(Number.parseFloat(state.spotlight.properties.get('--spotlight-y')), 320);
  const initialOpacity = Number(state.spotlight.properties.get('--spotlight-opacity')); assert.ok(initialOpacity > 0 && initialOpacity < 0.5);
  state.settle(); close(Number(state.spotlight.properties.get('--spotlight-opacity')), 1);
  const sampling = state.pointReads(); assert.ok(sampling >= 33 && sampling <= 129); assert.equal(state.lengthReads(), 1);
  state.move('mouse', 600, 370); state.flush();
  const followingX = Number.parseFloat(state.spotlight.properties.get('--spotlight-x'));
  assert.ok(followingX > 300 && followingX < 500); state.settle();
  close(Number.parseFloat(state.spotlight.properties.get('--spotlight-x')), 500);
  assert.equal(state.boundsReads(), 1); assert.equal(state.matrixReads(), 1); assert.equal(state.pointReads(), sampling); assert.equal(state.frames.size, 0);
});
check('local highlight follows the elastically updated line and fades back to the resting artwork', () => {
  const state = finale(); state.show(); state.move('mouse', 300, 320); state.settle();
  assertFocusOnLine(state); assert.notEqual(state.main.attributes.get('d'), state.originalPath);
  assert.ok(focusOpacity(state) > 0.4 && focusOpacity(state) < 1);
  state.move('mouse', 900, 75); state.settle();
  assertFocusOnLine(state); assert.ok(focusOpacity(state) > 0.4);
  state.move('mouse', 300, 600); state.settle(); close(focusOpacity(state), 0);
  assert.equal(state.main.attributes.get('d'), state.originalPath); assert.equal(state.highlight.attributes.get('d'), state.originalPath);
  assert.equal(state.frames.size, 0);
});
check('elastic response is local, vertical and bounded and returns smoothly to the exact original path', () => {
  const state = finale({ metadata: true }); state.show(); state.move('mouse', 300, 320); state.flush();
  let points = pathPoints(state.main.attributes.get('d'));
  const initial = points.find(({ x }) => x === 300); assert.ok(initial && initial.y < 300 && initial.y > 297);
  state.settle(); points = pathPoints(state.main.attributes.get('d'));
  const near = points.find(({ x }) => x === 300); assert.ok(near && near.y < 285 && near.y >= 276);
  assert.deepEqual(points[0], { x: 0, y: 300 }); assert.deepEqual(points.at(-1), { x: 1080, y: -60 });
  assert.ok(points.some(({ x, y }) => x === 600 && y === 300), 'original financial corner must remain in the mesh');
  assert.ok(points.length <= 96);
  for (const { x, y } of points) {
    const restY = x <= 600 ? 300 : 300 - (x - 600) * 0.75;
    assert.ok(Math.abs(y - restY) <= 24.001);
    if (x >= 500 && x <= 600) close(y, 300);
  }
  state.root.emit('pointerleave'); assert.notEqual(state.main.attributes.get('d'), state.originalPath);
  state.flush(); const returning = pathPoints(state.main.attributes.get('d')).find(({ x }) => x === 300);
  assert.ok(returning.y > near.y && returning.y < 300);
  state.settle(); noPointerStyles(state); assert.equal(state.frames.size, 0);
});
check('line, area, traveling pulse and local highlight share every elastic frame without repeated sampling', () => {
  const state = finale({ metadata: true }); state.show(); state.move('mouse', 300, 320);
  for (let index = 0; index < 20; index++) {
    state.flush(); const path = state.main.attributes.get('d');
    assert.equal(state.traveller.attributes.get('d'), path); assert.equal(state.highlight.attributes.get('d'), path);
    assert.equal(state.area.attributes.get('d'), path + state.areaTail);
    assert.equal(state.traveller.attributes.get('pathLength'), '100');
  }
  state.settle(); assert.equal(state.lengthReads(), 0); assert.equal(state.pointReads(), 0);
  assert.equal(state.boundsReads(), 1); assert.equal(state.matrixReads(), 1); assert.equal(state.barReads(), 3);
  state.root.emit('pointerleave'); state.settle(); noPointerStyles(state);
});
check('elastic targets never accumulate drift and stable interaction causes no additional path writes', () => {
  const state = finale({ metadata: true }); state.show(); state.move('mouse', 300, 320); state.settle();
  const stable = state.main.attributes.get('d'), writes = state.pathWrites();
  for (let index = 0; index < 10; index++) { state.move('mouse', 300, 320); state.settle(); assert.equal(state.main.attributes.get('d'), stable); }
  assert.equal(state.pathWrites(), writes); assert.equal(state.frames.size, 0);
  for (let index = 0; index < 6; index++) {
    state.move('mouse', 300, index % 2 ? 280 : 320); state.settle();
    for (const { x, y } of pathPoints(state.main.attributes.get('d'))) {
      const restY = x <= 600 ? 300 : 300 - (x - 600) * 0.75;
      assert.ok(Math.abs(y - restY) <= 24.001);
    }
  }
  state.move('mouse', 900, 75); state.settle();
  for (const { x, y } of pathPoints(state.main.attributes.get('d'))) {
    const restY = x <= 600 ? 300 : 300 - (x - 600) * 0.75;
    assert.ok(y <= restY + 0.001, 'one cursor field must not create opposing spikes on an inclined segment');
  }
  state.root.emit('pointerleave'); state.settle(); noPointerStyles(state);
});
check('volume response is local and eased and preserves base heights, bottom alignment and idle path geometry', () => {
  const state = finale({ metadata: true }), pattern = state.bars.map(({ dataset }) => dataset.marketHeight);
  state.show(); state.move('mouse', 310, 600); state.flush();
  let response = Number(state.bars[1].properties.get('--bar-response')); assert.ok(response > 0 && response < 0.5);
  state.settle(); close(Number(state.bars[1].properties.get('--bar-response')), 1);
  assert.equal(state.bars[0].properties.has('--bar-response'), false); assert.equal(state.bars[2].properties.has('--bar-response'), false);
  assert.deepEqual(state.bars.map(({ dataset }) => dataset.marketHeight), pattern);
  for (const bar of state.bars) assert.ok([...bar.properties.keys()].every((key) => key === '--bar-response'));
  assert.equal(state.pathWrites(), 0); assert.equal(state.barReads(), 3); assert.equal(state.frames.size, 0);
  state.root.emit('pointerleave'); state.flush(); response = Number(state.bars[1].properties.get('--bar-response'));
  assert.ok(response > 0 && response < 1); state.settle(); noPointerStyles(state);
});
check('SVG transforms preserve proximity and a constant on-screen mask radius under scale and crop', () => {
  let reference;
  for (const scale of [0.5, 1, 2]) {
    const matrix = [scale, 0, 0, scale, 100, 75];
    const state = finale({ matrix, bounds: { left: 100, top: 75, width: 1200 * scale, height: 640 * scale } }); state.show();
    state.move('mouse', 300 * scale + 100, 300 * scale + 75 + 70); state.settle();
    const transform = numbers(state.focus.attributes.get('transform'));
    assertFocusOnLine(state, matrix);
    close(transform[0] * scale, 1); close(transform[3] * scale, 1);
    assert.ok(focusOpacity(state) > 0 && focusOpacity(state) < 1);
    if (reference === undefined) reference = focusOpacity(state); else close(focusOpacity(state), reference, 0.02);
  }
});
check('independent chart-axis scaling keeps highlight projection circular and spotlight section-local', () => {
  const state = finale({ matrix: [2, 0, 0, 0.5, 100, 200], bounds: { top: 50, left: 100, width: 2400, height: 800 } });
  state.show(); state.move('mouse', 700, 370); state.settle();
  const [a, b, c, d] = numbers(state.focus.attributes.get('transform'));
  assertFocusOnLine(state, [2, 0, 0, 0.5, 100, 200]);
  close(2 * a, 1); close(0.5 * d, 1); close(b, 0); close(c, 0);
  close(Number.parseFloat(state.spotlight.properties.get('--spotlight-x')), 600);
  close(Number.parseFloat(state.spotlight.properties.get('--spotlight-y')), 320);
  assert.ok(focusOpacity(state) > 0.4);
  state.move('mouse', 1800, 330); state.settle();
  assertFocusOnLine(state, [2, 0, 0, 0.5, 100, 200]);
  assert.ok(focusOpacity(state) > 0 && focusOpacity(state) < 1);
  const sampling = state.pointReads(); state.settle();
  assert.equal(state.frames.size, 0); assert.equal(state.pointReads(), sampling);
});
check('scroll and resize refresh cached SVG geometry without resampling the financial path', () => {
  const state = finale(); state.show(); state.move(); state.settle(); const samples = state.pointReads();
  assert.equal(state.boundsReads(), 1); assert.equal(state.matrixReads(), 1);
  state.setGeometry([2, 0, 0, 2, 100, 50], { top: 50, left: 100, width: 2400, height: 1280 });
  state.move('mouse', 700, 670); state.window.emit('resize'); state.window.emit('resize'); assert.equal(state.frames.size, 1); state.settle();
  assertFocusOnLine(state, [2, 0, 0, 2, 100, 50]);
  close(numbers(state.focus.attributes.get('transform'))[0], 0.5);
  assert.equal(state.boundsReads(), 2); assert.equal(state.matrixReads(), 2);
  state.setGeometry([2, 0, 0, 2, 100, -50], { top: -50, left: 100, width: 2400, height: 1280 });
  state.move('mouse', 700, 570); state.window.emit('scroll'); state.window.emit('scroll'); state.settle();
  assertFocusOnLine(state, [2, 0, 0, 2, 100, -50]);
  assert.equal(state.boundsReads(), 3); assert.equal(state.matrixReads(), 3); assert.equal(state.pointReads(), samples); assert.equal(state.lengthReads(), 1);
});
check('missing or failed native path APIs keep spotlight/aurora usable with no repeated failure loop', () => {
  for (const options of [{ missingPath: true }, { pathFails: true }, { invalidPoint: true }]) {
    const state = finale(options); state.show(); state.move(); state.settle();
    close(focusOpacity(state), 0); close(Number(state.spotlight.properties.get('--spotlight-opacity')), 1);
    const reads = state.lengthReads(); state.move('mouse', 500, 320); state.settle(); assert.equal(state.lengthReads(), reads);
    assert.equal(state.frames.size, 0);
  }
});
check('leaving Contact fades spotlight and local illumination while cancel/blur clear immediately', () => {
  const state = finale(); state.show(); state.move(); state.settle();
  const before = focusOpacity(state), previousX = state.spotlight.properties.get('--spotlight-x');
  state.root.emit('pointerleave'); close(focusOpacity(state), before); assert.equal(state.frames.size, 1);
  state.flush(); assert.ok(focusOpacity(state) > 0 && focusOpacity(state) < before);
  const opacity = Number(state.spotlight.properties.get('--spotlight-opacity')); assert.ok(opacity > 0 && opacity < 1);
  assert.equal(state.spotlight.properties.get('--spotlight-x'), previousX);
  state.settle(); noPointerStyles(state);
  state.move(); state.settle(); assert.equal(state.lengthReads(), 1);
  for (const [target, event] of [['root', 'pointercancel'], ['window', 'blur']]) {
    const current = finale(); current.show(); current.move(); current.flush(); current.move();
    current[target].emit(event); assert.equal(current.frames.size, 0); noPointerStyles(current);
  }
});
check('aurora parallax remains bounded, slower and layered and returns completely on leave', () => {
  const state = finale(); state.show(); state.move('mouse', 0, 0); state.flush();
  const initial = Number.parseFloat(state.nearAurora.properties.get('--aurora-x')); assert.ok(initial < 0 && initial > -3);
  state.settle();
  const near = Number.parseFloat(state.nearAurora.properties.get('--aurora-x')), far = Number.parseFloat(state.farAurora.properties.get('--aurora-x'));
  assert.ok(near >= -14 && near < 0); assert.ok(far > 0 && far < 8); close(far, -near * 0.55);
  state.root.emit('pointerleave'); state.settle(); noPointerStyles(state);
});
check('time-based spotlight/highlight settling is consistent at 60Hz and 120Hz', () => {
  const slow = finale(), fast = finale();
  for (const state of [slow, fast]) { state.show(); state.move(); state.flush(); state.move('mouse', 900, 75); }
  for (let i = 0; i < 60; i++) slow.flush(1000 / 60);
  for (let i = 0; i < 120; i++) fast.flush(1000 / 120);
  close(focusOpacity(slow), focusOpacity(fast), 0.02);
  close(Number.parseFloat(slow.spotlight.properties.get('--spotlight-x')), Number.parseFloat(fast.spotlight.properties.get('--spotlight-x')), 0.1);
  close(Number.parseFloat(slow.nearAurora.properties.get('--aurora-x')), Number.parseFloat(fast.nearAurora.properties.get('--aurora-x')), 0.1);
  slow.settle(); fast.settle(); assert.equal(slow.frames.size + fast.frames.size, 0);
});
check('missing or singular SVG transforms fail safely without a broken frame loop', () => {
  for (const options of [{ missingSvg: true }, { ctmFails: true }, { matrix: [0, 0, 0, 0, 0, 0] }, { matrix: [1, 1, 1, 1, 0, 0] }]) {
    const state = finale(options); state.show(); state.move(); state.flush(); assert.equal(state.frames.size, 0); noPointerStyles(state);
  }
});
check('offscreen and hidden tabs pause all ambient state and clear pending cursor effects', () => {
  const state = finale(); state.show(); state.arrive(); state.move(); state.flush(); state.move();
  state.show(false); assert.equal(state.root.dataset.ambient, 'paused'); assert.equal(state.frames.size, 0); noPointerStyles(state);
  state.move(); assert.equal(state.frames.size, 0);
  state.show(); state.move(); state.document.hidden = true; state.document.emit('visibilitychange');
  assert.equal(state.root.dataset.ambient, 'paused'); assert.equal(state.root.dataset.burst, 'complete');
  assert.equal(state.timers.size, 0); assert.equal(state.frames.size, 0); noPointerStyles(state);
  state.document.hidden = false; state.document.emit('visibilitychange'); assert.equal(state.root.dataset.ambient, 'running');
});
check('coarse/touch devices retain passive ambience without cursor effects or path sampling', () => {
  const coarse = finale({ fine: false }); coarse.show(); coarse.move(); assert.equal(coarse.frames.size, 0); assert.equal(coarse.lengthReads(), 0);
  assert.equal(coarse.root.dataset.ambient, 'running');
  const state = finale(); state.show(); state.move('touch'); state.move('pen'); assert.equal(state.frames.size, 0);
  state.move(); state.flush(); state.move(); state.pointer.matches = false; state.pointer.emit('change');
  assert.equal(state.frames.size, 0); noPointerStyles(state);
});
check('reduced motion disables bloom/ambient state/pointer effects and resets active interactions', () => {
  const initial = finale({ reduced: true }); initial.show(); initial.arrive(); initial.move();
  assert.equal(initial.root.dataset.ambient, 'paused'); assert.equal(initial.root.dataset.burst, 'complete'); assert.equal(initial.frames.size, 0); assert.equal(initial.lengthReads(), 0);
  const state = finale(); state.show(); state.arrive(); state.move(); state.motion.matches = true; state.motion.emit('change');
  assert.equal(state.root.dataset.ambient, 'paused'); assert.equal(state.root.dataset.burst, 'complete');
  assert.equal(state.frames.size, 0); assert.equal(state.timers.size, 0); noPointerStyles(state);
  state.motion.matches = false; state.motion.emit('change'); state.arrive(); assert.equal(state.root.dataset.burst, 'complete');
});
check('restored pages settle bloom/pointer state and repeated initialization adds no duplicate listeners', () => {
  const state = finale(); state.show(); state.arrive(); state.move(); const count = state.observers.length;
  state.window.emit('pageshow', { persisted: true }); assert.equal(state.root.dataset.burst, 'complete');
  assert.equal(state.frames.size, 0); assert.equal(state.timers.size, 0);
  state.init(); assert.equal(state.observers.length, count);
  for (const event of ['pointerenter', 'pointermove', 'pointerleave', 'pointercancel']) assert.equal(state.root.listeners.get(event)?.size, 1);
  for (const event of ['scroll', 'resize']) assert.equal(state.window.listeners.get(event)?.size, 1);
});
check('pagehide suspends all effects and persisted restoration resumes only eligible ambience', () => {
  const state = finale(); state.show(); state.arrive(); state.move(); state.flush();
  state.window.emit('pagehide'); assert.equal(state.root.dataset.ambient, 'paused'); assert.equal(state.root.dataset.burst, 'complete');
  assert.equal(state.frames.size, 0); noPointerStyles(state); state.move(); assert.equal(state.frames.size, 0);
  state.window.emit('pageshow', { persisted: true }); assert.equal(state.root.dataset.ambient, 'running');
  assert.equal(state.root.dataset.burst, 'complete'); state.move(); assert.equal(state.frames.size, 1);
});
check('absent browser APIs, missing arrival and observer failures keep static content usable', () => {
  for (const options of [{ noIO: true }, { noMedia: true }, { missingArrival: true }, { failsAt: 1 }, { failsAt: 2 }, { hidden: true }]) {
    const state = finale(options); assert.equal(state.root.dataset.contactInitialized, 'true');
    assert.equal(state.root.dataset.ambient, 'paused'); assert.equal(state.frames.size, 0); assert.equal(state.timers.size, 0); noPointerStyles(state);
  }
});

// Exercise the interrupted implementation itself, including real particle
// creation/listener/timer calls; the earlier harness omitted its optional layer.
const rainState = (options = {}) => {
  const state = finale({ visible: true, rain: true, ...options });
  state.show(); state.move('mouse', 80, 80); state.flush();
  return state;
};
// Leave 1ms above the throttle boundary when sub-frame timestamps are fractional.
const rainMove = (state, x = 100, y = 100, elapsed = 181) => {
  state.move('mouse', x, y); state.flush(elapsed);
};
const noRain = (state) => {
  assert.equal(state.children.length, 0);
  assert.equal(state.timers.size, 0);
  for (const particle of state.particles) {
    assert.equal(particle.listeners.get('animationend')?.size, 0);
    assert.equal(particle.listeners.get('animationcancel')?.size, 0);
  }
};

check('built Ratio Rain is one clipped, aria-hidden, non-interactive layer with working global particle CSS/keyframes', () => {
  const atmosphere = section.slice(section.indexOf('class="contact-atmosphere"'), section.indexOf('class="container contact-container"'));
  assert.match(atmosphere, /aria-hidden="true"/);
  assert.equal((atmosphere.match(/data-ratio-rain/g) ?? []).length, 1);
  assert.doesNotMatch(section, /class="ratio-particle"/); // No pre-rendered/idle particles.
  const css = [...html.matchAll(/href="([^"]+\.css)"/g)].map(([, href]) => read(`dist${href}`)).join('\n');
  const layer = css.match(/\.ratio-rain[^,{]*\{([^}]+)\}/)?.[1]; assert.ok(layer);
  assert.match(layer, /position:absolute/); assert.match(layer, /inset:0/);
  assert.match(layer, /overflow:hidden/); assert.match(layer, /pointer-events:none/);
  const particle = css.match(/\.ratio-rain[^{}]*\s\.ratio-particle\{([^}]+)\}/)?.[1]; assert.ok(particle);
  assert.match(particle, /pointer-events:none/); assert.match(particle, /font-size:\.75rem/);
  assert.match(particle, /color:var\(--accent-primary\)/);
  const animation = particle.match(/animation:(ratio-fall[\w-]*)\s/); assert.ok(animation);
  assert.ok(css.includes(`@keyframes ${animation[1]}{`));
  const hiddenRule = [...css.matchAll(/([^{}]+)\{display:none\}/g)].find(([, selectors]) => selectors.includes('.ratio-rain'));
  assert.ok(hiddenRule, 'Compiled CSS hides the rain layer for excluded input/motion');
  const mediaStart = css.lastIndexOf('@media', hiddenRule.index);
  const mediaHeader = css.slice(mediaStart, css.indexOf('{', mediaStart));
  assert.match(mediaHeader, /hover:\s*none/); assert.match(mediaHeader, /pointer:\s*coarse/);
  assert.match(mediaHeader, /prefers-reduced-motion(?:\s*:\s*reduce)?\)/);
  const keyframes = read('src/components/sections/Contact.astro').split('@keyframes ratio-fall')[1].split('@keyframes contact-arrive')[0];
  assert.match(keyframes, /100% \{ opacity: 0; transform: translate3d\(var\(--ratio-drift\), var\(--ratio-fall\), 0\)/);
  assert.doesNotMatch(keyframes, /(?:top|left|height|width|filter):/);
});
check('fresh movement cycles all nine financial abbreviations with bounded fall/drift/rotation/lifetime', () => {
  const state = rainState(); assert.equal(state.particles.length, 0);
  const expected = ['DER', 'PER', 'PBV', 'ROA', 'ROE', 'NPM', 'GPM', 'CR', 'QR', 'DER'];
  for (const [index, term] of expected.entries()) {
    rainMove(state, 100 + index * 4);
    assert.equal(state.children.length, 1, `Missing ${term} at move ${index}; created=${state.particles.length}, frames=${state.frames.size}, ambient=${state.root.dataset.ambient}`);
    const particle = state.children[0];
    assert.equal(particle.className, 'ratio-particle'); assert.equal(particle.textContent, term);
    const value = (key) => parseFloat(particle.properties.get(key));
    assert.ok(value('--ratio-fall') >= 40 && value('--ratio-fall') <= 90);
    assert.ok(Math.abs(value('--ratio-drift')) <= 12);
    assert.ok(Math.abs(value('--ratio-turn')) <= 6);
    assert.ok(value('--ratio-life') >= 1200 && value('--ratio-life') <= 1800);
    assert.equal([...state.timers.values()][0].delay, value('--ratio-life') + 120);
    particle.emit('animationend'); noRain(state);
  }
});
check('particle spawning is throttled at 180ms and never defers a rejected move into an idle spawn', () => {
  const state = rainState(); rainMove(state, 100, 100, 1);
  assert.equal(state.particles.length, 1);
  rainMove(state, 110, 100, 179); assert.equal(state.particles.length, 1);
  state.flush(1); assert.equal(state.particles.length, 1);
  rainMove(state, 120, 100, 1); assert.equal(state.particles.length, 2);
  state.settle(); const count = state.particles.length;
  state.flush(2000); assert.equal(state.particles.length, count);
});
check('stationary pointer events do not spawn and live particles do not keep the shared RAF awake', () => {
  const state = rainState(); rainMove(state); state.settle();
  assert.equal(state.children.length, 1); assert.equal(state.frames.size, 0);
  for (let index = 0; index < 10; index++) rainMove(state);
  assert.equal(state.particles.length, 1);
  state.settle(); assert.equal(state.frames.size, 0);
});
check('seven-particle cap holds under sustained input and frees capacity only after removal', () => {
  const state = rainState();
  for (let index = 0; index < 8; index++) rainMove(state, 100 + index * 4);
  assert.equal(state.children.length, 7); assert.equal(state.particles.length, 7); assert.equal(state.timers.size, 7);
  state.children[0].emit('animationend'); assert.equal(state.children.length, 6);
  state.flush(180); assert.equal(state.children.length, 6);
  rainMove(state, 150); assert.equal(state.children.length, 7); assert.equal(state.particles.length, 8);
  state.window.emit('blur'); noRain(state);
});
for (const completion of ['animationend', 'animationcancel', 'timeout']) {
  check(`particle ${completion} removes its DOM node, both listeners and fallback timer`, () => {
    const state = rainState(); rainMove(state);
    const particle = state.children[0]; const guard = [...state.timers.values()][0];
    if (completion === 'timeout') guard.callback(); else particle.emit(completion);
    noRain(state);
    guard.callback(); particle.emit('animationend'); particle.emit('animationcancel'); noRain(state);
  });
}
check('moving onto an interactive target cancels pending rain without blocking shared pointer interaction', () => {
  const state = rainState();
  state.move('mouse', 100, 100);
  state.move('mouse', 110, 100, { closest: (selector) => { assert.ok(selector.includes('a, button')); return {}; } });
  state.flush(180); assert.equal(state.particles.length, 0);
  assert.ok(Number(state.spotlight.properties.get('--spotlight-opacity')) > 0);
  rainMove(state, 120); assert.equal(state.particles.length, 1);
});
check('the entire falling trail respects control clearance even when the cursor is outside a button', () => {
  const state = rainState({ controlBoxes: [{ left: 90, top: 155, width: 100, height: 50 }] });
  rainMove(state); assert.equal(state.particles.length, 0);
  rainMove(state, 500); assert.equal(state.particles.length, 1);
  assert.equal(state.controlReads(), 1);
});
check('text-overlapping trails remain subdued while open background uses restrained Sapphire opacity', () => {
  const state = rainState({ textBox: { left: 90, top: 90, width: 300, height: 300 } });
  rainMove(state); assert.equal(state.children[0].properties.get('--ratio-opacity'), '0.16');
  rainMove(state, 600); assert.equal(state.children[1].properties.get('--ratio-opacity'), '0.32');
});
check('particle coordinates remain local through page offsets and section bounds reject outside input', () => {
  const state = rainState({ bounds: { left: 200, top: 100, width: 600, height: 400 } });
  rainMove(state, 260, 150);
  assert.equal(state.children[0].style.left, '72px'); assert.equal(state.children[0].style.top, '58px');
  rainMove(state, 900, 150); assert.equal(state.particles.length, 1);
  rainMove(state, 799, 499);
  assert.equal(state.children[1].style.left, '560px'); assert.equal(state.children[1].style.top, '380px');
});
check('cached text/control bounds refresh on resize without per-particle layout reads', () => {
  const control = { left: 600, top: 400, width: 100, height: 40 };
  const state = rainState({ controlBoxes: [control] });
  rainMove(state); rainMove(state, 110);
  assert.equal(state.boundsReads(), 1); assert.equal(state.controlReads(), 1);
  control.left = 100; control.top = 150;
  state.window.emit('resize'); rainMove(state, 120);
  assert.equal(state.particles.length, 2); assert.equal(state.controlReads(), 2);
  assert.equal(state.boundsReads(), 2);
});
check('pointer leave discards queued spawns, lets existing CSS tails finish and leaves no idle RAF', () => {
  const state = rainState(); rainMove(state); state.move('mouse', 110, 100);
  state.root.emit('pointerleave'); state.settle();
  assert.equal(state.particles.length, 1); assert.equal(state.children.length, 1); assert.equal(state.frames.size, 0);
  state.finishTimers(); noRain(state);
  state.move('mouse', 120, 100); state.flush(180); assert.equal(state.particles.length, 1);
  rainMove(state, 130); assert.equal(state.particles.length, 2);
});
for (const interruption of ['offscreen', 'hidden', 'reduced', 'coarse', 'cancel', 'blur', 'pagehide', 'restored', 'touch', 'pen']) {
  check(`rain ${interruption} interruption clears active/queued particles and all cleanup timers`, () => {
    const state = rainState(); rainMove(state); state.move('mouse', 110, 100);
    if (interruption === 'offscreen') state.show(false);
    if (interruption === 'hidden') { state.document.hidden = true; state.document.emit('visibilitychange'); }
    if (interruption === 'reduced') { state.motion.matches = true; state.motion.emit('change'); }
    if (interruption === 'coarse') { state.pointer.matches = false; state.pointer.emit('change'); }
    if (interruption === 'cancel') state.root.emit('pointercancel');
    if (interruption === 'blur') state.window.emit('blur');
    if (interruption === 'pagehide') state.window.emit('pagehide');
    if (interruption === 'restored') state.window.emit('pageshow', { persisted: true });
    if (interruption === 'touch' || interruption === 'pen') state.move(interruption);
    noRain(state); assert.equal(state.frames.size, 0);
    state.flush(2000); assert.equal(state.particles.length, 1);
  });
}
check('initial reduced/coarse/hidden/unsupported environments never create rain', () => {
  for (const options of [{ reduced: true }, { fine: false }, { hidden: true }, { noIO: true }, { noMedia: true }]) {
    const state = rainState(options); rainMove(state); state.settle();
    assert.equal(state.particles.length, 0); noRain(state);
  }
});
check('Ratio Rain reuses one listener set/RAF and preserves elastic paths, volume, Aurora and one-time bloom', () => {
  const state = finale({ rain: true }); state.show(); state.arrive();
  state.move('mouse', 290, 280); state.flush(); rainMove(state, 300, 280); state.settle();
  assert.equal(state.children.length, 1); assert.equal(state.frames.size, 0);
  assert.notEqual(state.main.attributes.get('d'), state.originalPath);
  assert.equal(state.main.attributes.get('d'), state.traveller.attributes.get('d'));
  assert.equal(state.area.attributes.get('d'), state.main.attributes.get('d') + state.areaTail);
  assert.ok(state.nearAurora.properties.size > 0); assert.ok(focusOpacity(state) > 0);
  assert.equal(state.root.dataset.burst, 'true');
  const count = state.observers.length; state.init(); state.show(false); state.show(); state.init();
  assert.equal(state.observers.length, count);
  for (const event of ['pointerenter', 'pointermove', 'pointerleave', 'pointercancel']) assert.equal(state.root.listeners.get(event)?.size, 1);
  for (const event of ['scroll', 'resize']) assert.equal(state.window.listeners.get(event)?.size, 1);
  state.finishTimers(); noRain(state); assert.equal(state.root.dataset.burst, 'complete');
  state.arrive(); assert.equal(state.root.dataset.burst, 'complete');
  state.move('mouse', 300, 630); state.flush(); rainMove(state, 310, 630); state.settle();
  assert.ok(Number(state.bars[1].properties.get('--bar-response')) > 0);
  state.root.emit('pointercancel'); noRain(state); noPointerStyles(state);
  const source = read('src/lib/contact-finale.ts');
  assert.equal((source.match(/window\.requestAnimationFrame\(/g) ?? []).length, 1);
  assert.doesNotMatch(source, /setInterval|canvas|WebGL/);
});

function reveal({ visible = false, reduced = false, unsupported = false, fails = false } = {}) {
  let observer, initializedFinale = 0;
  const motion = { ...eventTarget(), matches: reduced };
  const child = {};
  const group = { dataset: {}, contains: (node) => node === child,
    getBoundingClientRect: () => ({ top: visible ? 100 : 1500, bottom: visible ? 400 : 1800, left: 0, right: 900 }) };
  const root = { ...eventTarget(), dataset: {}, querySelectorAll: (selector) => { assert.equal(selector, '[data-contact-reveal]'); return [group]; } };
  class Observer {
    constructor(callback, options) { if (fails) throw Error('Observation failed'); this.callback = callback; this.options = options; observer = this; }
    observe() {} unobserve() {} disconnect() {}
  }
  const window = { ...eventTarget(), innerHeight: 800, innerWidth: 1440, matchMedia: () => motion };
  if (!unsupported) window.IntersectionObserver = Observer;
  const document = { querySelectorAll: (selector) => { assert.equal(selector, '[data-contact]'); return [root]; } };
  const globals = { window, document, IntersectionObserver: Observer };
  const shared = evaluate(read('src/lib/scroll-reveal.ts'), globals);
  const source = read('src/components/sections/Contact.astro').match(/<script>([\s\S]*?)<\/script>/)?.[1]; assert.ok(source);
  evaluate(source, { ...globals, require: (path) => path.endsWith('/scroll-reveal') ? shared : { initializeContactFinale: () => initializedFinale++ } });
  return { group, child, root, window, motion, initializedFinale,
    enter: () => observer?.callback([{ target: group, isIntersecting: true, intersectionRatio: 0.18 }]) };
}
check('actual Contact section script shares the one-shot reveal lifecycle and initializes its finale once', () => {
  const state = reveal(); assert.equal(state.initializedFinale, 1); assert.equal(state.group.dataset.revealed, 'pending');
  state.enter(); assert.equal(state.group.dataset.revealed, 'true');
  state.enter(); assert.equal(state.group.dataset.revealed, 'true');
  assert.equal(reveal({ visible: true }).group.dataset.revealed, 'complete');
});
check('Contact reveal never hides fallback content, focused actions, reduced-motion or restored pages', () => {
  for (const options of [{ reduced: true }, { unsupported: true }, { fails: true }]) assert.notEqual(reveal(options).group.dataset.revealed, 'pending');
  const focused = reveal(); focused.root.emit('focusin', { target: focused.child }); assert.equal(focused.group.dataset.revealed, 'complete');
  const changed = reveal(); changed.motion.matches = true; changed.motion.emit('change'); assert.equal(changed.group.dataset.revealed, 'complete');
  const restored = reveal(); restored.window.emit('pageshow', { persisted: true }); assert.equal(restored.group.dataset.revealed, 'complete');
});

console.log(`${checks} Contact configuration/integration/effect checks passed. Rendered colours, overflow, native input, light-bloom appearance and actual animation paints require browser QA.`);
