import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

const root = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');
const html = read('dist/index.html');
const bootstrap = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)]
  .find((match) => match[1].includes('localStorage.getItem') && match[1].includes('document.documentElement.dataset.theme'));
assert.ok(bootstrap, 'Production theme bootstrap must exist');
function loadModule(path, globals) {
  const exports = {};
  const code = ts.transpileModule(read(path), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  vm.runInNewContext(code, { exports, ...globals }, { filename: path });
  return exports;
}
let count = 0;
function check(name, run) { run(); count++; console.log(`PASS ${name}`); }

function themeSession({ saved, systemLight = false, readFails = false, writeFails = false } = {}) {
  let stored = saved ?? null;
  let schemeQueries = 0;
  const root = { dataset: { theme: 'dark' } };
  const events = new Map();
  const button = {
    hidden: true, attributes: {}, events: new Map(),
    setAttribute(name, value) { this.attributes[name] = value; },
    addEventListener(name, callback) { this.events.set(name, callback); },
  };
  const globals = {
    document: { documentElement: root, querySelectorAll: () => [button] },
    window: {
      addEventListener: (name, callback) => events.set(name, callback),
      matchMedia: () => { schemeQueries++; return { matches: systemLight }; },
    },
    localStorage: {
      getItem: () => { if (readFails) throw new Error('Storage blocked'); return stored; },
      setItem: (key, value) => { assert.equal(key, 'tegar-theme'); if (writeFails) throw new Error('Storage blocked'); stored = value; },
    },
  };
  vm.runInNewContext(bootstrap[1], globals);
  loadModule('src/lib/theme.ts', globals).initializeThemeToggle();
  return { root, button, events, click: () => button.events.get('click')(), stored: () => stored,
    setStored: (value) => { stored = value; }, schemeQueries: () => schemeQueries };
}

for (const systemLight of [true, false]) {
  check(`fresh storage defaults to dark with OS ${systemLight ? 'light' : 'dark'}`, () => {
    const session = themeSession({ systemLight });
    assert.equal(session.root.dataset.theme, 'dark');
    assert.equal(session.schemeQueries(), 0);
    assert.equal(session.button.attributes['aria-label'], 'Switch to light theme');
    assert.equal(session.button.hidden, false);
  });
}
for (const saved of ['light', 'dark']) {
  check(`saved ${saved} survives document initialization`, () => {
    assert.equal(themeSession({ saved, systemLight: saved !== 'light' }).root.dataset.theme, saved);
  });
}
check('invalid storage defaults to dark', () => assert.equal(themeSession({ saved: 'invalid' }).root.dataset.theme, 'dark'));
check('storage read errors safely default to dark', () => assert.equal(themeSession({ readFails: true }).root.dataset.theme, 'dark'));
for (const next of ['light', 'dark']) {
  check(`manual ${next} persists through simulated refresh and navigation`, () => {
    const session = themeSession({ saved: next === 'dark' ? 'light' : 'dark' });
    session.click();
    assert.equal(session.root.dataset.theme, next);
    assert.equal(session.stored(), next);
    assert.equal(themeSession({ saved: session.stored() }).root.dataset.theme, next);
    assert.equal(themeSession({ saved: session.stored(), systemLight: true }).root.dataset.theme, next);
  });
}
check('blocked writes preserve an operable, correctly labelled toggle', () => {
  const session = themeSession({ writeFails: true }); session.click();
  assert.equal(session.root.dataset.theme, 'light');
  assert.equal(session.button.attributes['aria-label'], 'Switch to dark theme');
});
check('blocked reads during back/forward restore preserve the in-memory choice', () => {
  const session = themeSession({ readFails: true }); session.click(); session.events.get('pageshow')();
  assert.equal(session.root.dataset.theme, 'light');
});
check('cross-tab preference changes synchronize', () => {
  const session = themeSession(); session.events.get('storage')({ key: 'tegar-theme', newValue: 'light' });
  assert.equal(session.root.dataset.theme, 'light');
});
check('storage clearing restores dark', () => {
  const session = themeSession({ saved: 'light' }); session.events.get('storage')({ key: null, newValue: null });
  assert.equal(session.root.dataset.theme, 'dark');
});
check('unrelated storage events do not change the theme', () => {
  const session = themeSession(); session.events.get('storage')({ key: 'unrelated', newValue: 'light' });
  assert.equal(session.root.dataset.theme, 'dark');
});
check('back/forward restoration reads the latest saved preference', () => {
  const session = themeSession(); session.setStored('light'); session.events.get('pageshow')();
  assert.equal(session.root.dataset.theme, 'light');
});
check('production bootstrap precedes the stylesheet', () => {
  const stylesheetIndex = html.search(/<link\b[^>]*rel="stylesheet"/);
  assert.ok(stylesheetIndex > bootstrap.index);
});

if (!process.argv.includes('--theme-only')) {
  check('About follows the opening composition and has a working navigation anchor', () => {
    const about = html.match(/<section\b[^>]*id="about"[^>]*>([\s\S]*?)<\/section>/);
    assert.ok(about);
    assert.ok(html.indexOf('id="economic-snapshot"') < about.index);
    assert.match(html, /href="\/#about"/);
    assert.match(about[1], /<h2\b[^>]*id="about-title"/);
    assert.equal((about[1].match(/class="about-paragraph"/g) ?? []).length, 2);
    assert.match(about[1], /GPA of 3.72\/4.00/);
    assert.match(about[1], /Cum Laude/);
    assert.match(about[1], /2026/);
    assert.match(about[1], /property valuation/);
    assert.match(about[1], /Indonesian listed companies/);
    const photoCount = (about[1].match(/data-portrait-layer(?:\s|>)/g) ?? []).length;
    assert.ok(photoCount <= 4);
    if (photoCount === 0) {
      assert.match(about[1], /role="img"/);
      assert.match(about[1], /Authentic portrait pending/);
      assert.doesNotMatch(about[1], /<img\b|<button\b/);
    } else {
      assert.equal((about[1].match(/<img\b/g) ?? []).length, photoCount);
    }
    assert.doesNotMatch(about[1], /<form\b|data-portrait-switch|portrait-switch|data-portrait-status|aria-live/);
    if (photoCount > 1) {
      assert.match(about[1], /<button\b[^>]*data-portrait-open[^>]*hidden/);
      assert.match(about[1], /<button\b[^>]*data-portrait-dismiss[^>]*hidden/);
    }
    assert.doesNotMatch(about[1], /DEMO PHOTO|portrait-demo-label/);
    assert.match(about[1], /data-portrait-demo="false"/);
    assert.doesNotMatch(html, /astro-island|Indonesian equity market|Market context|Verified published indicators/);
  });
  function revealSession({ reduced = false, unsupported = false, absent = false, visible = [], constructorFails = false, observeFails = false, snapshot = false } = {}) {
    const states = [[], []];
    let geometryReads = 0;
    const groups = states.map((changes, index) => ({
      dataset: new Proxy({}, { set(target, key, value) { changes.push([key, value]); target[key] = value; return true; } }),
      contains(target) { return target === this; },
      getBoundingClientRect() {
        geometryReads++;
        return { top: visible[index] ?? 1000 + index * 600, bottom: (visible[index] ?? 1000 + index * 600) + 400, left: 0, right: 300 };
      },
    }));
    const events = new Map();
    const scopeEvents = new Map();
    const motionEvents = new Map();
    const motion = { matches: reduced, addEventListener: (name, callback) => motionEvents.set(name, callback) };
    const section = { dataset: {}, querySelectorAll: () => groups, addEventListener: (name, callback) => scopeEvents.set(name, callback) };
    let observer;
    const observed = [];
    const unobserved = [];
    let disconnects = 0;
    let instances = 0;
    class Observer {
      constructor(callback, options) {
        if (constructorFails) throw new Error('Observer unavailable');
        this.callback = callback; this.options = options; observer = this; instances++;
      }
      observe(target) {
        // Readiness must never conceal a target before observation succeeds.
        assert.equal(target.dataset[snapshot ? 'revealed' : 'aboutRevealed'], undefined);
        if (observeFails && observed.length === 1) throw new Error('Observation failed');
        observed.push(target);
      }
      unobserve(target) { unobserved.push(target); }
      disconnect() { disconnects++; }
    }
    const window = { innerHeight: 768, innerWidth: 1366, matchMedia: () => motion, addEventListener: (name, callback) => events.set(name, callback) };
    if (!unsupported) window.IntersectionObserver = Observer;
    const globals = { window, IntersectionObserver: Observer, document: { querySelector: () => absent ? null : section } };
    const shared = loadModule('src/lib/scroll-reveal.ts', globals);
    const { initializeAboutReveal } = loadModule('src/lib/about-reveal.ts', {
      ...globals, require: (path) => { assert.equal(path, './scroll-reveal'); return shared; },
    });
    const initialize = snapshot
      ? () => shared.initializeScrollReveal(section, '[data-snapshot-card]', { stateKey: 'revealed', threshold: 0.15 })
      : initializeAboutReveal;
    initialize(); initialize();
    const emit = (index, ratio, isIntersecting = ratio > 0) => observer.callback([{ target: groups[index], isIntersecting, intersectionRatio: ratio }]);
    return { groups, states, events, scopeEvents, motionEvents, motion, observer, observed, unobserved, initialize, emit,
      instances: () => instances, disconnects: () => disconnects, reads: () => geometryReads };
  }

  check('About prepares offscreen children before meaningful entry without moving observed wrappers', () => {
    const session = revealSession();
    assert.equal(session.instances(), 1);
    assert.equal(session.observed.length, 2);
    assert.equal(session.groups[0].dataset.aboutRevealed, 'pending');
    assert.equal(session.groups[1].dataset.aboutRevealed, 'pending');
    assert.equal(session.observer.options.threshold, 0.2);
    assert.equal(session.observer.options.rootMargin, '0px 0px -40px 0px');
    session.emit(0, 0, false); session.emit(0, 0.1);
    assert.equal(session.groups[0].dataset.aboutRevealed, 'pending');
    session.emit(0, 0.25);
    assert.equal(session.groups[0].dataset.aboutRevealed, 'true');
    assert.equal(session.groups[1].dataset.aboutRevealed, 'pending');
    assert.equal(session.disconnects(), 0);
    session.emit(1, 0.3);
    assert.equal(session.groups[1].dataset.aboutRevealed, 'true');
    assert.equal(session.disconnects(), 1);
  });
  check('reveals stay finished through repeated observer callbacks, scrolling and initialization', () => {
    const session = revealSession();
    session.emit(0, 0.3); session.emit(1, 0.4);
    const changes = JSON.stringify(session.states);
    session.emit(0, 0, false); session.emit(0, 0.9); session.emit(1, 0.8); session.initialize();
    assert.equal(JSON.stringify(session.states), changes);
    assert.equal(session.unobserved.length, 2);
    assert.equal(session.instances(), 1);
    assert.equal(session.reads(), 2);
    assert.equal(session.events.has('scroll'), false);
  });
  for (const top of [200, 767, -100]) {
    check(`late initialization at ${top}px never hides already visible content`, () => {
      const session = revealSession({ visible: [top, top] });
      assert.equal(session.observed.length, 0);
      session.states.forEach((changes) => assert.deepEqual(changes, [['aboutRevealed', 'complete']]));
    });
  }
  check('content above a restored viewport is completed without replay', () => {
    const session = revealSession({ visible: [-500, -800] });
    assert.equal(session.observed.length, 0);
    session.groups.forEach((group) => assert.equal(group.dataset.aboutRevealed, 'complete'));
  });
  for (const scenario of ['reduced', 'unsupported', 'absent']) {
    check(`${scenario} keeps default visible markup with no hidden state or observer`, () => {
      const session = revealSession({ [scenario]: true });
      assert.equal(session.instances(), 0);
      session.groups.forEach((group) => assert.equal(group.dataset.aboutRevealed, undefined));
    });
  }
  for (const failure of ['constructorFails', 'observeFails']) {
    check(`${failure} releases all content instead of leaving transparent elements`, () => {
      const session = revealSession({ [failure]: true });
      session.groups.forEach((group) => assert.equal(group.dataset.aboutRevealed, 'complete'));
    });
  }
  check('enabling reduced motion completes pending/active content and never replays it', () => {
    const session = revealSession(); session.emit(0, 0.3);
    session.motion.matches = true; session.motionEvents.get('change')();
    session.groups.forEach((group) => assert.equal(group.dataset.aboutRevealed, 'complete'));
    const changes = JSON.stringify(session.states);
    session.motion.matches = false; session.motionEvents.get('change')(); session.emit(1, 0.5);
    assert.equal(JSON.stringify(session.states), changes);
  });
  check('back/forward cache restoration finishes reveals; a normal pageshow leaves offscreen reveals pending', () => {
    const session = revealSession(); session.events.get('pageshow')({ persisted: false });
    assert.equal(session.groups[0].dataset.aboutRevealed, 'pending');
    session.emit(0, 0.3); session.events.get('pageshow')({ persisted: true });
    session.groups.forEach((group) => assert.equal(group.dataset.aboutRevealed, 'complete'));
    session.emit(1, 0.5);
    assert.equal(session.groups[1].dataset.aboutRevealed, 'complete');
  });
  check('keyboard focus immediately exposes its resource and cancels a delayed entrance', () => {
    const session = revealSession(); session.scopeEvents.get('focusin')({ target: session.groups[1] });
    assert.equal(session.groups[1].dataset.aboutRevealed, 'complete');
    session.emit(1, 0.5);
    assert.equal(session.groups[1].dataset.aboutRevealed, 'complete');
  });
  check('Snapshot shares the same one-time readiness fix with its own 15% threshold', () => {
    const session = revealSession({ snapshot: true });
    assert.equal(session.observer.options.threshold, 0.15);
    assert.equal(session.groups[0].dataset.revealed, 'pending');
    session.emit(0, 0.1); assert.equal(session.groups[0].dataset.revealed, 'pending');
    session.emit(0, 0.15); assert.equal(session.groups[0].dataset.revealed, 'true');
    const snapshotSource = read('src/components/sections/EconomicSnapshot.astro');
    assert.match(snapshotSource, /initializeScrollReveal\(snapshot, '\[data-snapshot-card\]'/);
    assert.doesNotMatch(snapshotSource, /new IntersectionObserver/);
  });
  check('text sequence preserves exact copy, visible no-JS markup and consistent zero-opacity start states', () => {
    const source = read('src/components/sections/About.astro');
    assert.match(source, /700ms 100ms/);
    assert.match(source, /650ms var\(--about-delay\)/);
    assert.match(source, /250 \+ index \* 200/);
    assert.match(html, /--about-delay: 250ms/);
    assert.match(html, /--about-delay: 450ms/);
    assert.match(source, /\[data-about-revealed='pending'\] \[data-about-reveal\] \{ opacity: 0; \}/);
    assert.match(source, /from \{ opacity: 0; transform: translateY\(1.25rem\); \}/);
    assert.doesNotMatch(source, /from \{ opacity: 0\.[12]/);
    assert.match(source, /@media \(prefers-reduced-motion: no-preference\)/);
    assert.doesNotMatch(html, /data-about-revealed=|data-revealed=/);
    const hero = read('src/components/sections/Hero.astro');
    assert.match(hero, /from \{ opacity: 0; transform: translateY\(0.6rem\); \}/);
    assert.match(hero, /to \{ opacity: 1; transform: none; \}/);
    assert.doesNotMatch(read('src/lib/hero-interactions.ts'), /IntersectionObserver|animationName|data-hero-enter/);
  });
}
console.log(`${count} checks passed. Theme storage and observer behavior are simulated; rendered layout and browser accessibility require manual QA.`);
