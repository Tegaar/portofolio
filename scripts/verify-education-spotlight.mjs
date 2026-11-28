import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

const code = ts.transpileModule(readFileSync(new URL('../src/lib/education-spotlight.ts', import.meta.url), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;

function session({ fine = true, reduced = false, hidden = false, absent = false, unsupported = false, width = 400 } = {}) {
  const events = new Map(), documentEvents = new Map(), windowEvents = new Map(), frames = new Map(), styles = new Map();
  let reads = 0, registrations = 0, nextFrame = 0;
  const pointer = { matches: fine, addEventListener: (_, callback) => { pointer.change = callback; } };
  const motion = { matches: reduced, addEventListener: (_, callback) => { motion.change = callback; } };
  const section = {
    dataset: {},
    style: { setProperty: (name, value) => styles.set(name, value) },
    addEventListener: (name, callback) => { registrations++; events.set(name, callback); },
    removeEventListener: (name) => events.delete(name),
    getBoundingClientRect: () => { reads++; return { left: 100, top: 200, width, height: 600 }; },
  };
  const document = {
    hidden,
    querySelector: (selector) => { assert.equal(selector, '[data-education]'); return absent ? null : section; },
    addEventListener: (name, callback) => documentEvents.set(name, callback),
  };
  const window = {
    requestAnimationFrame: (callback) => { frames.set(++nextFrame, callback); return nextFrame; },
    cancelAnimationFrame: (id) => frames.delete(id),
    addEventListener: (name, callback) => windowEvents.set(name, callback),
  };
  if (!unsupported) window.matchMedia = (query) => {
    if (query === '(hover: hover) and (pointer: fine)') return pointer;
    assert.equal(query, '(prefers-reduced-motion: reduce)'); return motion;
  };
  const exports = {};
  vm.runInNewContext(code, { exports, window, document });
  const init = exports.initializeEducationSpotlight;
  init();
  const move = (x = 200, y = 350, pointerType = 'mouse') => events.get('pointermove')?.({ clientX: x, clientY: y, pointerType });
  const flush = () => { const callbacks = [...frames.values()]; frames.clear(); callbacks.forEach((callback) => callback()); };
  return { section, document, pointer, motion, events, documentEvents, windowEvents, frames, styles, init, move, flush,
    reads: () => reads, registrations: () => registrations, active: () => section.dataset.educationSpotlightActive };
}

let checks = 0;
function check(name, run) { run(); checks++; console.log(`PASS ${name}`); }

check('fine-pointer setup attaches only section pointer listeners with no initial frame', () => {
  const s = session();
  assert.deepEqual([...s.events.keys()], ['pointerenter', 'pointermove', 'pointerleave', 'pointercancel']);
  assert.equal(s.frames.size, 0); assert.equal(s.reads(), 0); assert.notEqual(s.active(), 'true');
});
check('pointer bursts coalesce to one frame and use the latest section-local position', () => {
  const s = session(); s.move(); s.move(300, 500); s.move(400, 650);
  assert.equal(s.frames.size, 1); assert.equal(s.reads(), 0); s.flush();
  assert.equal(s.styles.get('--education-spotlight-x'), '75%');
  assert.equal(s.styles.get('--education-spotlight-y'), '75%');
  assert.equal(s.reads(), 1); assert.equal(s.active(), 'true'); assert.equal(s.frames.size, 0);
  assert.equal([...s.styles.keys()].some((key) => key.includes('hero')), false);
});
check('positions clamp to the section bounds', () => {
  const s = session(); s.move(-100, 2000); s.flush();
  assert.equal(s.styles.get('--education-spotlight-x'), '0%');
  assert.equal(s.styles.get('--education-spotlight-y'), '100%');
});
for (const event of ['pointerleave', 'pointercancel']) {
  check(`${event} hides the light, cancels pending work and ignores a stale callback`, () => {
    const s = session(); s.move(); s.flush(); s.move(); const stale = [...s.frames.values()][0];
    s.events.get(event)(); assert.equal(s.active(), 'false'); assert.equal(s.frames.size, 0);
    stale(); assert.equal(s.active(), 'false');
    s.move(); s.flush(); assert.equal(s.active(), 'true');
  });
}
for (const pointerType of ['touch', 'pen']) {
  check(`${pointerType} input never drives the mouse spotlight, including hybrid devices`, () => {
    const s = session(); s.move(); s.flush(); s.move(200, 350, pointerType);
    assert.equal(s.active(), 'false'); assert.equal(s.frames.size, 0);
  });
}
for (const option of [{ fine: false }, { reduced: true }, { hidden: true }]) {
  check(`ineligible initial state ${JSON.stringify(option)} attaches no tracking listeners`, () => {
    const s = session(option); assert.equal(s.events.size, 0); assert.equal(s.frames.size, 0); assert.equal(s.reads(), 0);
  });
}
for (const kind of ['pointer', 'motion']) {
  check(`dynamic ${kind} eligibility cancels tracking and restores it once`, () => {
    const s = session(); s.move(); const stale = [...s.frames.values()][0];
    s[kind].matches = kind === 'motion'; s[kind].change();
    assert.equal(s.events.size, 0); assert.equal(s.frames.size, 0); assert.equal(s.active(), 'false');
    stale(); assert.equal(s.active(), 'false');
    s[kind].matches = kind === 'pointer'; s[kind].change(); s[kind].change();
    assert.equal(s.events.size, 4); assert.equal(s.registrations(), 8);
    s.move(); s.flush(); assert.equal(s.active(), 'true');
  });
}
check('hidden documents remove tracking, and restoration waits for fresh pointer input', () => {
  const s = session(); s.move(); s.flush(); s.document.hidden = true; s.documentEvents.get('visibilitychange')();
  assert.equal(s.events.size, 0); assert.equal(s.active(), 'false');
  s.document.hidden = false; s.documentEvents.get('visibilitychange')();
  assert.equal(s.events.size, 4); assert.equal(s.active(), 'false');
  s.move(); s.flush(); assert.equal(s.active(), 'true');
});
check('window blur clears active/pending light without a timer or polling loop', () => {
  const s = session(); s.move(); s.flush(); s.move(); s.windowEvents.get('blur')();
  assert.equal(s.active(), 'false'); assert.equal(s.frames.size, 0);
});
check('zero-sized sections do not expose a spotlight', () => {
  const s = session({ width: 0 }); s.move(); s.flush(); assert.equal(s.active(), 'false');
});
check('repeated initialization creates no duplicate handlers or frames', () => {
  const s = session(); s.init(); s.init(); assert.equal(s.registrations(), 4);
  assert.equal(s.documentEvents.size, 1); assert.equal(s.windowEvents.size, 1);
});
for (const option of [{ absent: true }, { unsupported: true }]) {
  check(`unavailable target/API ${JSON.stringify(option)} is a safe no-op`, () => {
    const s = session(option); assert.equal(s.events.size, 0); assert.equal(s.documentEvents.size, 0); assert.equal(s.windowEvents.size, 0);
  });
}
console.log(`${checks} Education spotlight checks passed using the actual controller and simulated pointer/media/frame events. Native pointer tracking and visual fading require browser QA.`);
