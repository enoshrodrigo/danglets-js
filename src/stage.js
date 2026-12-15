/* Danglets — developed by Enosh Rodrigo (https://github.com/enoshrodrigo)
 *
 * The stage: everything around the buddies.
 * - Areas: a buddy lives on the whole page (a fixed layer over it) or inside one element. Each buddy
 *   draws on a canvas of its own that covers its area; the page under it stays clickable everywhere
 *   except right on a buddy.
 * - The mouse and touch: one listener for the whole page finds the buddy under the pointer.
 * - Buddies in the same area see each other: they chat, meet, crash into each other and talk about it.
 * - How often they draw: lighter on small devices, on battery and when the device falls behind;
 *   nothing while the page is hidden or the area is scrolled away.
 * - Reminders: shown by a buddy holding a sign, or as a notification while the page is hidden.
 */
import { createEngine } from './engine.js';
import { Skins } from './skins.js';
import { makePlayer } from './sound.js';
import { en } from './lang/en.js';

const hasDOM = typeof window !== 'undefined' && typeof document !== 'undefined';
const now = () => Date.now();
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rand = (a, b) => a + Math.random() * (b - a);
const pickOne = (list) => list[Math.floor(Math.random() * list.length)];
const isObj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);

export const BUILT_IN = ['ninja', 'cat', 'robot', 'monkey', 'spider'];
const presets = () => Skins.custom.presets;
export const CHARACTERS = [...BUILT_IN, ...Skins.custom.presets.map((p) => p.id), 'random'];
const BEHAVIORS = ['hang', 'walk', 'stay'];
const ACTIONS = ['wave', 'twirl', 'bounce', 'scratch', 'yawn', 'look', 'kick'];
const SIZES = { small: 0.85, medium: 1.2, big: 1.65 };
const BODY_HEIGHT = 104; // the characters with arms and legs, in body units (a size in px → a scale)
const SPOTS = [0.78, 0.24, 0.55, 0.12, 0.9, 0.4, 0.66, 0.32]; // where buddies drop in when no x is given

// ---------- settings for every buddy ----------
export const config = {
  talk: true, // buddies in the same area chat with each other
  performance: 'auto', // auto | smooth | light
  maxPixelRatio: 2, // sharper than this costs a lot and shows little
  zIndex: 2147483000, // the whole-page layer: above everything
  notifyIcon: null, // a picture for reminder notifications
};
export function configure(o = {}) {
  if (!isObj(o)) return { ...config };
  if ('talk' in o) config.talk = o.talk !== false;
  if (['auto', 'smooth', 'light'].includes(o.performance)) {
    config.performance = o.performance;
    forgetStrain();
  }
  if (Number(o.maxPixelRatio) > 0) config.maxPixelRatio = Number(o.maxPixelRatio);
  if (Number.isFinite(o.zIndex)) config.zIndex = o.zIndex;
  if ('notifyIcon' in o) config.notifyIcon = o.notifyIcon || null;
  for (const a of areas.values()) if (!a.el) a.layer.style.zIndex = String(config.zIndex);
  for (const b of all) b._refresh();
  return { ...config };
}

// ---------- languages ----------
const languages = new Map([['en', en]]);
let defaultLanguage = 'en';
// a pack over another: objects merge, anything else replaces (a lone line where a list belongs is
// made a list, an empty list keeps the one underneath)
function merge(base, over) {
  if (over === undefined || over === null) return base;
  if (Array.isArray(base)) {
    if (typeof over === 'string') return [over];
    return Array.isArray(over) && over.length ? over : base;
  }
  if (typeof base === 'string') {
    if (Array.isArray(over)) return over.length ? String(over[0]) : base;
    return typeof over === 'string' ? over : base;
  }
  if (isObj(base) && isObj(over)) {
    const out = { ...base };
    for (const [k, v] of Object.entries(over)) out[k] = k in base ? merge(base[k], v) : v;
    return out;
  }
  return over;
}
export function addLanguage(code, pack, base = 'en') {
  if (typeof code !== 'string' || !code) throw new Error('Danglets.addLanguage: give the language a code, like "es".');
  languages.set(code, merge(languages.get(base) || en, isObj(pack) ? pack : {}));
  for (const b of all) if ((b.opts.language || defaultLanguage) === code) b._refresh();
}
export function setLanguage(code) {
  if (!languages.has(code)) throw new Error(`Danglets.setLanguage: there is no language "${code}". Add it first with Danglets.addLanguage.`);
  defaultLanguage = code;
  for (const b of all) if (!b.opts.language) b._refresh();
}
export const getLanguage = (code) => languages.get(code || defaultLanguage) || en;

// ---------- events for every buddy ----------
const globalListeners = new Map();
export function on(name, fn) {
  if (!globalListeners.has(name)) globalListeners.set(name, new Set());
  globalListeners.get(name).add(fn);
}
export function off(name, fn) {
  const set = globalListeners.get(name);
  if (set) set.delete(fn);
}
function emitGlobal(name, detail, buddy) {
  const set = globalListeners.get(name);
  if (set) for (const fn of [...set]) safe(fn, detail, buddy);
}
function safe(fn, ...args) {
  try {
    fn(...args);
  } catch (err) {
    console.error(err);
  }
}

// ---------- areas ----------
const all = []; // every buddy, oldest first
const areas = new Map(); // 'screen' or an element → area
export const allBuddies = () => all.slice();

function findArea(spec) {
  if (spec == null || spec === 'screen' || spec === 'page' || spec === 'window') return 'screen';
  if (typeof spec === 'string') {
    const el = document.querySelector(spec);
    if (!el) throw new Error(`Danglets: no element on the page matches "${spec}".`);
    return el;
  }
  if (typeof Element !== 'undefined' && spec instanceof Element) return spec === document.body || spec === document.documentElement ? 'screen' : spec;
  throw new Error('Danglets: area must be "screen", a CSS selector or an element.');
}

