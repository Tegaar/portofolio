import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

const code = ts.transpileModule(readFileSync('src/lib/section-navigation.ts', 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
let checks = 0;
function check(name, run) { run(); checks++; console.log(`PASS ${name}`); }

function harness({ scroll = 0, headerHeight = 81, viewport = 768, future = false, missing = false, noIO = false, noResize = false, noHeader = false } = {}) {
  let scrollY = scroll;
  let height = headerHeight;
  let measurements = 0;
  const styles = new Map(); const events = new Map(); const frames = new Map();
  const observers = []; const resizeObservers = [];
  const definitions = [{ id: 'home', top: 0, height: 1000 }, { id: 'about', top: 1000, height: 900 }];
  if (future) definitions.push({ id: 'future-test-only', top: 1900, height: 900 });
  const targets = definitions.map((definition) => ({ ...definition,
    getBoundingClientRect() { measurements++; return { top: this.top - scrollY, height: this.height }; },
  }));
  const links = definitions.map(({ id }) => ({
    dataset: { navSection: id }, attributes: {},
    setAttribute(name, value) { this.attributes[name] = value; },
    removeAttribute(name) { delete this.attributes[name]; },
  }));
  if (missing) links.push({ dataset: { navSection: 'absent-test-only' } });
  const header = { dataset: {}, querySelectorAll: () => links, getBoundingClientRect: () => ({ height }) };
  class Observer {
    constructor(callback, options) { this.callback = callback; this.options = options; this.targets = []; this.disconnected = false; observers.push(this); }
    observe(target) { this.targets.push(target); }
    disconnect() { this.disconnected = true; }
  }
  class SizeObserver {
    constructor(callback) { this.callback = callback; resizeObservers.push(this); }
    observe(target) { assert.equal(target, header); }
  }
  const window = { innerHeight: viewport,
    requestAnimationFrame: (callback) => { frames.set(1, callback); return 1; },
    addEventListener: (name, callback) => events.set(name, callback),
  };
  if (!noIO) window.IntersectionObserver = Observer;
  if (!noResize) window.ResizeObserver = SizeObserver;
  const document = { documentElement: { style: { setProperty: (name, value) => styles.set(name, value) } },
    querySelector: () => noHeader ? null : header,
    getElementById: (id) => targets.find((target) => target.id === id) ?? null,
  };
  const exports = {};
  vm.runInNewContext(code, { exports, window, document, IntersectionObserver: Observer, ResizeObserver: SizeObserver });
  exports.initializeSectionNavigation();
  const active = () => links.filter((link) => link.attributes?.['aria-current'] === 'location').map((link) => link.dataset.navSection).join(',');
  return { links, targets, header, window, events, frames, observers, resizeObservers, styles, active,
    measurements: () => measurements, init: exports.initializeSectionNavigation,
    setScroll: (value) => { scrollY = value; }, setHeight: (value) => { height = value; },
    flush: () => { const callbacks = [...frames.values()]; frames.clear(); callbacks.forEach((callback) => callback()); },
    scrollTo(value) {
      scrollY = value;
      const observer = observers.at(-1);
      const margins = observer.options.rootMargin.split(' ').map(parseFloat);
      const start = -margins[0]; const end = window.innerHeight + margins[2];
      observer.callback(observer.targets.map((target) => ({ target,
        isIntersecting: target.top - scrollY <= end && target.top + target.height - scrollY >= start,
      })));
    },
  };
}

check('initial opening has exactly one active Home link', () => assert.equal(harness().active(), 'home'));
check('actual header height is written independently from the Hero sizing token', () => {
  const state = harness({ headerHeight: 93.2 });
  assert.equal(state.styles.get('--sticky-header-height'), '94px');
  assert.equal(state.styles.has('--header-height'), false);
});
check('manual scrolling activates About and returning activates Home', () => {
  const state = harness(); state.scrollTo(850); assert.equal(state.active(), 'about');
  state.scrollTo(0); assert.equal(state.active(), 'home');
});
check('normal scrolling uses one observer with no section measurements or scroll listener', () => {
  const state = harness(); const before = state.measurements();
  state.scrollTo(850); state.scrollTo(900); state.scrollTo(0);
  assert.equal(state.measurements(), before); assert.equal(state.observers.length, 1);
  assert.equal(state.events.has('scroll'), false);
});
check('overlapping boundaries deterministically prefer the later linked section', () => {
  const state = harness(); const observer = state.observers[0];
  observer.callback([{ target: state.targets[1], isIntersecting: true }, { target: state.targets[0], isIntersecting: true }]);
  assert.equal(state.active(), 'about');
  observer.callback([{ target: state.targets[0], isIntersecting: false }]); assert.equal(state.active(), 'about');
});
check('an empty activation band retains the last item at gaps/footer', () => {
  const state = harness(); state.scrollTo(850);
  state.observers[0].callback(state.targets.map((target) => ({ target, isIntersecting: false })));
  assert.equal(state.active(), 'about');
});
check('direct About fragment position initializes correctly without a click', () => {
  assert.equal(harness({ scroll: 907 }).active(), 'about');
});
for (const name of ['hashchange', 'popstate', 'pageshow']) {
  check(`${name} synchronizes restored document position`, () => {
    const state = harness(); state.setScroll(907); state.events.get(name)(); state.flush();
    assert.equal(state.active(), 'about');
    state.setScroll(0); state.events.get(name)(); state.flush(); assert.equal(state.active(), 'home');
  });
}
check('header resize updates the offset and replaces, rather than duplicates, the observer', () => {
  const state = harness(); state.setHeight(113); state.resizeObservers[0].callback(); state.flush();
  assert.equal(state.styles.get('--sticky-header-height'), '113px');
  assert.equal(state.observers.length, 2); assert.equal(state.observers[0].disconnected, true);
  state.observers[0].callback([{ target: state.targets[1], isIntersecting: true }]);
  assert.equal(state.active(), 'home');
});
check('viewport resize is frame-coalesced and recalculates the observer band', () => {
  const state = harness(); state.window.innerHeight = 500;
  state.events.get('resize')(); state.events.get('resize')(); assert.equal(state.frames.size, 1);
  state.flush(); assert.equal(state.observers.length, 2);
  assert.notEqual(state.observers[0].options.rootMargin, state.observers[1].options.rootMargin);
});
check('future section IDs work without controller edits', () => {
  const state = harness({ future: true }); state.scrollTo(1800); assert.equal(state.active(), 'future-test-only');
  state.scrollTo(850); assert.equal(state.active(), 'about');
});
check('missing targets are excluded from observation', () => {
  assert.equal(harness({ missing: true }).observers[0].targets.length, 2);
});
check('without IntersectionObserver, native links and history synchronization remain usable', () => {
  const state = harness({ noIO: true }); assert.equal(state.active(), 'home');
  state.setScroll(907); state.events.get('hashchange')(); state.flush(); assert.equal(state.active(), 'about');
  assert.equal(state.observers.length, 0);
});
check('without ResizeObserver, window resizing still updates the offset', () => {
  const state = harness({ noResize: true }); state.setHeight(100); state.events.get('resize')(); state.flush();
  assert.equal(state.styles.get('--sticky-header-height'), '100px');
});
check('native navigation is not intercepted or replaced with custom key handlers', () => {
  const state = harness(); assert.equal(state.events.has('click'), false); assert.equal(state.events.has('keydown'), false);
});
check('repeated initialization registers no duplicate observers', () => {
  const state = harness(); state.init(); assert.equal(state.observers.length, 1); assert.equal(state.resizeObservers.length, 1);
});
check('missing header is a safe no-op', () => assert.equal(harness({ noHeader: true }).observers.length, 0));
console.log(`${checks} navigation checks passed using actual controller code and simulated observer/history events. Native scrolling, focus and rendered offsets require Chrome QA.`);
