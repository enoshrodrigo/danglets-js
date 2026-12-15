/* Danglets — developed by Enosh Rodrigo (https://github.com/enoshrodrigo)
 *
 * Sounds. The built-in ones are made on the fly (no audio files). Any of them can be swapped for a
 * file of your own, for every buddy (Danglets.setSound) or for one (the buddy's `sounds` option).
 * One audio system serves every buddy on the page; each buddy has its own volume.
 * Browsers let a page make sounds only after the visitor has clicked, tapped or typed on it, so
 * until then the buddies are quiet (nothing is queued up for later).
 */

// the sounds there are: what the engine plays, and when
export const SOUND_NAMES = [
  'thwip', // shooting a web (dropping in, climbing)
  'boing', // grabbed, bumped
  'pop', // poked, a reminder ticked off
  'zip', // zipping up the web (leaving)
  'snap', // the web snaps (thrown hard)
  'thud', // hitting the floor or a side
  'chime', // a reminder
  'crash', // the robot falling to pieces
  'shatter', // a picture breaking
  'clink', // a part landing, or clicking back into place
  'whirr', // the parts pulling back together
  'powerUp', // back in one piece
];

let ac = null;
let master = null;
let noiseBuf = null;
let out = null; // where the sound being made now goes (the buddy's own volume)
let allMuted = false;
let allVolume = 0.8;

// ---------- has the visitor done something yet? ----------
let heard = false;
const WAKE_EVENTS = ['pointerdown', 'pointerup', 'keydown', 'touchend'];
function onActive() {
  heard = true;
  for (const e of WAKE_EVENTS) window.removeEventListener(e, onActive, true);
  if (ac && ac.state === 'suspended') ac.resume().catch(() => {});
}
if (typeof window !== 'undefined') for (const e of WAKE_EVENTS) window.addEventListener(e, onActive, true);
function mayPlay() {
  if (heard) return true;
  const ua = typeof navigator !== 'undefined' && navigator.userActivation;
  if (ua && ua.hasBeenActive) heard = true;
  return heard;
}

function audio() {
  if (!ac) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ac = new AC();
    master = ac.createGain();
    master.gain.value = 0.44 * allVolume;
    master.connect(ac.destination);
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ac.state === 'suspended') ac.resume().catch(() => {});
  return ac;
}

// ---------- the built-in sounds ----------
function env(g, t, peak, attack, decay) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
}
function noise(a, t, dur) {
  const s = a.createBufferSource();
  s.buffer = noiseBuf;
  s.start(t, Math.random() * 0.5);
  s.stop(t + dur);
  return s;
}
function tone(a, type, t, f0, f1, dur) {
  const o = a.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  o.start(t);
  o.stop(t + dur + 0.05);
  return o;
}