function openArea(key, zIndex) {
  let a = areas.get(key);
  if (a) return a;
  const el = key === 'screen' ? null : key;
  const layer = document.createElement('div');
  layer.setAttribute('data-danglets', '');
  layer.setAttribute('aria-hidden', 'true');
  const s = layer.style;
  s.position = el ? 'absolute' : 'fixed';
  s.left = '0';
  s.top = '0';
  s.right = '0';
  s.bottom = '0';
  s.overflow = 'hidden';
  s.pointerEvents = 'none';
  s.zIndex = String(el ? (Number.isFinite(zIndex) ? zIndex : 10) : config.zIndex);
  let restorePosition = null;
  if (el) {
    if (getComputedStyle(el).position === 'static') {
      restorePosition = el.style.position;
      el.style.position = 'relative';
    }
    el.appendChild(layer);
  } else {
    document.body.appendChild(layer);
  }
  a = { key, el, layer, buddies: [], w: layer.clientWidth || 1, h: layer.clientHeight || 1, onScreen: true, restorePosition, ro: null, io: null };
  const measure = () => {
    const w = layer.clientWidth || 1;
    const h = layer.clientHeight || 1;
    if (w === a.w && h === a.h) return;
    const ow = a.w;
    a.w = w;
    a.h = h;
    for (const b of a.buddies) b._resized(ow);
  };
  if (typeof ResizeObserver === 'function') {
    a.ro = new ResizeObserver(measure);
    a.ro.observe(layer);
  } else {
    a.onResize = measure;
    window.addEventListener('resize', measure);
  }
  if (el && typeof IntersectionObserver === 'function') {
    a.io = new IntersectionObserver((list) => {
      const seen = list[list.length - 1].isIntersecting;
      if (seen !== a.onScreen) {
        a.onScreen = seen;
        sendPace();
      }
    });
    a.io.observe(layer);
  }
  a.director = makeDirector(a);
  areas.set(key, a);
  return a;
}

function closeArea(a) {
  if (a.buddies.length) return;
  if (a.ro) a.ro.disconnect();
  if (a.io) a.io.disconnect();
  if (a.onResize) window.removeEventListener('resize', a.onResize);
  a.layer.remove();
  if (a.el && a.restorePosition !== null) a.el.style.position = a.restorePosition;
  areas.delete(a.key);
}

// ---------- the mouse and touch, for every buddy ----------
const input = {
  attached: false,
  held: null, // the buddy holding the pointer (grabbed, dragged)
  heldId: null,
  noClickUntil: 0,
  userSelect: '',
};
// buddies under others come last: the whole-page layer is on top, then the newest
function byDepth() {
  const screen = all.filter((b) => b.area.key === 'screen' && b.engine);
  const rest = all.filter((b) => b.area.key !== 'screen' && b.engine);
  return [...screen.reverse(), ...rest.reverse()];
}
function local(b, e) {
  const r = b.area.layer.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}
// what the engine expects from a mouse event (in area coordinates)
function mouseEvent(b, e, extra) {
  const p = local(b, e);
  return { button: e.button < 0 ? 0 : e.button || 0, clientX: p.x, clientY: p.y, deltaY: e.deltaY || 0, preventDefault: () => e.preventDefault(), ...extra };
}
function attachInput() {
  if (input.attached) return;
  input.attached = true;
  const opts = { capture: true, passive: false };
  window.addEventListener('pointermove', onMove, opts);
  window.addEventListener('pointerdown', onDown, opts);
  window.addEventListener('pointerup', onUp, opts);
  window.addEventListener('pointercancel', onUp, opts);
  window.addEventListener('click', onClick, opts);
  window.addEventListener('contextmenu', onMenu, opts);
  window.addEventListener('touchstart', onTouch, opts);
  window.addEventListener('touchmove', onTouch, opts);
  window.addEventListener('blur', letGo);
  document.addEventListener('mouseout', onOut);
  document.addEventListener('visibilitychange', sendPace);
}
function detachInput() {
  if (!input.attached || all.length) return;
  input.attached = false;
  const opts = { capture: true, passive: false };
  window.removeEventListener('pointermove', onMove, opts);
  window.removeEventListener('pointerdown', onDown, opts);
  window.removeEventListener('pointerup', onUp, opts);
  window.removeEventListener('pointercancel', onUp, opts);
  window.removeEventListener('click', onClick, opts);
  window.removeEventListener('contextmenu', onMenu, opts);
  window.removeEventListener('touchstart', onTouch, opts);
  window.removeEventListener('touchmove', onTouch, opts);
  window.removeEventListener('blur', letGo);
  document.removeEventListener('mouseout', onOut);
  document.removeEventListener('visibilitychange', sendPace);
}
function onMove(e) {
  for (const b of byDepth()) {
    if (b === input.held || b._interactive) b._fire('mousemove', mouseEvent(b, e));
    else if (b._cursor) b._cursor(local(b, e));
  }
  if (input.held) e.preventDefault();
}
function onDown(e) {
  if (input.held) return;
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  for (const b of byDepth()) {
    const p = local(b, e);
    if (!b.visible || !b.engine.hit(p.x, p.y)) continue;
    // this one is the buddy's: the page under it hears nothing of it
    e.preventDefault();
    e.stopPropagation();
    input.held = b;
    input.heldId = e.pointerId;
    input.userSelect = document.documentElement.style.userSelect;
    document.documentElement.style.userSelect = 'none';
    if (b._cursor) b._cursor(p);
    b._fire('mousedown', mouseEvent(b, e, { button: 0 }));
    return;
  }
}
function onUp(e) {
  const b = input.held;
  if (!b || (input.heldId != null && e.pointerId !== input.heldId)) return;
  e.preventDefault();
  e.stopPropagation();
  input.held = null;
  input.heldId = null;
  input.noClickUntil = now() + 400;
  document.documentElement.style.userSelect = input.userSelect;
  b._fire('mouseup', mouseEvent(b, e, { button: 0 }));
}
// the browser's click after a buddy was clicked or thrown is not the page's
function onClick(e) {
  if (now() < input.noClickUntil) {
    e.preventDefault();
    e.stopPropagation();
    input.noClickUntil = 0;
  }
}
// a finger on a buddy doesn't scroll the page
function onTouch(e) {
  if (input.held && e.cancelable) e.preventDefault();
}
// right-click on a buddy: only when the page listens for 'menu' (else the browser's own menu)
function onMenu(e) {
  for (const b of byDepth()) {
    const p = local(b, e);
    if (!b.visible || !b.engine.hit(p.x, p.y)) continue;
    if (b._listens('menu')) b._fire('contextmenu', mouseEvent(b, e, { button: 2 }));
    return;
  }
}
function letGo() {
  const b = input.held;
  if (!b) return;
  input.held = null;
  input.heldId = null;
  document.documentElement.style.userSelect = input.userSelect;
  b._fire('mouseup', { button: 0, clientX: -1e4, clientY: -1e4, preventDefault() {} });
}
function onOut(e) {
  if (e.relatedTarget) return;
  for (const b of all) b._fire('mouseleave', {});
}

