// A very small stand-in for the browser, enough to run story-scenes.js trials in node (not a test itself): elements with children,
// classes, datasets and events; the real three.js for vectors and cameras; characters that accept every pose and draw nothing.
const path = require('node:path'), root = path.join(__dirname, '..');
module.exports = function screen({ lang = 'en' } = {}) {
  class El {
    constructor(tag) { this.tagName = tag.toUpperCase(); this.children = []; this.parentElement = null; this.dataset = {}; this.style = {}; this.attrs = {}; this.on = {}; this.className = ''; this._text = ''; this.hidden = false; const el = this;
      this.classList = { add: (...c) => { el.className = [...new Set([...el.className.split(' ').filter(Boolean), ...c])].join(' '); }, remove: (...c) => { el.className = el.className.split(' ').filter(x => x && !c.includes(x)).join(' '); }, contains: c => el.className.split(' ').includes(c), toggle(c, on) { on ? this.add(c) : this.remove(c); } }; }
    get textContent() { return this._text + this.children.map(c => c.textContent).join(' '); } set textContent(t) { this.children = []; this._text = String(t); }
    set innerHTML(h) { this._html = h; } get firstChild() { return this.children[0] || null; } get lastChild() { return this.children.at(-1) || null; } get offsetWidth() { return 390; }
    append(...n) { for (const x of n) { if (typeof x === 'string') { this._text += x; continue; } x.remove?.(); x.parentElement = this; this.children.push(x); } } before() {} replaceWith() {} prepend(...n) { this.append(...n); }
    replaceChildren(...n) { this.children = []; this._text = ''; this.append(...n); } remove() { const p = this.parentElement; if (p) p.children = p.children.filter(x => x !== this); this.parentElement = null; }
    setAttribute(k, v) { this.attrs[k] = String(v); } getAttribute(k) { return this.attrs[k] ?? null; } removeAttribute(k) { delete this.attrs[k]; }
    addEventListener(t, f) { (this.on[t] ||= []).push(f); } removeEventListener() {} fire(t, e = {}) { const ev = { type: t, preventDefault() { this.defaultPrevented = true; }, stopPropagation() {}, pointerId: 1, ...e }; for (const f of this.on[t] || []) f(ev); this['on' + t]?.(ev); return ev; }
    click() { this.fire('click'); } focus() { document.activeElement = this; } blur() { if (document.activeElement === this) document.activeElement = null; } setPointerCapture() {} showModal() { this.open = true; } close() { this.open = false; this.fire('close'); }
    getClientRects() { return []; } contains(n) { return n === this || this.all().includes(n); } getBoundingClientRect() { return { left: 0, top: 0, width: 390, height: 844, right: 390, bottom: 844 }; } getContext() { return new Proxy({}, { get: (t, k) => k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {} }); }
    all() { return this.children.flatMap(c => [c, ...c.all()]); } querySelectorAll(s) { return this.all().filter(x => s.split(',').some(q => { q = q.trim(); if (/[ >\[:]/.test(q)) return false; return q[0] === '.' ? x.classList.contains(q.slice(1)) : q[0] === '#' ? x.id === q.slice(1) : x.tagName === q.toUpperCase(); })); } querySelector(s) { return this.querySelectorAll(s)[0] || null; }
  }
  const store = new Map(), win = {}, body = new El('body'), timers = [];
  global.window = global; global.document = { createElement: t => new El(t), createElementNS: (n, t) => new El(t), createComment: () => new El('comment'), body, createTextNode: t => t, querySelector: q => body.querySelector(q), querySelectorAll: q => body.querySelectorAll(q), addEventListener() {}, removeEventListener() {}, getElementById: id => body.all().find(x => x.id === id) || null, activeElement: null, documentElement: {}, head: new El('head') };
  global.localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) }; global.requestAnimationFrame = f => setTimeout(f, 0);
  global.addEventListener = (t, f) => (win[t] ||= []).push(f); global.removeEventListener = (t, f) => { win[t] = (win[t] || []).filter(x => x !== f); }; global.dispatchEvent = () => true; global.CustomEvent ||= class { constructor(t, o) { this.type = t; Object.assign(this, o); } };
  global.THREE = require(root + '/assets/vendor/three.min.js'); const T = global.THREE;
  class Rig { constructor() { this.root = new T.Group(); this.species = 'lion'; this.gloveMeshes = {}; this.joints = { handL: new T.Object3D(), handR: new T.Object3D() }; } update(t, move) { this.move = move; } }
  global.LionCoach = Rig; const engine = { coach: new Rig(), renderer: { getSize: v => v.set(390, 844), domElement: new El('canvas'), render() {}, info: { render: { calls: 0, triangles: 0 } } }, roster: {}, stage: new El('div'), fitCameraToModel() {} };
  global.app = { lang, engine }; const thing = new Proxy({}, { get: (t, k) => t[k] ||= new T.Group() });
  global.StorySets = { ready: () => Promise.resolve(), build: () => ({ objects: { ...Object.fromEntries(['balloon', 'balloon2', 'crate', 'crate2', 'bar', 'whistle', 'bag', 'stand', 'pillow'].map(k => [k, thing[k]])) }, focus() {}, dispose() {}, stats: () => ({}) }) };
  global.AdventureProgress = require(root + '/adventure-progress.js'); global.StoryTrials = require(root + '/adventure/story/trials-core.js'); const C = require(root + '/adventure/story/story-core.js'); global.StoryCore = C;
  global.GotrGlossary = require(root + '/glossary.js'); require(root + '/adventure/story/story-scenes.js');
  return { El, body, engine, store, key: (key, type = 'keydown') => { const ev = { type, key, repeat: false, preventDefault() { this.defaultPrevented = true; } }; for (const f of win[type] || []) f(ev); return ev; }, tick: ms => new Promise(r => setTimeout(r, ms)) };
};