const SYNTH = {
  thwip(a) {
    const t = a.currentTime;
    const bp = a.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 5;
    bp.frequency.setValueAtTime(5200, t);
    bp.frequency.exponentialRampToValueAtTime(900, t + 0.18);
    const g = a.createGain();
    env(g, t, 0.9, 0.008, 0.19);
    noise(a, t, 0.22).connect(bp).connect(g).connect(out);
    const g2 = a.createGain();
    env(g2, t, 0.18, 0.005, 0.12);
    tone(a, 'triangle', t, 1900, 420, 0.13).connect(g2).connect(out);
  },
  boing(a, strength = 0.7) {
    const t = a.currentTime;
    const o = tone(a, 'sine', t, 150, 330, 0.45);
    const lfo = a.createOscillator();
    lfo.frequency.value = 18;
    const depth = a.createGain();
    depth.gain.setValueAtTime(70, t);
    depth.gain.exponentialRampToValueAtTime(2, t + 0.45);
    lfo.connect(depth).connect(o.frequency);
    lfo.start(t);
    lfo.stop(t + 0.5);
    const g = a.createGain();
    env(g, t, 0.7 * strength, 0.012, 0.45);
    o.connect(g).connect(out);
  },
  pop(a) {
    const t = a.currentTime;
    const g = a.createGain();
    env(g, t, 0.5, 0.004, 0.09);
    tone(a, 'sine', t, 720, 260, 0.09).connect(g).connect(out);
  },
  zip(a) {
    const t = a.currentTime;
    const bp = a.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 4;
    bp.frequency.setValueAtTime(600, t);
    bp.frequency.exponentialRampToValueAtTime(3800, t + 0.35);
    const trem = a.createGain();
    trem.gain.value = 0.5;
    const lfo = a.createOscillator();
    lfo.type = 'square';
    lfo.frequency.value = 38;
    const depth = a.createGain();
    depth.gain.value = 0.5;
    lfo.connect(depth).connect(trem.gain);
    lfo.start(t);
    lfo.stop(t + 0.4);
    const g = a.createGain();
    env(g, t, 0.5, 0.04, 0.34);
    noise(a, t, 0.4).connect(bp).connect(trem).connect(g).connect(out);
  },
  snap(a) {
    const t = a.currentTime;
    const hp = a.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 2500;
    const g = a.createGain();
    env(g, t, 0.9, 0.002, 0.05);
    noise(a, t, 0.06).connect(hp).connect(g).connect(out);
    const lp = a.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1600;
    const g2 = a.createGain();
    env(g2, t, 0.35, 0.003, 0.3);
    tone(a, 'sawtooth', t, 340, 70, 0.3).connect(lp).connect(g2).connect(out);
  },
  thud(a, strength = 0.6) {
    const t = a.currentTime;
    const g = a.createGain();
    env(g, t, 0.9 * strength, 0.004, 0.18);
    tone(a, 'sine', t, 150, 45, 0.18).connect(g).connect(out);
    const lp = a.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 700;
    const g2 = a.createGain();
    env(g2, t, 0.4 * strength, 0.002, 0.07);
    noise(a, t, 0.08).connect(lp).connect(g2).connect(out);
  },
  chime(a) {
    const t = a.currentTime;
    [[1046.5, 0], [1318.5, 0.14], [1568, 0.28]].forEach(([f, d]) => {
      const g = a.createGain();
      env(g, t + d, 0.28, 0.01, 0.55);
      tone(a, 'triangle', t + d, f, 0, 0.6).connect(g).connect(out);
    });
  },
  crash(a) {
    const t = a.currentTime;
    const g0 = a.createGain();
    env(g0, t, 0.9, 0.003, 0.24);
    tone(a, 'sine', t, 150, 40, 0.24).connect(g0).connect(out);
    for (let i = 0; i < 7; i++) {
      const d = t + i * 0.045 + Math.random() * 0.03;
      const f = 900 + Math.random() * 1700;
      for (const [mul, amp] of [[1, 0.2], [2.76, 0.1], [5.4, 0.05]]) {
        const g = a.createGain();
        env(g, d, amp, 0.002, 0.1 + Math.random() * 0.12);
        tone(a, 'sine', d, f * mul, 0, 0.26).connect(g).connect(out);
      }
      const bp = a.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 3000 + Math.random() * 3000;
      bp.Q.value = 2;
      const gn = a.createGain();
      env(gn, d, 0.22, 0.001, 0.04);
      noise(a, d, 0.06).connect(bp).connect(gn).connect(out);
    }
  },
  shatter(a) {
    const t = a.currentTime;
    const hp = a.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1800;
    const g0 = a.createGain();
    env(g0, t, 0.5, 0.001, 0.18);
    noise(a, t, 0.22).connect(hp).connect(g0).connect(out);
    const g1 = a.createGain();
    env(g1, t, 0.45, 0.003, 0.12);
    tone(a, 'sine', t, 120, 50, 0.14).connect(g1).connect(out);
    for (let i = 0; i < 10; i++) {
      const d = t + 0.03 + i * 0.05 + Math.random() * 0.05;
      const f = 2600 + Math.random() * 2800;
      for (const [mul, amp] of [[1, 0.1], [2.3, 0.05]]) {
        const g = a.createGain();
        env(g, d, amp * (1 - i * 0.06), 0.001, 0.05 + Math.random() * 0.08);
        tone(a, 'sine', d, f * mul, 0, 0.16).connect(g).connect(out);
      }
    }
  },
  clink(a, pitch = 1, strength = 0.6) {
    const t = a.currentTime;
    const f = 1300 * pitch;
    for (const [mul, amp, dec] of [[1, 0.3, 0.16], [2.76, 0.14, 0.09], [5.4, 0.06, 0.05]]) {
      const g = a.createGain();
      env(g, t, amp * strength, 0.002, dec);
      tone(a, 'sine', t, f * mul, 0, dec + 0.02).connect(g).connect(out);
    }
  },
  whirr(a, dur = 1.3) {
    const t = a.currentTime;
    const o = tone(a, 'sawtooth', t, 80, 240, dur);
    const lp = a.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(350, t);
    lp.frequency.exponentialRampToValueAtTime(1600, t + dur);
    const g = a.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.1, t + 0.15);
    g.gain.setValueAtTime(0.1, t + dur - 0.25);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(lp).connect(g).connect(out);
  },
  powerUp(a) {
    const t = a.currentTime;
    [[523.25, 0], [659.25, 0.08], [783.99, 0.16], [1046.5, 0.24]].forEach(([f, d]) => {
      const g = a.createGain();
      env(g, t + d, 0.22, 0.005, 0.24);
      tone(a, 'triangle', t + d, f, 0, 0.28).connect(g).connect(out);
    });
  },
};