// ---------- how often they draw ----------
const pc = { drop: 0, hold: 30, upAt: 0, strainAt: 0, retry: 0, settleUntil: now() + 8000, battery: false };
const media = (q) => hasDOM && typeof matchMedia === 'function' && matchMedia(q).matches;
export const reducedMotion = () => media('(prefers-reduced-motion: reduce)');
function smallDevice() {
  if (!hasDOM) return false;
  const cores = navigator.hardwareConcurrency || 4;
  const mem = navigator.deviceMemory || 8;
  const saveData = !!(navigator.connection && navigator.connection.saveData);
  return cores <= 4 || mem <= 4 || saveData;
}
function paceFor(area) {
  const perf = config.performance;
  let base = perf === 'light' ? 1 : 0;
  if (perf === 'auto' && (smallDevice() || pc.battery || reducedMotion())) base = 1;
  const drop = perf === 'smooth' ? 0 : Math.min(pc.drop, 2 - base);
  return {
    level: base + drop,
    paused: !!(hasDOM && document.hidden) || !(area && area.onScreen),
    watch: perf !== 'smooth' && base + drop < 2, // the buddies say so when their pictures come late
  };
}
function sendPace() {
  for (const b of all) {
    const p = paceFor(b.area);
    b._level = p.level;
    if (b._pace) b._pace(p);
  }
}
function settle(ms) {
  pc.settleUntil = Math.max(pc.settleUntil, now() + ms);
}
// a buddy's pictures keep coming late: one level lighter for everyone, and back up after a while
function strained() {
  const t = now();
  if (config.performance === 'smooth' || t < pc.settleUntil) return;
  if (pc.upAt && t - pc.upAt < 45000) pc.hold = Math.min(600, pc.hold * 2);
  else if (t - pc.strainAt > 15 * 60000) pc.hold = 30;
  pc.strainAt = t;
  pc.drop = Math.min(2, pc.drop + 1);
  settle(6000);
  clearTimeout(pc.retry);
  pc.retry = setTimeout(easeUp, pc.hold * 1000);
  sendPace();
}
function easeUp() {
  if (pc.drop <= 0) return;
  pc.drop -= 1;
  pc.upAt = now();
  settle(3000);
  clearTimeout(pc.retry);
  if (pc.drop > 0) pc.retry = setTimeout(easeUp, pc.hold * 1000);
  sendPace();
}
function forgetStrain() {
  pc.drop = 0;
  pc.hold = 30;
  pc.upAt = 0;
  clearTimeout(pc.retry);
  settle(4000);
  sendPace();
}
let watching = false;
function watchDevice() {
  if (watching || !hasDOM) return;
  watching = true;
  if (typeof navigator.getBattery === 'function') {
    navigator
      .getBattery()
      .then((bat) => {
        const read = () => {
          pc.battery = !bat.charging;
          sendPace();
        };
        bat.addEventListener('chargingchange', read);
        read();
      })
      .catch(() => {});
  }
  if (typeof matchMedia === 'function') {
    const q = matchMedia('(prefers-reduced-motion: reduce)');
    if (q.addEventListener) q.addEventListener('change', sendPace);
  }
}

// ---------- characters ----------
function presetOf(id) {
  return presets().find((p) => p.id === id) || null;
}
// what the engine draws: a built-in character, a made-up one (a design) or a picture
function resolveCharacter(o) {
  if (o.picture) return { skin: 'picture', design: null, kind: 'picture' };
  const c = o.character;
  if (o.design || c === 'random' || presetOf(c)) {
    const base = presetOf(c) ? presetOf(c).design : c === 'random' ? o._random : Skins.custom.defaults();
    return { skin: 'custom', design: Skins.custom.clean({ ...base, ...(isObj(o.design) ? o.design : {}) }), kind: presetOf(c) ? c : 'custom' };
  }
  return { skin: BUILT_IN.includes(c) ? c : 'ninja', design: null, kind: BUILT_IN.includes(c) ? c : 'ninja' };
}
function pictureMeta(p) {
  if (!p) return null;
  if (typeof p === 'string') return { file: p };
  if (!isObj(p) || !p.src) return null;
  return {
    file: String(p.src),
    eyes: Array.isArray(p.eyes) ? p.eyes : undefined,
    bg: p.removeBackground == null ? undefined : !!p.removeBackground,
    flipHang: p.flip !== false,
    shatter: p.breaks !== false,
    lines: Array.isArray(p.lines) ? p.lines : undefined,
    hello: typeof p.hello === 'string' ? p.hello : undefined,
  };
}
const TYPES = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', bmp: 'image/bmp', svg: 'image/svg+xml', avif: 'image/avif' };

// ---------- one buddy ----------
let nextId = 1;
export class Buddy {
  constructor(options) {
    const o = typeof options === 'string' ? { character: options } : isObj(options) ? { ...options } : {};
    this.id = typeof o.id === 'string' && o.id ? o.id : `buddy${nextId++}`;
    this.opts = o;
    this.alive = true;
    this.visible = true;
    this.ready = false; // has dropped in
    this.pos = null; // where it is, for the other buddies (area coordinates)
    this.posT = 0;
    this._queue = [];
    this._listeners = new Map();
    this._on = {};
    this._store = new Map();
    this._interactive = false;
    if (!hasDOM) {
      console.warn('Danglets: buddies need a browser page (this looks like a server).');
      this.alive = false;
      return;
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => this._start(), { once: true });
    else this._start();
  }

