// Deterministic event/timer doubles for controller tests; these do not paint a page.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import { setMaxListeners } from 'node:events';

export function loadModule(path, globals = {}) {
  const exports = {};
  const code = ts.transpileModule(readFileSync(path, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  vm.runInNewContext(code, { exports, ...globals }, { filename: path });
  return exports;
}

export function browserHarness({ reduced = false, fine = true, observer = true } = {}) {
  let document;
  let now = 0;
  let sequence = 0;
  const timers = new Map();
  const clock = {
    set(fn, delay) { const id = ++sequence; timers.set(id, { fn, at: now + delay }); return id; },
    clear(id) { timers.delete(id); },
    tick(ms) {
      const until = now + ms;
      while (true) {
        const next = [...timers].filter(([, timer]) => timer.at <= until).sort((a, b) => a[1].at - b[1].at)[0];
        if (!next) break;
        now = next[1].at; timers.delete(next[0]); next[1].fn();
      }
      now = until;
    },
    count: () => timers.size,
    remaining: () => [...timers.values()].map((timer) => timer.at - now),
  };
  class Target {
    events = new Map();
    addEventListener(type, callback, options = {}) {
      if (options.signal?.aborted) return;
      const list = this.events.get(type) ?? [];
      const listener = { callback, once: options.once };
      list.push(listener); this.events.set(type, list);
      options.signal?.addEventListener('abort', () => this.removeEventListener(type, callback), { once: true });
    }
    removeEventListener(type, callback) { this.events.set(type, (this.events.get(type) ?? []).filter((item) => item.callback !== callback)); }
    dispatchEvent(event) {
      event.target ??= this; event.currentTarget = this;
      for (const listener of [...(this.events.get(event.type) ?? [])]) {
        listener.callback(event);
        if (listener.once) this.removeEventListener(event.type, listener.callback);
      }
      return !event.defaultPrevented;
    }
    fire(type, details = {}) { const event = { type, target: this, button: 0, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, ...details }; this.dispatchEvent(event); return event; }
    bindingCount() { return [...this.events.values()].reduce((sum, list) => sum + list.length, 0); }
  }
  const style = () => {
    const values = new Map(); const priorities = new Map();
    return {
      setProperty(name, value, priority = '') { values.set(name, value); priorities.set(name, priority); },
      getPropertyValue: (name) => values.get(name) ?? '',
      getPropertyPriority: (name) => priorities.get(name) ?? '',
      removeProperty(name) { values.delete(name); priorities.delete(name); },
    };
  };
  class Element extends Target {
    constructor(tag = 'div', dataset = {}) { super(); this.tagName = tag.toUpperCase(); this.dataset = dataset; }
    attributes = {}; children = []; parentElement = null; hidden = false; isConnected = false; style = style(); textContent = ''; tabIndex = 0;
    setAttribute(name, value) { this.attributes[name] = String(value); }
    getAttribute(name) {
      if (name === 'id') return this.id ?? null;
      if (name === 'hidden') return this.hidden ? '' : null;
      if (name.startsWith('data-')) return this.dataset[name.slice(5).replace(/-([a-z])/g, (_, letter) => letter.toUpperCase())] ?? null;
      return this.attributes[name] ?? null;
    }
    removeAttribute(name) { delete this.attributes[name]; if (name === 'src') delete this.src; }
    matches(selector) {
      return selector.split(',').some((part) => {
        const token = part.trim();
        const match = token.match(/^(\w+)?(?:\[([\w-]+)(?:="([^"]*)")?\])?$/);
        return !!match && (!match[1] || this.tagName === match[1].toUpperCase())
          && (!match[2] || (this.getAttribute(match[2]) !== null && (match[3] === undefined || this.getAttribute(match[2]) === match[3])));
      });
    }
    closest(selector) { for (let item = this; item; item = item.parentElement) if (item.matches(selector)) return item; return null; }
    querySelectorAll(selector) { return this.children.flatMap((child) => [...(child.matches(selector) ? [child] : []), ...child.querySelectorAll(selector)]); }
    querySelector(selector) { return this.querySelectorAll(selector)[0] ?? null; }
    append(...items) { items.forEach((item) => { item.parentElement = this; item.connect(this.isConnected); this.children.push(item); }); }
    connect(connected) { this.isConnected = connected; this.children.forEach((child) => child.connect(connected)); }
    remove() { if (this.parentElement) this.parentElement.children = this.parentElement.children.filter((child) => child !== this); this.parentElement = null; this.connect(false); }
    replaceChildren(...items) { [...this.children].forEach((child) => child.remove()); this.append(...items); }
    contains(item) { return item === this || this.children.some((child) => child.contains(item)); }
    focus(options) {
      this.focusOptions = options;
      const previous = document.activeElement;
      if (previous === this) return;
      document.activeElement = this;
      previous?.bubble('focusout', { relatedTarget: this });
      this.bubble('focusin', { relatedTarget: previous });
    }
    bubble(type, details = {}) {
      const event = { type, target: this, button: 0, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, ...details };
      for (let target = this; target; target = target.parentElement) target.dispatchEvent(event);
      document.dispatchEvent(event);
      return event;
    }
  }
  document = new Target();
  document.hidden = false;
  document.head = new Element('head'); document.head.connect(true);
  document.body = new Element('body'); document.body.connect(true);
  document.documentElement = new Element('html'); document.documentElement.clientWidth = 1425;
  document.activeElement = document.body;
  document.querySelectorAll = (selector) => [...document.body.querySelectorAll(selector), ...document.head.querySelectorAll(selector)];
  document.querySelector = (selector) => document.querySelectorAll(selector)[0] ?? null;
  document.getElementById = (id) => document.querySelectorAll('[id]').find((item) => item.id === id) ?? null;
  document.createElement = (tag) => new Element(tag);
  const motion = Object.assign(new Target(), { matches: reduced });
  const pointer = Object.assign(new Target(), { matches: fine });
  const window = Object.assign(new Target(), {
    innerWidth: 1440, scrollX: 0, scrollY: 864,
    location: { href: 'http://localhost:4321/', origin: 'http://localhost:4321' },
    matchMedia: (query) => query.includes('reduced-motion') ? motion : pointer,
    getComputedStyle: (item) => ({ paddingRight: item.style.getPropertyValue('padding-right') || '0' }),
    scrollTo(x, y) { this.scrollX = x; this.scrollY = y; this.lastScroll = [x, y]; },
  });
  const observers = [];
  class IntersectionObserver {
    constructor(callback) { this.callback = callback; observers.push(this); }
    observe(target) { this.target = target; }
    disconnect() { this.disconnected = true; }
  }
  if (observer) window.IntersectionObserver = IntersectionObserver;
  class CustomEvent { constructor(type, { detail }) { this.type = type; this.detail = detail; } }
  class Controller extends AbortController { constructor() { super(); setMaxListeners(0, this.signal); } }
  const globals = { document, window, Node: Element, Element, CustomEvent, AbortController: Controller, URL, setTimeout: clock.set, clearTimeout: clock.clear, ...(observer ? { IntersectionObserver } : {}) };
  return { globals, document, window, Element, motion, pointer, clock, observers,
    intersect(ratio) { observers.filter((item) => !item.disconnected).forEach((item) => item.callback([{ target: item.target, isIntersecting: ratio > 0, intersectionRatio: ratio }])); },
  };
}

export const flush = async () => { for (let i = 0; i < 8; i++) await Promise.resolve(); };
