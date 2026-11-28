import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import ts from 'typescript';
import * as policy from '../src/data/economy/policy.mjs';

// Use the installed TypeScript compiler; no test runtime or browser dependency.
const root = new URL('../', import.meta.url);
function loadTypedModule(path, globals = {}) {
  const code = ts.transpileModule(readFileSync(new URL(path, root), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const exports = {};
  vm.runInNewContext(code, { exports, URL, Intl, ...globals }, { filename: path });
  return exports;
}

const jsonModule = (path) => JSON.parse(readFileSync(new URL(path, root), 'utf8'));
const { economicSnapshot } = loadTypedModule('src/data/economy/snapshot.ts', { require: (path) => {
  if (path === './snapshot.json') return jsonModule('src/data/economy/snapshot.json');
  if (path === './config.json') return jsonModule('src/data/economy/config.json');
  if (path === './policy.mjs') return policy;
  throw new Error(`Unexpected snapshot import: ${path}`);
} });
const { presentEconomicIndicator: present, formatEconomicPeriod } = loadTypedModule('src/lib/economy.ts');
// Historical fixtures keep formatter tests independent of future production refreshes.
const formatterFixtures = JSON.parse(readFileSync(new URL('scripts/fixtures/economy/legacy-snapshot.json', root), 'utf8')).indicators.map(record => ({ ...record, status: 'manually_verified' }));
const contact = loadTypedModule('src/data/contact.ts');
const site = loadTypedModule('src/data/site.ts');
const { heroActions } = loadTypedModule('src/data/profile.ts', { require: (path) => {
  if (path === './site') return site;
  if (path === './contact') return contact;
  throw new Error(`Unexpected profile import: ${path}`);
} });
const escapeAttribute = (value) => value.replaceAll('&', '&amp;').replaceAll('"', '&quot;');
let checks = 0;
function check(name, run) {
  run();
  checks++;
  console.log(`PASS ${name}`);
}

const expected = [
  ['bi-rate', '5.75%', '0.00 pp', 0, 'unchanged', '21 October 2026', 'September 2026 policy decision'],
  ['jisdor', 'Rp18,264', '+Rp14', 14, 'up', '17 November 2026', '16 November 2026'],
  ['inflation-yoy', '3.23%', '−0.05 pp', -0.05, 'down', 'October 2026', 'September 2026'],
  ['consumer-confidence', '119.9', '+1.8 pts', 1.8, 'up', 'October 2026', 'September 2026'],
];

check('four indicators in approved order', () => {
  assert.equal(economicSnapshot.length, 4);
  assert.equal(JSON.stringify(economicSnapshot.map(({ id }) => id)), JSON.stringify(expected.map(([id]) => id)));
});
for (const [index, [id, value, change, delta, direction, observation, comparison]] of expected.entries()) {
  check(`${id}: value, calculated delta, units and actual periods`, () => {
    // Fixed historical formatter examples, deliberately separate from changing production observations.
    const fixtureValues = [[5.75, 5.75, '2026-10-21', '2026-09'], [18264, 18250, '2026-11-17', '2026-11-16'], [3.23, 3.28, '2026-10', '2026-09'], [119.9, 118.1, '2026-10', '2026-09']][index];
    const display = present({ ...formatterFixtures[index], currentValue: fixtureValues[0], previousValue: fixtureValues[1],
      observationPeriod: { kind: index < 2 ? 'date' : 'month', iso: fixtureValues[2] },
      comparisonPeriod: { kind: index === 1 ? 'date' : 'month', iso: fixtureValues[3] }, checkedAt: '2026-11-17', status: 'manually_verified' });
    assert.equal(display.available, true);
    assert.equal(display.value, value);
    assert.equal(display.change.label, change);
    assert.equal(display.change.value, delta);
    assert.equal(display.change.direction, direction);
    assert.equal(display.observation, observation);
    assert.equal(display.comparison, comparison);
    assert.equal(display.checked, '17 November 2026');
  });
}

check('percentage-point decrease is not a relative percentage', () => {
  const display = present({ ...formatterFixtures[0], currentValue: 5.5, previousValue: 5.75 });
  assert.equal(display.change.label, '−0.25 pp');
  assert.match(display.change.accessibleLabel, /^Decrease: 0.25 percentage points/);
});
check('Rupiah decrease and increase retain their monetary unit', () => {
  const display = present({ ...formatterFixtures[1], currentValue: 18000, previousValue: 18264 });
  assert.equal(display.change.label, '−Rp264');
  assert.equal(display.change.direction, 'down');
});
check('fractional index differences do not expose floating-point tails', () => {
  assert.equal(present({ ...formatterFixtures[3], currentValue: 118.2 }).change.label, '+0.1 pts');
});
check('rounding to the published precision does not produce negative zero', () => {
  const display = present({ ...formatterFixtures[0], currentValue: 5.75001 });
  assert.equal(display.change.label, '0.00 pp');
  assert.equal(display.change.direction, 'unchanged');
});

for (const [name, patch] of [
  ['missing current', { currentValue: null }],
  ['missing previous', { previousValue: null }],
  ['nonfinite current', { currentValue: Infinity }],
  ['nonfinite previous', { previousValue: NaN }],
  ['explicitly unavailable', { status: 'unavailable' }],
  ['invalid observation', { observationPeriod: { kind: 'date', iso: '2026-02-30' } }],
  ['invalid month', { observationPeriod: { kind: 'month', iso: '2026-13' } }],
  ['invalid comparison', { comparisonPeriod: { kind: 'date', iso: '2026-09-31' } }],
  ['comparison after observation', { comparisonPeriod: { kind: 'date', iso: '2026-10-22' } }],
  ['checked before observation', { checkedAt: '2026-10-20' }],
  ['invalid verification date', { checkedAt: 'unknown' }],
  ['insecure source', { sourceUrl: 'http://www.bi.go.id/' }],
  ['malformed source', { sourceUrl: 'not a URL' }],
]) {
  check(`${name}: compact unavailable state without a delta`, () => {
    const display = present({ ...formatterFixtures[0], ...patch });
    assert.equal(display.available, false);
    assert.equal(display.value, 'Data unavailable');
    assert.equal(display.previous, 'Unavailable');
    assert.equal(display.change, null);
  });
}
check('stale data keeps the original period and signals an update is pending', () => {
  const display = present({ ...formatterFixtures[0], status: 'stale' });
  assert.equal(display.observation, '21 October 2026');
  assert.match(display.statusLabel, /Update pending/);
});
check('month and day precision are distinct, including leap days', () => {
  assert.equal(formatEconomicPeriod({ kind: 'month', iso: '2026-10' }), 'October 2026');
  assert.equal(formatEconomicPeriod({ kind: 'date', iso: '2024-02-29' }), '29 February 2024');
  assert.equal(formatEconomicPeriod({ kind: 'date', iso: '2026-02-29' }), 'Unavailable');
});

const html = readFileSync(new URL('dist/index.html', root), 'utf8');
const cards = [...html.matchAll(/<article\b[^>]*data-indicator="([^"]+)"[^>]*>([\s\S]*?)<\/article>/g)];
check('production HTML renders four compact cards without info controls or metadata panels', () => {
  assert.equal(cards.length, 4);
  cards.forEach(([markup, id], index) => {
    const display = present(economicSnapshot[index]);
    assert.equal(id, expected[index][0]);
    assert.ok(markup.includes(display.value));
    if (display.change) assert.ok(markup.includes(display.change.label));
    assert.doesNotMatch(markup, /<(?:details|summary|button|dl|dt|dd)\b|indicator-info|indicator-metadata|Snapshot details|Previous value|Last checked|Compared with|lucide-info/);
    assert.equal((markup.match(/<h3\b/g) ?? []).length, 1);
    assert.equal((markup.match(/<p\b/g) ?? []).length, 3);
    assert.match(markup, /Source:/);
    assert.match(markup, /Data as of:/);
    assert.ok(markup.includes(display.observation));
    assert.ok(markup.includes(economicSnapshot[index].sourceUrl));
    assert.ok(markup.includes(economicSnapshot[index].sourceName));
  });
});
// Match balanced instances of one tag within the generated static markup.
function elementMarkup(markup, tag, openingPattern) {
  let start = -1;
  let depth = 0;
  for (const match of markup.matchAll(new RegExp(`<(/?)${tag}\\b[^>]*>`, 'g'))) {
    if (start < 0) {
      if (match[1] || !openingPattern.test(match[0])) continue;
      start = match.index;
    }
    depth += match[1] ? -1 : 1;
    if (depth === 0) return markup.slice(start, match.index + match[0].length);
  }
  return '';
}

check('cards form the second row inside the shared opening Hero container', () => {
  const main = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)?.[1];
  assert.ok(main);
  const hero = elementMarkup(main, 'section', /\bdata-hero(?:\s|>)/);
  assert.ok(hero);
  const opening = elementMarkup(hero, 'div', /class="[^"]*\bhero-opening\b/);
  const topRow = elementMarkup(opening, 'div', /class="hero-grid"/);
  const snapshot = elementMarkup(opening, 'div', /id="economic-snapshot"/);
  assert.ok(opening);
  assert.ok(topRow);
  assert.ok(snapshot);
  assert.match(topRow, /data-role-toggle/);
  assert.match(topRow, /data-ihsg-chart/);
  assert.equal((topRow.match(/data-indicator=/g) ?? []).length, 0);
  assert.equal((snapshot.match(/data-indicator=/g) ?? []).length, 4);
  assert.ok(opening.indexOf(snapshot) > opening.indexOf(topRow) + topRow.length - 1);
  assert.equal((opening.match(/class="[^"]*\bcontainer\b/g) ?? []).length, 1);
  assert.equal((main.match(/id="economic-snapshot"/g) ?? []).length, 1);
  const snapshotChrome = snapshot.replace(/<article\b[\s\S]*?<\/article>/g, '');
  assert.doesNotMatch(snapshotChrome, /<h[1-6]\b|<header\b|snapshot-heading/);
  assert.doesNotMatch(html, /Indonesia Economic Snapshot|Verified published indicators|Static snapshot|Market context|hero-scroll/);
  assert.equal((html.match(/<main\b/g) ?? []).length, 1);
  assert.equal((html.match(/<h1\b/g) ?? []).length, 1);
  assert.match(html, /Tegar Ardiyansyah/);
  assert.match(html, /Skip to content/);
  assert.match(html, /Track all markets on TradingView/);
  assert.doesNotMatch(html, /End-of-day data|Not real-time|astro-island/);
  const actions = [...topRow.matchAll(/<a\b[^>]*class="hero-action\b[^>]*>([\s\S]*?)<\/a>/g)];
  assert.equal(actions.length, 2);
  actions.forEach(([markup]) => {
    assert.doesNotMatch(markup, /\bdisabled\b|\baria-disabled\b|\bdownload(?:=|\s|>)/);
  });
  actions.forEach(([markup], index) => {
    assert.ok(markup.includes(`href="${escapeAttribute(heroActions[index].href)}"`));
    assert.match(markup, /target="_blank"/); assert.match(markup, /rel="noopener noreferrer"/);
  });
  assert.match(actions[0][0], /View Full Portfolio/);
  assert.match(actions[0][0], /lucide-arrow-up-right/);
  assert.match(actions[1][0], /View CV/);
  assert.match(actions[1][0], /lucide-file-text/);
  actions.forEach(([markup]) => assert.doesNotMatch(markup, /hero-action--primary/));
});

check('Hero preserves the owner-confirmed Drive portfolio and shares the configured CV with Contact', () => {
  assert.equal(heroActions.length, 2);
  assert.deepEqual(Array.from(heroActions, ({ id, label }) => [id, label]), [['projects', 'View Full Portfolio'], ['cv', 'View CV']]);
  const portfolio = new URL(heroActions[0].href);
  assert.equal(portfolio.protocol, 'https:'); assert.equal(portfolio.hostname, 'drive.google.com');
  assert.equal(portfolio.pathname, '/file/d/1gJAJsraY0LaaObK691eKjT5kzB-s-oLS/view');
  assert.equal(portfolio.searchParams.get('usp'), 'sharing');
  assert.equal(portfolio.username, ''); assert.equal(portfolio.password, '');
  assert.equal(heroActions[1].href, contact.contactLinks.cv.href);
  assert.equal(contact.contactLinks.cv.isPlaceholder, false);
  assert.notEqual(heroActions[0].href, heroActions[1].href);
  assert.ok(heroActions.every((action) => !('download' in action)));
  const profile = readFileSync(new URL('src/data/profile.ts', root), 'utf8');
  assert.match(profile, /href: contactLinks\.cv\.href/);
  // The shared Projects anchor remains valid for Navbar/detail navigation.
  assert.equal(site.sectionLinks.projects, '/#projects'); assert.match(html, /id="projects"/);
});

check('spotlight stays responsive in Hero and clears on cards or the iframe', () => {
  const events = new Map();
  const frames = new Map();
  const hero = {
    dataset: {},
    style: { setProperty() {} },
    querySelector: () => null,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 1200, height: 700 }),
    addEventListener: (name, callback) => events.set(name, callback),
    removeEventListener: (name) => events.delete(name),
  };
  const document = { hidden: false, querySelector: () => hero, addEventListener() {} };
  const window = {
    matchMedia: (query) => ({ matches: query.includes('pointer: fine'), addEventListener() {} }),
    requestAnimationFrame: (callback) => { frames.set(1, callback); return 1; },
    cancelAnimationFrame: (id) => frames.delete(id),
  };
  const { initializeHeroInteractions } = loadTypedModule('src/lib/hero-interactions.ts', { document, window });
  initializeHeroInteractions();
  const move = (target) => events.get('pointermove')({ target, pointerType: 'mouse', clientX: 400, clientY: 100 });
  const ordinary = { tagName: 'DIV', closest: () => null };
  move(ordinary);
  const draw = frames.get(1);
  frames.clear();
  draw();
  assert.equal(hero.dataset.spotlightActive, 'true');
  move(ordinary);
  assert.equal(frames.size, 1);
  move({ tagName: 'A', closest: (selector) => selector === '[data-economic-snapshot]' ? {} : null });
  assert.equal(hero.dataset.spotlightActive, 'false');
  assert.equal(frames.size, 0);
  move(ordinary);
  const redraw = frames.get(1);
  frames.clear();
  redraw();
  assert.equal(hero.dataset.spotlightActive, 'true');
  move({ tagName: 'IFRAME', closest: () => null });
  assert.equal(hero.dataset.spotlightActive, 'false');
  events.get('pointerleave')();
  assert.equal(frames.size, 0);
});

console.log(`${checks} checks passed (${fileURLToPath(root)}). Browser layout and native keyboard behavior still require visual QA.`);