  _start() {
    if (!this.alive) return;
    const o = this.opts;
    let key;
    try {
      key = findArea(o.area);
    } catch (err) {
      console.error(err.message);
      this.alive = false;
      return;
    }
    this.area = openArea(key, o.zIndex);
    // characters that come without a choice: one the area doesn't have yet
    if (!o.character && !o.design && !o.picture) {
      const taken = new Set(this.area.buddies.map((b) => b.opts.character));
      o.character = BUILT_IN.find((c) => !taken.has(c)) || pickOne(BUILT_IN);
    }
    if (o.character === 'random' && !o._random) o._random = Skins.custom.random();
    if (!o.behavior && reducedMotion()) o.behavior = 'stay';
    this.anchorX = this._resolveX(o.x);
    this._frac = this.anchorX / Math.max(1, this.area.w);
    const cv = document.createElement('canvas');
    cv.setAttribute('data-danglets-buddy', this.id);
    Object.assign(cv.style, { position: 'absolute', left: '0', top: '0', width: '100%', height: '100%', pointerEvents: 'none', display: 'block' });
    this.canvas = cv;
    this.area.layer.appendChild(cv);
    this.area.buddies.push(this);
    all.push(this);
    attachInput();
    watchDevice();
    this.text = this._text();
    this._level = paceFor(this.area).level;
    this.player = makePlayer(o.sounds);
    this.engine = createEngine(this._host(), cv, this.player);
    if (this.area.buddies.length > 1) this.area.director.welcome(this);
    startTicking();
  }

  // ----- what the engine sees of the page -----
  _host() {
    const b = this;
    return {
      get text() {
        return b.text;
      },
      width: () => b.area.w,
      height: () => b.area.h,
      // sharp, but not costly: lighter settings draw at a lower resolution (memory and work go with it)
      dpr: () => Math.min(window.devicePixelRatio || 1, config.maxPixelRatio, b._level >= 1 ? 1.5 : 4),
      onResize: (cb) => {
        b._resize = cb;
      },
      store: { getItem: (k) => (b._store.has(k) ? b._store.get(k) : null), setItem: (k, v) => b._store.set(k, String(v)) },
      init: () => Promise.resolve({ settings: b._settings(), geometry: b._geometry(), updated: null }),
      setInteractive: (on) => {
        b._interactive = on;
        b.canvas.style.pointerEvents = on ? 'auto' : 'none';
        b.canvas.style.touchAction = on ? 'none' : '';
      },
      setCursor: (c) => {
        b.canvas.style.cursor = c;
      },
      onCursor: (cb) => {
        b._cursor = cb;
      },
      listen: (type, fn) => {
        b._on[type] = fn;
      },
      fire: (type, ev) => b._fire(type, ev),
      saveAnchor: (x) => {
        b.anchorX = x;
        b._frac = x / Math.max(1, b.area.w);
      },
      moveTo: (x) => {
        b.anchorX = x;
        b._frac = x / Math.max(1, b.area.w);
        return Promise.resolve(b._geometry());
      },
      hop: () => Promise.resolve(null),
      hidden: () => {
        b.visible = false;
        b.ready = false;
        b._emit('hide');
      },
      quit: () => b._destroy(),
      openMenu: () => b._emit('menu', b.pos && b.pos.head ? { x: b.pos.head.x, y: b.pos.head.y } : {}),
      event: (name, detail) => b._event(name, detail),
      report: (info) => b._report(info),
      strain: strained,
      onSettings: (cb) => {
        b._apply = cb;
      },
      onGeometry: (cb) => {
        b._geo = cb;
      },
      onPace: (cb) => {
        b._pace = cb;
      },
      onCommand: (cb) => {
        b._cmd = cb;
      },
      getPicture: async () => {
        const meta = pictureMeta(b.opts.picture);
        if (!meta) return null;
        const res = await fetch(meta.file);
        if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
        const bytes = new Uint8Array(await res.arrayBuffer());
        const ext = (meta.file.split('?')[0].split('.').pop() || '').toLowerCase();
        const type = (res.headers.get('content-type') || '').split(';')[0] || TYPES[ext] || 'image/png';
        return { meta, bytes, type };
      },
    };
  }
  _fire(type, ev) {
    const fn = this._on[type];
    if (fn) fn(ev);
  }
  // its language, with its own lines over it: a list (what it says when clicked) or a language pack
  _text() {
    const lang = getLanguage(this.opts.language);
    let own = this.opts.lines;
    if (Array.isArray(own) || typeof own === 'string') {
      const list = [].concat(own).map(String).filter(Boolean);
      const keys = ['any', 'hang', 'ground', ...BUILT_IN, 'picture', 'custom'];
      own = list.length ? { lines: Object.fromEntries(keys.map((k) => [k, list])) } : null;
    }
    return isObj(own) ? merge(lang, own) : lang;
  }
  _resolveX(x) {
    const w = this.area.w;
    if (Number.isFinite(x)) return x;
    if (typeof x === 'string') {
      const s = x.trim().toLowerCase();
      if (s.endsWith('%') && Number.isFinite(parseFloat(s))) return (w * parseFloat(s)) / 100;
      if (s.endsWith('px') && Number.isFinite(parseFloat(s))) return parseFloat(s);
      if (s === 'left') return w * 0.15;
      if (s === 'center' || s === 'middle') return w * 0.5;
      if (s === 'right') return w * 0.85;
      if (s === 'random') return w * rand(0.1, 0.9);
    }
    // a free spot: as far as it gets from the others in this area
    const others = this.area.buddies.map((b) => b._frac);
    const spot = SPOTS.find((f) => others.every((g) => Math.abs(f - g) > 0.12)) ?? rand(0.1, 0.9);
    return w * spot;
  }
  _scale() {
    const s = this.opts.size;
    if (Number(s) > 0) return clamp(Number(s) / BODY_HEIGHT, 0.25, 5);
    if (SIZES[s]) return SIZES[s];
    // no size given: smaller in a small area (or on a phone)
    return this.area.h < 360 || this.area.w < 480 ? SIZES.small : SIZES.medium;
  }
  _settings() {
    const o = this.opts;
    const c = resolveCharacter(o);
    const pace = paceFor(this.area);
    this.kind = c.kind;
    this._level = pace.level;
    return {
      id: this.id,
      skin: c.skin,
      design: c.design,
      picture: pictureMeta(o.picture),
      scale: this._scale(),
      behavior: BEHAVIORS.includes(o.behavior) ? o.behavior : 'hang',
      name: typeof o.name === 'string' ? o.name : '',
      muted: !!o.muted,
      volume: Math.round(clamp(Number.isFinite(o.volume) ? o.volume : 0.8, 0, 1) * 100),
      wander: false,
      chatty: o.chatty !== false,
      pace,
      text: this.text,
      hello: o.hello,
    };
  }
  _geometry() {
    const top = Math.max(0, Number(this.opts.top) || 0);
    const bottom = Math.max(0, Number(this.opts.bottom) || 0);
    const h = Math.max(60, this.area.h - top - bottom);
    return { winX: 0, winY: 0, areas: [{ x: 0, y: top, w: this.area.w, h }], neighbors: { left: false, right: false }, screens: 1, anchor: this.anchorX, hz: null };
  }
  // the area changed size: the canvas follows, and the buddy keeps its place across (as a fraction):
  // all of it moves at once, so nothing gets flung
  _resized(oldW) {
    if (!this.engine) return;
    if (this._resize) this._resize();
    let shift = 0;
    if (Math.abs(this.area.w - oldW) > 0.5 && oldW > 1) {
      const x = this.pos && this.pos.body && this.visible ? this.pos.body.x : this.anchorX;
      shift = (x * this.area.w) / oldW - x;
      this.anchorX = this._frac * this.area.w;
    }
    if (this._geo) this._geo(this._geometry(), shift);
  }
  // settings changed: tell the engine
  _refresh() {
    if (!this.engine || !this._apply) return;
    this.text = this._text();
    this._apply(this._settings());
  }
  _report(info) {
    this.pos = info;
    this.posT = now();
    if (!this.ready && ['live', 'ground', 'wall'].includes(info.mode)) {
      this.ready = true;
      this.visible = true;
      // what the page asked for before the buddy was there: after its hello
      const wait = this.opts.hello === false ? 300 : 2600;
      setTimeout(() => {
        const q = this._queue.splice(0);
        for (const cmd of q) this._send(cmd);
      }, wait);
      this._emit('ready');
    }
    if (this.area) checkBump(this);
  }
  _event(name, detail) {
    if (name === 'poked') {
      this.area.director.poked(this);
      this._emit('poke');
      return;
    }
    if (name === 'done' && detail && detail.id) doneReminder(detail.id, this);
    if (name === 'remind' && detail) announce(detail.title);
    this._emit(name, detail);
  }
  _send(cmd) {
    if (this._cmd) this._cmd(cmd);
  }
  _whenReady(cmd) {
    if (!this.alive) return;
    if (this.ready && this._cmd) this._send(cmd);
    else this._queue.push(cmd);
  }
  _listens(name) {
    const mine = this._listeners.get(name);
    const theirs = globalListeners.get(name);
    return !!((mine && mine.size) || (theirs && theirs.size));
  }
  _emit(name, detail = {}) {
    const set = this._listeners.get(name);
    if (set) for (const fn of [...set]) safe(fn, detail, this);
    emitGlobal(name, detail, this);
  }
  _destroy() {
    if (!this.alive && !this.engine) return;
    this.alive = false;
    this.visible = false;
    if (this.engine) this.engine.stop();
    if (this.player) this.player.dispose();
    if (input.held === this) letGo();
    if (this.canvas) this.canvas.remove();
    for (const r of [...reminders.values()]) if (r.buddy === this) reminders.delete(r.id);
    const i = all.indexOf(this);
    if (i >= 0) all.splice(i, 1);
    if (this.area) {
      const j = this.area.buddies.indexOf(this);
      if (j >= 0) this.area.buddies.splice(j, 1);
      closeArea(this.area);
    }
    this.engine = null;
    detachInput();
    this._emit('remove');
    this._listeners.clear();
  }