// ---------- sound files of your own ----------
// a sound: a URL (or { src, volume }); false = silent; null = back to the built-in one
const swaps = new Map();
function soundFile(src) {
  if (src === false) return false;
  const o = typeof src === 'string' ? { src } : src && typeof src === 'object' && src.src ? src : null;
  if (!o) return null;
  const entry = { src: String(o.src), volume: Number.isFinite(o.volume) ? Math.max(0, o.volume) : 1, buf: null, bytes: null, failed: false };
  // the file is fetched right away; it can be turned into sound only once audio may start
  entry.bytes = fetch(entry.src)
    .then((r) => {
      if (!r.ok) throw new Error(`${r.status} ${r.statusText}`);
      return r.arrayBuffer();
    })
    .catch((err) => {
      entry.failed = true;
      console.warn(`Danglets: could not load the sound ${entry.src}:`, err && err.message);
      return null;
    });
  return entry;
}
function decodeFile(a, entry) {
  if (entry.buf || entry.failed || entry.decoding) return;
  entry.decoding = entry.bytes
    .then((ab) => (ab ? a.decodeAudioData(ab.slice(0)) : null))
    .then((buf) => {
      entry.buf = buf;
      if (!buf) entry.failed = true;
    })
    .catch(() => {
      entry.failed = true;
    });
}
// how loud a moment is (the engine passes a strength for some sounds)
const strengthOf = (name, args) => {
  const v = name === 'clink' ? args[1] : name === 'boing' || name === 'thud' ? args[0] : 1;
  return Number.isFinite(v) ? Math.min(1, Math.max(0, v / 0.7)) : 1;
};
function playFile(a, entry, dest, name, args) {
  decodeFile(a, entry);
  if (!entry.buf) return; // still loading: this one is skipped
  const s = a.createBufferSource();
  s.buffer = entry.buf;
  const g = a.createGain();
  g.gain.value = entry.volume * strengthOf(name, args);
  s.connect(g).connect(dest);
  s.start();
}

export function setSound(name, src) {
  if (!SOUND_NAMES.includes(name)) throw new Error(`Danglets: there is no sound called "${name}". Sounds: ${SOUND_NAMES.join(', ')}`);
  const entry = soundFile(src);
  if (entry === null) swaps.delete(name);
  else swaps.set(name, entry);
}
export function setMutedAll(m) {
  allMuted = !!m;
}
export function setVolumeAll(v) {
  allVolume = Math.min(1, Math.max(0, Number(v) || 0));
  if (master) master.gain.value = 0.44 * allVolume;
}

// ---------- one buddy's sounds ----------
// what the engine calls: Sound.boing(0.7), Sound.setMuted(...), ...
export function makePlayer(ownSounds) {
  const me = { muted: false, volume: 0.8, gain: null, own: new Map() };
  const player = {};
  for (const name of SOUND_NAMES) {
    player[name] = (...args) => {
      if (allMuted || me.muted || !mayPlay()) return;
      try {
        const a = audio();
        if (!a) return;
        if (!me.gain) {
          me.gain = a.createGain();
          me.gain.gain.value = me.volume;
          me.gain.connect(master);
        }
        const swap = me.own.has(name) ? me.own.get(name) : swaps.get(name);
        if (swap === false) return;
        if (swap) {
          playFile(a, swap, me.gain, name, args);
          return;
        }
        out = me.gain;
        SYNTH[name](a, ...args);
      } catch {
        /* sound is optional */
      } finally {
        out = null;
      }
    };
  }
  player.setMuted = (m) => {
    me.muted = !!m;
  };
  player.setVolume = (v) => {
    me.volume = Math.min(1, Math.max(0, Number(v) || 0));
    if (me.gain) me.gain.gain.value = me.volume;
  };
  player.setOwn = (map) => {
    me.own.clear();
    if (map && typeof map === 'object') {
      for (const [name, src] of Object.entries(map)) {
        if (!SOUND_NAMES.includes(name)) continue;
        const entry = soundFile(src);
        if (entry !== null) me.own.set(name, entry);
      }
    }
  };
  player.dispose = () => {
    if (me.gain) me.gain.disconnect();
    me.gain = null;
  };
  player.setOwn(ownSounds);
  return player;
}