  // ----- for the page -----
  get element() {
    return this.canvas || null;
  }
  get options() {
    return { ...this.opts };
  }
  get state() {
    return this.engine ? this.engine.debug.state() : null;
  }
  say(text, seconds) {
    this._whenReady({ type: 'say', text: String(text ?? ''), dur: seconds });
    return this;
  }
  do(action) {
    if (!ACTIONS.includes(action)) throw new Error(`Danglets: unknown action "${action}". Actions: ${ACTIONS.join(', ')}`);
    this._whenReady({ type: 'act', action });
    return this;
  }
  remind(what) {
    return addReminder(this, what);
  }
  set(patch = {}) {
    if (!isObj(patch)) return this;
    const o = this.opts;
    const before = { x: o.x, sounds: o.sounds };
    Object.assign(o, patch);
    if ('character' in patch && patch.character === 'random') o._random = Skins.custom.random();
    if ('character' in patch && !('design' in patch)) delete o.design;
    if ('character' in patch || 'design' in patch) delete o.picture;
    if ('picture' in patch && patch.picture) {
      delete o.design;
    }
    if (!this.engine) return this;
    if ('sounds' in patch && patch.sounds !== before.sounds) this.player.setOwn(patch.sounds);
    this._refresh();
    if ('x' in patch) {
      this.anchorX = this._resolveX(patch.x);
      this._frac = this.anchorX / Math.max(1, this.area.w);
      this._send({ type: 'reposition', anchorX: this.anchorX });
    }
    if ('top' in patch || 'bottom' in patch) this._geo(this._geometry(), false);
    return this;
  }
  hide() {
    if (this.engine) this._send({ type: 'hide' });
    return this;
  }
  show() {
    if (this.engine && !this.visible) {
      this.visible = true;
      this._send({ type: 'drop' });
    }
    return this;
  }
  remove(opts = {}) {
    if (!this.engine) {
      this.alive = false;
      return;
    }
    if (opts.now || !this.visible) {
      this._destroy();
      return;
    }
    if (config.talk && this.opts.chatty !== false) this.area.director.farewell(this);
    this._send({ type: 'quit' });
    // in case it can't zip away (hidden tab: no frames), it goes anyway
    setTimeout(() => this._destroy(), 4000);
  }
  on(name, fn) {
    if (!this._listeners.has(name)) this._listeners.set(name, new Set());
    this._listeners.get(name).add(fn);
    return this;
  }
  off(name, fn) {
    const set = this._listeners.get(name);
    if (set) set.delete(fn);
    return this;
  }
}

export function removeAll(opts) {
  for (const b of all.slice()) b.remove(opts);
}

// ---------- buddies together ----------
const nameOf = (b) => (b.opts.name && String(b.opts.name).trim()) || (b.text.names && b.text.names[b.kind]) || 'buddy';
function makeDirector(area) {
  const d = {
    busyUntil: 0,
    scriptUntil: 0,
    nextChat: now() + rand(25, 50) * 1000,
    nextTogether: now() + rand(3, 5) * 60000,
    pairT: new Map(),
    worryT: 0,
    pokeT: 0,
    lastMode: new Map(),
    pending: [],
    convo: 0,
    lastChat: null,
    on: () => config.talk,
    visible: () => area.buddies.filter((b) => b.alive && b.visible && b.engine),
    // there and free to talk
    free(b) {
      return !!(b && b.alive && b.visible && b.opts.chatty !== false && b.pos && b.pos.head && b.pos.idle && now() - b.posT < 2000);
    },
    // a little script: lines of [who, text, action?]; cast[0] speaks first
    play(script, cast, { force = false } = {}) {
      const id = ++d.convo;
      const names = cast.map(nameOf);
      const fill = (s) => s.replace(/\{a\}/g, names[0] || 'buddy').replace(/\{b\}/g, names[1] || 'buddy');
      let t = 0;
      for (const [who, text, action] of script) {
        const line = fill(String(text));
        const dur = Math.min(4.2, Math.max(2, 1.4 + line.length * 0.045));
        setTimeout(() => {
          if (id !== d.convo) return;
          const sp = cast[who];
          if (!sp || !(force ? sp.alive && sp.pos : d.free(sp))) {
            d.convo++;
            d.busyUntil = now() + 4000;
            return;
          }
          const other = cast.find((c, i) => i !== who && c.pos && c.pos.head);
          sp._send({ type: 'chat', text: line, at: other ? other.pos.head : null, dur, action: action || null });
          for (const c of cast) if (c !== sp && sp.pos && sp.pos.head) c._send({ type: 'look', at: sp.pos.head, dur: dur + 0.3 });
        }, t);
        t += dur * 1000 + 450;
      }
      d.scriptUntil = now() + t;
      d.busyUntil = now() + t + 2500;
    },
    poked(b) {
      if (!d.on() || now() - d.pokeT < 25000 || Math.random() > 0.35) return;
      const other = d.visible().find((o) => o !== b && d.free(o));
      if (!other || !b.pos || !b.pos.head) return;
      d.pokeT = now();
      setTimeout(() => {
        if (!d.free(other) || !b.pos) return;
        const text = pickOne(other.text.pokeWatch).replace(/\{b\}/g, nameOf(b));
        other._send({ type: 'chat', text, at: b.pos.head, dur: 2.4 });
      }, 1300);
    },
    afterBump(hit, mover) {
      if (d.pending.some((p) => p.kind === 'bump')) return;
      d.pending.push({ kind: 'bump', hit, mover, at: now() + 2500, until: now() + 12000 });
    },
    welcome(b) {
      d.pending.push({ kind: 'welcome', b, at: now() + 3800 });
    },
    farewell(b) {
      const others = d.visible().filter((o) => o !== b && o.pos && o.pos.head);
      if (!b.pos || !others.length) return;
      d.convo++;
      d.play(b.text.farewell, [b, others[0]], { force: true });
    },
    tick() {
      const t = now();
      const vis = d.visible();
      for (const p of d.pending.slice()) {
        if (t < p.at) continue;
        if (p.kind === 'bump') {
          if (!p.hit.alive || !p.mover.alive || t > p.until || !d.on()) d.pending.splice(d.pending.indexOf(p), 1);
          else if (d.free(p.hit) && d.free(p.mover) && t >= d.scriptUntil) {
            d.pending.splice(d.pending.indexOf(p), 1);
            d.play(pickOne(p.hit.text.bumpTalk), [p.hit, p.mover]);
          }
          continue;
        }
        if (t < d.scriptUntil) {
          p.at = d.scriptUntil + 400;
          continue;
        }
        d.pending.splice(d.pending.indexOf(p), 1);
        if (!d.on()) continue;
        const nb = p.b;
        const other = vis.find((o) => o !== nb && d.free(o)) || vis.find((o) => o !== nb && o.pos && o.pos.head);
        if (nb.alive && other && nb.pos && nb.pos.head) d.play(nb.text.welcome, [nb, other], { force: true });
      }
      // somebody is thrown around: another one worries (not too often)
      for (const b of vis) {
        const mode = b.pos && b.pos.mode;
        const was = d.lastMode.get(b);
        d.lastMode.set(b, mode);
        if (mode === 'flying' && was !== 'flying' && t - d.worryT > 40000 && d.on()) {
          const other = vis.find((o) => o !== b && d.free(o));
          if (other && b.pos.head) {
            d.worryT = t;
            other._send({ type: 'chat', text: pickOne(other.text.worry).replace(/\{b\}/g, nameOf(b)), at: b.pos.head, dur: 2.4, expr: 'surprised' });
          }
        }
      }
      if (!d.on() || t < d.busyUntil) return;
      const free = vis.filter((b) => d.free(b));
      if (free.length < 2) return;
      // two buddies close together say hi
      for (let i = 0; i < free.length; i++) {
        for (let j = i + 1; j < free.length; j++) {
          const a = free[i];
          const c = free[j];
          const dist = Math.hypot(a.pos.head.x - c.pos.head.x, a.pos.head.y - c.pos.head.y);
          const near = Math.max(170, ((a.pos.r || 40) + (c.pos.r || 40)) * 1.8);
          const last = (d.pairT.get(a) || new Map()).get(c) || 0;
          if (dist < near && t - last > 90000) {
            if (!d.pairT.has(a)) d.pairT.set(a, new Map());
            d.pairT.get(a).set(c, t);
            const cast = Math.random() < 0.5 ? [a, c] : [c, a];
            d.play(pickOne(cast[0].text.near), cast);
            return;
          }
        }
      }
      // everybody does something together, now and then
      if (t > d.nextTogether) {
        d.nextTogether = t + rand(5, 10) * 60000;
        const caller = pickOne(free);
        const move = pickOne(caller.text.together);
        caller._send({ type: 'chat', text: move.call, at: null, dur: 2.2 });
        setTimeout(() => {
          for (const b of d.visible()) if (d.free(b) || b === caller) b._send({ type: 'act', action: move.action });
        }, 900);
        setTimeout(() => {
          const other = d.visible().find((b) => b !== caller && d.free(b));
          if (other) other._send({ type: 'chat', text: move.after, at: caller.pos && caller.pos.head, dur: 2 });
        }, 3200);
        d.busyUntil = t + 6000;
        return;
      }
      // a little chat
      if (t > d.nextChat) {
        d.nextChat = t + rand(60, 150) * 1000;
        const a = pickOne(free);
        const c = pickOne(free.filter((b) => b !== a));
        const T = a.text;
        const about = T.about[c.kind] || (presetOf(c.kind) ? T.about.custom : null);
        const named = !!c.opts.name;
        let script;
        for (let i = 0; i < 5; i++) {
          const r = Math.random();
          script = named && r < 0.4 ? pickOne(T.named) : about && r < 0.6 ? about : pickOne(T.chats);
          if (script !== d.lastChat) break;
        }
        d.lastChat = script;
        d.play(script, [a, c]);
      }
    },
  };
  return d;
}

// ---------- buddies crashing into each other ----------
// A buddy that flies (thrown, or swung hard) reports where it is many times a second. When its body
// passes through another buddy in the same area, that one gets knocked and the flying one bounces off.
const MOVERS = ['flying', 'held', 'live'];
const KNOCKABLE = ['live', 'ground', 'wall', 'hop', 'landed', 'flying', 'broken'];
const bumpT = new WeakMap();
function segDist(p, a, c) {
  const dx = c.x - a.x;
  const dy = c.y - a.y;
  const k = dx || dy ? Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy))) : 0;
  return Math.hypot(p.x - (a.x + dx * k), p.y - (a.y + dy * k));
}
function checkBump(b) {
  const p = b.pos;
  const prev = b._lastBody;
  b._lastBody = p.body;
  if (!p.body || !p.v || !MOVERS.includes(p.mode)) return;
  const speed = Math.hypot(p.v.x, p.v.y);
  if (speed < (p.mode === 'live' ? 1100 : 650)) return;
  const from = prev && Math.hypot(prev.x - p.body.x, prev.y - p.body.y) < 400 ? prev : p.body;
  for (const o of b.area.buddies) {
    const q = o.pos;
    if (o === b || !q || !q.body || !KNOCKABLE.includes(q.mode) || !o.visible || now() - o.posT > 1500) continue;
    if (segDist(q.body, from, p.body) > ((p.r || 40) + (q.r || 40)) * 0.8) continue;
    if (!bumpT.has(b)) bumpT.set(b, new WeakMap());
    if (now() - (bumpT.get(b).get(o) || 0) < 1500) continue;
    bumpT.get(b).set(o, now());
    if (!bumpT.has(o)) bumpT.set(o, new WeakMap());
    bumpT.get(o).set(b, now());
    const hard = speed > 1500;
    o._send({ type: 'bump', vx: p.v.x, vy: p.v.y, hard, at: p.body });
    b._send({ type: 'bumped', hard, at: q.body });
    b.area.director.afterBump(o, b);
  }
}

// ---------- reminders ----------
const GRACE = 15 * 60000; // a repeating one missed by more than this (computer asleep) waits for the next time
const DAYS = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 };
const reminders = new Map();
let remSeq = 0;
function dayList(repeat) {
  if (!Array.isArray(repeat)) return null;
  const out = repeat
    .map((d) => (typeof d === 'number' ? d : DAYS[String(d).slice(0, 3).toLowerCase()]))
    .filter((d) => Number.isInteger(d) && d >= 0 && d <= 6);
  return out.length ? [...new Set(out)] : null;
}
function onDay(r, wd) {
  if (r.days) return r.days.includes(wd);
  if (r.repeat === 'weekdays') return wd >= 1 && wd <= 5;
  if (r.repeat === 'weekends') return wd === 0 || wd === 6;
  return true; // once, daily
}
// the next time a "HH:MM" reminder is due, after t
function nextAt(r, t) {
  for (let k = 0; k < 8; k++) {
    const d = new Date(t);
    d.setDate(d.getDate() + k);
    d.setHours(r.h, r.m, 0, 0);
    if (d.getTime() > t && onDay(r, d.getDay())) return d.getTime();
  }
  return null;
}
const clock = (t) => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

function addReminder(buddy, what) {
  const spec = typeof what === 'string' ? { text: what } : isObj(what) ? what : {};
  const t = now();
  const r = {
    id: typeof spec.id === 'string' && spec.id ? spec.id : `reminder${++remSeq}`,
    buddy,
    kind: ['water', 'break'].includes(spec.kind) ? spec.kind : 'custom',
    text: String(spec.text ?? '').trim().slice(0, 80),
    icon: typeof spec.icon === 'string' ? spec.icon : '⏰',
    sub: typeof spec.sub === 'string' ? spec.sub.slice(0, 80) : null,
    stay: Number(spec.stay) > 0 ? Math.min(600, Number(spec.stay)) : 300,
    notify: spec.notify !== false,
    onDone: typeof spec.onDone === 'function' ? spec.onDone : null,
    repeat: 'once',
    days: dayList(spec.repeat),
    every: 0,
    next: t,
  };
  if (r.days) r.repeat = 'days';
  else if (['once', 'daily', 'weekdays', 'weekends'].includes(spec.repeat)) r.repeat = spec.repeat;
  const at = spec.at;
  if (Number(spec.every) > 0) {
    r.every = Number(spec.every) * 60000;
    r.repeat = 'every';
    r.next = t + r.every;
  } else if (Number(spec.in) >= 0 && spec.in != null) {
    r.next = t + Number(spec.in) * 60000;
    r.repeat = 'once';
  } else if (typeof at === 'string' && /^\d{1,2}:\d{2}$/.test(at.trim())) {
    const [h, m] = at.trim().split(':').map(Number);
    if (h > 23 || m > 59) throw new Error(`Danglets: "${at}" is not a time of day.`);
    Object.assign(r, { h, m });
    r.next = nextAt(r, t);
  } else if (at instanceof Date || Number.isFinite(at) || (typeof at === 'string' && at.trim())) {
    const when = at instanceof Date ? at.getTime() : Number.isFinite(at) ? at : Date.parse(at);
    if (!Number.isFinite(when)) throw new Error(`Danglets: could not read the time "${at}".`);
    r.next = when;
    r.repeat = 'once';
  }
  if (r.next == null) throw new Error('Danglets: that reminder never comes (no day matches).');
  if (r.repeat !== 'once' && r.repeat !== 'every' && r.h == null) throw new Error('Danglets: a repeating reminder needs a time of day, like at: "09:30".');
  reminders.set(r.id, r);
  startTicking();
  return {
    id: r.id,
    get next() {
      return reminders.has(r.id) ? new Date(r.next) : null;
    },
    cancel() {
      reminders.delete(r.id);
      for (const b of all) b._send({ type: 'unremind', id: r.id });
    },
  };
}
export function remindAny(what) {
  return addReminder(null, what);
}
export function cancelReminders() {
  for (const id of [...reminders.keys()]) reminders.delete(id);
  for (const b of all) b._send({ type: 'unremind' });
}
// the buddy that shows a reminder: its own, else the first one on the page
function holderOf(r) {
  if (r.buddy && r.buddy.alive && r.buddy.visible && r.buddy.engine) return r.buddy;
  if (r.buddy && r.buddy.alive) return null;
  return all.find((b) => b.alive && b.visible && b.engine) || null;
}
const done = new Map(); // reminder id → onDone, while its sign is up
function fire(r, due) {
  const b = holderOf(r);
  const T = b ? b.text : getLanguage();
  const late = now() - due > 2 * 60000;
  const title = r.text ? `${r.icon ? `${r.icon} ` : ''}${r.text}` : null;
  const sub = r.sub || (late ? T.remindLate.replace(/\{time\}/g, clock(due)) : null);
  let shown = false;
  if (b) {
    b._whenReady({ type: 'remind', kind: r.kind, title, sub, life: r.stay, id: r.id });
    shown = true;
  }
  if ((!b || document.hidden) && r.notify && notify(r.id, title || pickOne(T.remind[r.kind].titles), late ? T.remindLate.replace(/\{time\}/g, clock(due)).split(' · ')[0] : T.notifyBody)) shown = true;
  if (shown && r.onDone) done.set(r.id, r.onDone);
  if (shown) emitGlobal('due', { id: r.id, title, text: r.text }, b);
  return shown;
}
function doneReminder(id, b) {
  const fn = done.get(id);
  done.delete(id);
  if (fn) safe(fn, { id }, b);
}
function checkReminders() {
  const t = now();
  for (const r of [...reminders.values()]) {
    if (t < r.next) continue;
    if (r.repeat !== 'once' && r.repeat !== 'every' && t - r.next > GRACE) {
      r.next = nextAt(r, t); // missed long ago: wait for the next time
      continue;
    }
    if (!fire(r, r.next)) continue; // nobody to show it: try again soon
    if (r.repeat === 'once') reminders.delete(r.id);
    else if (r.repeat === 'every') r.next = Math.max(r.next + r.every, t + 1000);
    else r.next = nextAt(r, t + 1000);
  }
}

// ---------- notifications (only with your visitor's permission) ----------
export function askToNotify() {
  if (!hasDOM || typeof Notification === 'undefined') return Promise.resolve('unsupported');
  if (Notification.permission !== 'default') return Promise.resolve(Notification.permission);
  try {
    const p = Notification.requestPermission();
    return p && typeof p.then === 'function' ? p : Promise.resolve(Notification.permission);
  } catch {
    return Promise.resolve('unsupported');
  }
}
function notify(tag, title, body) {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return false;
  try {
    const n = new Notification(title, { body, tag, icon: config.notifyIcon || undefined });
    n.onclick = () => {
      window.focus();
      n.close();
    };
    return true;
  } catch {
    return false; // phones want a service worker for this
  }
}

// a reminder is read out by screen readers too
let live = null;
function announce(text) {
  if (!hasDOM || !text) return;
  if (!live) {
    live = document.createElement('div');
    live.setAttribute('aria-live', 'polite');
    live.setAttribute('data-danglets-live', '');
    Object.assign(live.style, { position: 'fixed', width: '1px', height: '1px', overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap', left: '0', top: '0' });
    document.body.appendChild(live);
  }
  live.textContent = '';
  setTimeout(() => {
    if (live) live.textContent = String(text);
  }, 50);
}

// ---------- one clock for the chats and the reminders ----------
let ticker = 0;
function startTicking() {
  if (ticker) return;
  ticker = setInterval(() => {
    checkReminders();
    for (const a of areas.values()) if (a.buddies.length > 1) a.director.tick();
    if (!all.length && !reminders.size) {
      clearInterval(ticker);
      ticker = 0;
    }
  }, 1000);
  if (ticker && typeof ticker.unref === 'function') ticker.unref(); // (tests in Node: don't hold the process open)
}
